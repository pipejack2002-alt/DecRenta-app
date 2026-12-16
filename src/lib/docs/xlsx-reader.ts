/**
 * Lector ligero y seguro de libros Excel (.xlsx / OOXML) sin dependencias vulnerables.
 *
 * Soporta tanto archivos generados por Excel/LibreOffice/Google Sheets (sin prefijo)
 * como reportes oficiales de la DIAN Muisca (OpenXML SDK con prefijo `x:`).
 */

export type CellPrimitive = string | number | null | undefined;
export interface ParsedXlsxSheet {
  name: string;
  rows: CellPrimitive[][];
}

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&amp;/g, "&")
    .replace(/_x([0-9A-Fa-f]{4})_/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function colLettersToIndex(letters: string): number {
  let idx = 0;
  for (let i = 0; i < letters.length; i++) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64);
  }
  return idx - 1;
}

function extractTextNodes(xmlFragment: string): string {
  const parts: string[] = [];
  const tRegex = /<(?:[a-zA-Z0-9_-]+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:[a-zA-Z0-9_-]+:)?t>/g;
  let match: RegExpExecArray | null;
  while ((match = tRegex.exec(xmlFragment)) !== null) {
    parts.push(decodeXmlEntities(match[1]));
  }
  return parts.join("");
}

function parseSharedStrings(xml: string): string[] {
  const strings: string[] = [];
  const siRegex = /<(?:[a-zA-Z0-9_-]+:)?si(?:\s[^>]*)?>([\s\S]*?)<\/(?:[a-zA-Z0-9_-]+:)?si>/g;
  let match: RegExpExecArray | null;
  while ((match = siRegex.exec(xml)) !== null) {
    strings.push(extractTextNodes(match[1]));
  }
  return strings;
}

function getAttr(attrs: string, name: string): string | undefined {
  const re = new RegExp(`(?:^|\\s)(?:[a-zA-Z0-9_-]+:)?${name}="([^"]*)"`);
  const m = attrs.match(re);
  return m ? decodeXmlEntities(m[1]) : undefined;
}

function parseWorksheetXml(xml: string, sharedStrings: string[]): CellPrimitive[][] {
  const rows: CellPrimitive[][] = [];
  const rowRegex = /<(?:[a-zA-Z0-9_-]+:)?row(?:\s[^>]*)?>([\s\S]*?)<\/(?:[a-zA-Z0-9_-]+:)?row>/g;
  const cellRegex =
    /<(?:[a-zA-Z0-9_-]+:)?c((?:\s+[^=>\s/]+="[^"]*")*)\s*(?:\/>|>([\s\S]*?)<\/(?:[a-zA-Z0-9_-]+:)?c>)/g;
  const valRegex = /<(?:[a-zA-Z0-9_-]+:)?v(?:\s[^>]*)?>([\s\S]*?)<\/(?:[a-zA-Z0-9_-]+:)?v>/;

  let rowMatch: RegExpExecArray | null;
  while ((rowMatch = rowRegex.exec(xml)) !== null) {
    const rowBody = rowMatch[1];
    const rowArr: CellPrimitive[] = [];
    let seqCol = 0;

    cellRegex.lastIndex = 0;
    let cellMatch: RegExpExecArray | null;
    while ((cellMatch = cellRegex.exec(rowBody)) !== null) {
      const attrs = cellMatch[1] || "";
      const body = cellMatch[2] || "";

      const ref = getAttr(attrs, "r");
      let colIdx = seqCol;
      if (ref) {
        const lettersMatch = ref.match(/^([A-Z]+)/i);
        if (lettersMatch) {
          colIdx = colLettersToIndex(lettersMatch[1].toUpperCase());
        }
      }
      seqCol = colIdx + 1;

      if (!body) continue;

      const cellType = getAttr(attrs, "t");
      let value: CellPrimitive = undefined;

      if (cellType === "inlineStr") {
        value = extractTextNodes(body);
      } else {
        const vMatch = body.match(valRegex);
        if (!vMatch) continue;
        const raw = vMatch[1];

        if (cellType === "s") {
          const sIdx = parseInt(raw, 10);
          value = Number.isInteger(sIdx) ? (sharedStrings[sIdx] ?? "") : "";
        } else if (cellType === "str" || cellType === "e") {
          value = decodeXmlEntities(raw);
        } else if (cellType === "b") {
          value = raw === "1" ? "TRUE" : "FALSE";
        } else {
          const num = Number(raw);
          value = raw.trim() !== "" && Number.isFinite(num) ? num : decodeXmlEntities(raw);
        }
      }

      if (value !== undefined) {
        rowArr[colIdx] = value;
      }
    }

    if (rowArr.length > 0) {
      rows.push(rowArr);
    }
  }

  return rows;
}

function isLegacyXls(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0xd0 &&
    bytes[1] === 0xcf &&
    bytes[2] === 0x11 &&
    bytes[3] === 0xe0
  );
}

/**
 * Lee todas las hojas de un archivo `.xlsx` (OOXML) y devuelve sus filas como arreglos planos.
 */
export async function readXlsxSheets(
  bufferOrArray: ArrayBuffer | Uint8Array,
): Promise<ParsedXlsxSheet[]> {
  const bytes =
    bufferOrArray instanceof Uint8Array
      ? bufferOrArray
      : new Uint8Array(bufferOrArray);

  if (isLegacyXls(bytes)) {
    throw new Error(
      "Este archivo está en formato binario heredado (.xls). Ábralo en Excel o LibreOffice y guárdelo como Libro de Excel (.xlsx) para importarlo con máxima seguridad.",
    );
  }

  const JSZipMod = await import("jszip");
  const JSZip = JSZipMod.default ?? JSZipMod;
  const zip = await JSZip.loadAsync(bytes);

  const findZipFile = (target: string) => {
    const clean = target.replace(/^\/+/, "").toLowerCase();
    const key = Object.keys(zip.files).find((k) => k.replace(/^\/+/, "").toLowerCase() === clean);
    return key ? zip.files[key] : null;
  };

  // 1. Shared strings (si existen)
  let sharedStrings: string[] = [];
  const ssFile = findZipFile("xl/sharedStrings.xml");
  if (ssFile) {
    const ssXml = await ssFile.async("string");
    sharedStrings = parseSharedStrings(ssXml);
  }

  // 2. Resolver orden y nombres de hojas desde workbook.xml + workbook.xml.rels
  const sheetEntries: { name: string; path: string }[] = [];
  const wbFile = findZipFile("xl/workbook.xml");
  const relsFile = findZipFile("xl/_rels/workbook.xml.rels");

  if (wbFile && relsFile) {
    const wbXml = await wbFile.async("string");
    const relsXml = await relsFile.async("string");

    const relMap = new Map<string, string>();
    const relRegex = /<Relationship\s+([^>]+?)\/?>/g;
    let relMatch: RegExpExecArray | null;
    while ((relMatch = relRegex.exec(relsXml)) !== null) {
      const id = getAttr(relMatch[1], "Id");
      const target = getAttr(relMatch[1], "Target");
      if (id && target) {
        const normalized = target.startsWith("/")
          ? target.slice(1)
          : target.startsWith("xl/")
            ? target
            : `xl/${target.replace(/^\.\//, "")}`;
        relMap.set(id, normalized);
      }
    }

    const sheetTagRegex = /<(?:[a-zA-Z0-9_-]+:)?sheet\s+([^>]+?)\/?>/g;
    let sheetMatch: RegExpExecArray | null;
    while ((sheetMatch = sheetTagRegex.exec(wbXml)) !== null) {
      const attrs = sheetMatch[1];
      const name = getAttr(attrs, "name") || `Hoja ${sheetEntries.length + 1}`;
      const rId = getAttr(attrs, "id");
      const target = rId ? relMap.get(rId) : undefined;
      if (target) {
        sheetEntries.push({ name, path: target });
      }
    }
  }

  // Fallback si workbook.xml / rels no resolvieron rutas
  if (sheetEntries.length === 0) {
    const worksheetKeys = Object.keys(zip.files)
      .filter((k) => /^\/?xl\/worksheets\/sheet\d+\.xml$/i.test(k))
      .sort((a, b) => {
        const na = parseInt(a.match(/sheet(\d+)/i)?.[1] ?? "0", 10);
        const nb = parseInt(b.match(/sheet(\d+)/i)?.[1] ?? "0", 10);
        return na - nb;
      });
    worksheetKeys.forEach((k, i) => {
      sheetEntries.push({ name: `Hoja ${i + 1}`, path: k });
    });
  }

  const parsedSheets: ParsedXlsxSheet[] = [];
  for (const entry of sheetEntries) {
    const file = findZipFile(entry.path);
    if (!file) continue;
    const xml = await file.async("string");
    parsedSheets.push({
      name: entry.name,
      rows: parseWorksheetXml(xml, sharedStrings),
    });
  }

  return parsedSheets;
}

/**
 * Convierte todas las hojas de un `.xlsx` en texto plano separado por comas para extracción documental.
 */
export async function extractXlsxPlainText(
  bufferOrArray: ArrayBuffer | Uint8Array,
): Promise<string> {
  const sheets = await readXlsxSheets(bufferOrArray);
  const lines: string[] = [];
  for (const sheet of sheets) {
    for (const row of sheet.rows) {
      const text = row
        .map((c) => (c == null ? "" : String(c)))
        .join(",")
        .trim();
      if (text) lines.push(text);
    }
  }
  return lines.join("\n");
}
