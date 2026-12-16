/**
 * Parsers puros y validadores estrictos para el Bot Normativo DIAN.
 *
 * Compartidos entre:
 * - El bot CLI / GitHub Actions (`scripts/dian-sync-bot.mjs`)
 * - La server function en vivo dentro de la app (`src/lib/tax/dian-sync.server.ts`)
 * - Las pruebas unitarias (`src/lib/tax/dian-registry.test.ts`)
 *
 * Ninguna cifra entra al registro sin superar validaciones de rango, coherencia IPC y esquema Zod.
 */

import { generateDecreto2229Calendar, type DeadlineRow } from "./calendar.ts";
import {
  DianRegistrySchema,
  type CalendarOverride,
  type DianRegistry,
  type YearNormative,
} from "./dian-registry.ts";

export interface ParsedUvtFinding {
  year: number;
  value: number;
  resolucion: string;
  fuente: string;
  provisional: boolean;
}

export interface ParsedCalendarFinding {
  filingYear: number;
  gravableYear: number;
  official: boolean;
  decree: string;
  sourceUrl: string;
  /** Solo se incluye si las fechas oficiales difieren de la regla permanente Decreto 2229. */
  deadlines?: DeadlineRow[];
  matchedAnchors: number;
}

export interface ParsedComponenteFinding {
  gravableYear: number;
  percentage: number;
  rate: number;
  decree: string;
  isOfficial: boolean;
  notes: string;
  costosNoDeduciblesPct?: number;
  interesPresuntoSiguientePct?: number;
}

export interface ParsedForm210Finding {
  gravableYear: number;
  resolucion: string;
  fuente: string;
  prescritoPara: string;
  templateUrl?: string;
  sha256?: string;
}

export interface BotFindingsBundle {
  uvt: ParsedUvtFinding[];
  calendars: ParsedCalendarFinding[];
  componentes: ParsedComponenteFinding[];
  formularios210: ParsedForm210Finding[];
}

const MONTHS_ES: Record<string, string> = {
  enero: "01",
  febrero: "02",
  marzo: "03",
  abril: "04",
  mayo: "05",
  junio: "06",
  julio: "07",
  agosto: "08",
  septiembre: "09",
  setiembre: "09",
  octubre: "10",
  noviembre: "11",
  diciembre: "12",
};

const MONTH_NAME_BY_NUM: Record<string, string> = {
  "08": "agosto",
  "09": "septiembre",
  "10": "octubre",
  "11": "noviembre",
};

/** Limpia espacios y saltos de línea repetidos para facilitar regex sobre PDFs/HTML. */
export function normalizeExtractedText(raw: string): string {
  return raw
    .replace(/\u00a0/g, " ")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .trim();
}

/** Extrae enlaces absolutos desde HTML que coincidan con un patrón. */
export function extractLinksFromHtml(html: string, baseUrl: string): string[] {
  const links = new Set<string>();
  const regex = /href\s*=\s*["']([^"'#]+)["']/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null) {
    const rawHref = match[1]?.trim();
    if (!rawHref || rawHref.startsWith("javascript:") || rawHref.startsWith("mailto:")) continue;
    try {
      const resolved = new URL(rawHref, baseUrl).toString();
      links.add(resolved);
    } catch {
      // Ignorar URLs malformadas
    }
  }
  return Array.from(links);
}

/** Valida que un valor de UVT sea razonable frente al año anterior (-5 % a +25 %). */
export function isReasonableUvtValue(value: number, previousYearUvt?: number): boolean {
  if (!Number.isInteger(value) || value < 35_000 || value > 5_000_000) return false;
  if (previousYearUvt && previousYearUvt > 0) {
    const ratio = value / previousYearUvt;
    if (ratio < 0.95 || ratio > 1.25) return false;
  }
  return true;
}

/**
 * Busca en texto oficial DIAN (resolución, comunicado o HTML) el valor de la UVT para `targetYear`.
 */
export function parseUvtFromText(
  rawText: string,
  targetYear: number,
  sourceUrl: string,
  previousYearUvt?: number,
): ParsedUvtFinding | null {
  const text = normalizeExtractedText(rawText);
  if (!text || !text.includes(String(targetYear))) return null;

  const patterns: RegExp[] = [
    new RegExp(
      `(?:unidad\\s+de\\s+valor\\s+tributario|uvt)[^\\n]{0,140}?(?:a[nñ]o\\s*(?:gravable\\s*)?|para\\s*(?:el\\s*)?)?${targetYear}[^\\n]{0,120}?\\$\\s*([\\d]{2,3}[.,][\\d]{3})`,
      "i",
    ),
    new RegExp(
      `f[ií]j[ae]se\\s+en[^\\n]{0,100}?\\$\\s*([\\d]{2,3}[.,][\\d]{3})[^\\n]{0,140}?(?:uvt|unidad\\s+de\\s+valor\\s+tributario)[^\\n]{0,100}?${targetYear}`,
      "i",
    ),
    new RegExp(
      `uvt\\s*(?:para\\s*el\\s*a[nñ]o\\s*|de\\s*|del\\s*)?${targetYear}\\s*(?:en|:|=|ser[aá]\\s*de|qued[oó]\\s*en)\\s*\\$?\\s*([\\d]{2,3}[.,][\\d]{3})`,
      "i",
    ),
  ];

  let foundValue: number | null = null;
  let matchIndex = -1;

  for (const rx of patterns) {
    const m = rx.exec(text);
    if (m?.[1]) {
      const parsed = parseInt(m[1].replace(/[.,\s]/g, ""), 10);
      if (isReasonableUvtValue(parsed, previousYearUvt)) {
        foundValue = parsed;
        matchIndex = m.index;
        break;
      }
    }
  }

  if (foundValue === null) return null;

  const snippetStart = Math.max(0, matchIndex - 300);
  const snippetEnd = Math.min(text.length, matchIndex + 400);
  const snippet = text.slice(snippetStart, snippetEnd);

  const isProvisional = /proyecto\s+de\s+resoluci[oó]n|borrador|para\s+comentarios/i.test(snippet);
  const resMatch = snippet.match(
    /resoluci[oó]n\s*(?:n[uú]mero|n[°ºo]\.?|no\.?)?\s*(\d{3,6})\s*(?:del?\s+(\d{1,2}\s+de\s+[a-záéíóú]+\s+de\s+\d{4}|\d{4}))?/i,
  );

  const resolucion = resMatch
    ? `${isProvisional ? "Proyecto de " : ""}Resolución ${resMatch[1]}${resMatch[2] ? ` del ${resMatch[2]}` : ` de ${targetYear - 1}`}`
    : isProvisional
      ? `Proyecto de Resolución DIAN UVT ${targetYear}`
      : `Resolución DIAN UVT ${targetYear}`;

  return {
    year: targetYear,
    value: foundValue,
    resolucion,
    fuente: sourceUrl,
    provisional: isProvisional,
  };
}

/**
 * Parsea la cuadrícula tabular oficial del PDF `Calendario_Tributario_YYYY.pdf` de la DIAN.
 *
 * Estructura real verificada en PDFs de la DIAN:
 *   Agosto ... 01-02 03-04 05-06 07-08 / 12 13 14 18 19 / 09-10 ... 25-26 / 27 28 31
 *   Renta Personas naturales
 *   Septiembre ... 27-28 ... 65-66 (20 días hábiles)
 *   Octubre ... 67-68 ... 99-00 (17 días hábiles)
 */
function parseDianGridCalendarText(text: string, filingYear: number): DeadlineRow[] | null {
  const startMatch = /Agosto[\s\S]{0,120}?01\s*-\s*02/i.exec(text);
  if (!startMatch) return null;

  const fromAug = text.slice(startMatch.index);
  const sepMatch = /Septiembre[\s\S]{0,120}?27\s*-\s*28/i.exec(fromAug);
  if (!sepMatch) return null;

  const fromSep = fromAug.slice(sepMatch.index);
  const octMatch = /Octubre[\s\S]{0,120}?67\s*-\s*68/i.exec(fromSep);
  if (!octMatch) return null;

  const augBlock = fromAug.slice(0, sepMatch.index);
  const sepBlock = fromSep.slice(0, octMatch.index);
  const fromOct = fromSep.slice(octMatch.index);

  // Cortar octubre justo después de 99-00 y sus dos días finales (antes de IVA/Marzo)
  const endOctMatch = /99\s*-\s*00[^\n]*\n?\s*(\d{1,2})\s+(\d{1,2})/i.exec(fromOct);
  const octBlock = endOctMatch
    ? fromOct.slice(0, endOctMatch.index + endOctMatch[0].length)
    : fromOct.slice(0, 700);

  const extractDays = (block: string, expectedCount: number): number[] | null => {
    // Quitar todos los pares de dígitos NIT (01-02, 09-10, 99-00, etc.)
    const stripped = block.replace(/\b\d{2}\s*[-–]\s*\d{2}\b/g, " ");
    const nums = Array.from(stripped.matchAll(/\b(\d{1,2})\b/g))
      .map((m) => parseInt(m[1]!, 10))
      .filter((n) => n >= 1 && n <= 31);
    if (nums.length !== expectedCount) return null;
    for (let i = 1; i < nums.length; i++) {
      if (nums[i]! <= nums[i - 1]!) return null;
    }
    return nums;
  };

  const augDays = extractDays(augBlock, 13);
  const sepDays = extractDays(sepBlock, 20);
  const octDays = extractDays(octBlock, 17);
  if (!augDays || !sepDays || !octDays) return null;

  const expectedPairs = generateDecreto2229Calendar(filingYear);
  const allEntries: { month: string; monthName: string; day: number }[] = [
    ...augDays.map((day) => ({ month: "08", monthName: "agosto", day })),
    ...sepDays.map((day) => ({ month: "09", monthName: "septiembre", day })),
    ...octDays.map((day) => ({ month: "10", monthName: "octubre", day })),
  ];

  if (allEntries.length !== 50 || expectedPairs.length !== 50) return null;

  return expectedPairs.map((pair, idx) => {
    const e = allEntries[idx]!;
    return {
      digits: pair.digits,
      date: `${e.day} de ${e.monthName} de ${filingYear}`,
      iso: `${filingYear}-${e.month}-${String(e.day).padStart(2, "0")}`,
    };
  });
}

/**
 * Analiza texto extraído de un PDF/página del Calendario Tributario DIAN para `filingYear`.
 * Verifica que corresponda a Personas Naturales y extrae o contrasta las fechas contra Decreto 2229.
 */
export function parseCalendarPdfText(
  rawText: string,
  filingYear: number,
  sourceUrl: string,
): ParsedCalendarFinding | null {
  const text = normalizeExtractedText(rawText);
  if (!text) return null;

  const urlMatchesYear = sourceUrl.includes(String(filingYear));
  const hasYear = text.includes(String(filingYear)) || text.includes(String(filingYear + 1)) || urlMatchesYear;
  const hasPersonasNaturales = /personas?\s+naturales|declaraci[oó]n\s+de\s+renta/i.test(text);
  const hasMonths = /agosto/i.test(text) && /septiembre/i.test(text) && /octubre/i.test(text);
  if (!hasYear || !hasPersonasNaturales || !hasMonths) return null;

  const expected = generateDecreto2229Calendar(filingYear);

  // 1. Intentar extracción directa de la cuadrícula oficial DIAN (50 fechas exactas)
  const gridDeadlines = parseDianGridCalendarText(text, filingYear);
  if (gridDeadlines) {
    const differsFrom2229 = gridDeadlines.some((r, i) => r.iso !== expected[i]!.iso);
    const decreeMatch = text.match(/decreto\s*(?:n[uú]mero|no\.?)?\s*(\d{3,5})\s*(?:de\s*(\d{4}))/i);
    const decree = decreeMatch
      ? `Decreto ${decreeMatch[1]} de ${decreeMatch[2]} · Calendario Oficial DIAN ${filingYear}`
      : `Decreto 2229 de 2023 (Art. 1.6.1.13.2.15 DUR 1625/2016) · Calendario Oficial DIAN ${filingYear}`;
    return {
      filingYear,
      gravableYear: filingYear - 1,
      official: true,
      decree,
      sourceUrl,
      ...(differsFrom2229 ? { deadlines: gridDeadlines } : {}),
      matchedAnchors: 50,
    };
  }

  // 2. Fallback: extracción explícita de texto corrido ("01 y 02 ... 12 de agosto")
  const extractedMap = new Map<string, DeadlineRow>();
  const pairRegex =
    /\b(0[1-9]|[1-9]\d)\s*(?:y|-|–|a)\s*(0[02468]|[1-9][02468])\b[^\n]{0,45}?\b(\d{1,2})\s*(?:de\s*)?(agosto|septiembre|setiembre|octubre|noviembre)\b/gi;
  let m: RegExpExecArray | null;
  while ((m = pairRegex.exec(text)) !== null) {
    const d1 = m[1]!;
    const d2 = m[2]!;
    const day = parseInt(m[3]!, 10);
    const monthKey = m[4]!.toLowerCase();
    const monthNum = MONTHS_ES[monthKey];
    if (!monthNum || day < 1 || day > 31) continue;
    const iso = `${filingYear}-${monthNum}-${String(day).padStart(2, "0")}`;
    const key = `${d1}-${d2}`;
    if (!extractedMap.has(key)) {
      extractedMap.set(key, {
        digits: [d1, d2],
        date: `${day} de ${MONTH_NAME_BY_NUM[monthNum] ?? monthKey} de ${filingYear}`,
        iso,
      });
    }
  }

  // Verificar si se extrajeron los 50 pares completos y en orden monótono creciente
  let explicitDeadlines: DeadlineRow[] | undefined;
  if (extractedMap.size === 50) {
    const ordered = expected
      .map((row) => extractedMap.get(`${row.digits[0]}-${row.digits[1]}`))
      .filter((r): r is DeadlineRow => Boolean(r));
    const monotonic =
      ordered.length === 50 && ordered.every((r, i) => i === 0 || r.iso > ordered[i - 1]!.iso);
    if (monotonic) {
      const differsFrom2229 = ordered.some((r, i) => r.iso !== expected[i]!.iso);
      explicitDeadlines = differsFrom2229 ? ordered : undefined;
    }
  }

  // Contar anclas confirmadas del Decreto 2229 presentes en el texto del PDF
  const anchors = [expected[0], expected[12], expected[13], expected[32], expected[33], expected[49]].filter(
    (a): a is DeadlineRow => Boolean(a),
  );
  let matchedAnchors = 0;
  for (const anchor of anchors) {
    const day = Number(anchor.iso.slice(8, 10));
    const pairPattern = new RegExp(`\\b${anchor.digits[0]}\\s*(?:y|-|–)\\s*${anchor.digits[1]}\\b`);
    const dayPattern = new RegExp(`\\b${day}\\b`);
    if (pairPattern.test(text) && dayPattern.test(text)) {
      matchedAnchors++;
    }
  }

  // Si ni extrajo los 50 pares ni confirmó al menos 2 anclas + mención de 01-02/99-00, no aprobar
  if (extractedMap.size < 50 && matchedAnchors < 2) {
    return null;
  }

  const decreeMatch = text.match(/decreto\s*(?:n[uú]mero|no\.?)?\s*(\d{3,5})\s*(?:de\s*(\d{4}))/i);
  const decree = decreeMatch
    ? `Decreto ${decreeMatch[1]} de ${decreeMatch[2]} · Calendario Oficial DIAN ${filingYear}`
    : `Decreto 2229 de 2023 (Art. 1.6.1.13.2.15 DUR 1625/2016) · Calendario Oficial DIAN ${filingYear}`;

  return {
    filingYear,
    gravableYear: filingYear - 1,
    official: true,
    decree,
    sourceUrl,
    ...(explicitDeadlines ? { deadlines: explicitDeadlines } : {}),
    matchedAnchors: extractedMap.size === 50 ? 50 : matchedAnchors,
  };
}

/**
 * Extrae el porcentaje oficial del Componente Inflacionario (Art. 38 y 40-1 E.T.) para `gravableYear`.
 */
export function parseComponenteInflacionarioFromText(
  rawText: string,
  gravableYear: number,
): ParsedComponenteFinding | null {
  const text = normalizeExtractedText(rawText);
  if (!text) return null;
  if (!/componente\s+inflacionario/i.test(text) || !text.includes(String(gravableYear))) {
    return null;
  }

  const pctMatch =
    text.match(
      new RegExp(
        `(?:a[nñ]o\\s+gravable\\s+${gravableYear}|${gravableYear})[^\\n]{0,220}?(?:no\\s+constituye\\s+renta|rendimientos\\s+financieros)[^\\n]{0,160}?(\\d{1,2}[.,]\\d{1,2})\\s*%`,
        "i",
      ),
    ) ??
    text.match(
      new RegExp(
        `(\\d{1,2}[.,]\\d{1,2})\\s*%[^\\n]{0,180}?(?:rendimientos\\s+financieros|componente\\s+inflacionario)[^\\n]{0,140}?${gravableYear}`,
        "i",
      ),
    );

  if (!pctMatch?.[1]) return null;
  const pct = parseFloat(pctMatch[1].replace(",", "."));
  if (!Number.isFinite(pct) || pct <= 0 || pct > 100) return null;

  const decreeMatch = text.match(
    /decreto\s*(?:n[uú]mero|no\.?)?\s*(\d{3,5})\s*(?:del?\s+(\d{1,2}\s+de\s+[a-záéíóú]+\s+de\s+\d{4}|\d{4}))/i,
  );
  if (!decreeMatch) return null;

  const decree = `Decreto ${decreeMatch[1]} del ${decreeMatch[2]}`.replace(/\bdel\s+(\d{4})$/, "de $1");

  const costosMatch = text.match(
    /(?:costos?\s+y\s+gastos?\s+financieros|intereses\s+y\s+dem[aá]s\s+costos)[^\n]{0,160}?(\d{1,2}[.,]\d{1,2})\s*%/i,
  );
  const presuntoMatch = text.match(
    /inter[eé]s\s+(?:m[ií]nimo\s+anual|presunto)[^\n]{0,140}?(\d{1,2}[.,]\d{1,2})\s*%/i,
  );

  const costosNoDeduciblesPct = costosMatch?.[1]
    ? parseFloat(costosMatch[1].replace(",", "."))
    : undefined;
  const interesPresuntoSiguientePct = presuntoMatch?.[1]
    ? parseFloat(presuntoMatch[1].replace(",", "."))
    : undefined;

  return {
    gravableYear,
    percentage: Number(pct.toFixed(2)),
    rate: Number((pct / 100).toFixed(4)),
    decree,
    isOfficial: true,
    notes: `${pct.toFixed(2).replace(".", ",")} % de los rendimientos financieros percibidos constituyen INCRNGO (Casilla 59) según ${decree}.`,
    ...(costosNoDeduciblesPct && costosNoDeduciblesPct > 0 && costosNoDeduciblesPct <= 100
      ? { costosNoDeduciblesPct }
      : {}),
    ...(interesPresuntoSiguientePct &&
    interesPresuntoSiguientePct > 0 &&
    interesPresuntoSiguientePct <= 100
      ? { interesPresuntoSiguientePct }
      : {}),
  };
}

/**
 * Valida que el texto extraído de un PDF corresponde genuinamente al Formulario 210 DIAN.
 */
export function isValidFormulario210PdfText(rawText: string): boolean {
  const text = normalizeExtractedText(rawText);
  if (text.length < 300) return false;
  const has210 = /\b210\b/.test(text);
  const hasTitle =
    /(?:declaraci[oó]n\s+de\s+renta|impuesto\s+sobre\s+la\s+renta)/i.test(text) &&
    /(?:personas?\s+naturales|rentas\s+exentas|c[eé]dula\s+general|residente)/i.test(text);
  const hasCasillas =
    /(?:patrimonio\s+bruto|renta\s+l[ií]quida\s+ordinaria)/i.test(text) &&
    /(?:rentas\s+de\s+trabajo|c[eé]dula\s+general|rentas\s+exentas)/i.test(text) &&
    /(?:saldo\s+a\s+pagar|impuesto\s+neto\s+de\s+renta|impuesto\s+de\s+ganancias\s+ocasionales)/i.test(text);
  return has210 && hasTitle && hasCasillas;
}

/**
 * Extrae metadatos de resolución de prescripción del Formulario 210 DIAN para `targetYear`.
 */
export function parseFormulario210FromText(
  rawText: string,
  targetYear: number,
  sourceUrl: string,
): ParsedForm210Finding | null {
  const text = normalizeExtractedText(rawText);
  if (!text) return null;
  if (!/formulario\s*(?:n[°ºo.]?\s*)?210/i.test(text)) return null;
  if (!text.includes(String(targetYear))) return null;

  const resMatch = text.match(
    /resoluci[oó]n\s*(?:n[uú]mero|n[°ºo]\.?|no\.?)?\s*(\d{3,6})\s*(?:del?\s+(\d{1,2}\s+de\s+[a-záéíóú]+\s+de\s+\d{4}|\d{4}))/i,
  );
  if (!resMatch) return null;

  const resolucion = `Resolución ${resMatch[1]} del ${resMatch[2]}`.replace(/\bdel\s+(\d{4})$/, "de $1");
  return {
    gravableYear: targetYear,
    resolucion,
    fuente: sourceUrl,
    prescritoPara: `Año gravable ${targetYear} y siguientes`,
  };
}

/**
 * Fusiona hallazgos validados del Bot DIAN sobre un `DianRegistry` existente sin degradar nunca
 * datos oficiales ya confirmados por valores provisionales.
 */
export function applyBotFindingsToRegistry(
  current: DianRegistry,
  findings: BotFindingsBundle,
  nowIso = new Date().toISOString(),
): {
  updated: DianRegistry;
  patch: Partial<DianRegistry>;
  changes: string[];
} {
  const changes: string[] = [];
  const nextYears: Record<string, YearNormative> = structuredClone(current.years);
  const nextCalendars: Record<string, CalendarOverride> = structuredClone(current.calendars);
  const patchYears: Record<string, YearNormative> = {};
  const patchCalendars: Record<string, CalendarOverride> = {};

  // 1. UVT
  for (const item of findings.uvt) {
    const key = String(item.year);
    const prevYearUvt = nextYears[String(item.year - 1)]?.uvt?.value;
    if (!isReasonableUvtValue(item.value, prevYearUvt)) continue;

    const existing = nextYears[key]?.uvt;
    // No degradar una UVT oficial confirmada con un proyecto provisional
    if (existing && !existing.provisional && item.provisional) continue;

    const changed =
      !existing ||
      existing.value !== item.value ||
      Boolean(existing.provisional) !== Boolean(item.provisional) ||
      (existing.provisional && !item.provisional);

    if (changed) {
      const uvtEntry = {
        value: item.value,
        resolucion: item.resolucion,
        fuente: item.fuente,
        provisional: item.provisional,
      };
      nextYears[key] = { ...nextYears[key], uvt: uvtEntry };
      patchYears[key] = { ...patchYears[key], uvt: uvtEntry };
      changes.push(
        `UVT ${item.year} actualizada a $${item.value.toLocaleString("es-CO")} (${item.resolucion})`,
      );
    }
  }

  // 2. Componente Inflacionario
  for (const comp of findings.componentes) {
    const key = String(comp.gravableYear);
    const existing = nextYears[key]?.componenteInflacionario;
    if (existing?.isOfficial && !comp.isOfficial) continue;

    const changed =
      !existing ||
      existing.percentage !== comp.percentage ||
      existing.decree !== comp.decree ||
      (!existing.isOfficial && comp.isOfficial);

    if (changed) {
      const compEntry = {
        rate: comp.rate,
        percentage: comp.percentage,
        decree: comp.decree,
        isOfficial: comp.isOfficial,
        notes: comp.notes,
        ...(comp.costosNoDeduciblesPct !== undefined
          ? { costosNoDeduciblesPct: comp.costosNoDeduciblesPct }
          : {}),
        ...(comp.interesPresuntoSiguientePct !== undefined
          ? { interesPresuntoSiguientePct: comp.interesPresuntoSiguientePct }
          : {}),
      };
      nextYears[key] = { ...nextYears[key], componenteInflacionario: compEntry };
      patchYears[key] = { ...patchYears[key], componenteInflacionario: compEntry };
      changes.push(
        `Componente Inflacionario AG ${comp.gravableYear} actualizado a ${comp.percentage} % (${comp.decree})`,
      );
    }
  }

  // 3. Formulario 210
  for (const form of findings.formularios210) {
    const key = String(form.gravableYear);
    const existing = nextYears[key]?.formulario210;
    const changed =
      !existing ||
      existing.resolucion !== form.resolucion ||
      (form.sha256 && existing.sha256 !== form.sha256);

    if (changed) {
      const formEntry = {
        resolucion: form.resolucion,
        fuente: form.fuente,
        templatePath: existing?.templatePath ?? "/templates/formulario-210-template.pdf",
        prescritoPara: form.prescritoPara,
        ...(form.sha256 ? { sha256: form.sha256 } : {}),
      };
      nextYears[key] = { ...nextYears[key], formulario210: formEntry };
      patchYears[key] = { ...patchYears[key], formulario210: formEntry };
      changes.push(`Formulario 210 AG ${form.gravableYear}: ${form.resolucion}`);
    }
  }

  // 4. Calendarios Tributarios
  for (const cal of findings.calendars) {
    const key = String(cal.filingYear);
    const existing = nextCalendars[key];
    const changed =
      !existing ||
      (!existing.official && cal.official) ||
      (cal.deadlines &&
        JSON.stringify(existing.deadlines ?? null) !== JSON.stringify(cal.deadlines));

    if (changed) {
      const calEntry: CalendarOverride = {
        filingYear: cal.filingYear,
        gravableYear: cal.gravableYear,
        official: cal.official,
        decree: cal.decree,
        sourceUrl: cal.sourceUrl,
        ...(cal.deadlines ? { deadlines: cal.deadlines } : {}),
        ...(existing?.specialRegimes ? { specialRegimes: existing.specialRegimes } : {}),
      };
      nextCalendars[key] = calEntry;
      patchCalendars[key] = calEntry;
      changes.push(`Calendario Tributario DIAN ${cal.filingYear} (AG ${cal.gravableYear}) confirmado`);
    }
  }

  const nextChangelog =
    changes.length > 0
      ? [
          {
            date: nowIso.slice(0, 10),
            summary: changes.join(" · "),
          },
          ...current.changelog,
        ].slice(0, 40)
      : current.changelog;

  const candidate: DianRegistry = {
    ...current,
    lastCheckedAt: nowIso,
    lastUpdatedAt: changes.length > 0 ? nowIso : current.lastUpdatedAt,
    years: nextYears,
    calendars: nextCalendars,
    changelog: nextChangelog,
  };

  // Validación Zod obligatoria antes de aceptar cualquier cambio
  const validated = DianRegistrySchema.parse(candidate);

  const patch: Partial<DianRegistry> = {
    lastCheckedAt: validated.lastCheckedAt,
    ...(changes.length > 0 ? { lastUpdatedAt: validated.lastUpdatedAt } : {}),
    ...(Object.keys(patchYears).length > 0 ? { years: patchYears } : {}),
    ...(Object.keys(patchCalendars).length > 0 ? { calendars: patchCalendars } : {}),
    ...(changes.length > 0 ? { changelog: validated.changelog } : {}),
  };

  return { updated: validated, patch, changes };
}
