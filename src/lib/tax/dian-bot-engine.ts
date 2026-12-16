/**
 * Motor de ejecución del Bot Normativo DIAN (solo servidor / Node.js).
 *
 * Consulta directamente el portal oficial de la DIAN (PDFs de Calendario Tributario,
 * Formularios 210, páginas de Normatividad) y, si se provee `geminiApiKey`, ejecuta una
 * verificación complementaria con Google Search Grounding (Gemini) para detectar decretos
 * de MinHacienda (Componente Inflacionario) y resoluciones recién expedidas.
 *
 * Todas las cifras pasan por `dian-bot-parsers.ts` + Zod antes de aplicarse.
 */

import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { z } from "zod";
import {
  applyBotFindingsToRegistry,
  extractLinksFromHtml,
  isReasonableUvtValue,
  isValidFormulario210PdfText,
  parseCalendarPdfText,
  parseComponenteInflacionarioFromText,
  parseFormulario210FromText,
  parseUvtFromText,
  type BotFindingsBundle,
} from "./dian-bot-parsers.ts";
import type { DianRegistry } from "./dian-registry.ts";

export interface DianSyncLogEntry {
  source: string;
  status: "ok" | "updated" | "unchanged" | "unavailable";
  message: string;
}

export interface DianSyncOptions {
  registry: DianRegistry;
  targetYears?: number[];
  geminiApiKey?: string;
  timeoutMs?: number;
  onLog?: (entry: DianSyncLogEntry) => void;
}

export interface DianSyncResult {
  ok: boolean;
  checkedAt: string;
  changed: boolean;
  changes: string[];
  logs: DianSyncLogEntry[];
  patch: Partial<DianRegistry>;
  updatedRegistry: DianRegistry;
  newTemplatePdf?: {
    gravableYear: number;
    sourceUrl: string;
    sha256: string;
    bytes: Uint8Array;
  };
}

const REQUEST_HEADERS: Record<string, string> = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36",
  Accept: "text/html,application/pdf,application/xhtml+xml,*/*;q=0.8",
  "Accept-Language": "es-CO,es;q=0.9,en;q=0.7",
};

async function fetchWithTimeout(url: string, timeoutMs: number): Promise<Response | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: REQUEST_HEADERS,
      redirect: "follow",
      signal: controller.signal,
    });
    return res;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function extractPdfTextFromBytes(bytes: Uint8Array): Promise<string> {
  try {
    const req = createRequire(import.meta.url);
    const { PDFParse } = req("pdf-parse") as {
      PDFParse: new (data: Uint8Array) => {
        getText: () => Promise<string | { text?: string }>;
        destroy?: () => Promise<void>;
      };
    };
    const parser = new PDFParse(bytes);
    const res = await parser.getText();
    await parser.destroy?.().catch(() => undefined);
    return (typeof res === "string" ? res : res?.text ?? "").trim();
  } catch {
    return "";
  }
}

const GeminiGroundingResponseSchema = z.object({
  uvt: z
    .array(
      z.object({
        year: z.number().int().min(2024).max(2099),
        value: z.number().int().min(35_000).max(5_000_000),
        resolucion: z.string().min(4),
        fuente: z.string().optional(),
        provisional: z.boolean().optional(),
      }),
    )
    .default([]),
  componentes: z
    .array(
      z.object({
        gravableYear: z.number().int().min(2023).max(2099),
        percentage: z.number().min(0.01).max(100),
        decree: z.string().min(4),
        isOfficial: z.boolean().default(true),
        costosNoDeduciblesPct: z.number().min(0).max(100).optional(),
        interesPresuntoSiguientePct: z.number().min(0).max(100).optional(),
      }),
    )
    .default([]),
  formularios210: z
    .array(
      z.object({
        gravableYear: z.number().int().min(2024).max(2099),
        resolucion: z.string().min(4),
        fuente: z.string().optional(),
        prescritoPara: z.string().optional(),
      }),
    )
    .default([]),
});

async function queryGeminiOfficialNormativa(
  apiKey: string,
  targetYears: number[],
  timeoutMs: number,
): Promise<z.infer<typeof GeminiGroundingResponseSchema> | null> {
  const yearsList = targetYears.join(", ");
  const prompt = `Consulta fuentes oficiales de la DIAN (dian.gov.co) y Ministerio de Hacienda de Colombia para los años ${yearsList}.
Devuelve ÚNICAMENTE un objeto JSON válido (sin markdown ni texto extra) con normativa OFICIAL YA PUBLICADA (NO inventes años futuros sin resolución o decreto real):
{
  "uvt": [
    { "year": 2027, "value": 55673, "resolucion": "Resolución 000XXX del ...", "fuente": "https://www.dian.gov.co/...", "provisional": false }
  ],
  "componentes": [
    { "gravableYear": 2026, "percentage": 55.43, "decree": "Decreto XXXX del ...", "isOfficial": true, "costosNoDeduciblesPct": 28.35, "interesPresuntoSiguientePct": 9.09 }
  ],
  "formularios210": [
    { "gravableYear": 2026, "resolucion": "Resolución 000XXX de ...", "fuente": "https://www.dian.gov.co/...", "prescritoPara": "Año gravable 2026 y siguientes" }
  ]
}
Si para algún año NO existe aún resolución oficial o decreto expedido, OMÍTELO del arreglo.`;

  const models = ["gemini-2.5-flash", "gemini-2.0-flash"];
  for (const model of models) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.max(timeoutMs, 15_000));
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey.trim(),
          },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            tools: [{ google_search: {} }],
            generationConfig: {
              temperature: 0.05,
              maxOutputTokens: 1400,
            },
          }),
          signal: controller.signal,
        },
      );
      if (!res.ok) continue;
      const body = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      const raw = body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (!jsonMatch) continue;
      const parsed = GeminiGroundingResponseSchema.safeParse(JSON.parse(jsonMatch[0]));
      if (parsed.success) return parsed.data;
    } catch {
      // Probar siguiente modelo
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

/**
 * Ejecuta una corrida completa del Bot Normativo DIAN para los años objetivo.
 */
export async function runDianSync(options: DianSyncOptions): Promise<DianSyncResult> {
  const checkedAt = new Date().toISOString();
  const timeoutMs = options.timeoutMs ?? 12_000;
  const nowYear = new Date().getFullYear();
  const targetYears =
    options.targetYears && options.targetYears.length > 0
      ? Array.from(new Set(options.targetYears)).sort((a, b) => a - b)
      : [nowYear - 1, nowYear, nowYear + 1, nowYear + 2];

  const logs: DianSyncLogEntry[] = [];
  const log = (entry: DianSyncLogEntry) => {
    logs.push(entry);
    options.onLog?.(entry);
  };

  const findings: BotFindingsBundle = {
    uvt: [],
    calendars: [],
    componentes: [],
    formularios210: [],
  };

  let newTemplatePdf: DianSyncResult["newTemplatePdf"] | undefined;

  // =========================================================================
  // 1. CALENDARIOS TRIBUTARIOS DIAN (PDF directo + índice oficial)
  // =========================================================================
  const discoveredCalendarUrls = new Map<number, string>();
  const calIndexUrl = "https://www.dian.gov.co/Paginas/CalendarioTributario.aspx";
  const calIndexRes = await fetchWithTimeout(calIndexUrl, timeoutMs);
  if (calIndexRes?.ok) {
    const html = await calIndexRes.text();
    const links = extractLinksFromHtml(html, calIndexUrl);
    for (const link of links) {
      const m = link.match(/Calendario[_-]?Tributario[_-]?(20\d{2})\.pdf/i);
      if (m?.[1]) {
        discoveredCalendarUrls.set(Number(m[1]), link);
      }
    }
    log({
      source: "DIAN Calendarios (índice)",
      status: "ok",
      message: `Portal CalendarioTributario accesible · ${discoveredCalendarUrls.size} PDF(s) de calendario detectados.`,
    });
  } else {
    log({
      source: "DIAN Calendarios (índice)",
      status: "unavailable",
      message: `Portal DIAN no respondió o bloqueó acceso automatizado (${calIndexRes?.status ?? "timeout"}). Se mantiene Decreto 2229.`,
    });
  }

  for (const fy of targetYears) {
    if (fy < 2026) continue;
    const pdfUrl =
      discoveredCalendarUrls.get(fy) ??
      `https://www.dian.gov.co/Calendarios/Calendario_Tributario_${fy}.pdf`;
    const res = await fetchWithTimeout(pdfUrl, timeoutMs);
    if (!res?.ok) {
      log({
        source: `Calendario DIAN ${fy}`,
        status: "unavailable",
        message: `PDF ${fy} aún no publicado o no accesible (${res?.status ?? "sin conexión"}). Motor permanente Decreto 2229 activo.`,
      });
      continue;
    }

    const contentType = res.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().includes("pdf")) {
      log({
        source: `Calendario DIAN ${fy}`,
        status: "unavailable",
        message: `Respuesta de ${pdfUrl} no es PDF (${contentType || "desconocido"}).`,
      });
      continue;
    }

    const bytes = new Uint8Array(await res.arrayBuffer());
    const text = await extractPdfTextFromBytes(bytes);
    const parsed = parseCalendarPdfText(text, fy, pdfUrl);
    if (parsed) {
      findings.calendars.push(parsed);
      log({
        source: `Calendario DIAN ${fy}`,
        status: "updated",
        message: parsed.deadlines
          ? `Calendario oficial ${fy} extraído con 50 pares personalizados.`
          : `Calendario oficial ${fy} verificado contra Decreto 2229 (${parsed.matchedAnchors} anclas confirmadas).`,
      });
    } else {
      log({
        source: `Calendario DIAN ${fy}`,
        status: "unchanged",
        message: `PDF ${fy} descargado pero sin tabla legible de Personas Naturales; se conserva Decreto 2229.`,
      });
    }
  }

  // =========================================================================
  // 2. FORMULARIOS E INSTRUCTIVOS DIAN (Formulario 210 — sonda directa + catálogo)
  // =========================================================================
  const candidate210Urls: { year: number; url: string }[] = [];
  const formProbeYears = Array.from(new Set([...targetYears, nowYear, nowYear + 1]))
    .filter((y) => y >= 2024 && y <= 2099)
    .sort((a, b) => b - a);

  for (const yr of formProbeYears) {
    const directUrl = `https://www.dian.gov.co/atencionciudadano/formulariosinstructivos/Formularios/${yr}/Formulario_210_${yr}.pdf`;
    const headRes = await fetchWithTimeout(directUrl, Math.min(timeoutMs, 8_000));
    if (headRes?.ok && (headRes.headers.get("content-type") ?? "").toLowerCase().includes("pdf")) {
      candidate210Urls.push({ year: yr, url: directUrl });
      // Ya encontramos el Formulario 210 oficial más reciente publicado por la DIAN
      break;
    }
  }

  log({
    source: "DIAN Formularios 210",
    status: candidate210Urls.length > 0 ? "ok" : "unavailable",
    message:
      candidate210Urls.length > 0
        ? `PDF oficial Formulario 210 (${candidate210Urls[0]!.year}) detectado en dian.gov.co.`
        : "No se detectó un nuevo PDF oficial del Formulario 210 en el rango consultado.",
  });

  // Verificar el PDF más reciente del Formulario 210 encontrado
  const newestCandidate = candidate210Urls[0];
  if (newestCandidate) {
    const pdfRes = await fetchWithTimeout(newestCandidate.url, timeoutMs);
    if (pdfRes?.ok && (pdfRes.headers.get("content-type") ?? "").toLowerCase().includes("pdf")) {
      const bytes = new Uint8Array(await pdfRes.arrayBuffer());
      const sha256 = createHash("sha256").update(bytes).digest("hex");
      const existingSha = options.registry.years[String(newestCandidate.year)]?.formulario210?.sha256;

      if (sha256 !== existingSha && bytes.byteLength > 20_000 && bytes.byteLength < 15_000_000) {
        const text = await extractPdfTextFromBytes(bytes);
        if (isValidFormulario210PdfText(text)) {
          const parsedMeta = parseFormulario210FromText(
            text,
            newestCandidate.year,
            newestCandidate.url,
          );
          const existingRes =
            options.registry.years[String(newestCandidate.year)]?.formulario210?.resolucion;
          findings.formularios210.push({
            gravableYear: newestCandidate.year,
            resolucion:
              parsedMeta?.resolucion ??
              existingRes ??
              `Formulario 210 DIAN (PDF oficial ${newestCandidate.year})`,
            fuente: newestCandidate.url,
            prescritoPara: `Año gravable ${newestCandidate.year} y siguientes`,
            templateUrl: newestCandidate.url,
            sha256,
          });
          newTemplatePdf = {
            gravableYear: newestCandidate.year,
            sourceUrl: newestCandidate.url,
            sha256,
            bytes,
          };
          log({
            source: `Plantilla Formulario 210 (${newestCandidate.year})`,
            status: "updated",
            message: `PDF oficial ${newestCandidate.year} validado (SHA-256 ${sha256.slice(0, 12)}...).`,
          });
        }
      } else if (sha256 === existingSha) {
        log({
          source: `Plantilla Formulario 210 (${newestCandidate.year})`,
          status: "unchanged",
          message: `PDF oficial ${newestCandidate.year} ya está sincronizado (SHA-256 sin cambios).`,
        });
      }
    }
  }

  // =========================================================================
  // 3. NORMATIVIDAD DIAN (Resoluciones UVT y Decretos)
  // =========================================================================
  const normUrls = [
    "https://www.dian.gov.co/normatividad/Paginas/normas.aspx",
    "https://www.dian.gov.co/Paginas/Inicio.aspx",
  ];
  let normChecked = 0;
  for (const url of normUrls) {
    const res = await fetchWithTimeout(url, timeoutMs);
    if (!res?.ok) continue;
    normChecked++;
    const html = await res.text();
    const plain = html.replace(/<[^>]+>/g, " ");
    for (const yr of targetYears) {
      const prevUvt = options.registry.years[String(yr - 1)]?.uvt?.value;
      const uvt = parseUvtFromText(plain, yr, url, prevUvt);
      if (uvt) findings.uvt.push(uvt);
      const comp = parseComponenteInflacionarioFromText(plain, yr);
      if (comp) findings.componentes.push(comp);
    }
  }
  log({
    source: "DIAN Normatividad y Prensa",
    status: normChecked > 0 ? "ok" : "unavailable",
    message:
      normChecked > 0
        ? `${normChecked} fuentes oficiales analizadas.`
        : "Portal de Normatividad DIAN bloqueó scraping directo; se conserva registro verificado.",
  });

  // =========================================================================
  // 4. VERIFICACIÓN COMPLEMENTARIA CON GEMINI SEARCH GROUNDING (OPCIONAL)
  // =========================================================================
  if (options.geminiApiKey?.trim()) {
    const aiData = await queryGeminiOfficialNormativa(
      options.geminiApiKey,
      targetYears,
      timeoutMs,
    );
    if (aiData) {
      for (const u of aiData.uvt) {
        const prevUvt = options.registry.years[String(u.year - 1)]?.uvt?.value;
        if (!isReasonableUvtValue(u.value, prevUvt)) continue;
        findings.uvt.push({
          year: u.year,
          value: u.value,
          resolucion: u.resolucion,
          fuente: u.fuente || "https://www.dian.gov.co",
          provisional: Boolean(u.provisional),
        });
      }
      for (const c of aiData.componentes) {
        findings.componentes.push({
          gravableYear: c.gravableYear,
          percentage: Number(c.percentage.toFixed(2)),
          rate: Number((c.percentage / 100).toFixed(4)),
          decree: c.decree,
          isOfficial: c.isOfficial,
          notes: `${c.percentage.toFixed(2).replace(".", ",")} % de los rendimientos financieros constituyen INCRNGO según ${c.decree}.`,
          costosNoDeduciblesPct: c.costosNoDeduciblesPct,
          interesPresuntoSiguientePct: c.interesPresuntoSiguientePct,
        });
      }
      for (const f of aiData.formularios210) {
        findings.formularios210.push({
          gravableYear: f.gravableYear,
          resolucion: f.resolucion,
          fuente: f.fuente || "https://www.dian.gov.co",
          prescritoPara: f.prescritoPara || `Año gravable ${f.gravableYear} y siguientes`,
        });
      }
      log({
        source: "Gemini Grounding DIAN",
        status: "ok",
        message: `Búsqueda verificada completada (UVT: ${aiData.uvt.length}, Componente: ${aiData.componentes.length}, Form 210: ${aiData.formularios210.length}).`,
      });
    } else {
      log({
        source: "Gemini Grounding DIAN",
        status: "unavailable",
        message: "Sin respuesta válida de Gemini Search Grounding.",
      });
    }
  }

  // =========================================================================
  // 5. VALIDAR Y FUSIONAR CON EL REGISTRO CENTRAL
  // =========================================================================
  const { updated, patch, changes } = applyBotFindingsToRegistry(
    options.registry,
    findings,
    checkedAt,
  );

  return {
    ok: true,
    checkedAt,
    changed: changes.length > 0 || Boolean(newTemplatePdf),
    changes,
    logs,
    patch,
    updatedRegistry: updated,
    ...(newTemplatePdf ? { newTemplatePdf } : {}),
  };
}
