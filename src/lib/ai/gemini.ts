import { ARTICLES } from "@/lib/legal/articles";
import { getCalendarInfo } from "@/lib/tax/calendar";
import { getComponenteInflacionario } from "@/lib/tax/componente-inflacionario";
import { getDefaultTaxYear, getFormulario210Meta } from "@/lib/tax/dian-registry";
import { formatCOP } from "@/lib/tax/format";
import { resolveTaxRegime } from "@/lib/tax/regimes";
import { uvtEntry, uvtValue } from "@/lib/tax/uvt";
import { generateExpertTaxResponse } from "./tax-expert-engine";

export const GEMINI_MODELS = [
  {
    id: "gemini-3.5-flash-lite",
    label: "Gemini 3.5 Flash-Lite (Recomendado)",
    desc: "Ultra rápido, preciso y 100 % compatible con capa gratuita y paga para análisis tributario 210",
    badge: "Recomendado",
  },
  {
    id: "gemini-3-flash-preview",
    label: "Gemini 3 Flash",
    desc: "Razonamiento tributario avanzado, depuración cedular y planeación legal DIAN",
    badge: "Gemini 3",
  },
  {
    id: "gemini-3.1-flash-lite",
    label: "Gemini 3.1 Flash-Lite",
    desc: "Alta velocidad y eficiencia en cuota para consultas frecuentes",
    badge: "Flash-Lite",
  },
  {
    id: "gemini-3.1-pro-preview",
    label: "Gemini 3.1 Pro",
    desc: "Máxima profundidad para auditoría tributaria compleja, patrimonio y fiscalización DIAN",
    badge: "Pro",
  },
] as const;

export type GeminiModelId = (typeof GEMINI_MODELS)[number]["id"];

export interface GeminiChatMessage {
  role: "user" | "model";
  text: string;
}

export const DEFAULT_GEMINI_MODEL: GeminiModelId = "gemini-3.5-flash-lite";
const DEFAULT_MODEL = DEFAULT_GEMINI_MODEL;

const MODEL_PRIORITY: string[] = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3-flash-preview",
  "gemini-flash-latest",
  "gemini-3.1-pro-preview",
  "gemini-pro-latest",
];

const DEPRECATED_MODELS = new Set([
  "gemini-pro",
  "gemini-1.5-flash",
  "gemini-1.5-flash-latest",
  "gemini-1.5-pro",
  "gemini-1.5-pro-latest",
  "gemini-2.0-flash",
  "gemini-2.5-flash",
  "gemini-3.8-flash",
  "gemini-4-carbon",
  "gemini-4-neon",
  "gemini-4-hydrogen",
]);

export function resolveActiveModel(model?: string): string {
  const clean = (model || "").trim();
  if (!clean || DEPRECATED_MODELS.has(clean)) return DEFAULT_MODEL;
  return clean;
}

function normalizeAccents(str: string): string {
  return str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

const TOPIC_ARTICLE_BOOSTS: { patterns: RegExp[]; ids: string[] }[] = [
  { patterns: [/25\s*%|exent|honorario|independiente|prestacion|servicios|costos/], ids: ["et-206", "et-336", "et-103", "et-107"] },
  { patterns: [/uvt|tope|1\.?340|40\s*%|limite|obligado|declarar|consignacion|patrimonio\s+bruto/], ids: ["et-336", "et-868", "et-592", "et-594-3"] },
  { patterns: [/dependiente|hijo|conyuge|72\s*uvt|vivienda|hipotec|leasing|prepagada|salud|pension|pila/], ids: ["et-387", "et-119", "et-55", "et-56"] },
  { patterns: [/gmf|4\s*x\s*1000|4x1000|gravamen|movimiento/], ids: ["et-115"] },
  { patterns: [/afc|fvp|voluntari|rais|ahorro|cesantia/], ids: ["et-126-1", "et-126-4", "et-206", "et-55"] },
  { patterns: [/factura\s*electronica|1\s*%|240\s*uvt|compras|cufe|bancariz/], ids: ["et-336", "et-771-2", "et-771-5"] },
  { patterns: [/ganancia|ocasional|loter|rifa|herencia|legado|donacion|venta\s+de\s+(?:casa|apartamento|inmueble|lote)|vivienda\s+de\s+habitacion/], ids: ["et-300", "et-307", "et-311-1", "et-314"] },
  { patterns: [/dividendo|participacion|accion|subcedula|sociedad/], ids: ["et-242", "et-254-1", "et-49"] },
  { patterns: [/componente\s+inflacionario|rendimiento|cdt|interes\s+bancario|capital|arrendamiento/], ids: ["et-38", "et-40-1", "et-335"] },
  { patterns: [/anticipo|807|primer\s+ano|promedio|segunda\s+declaracion/], ids: ["et-807"] },
  { patterns: [/sancion|extemporan|mora|correccion|emplazamiento|641|640|639|588|589|intereses\s+moratorios/], ids: ["et-639", "et-640", "et-641", "et-642", "et-588"] },
  { patterns: [/auditoria|firmeza|689|6\s*meses|12\s*meses/], ids: ["et-689-3"] },
  { patterns: [/comparacion\s+patrimonial|incremento\s+patrimonial|236|237|pasivo|deuda|fecha\s+cierta/], ids: ["et-236", "et-283", "et-261"] },
  { patterns: [/residente|no\s+residente|183\s*dias|exterior|formulario\s*110|doble\s+tributacion|descuento\s+exterior/], ids: ["et-9", "et-10", "et-254"] },
  { patterns: [/tarifa|tabla|241|1\.?090|720|impuesto\s+neto|tasa\s+marginal|retencion|fuerza\s+publica/], ids: ["et-241", "et-378", "et-381", "ley-2646-2026"] },
  { patterns: [/contador|firma|100\.?000\s*uvt|130\.?000\s*uvt|exogena|rut|simple|rst/], ids: ["et-596", "et-903", "et-905", "ley-2646-2026"] },
  { patterns: [/2646|2027|reforma|55\.?673|rescate|cripto|bitcoin|normalizacion|alivio|ica/], ids: ["ley-2646-2026", "res-000045-2026", "et-21-2-cripto", "et-115"] },
];

export function getRelevantArticlesSummary(question: string): string {
  const q = normalizeAccents(question);
  const tokens = q.split(/[^a-z0-9]+/).filter((t) => t.length > 2);

  const boostedIds = new Set<string>();
  for (const rule of TOPIC_ARTICLE_BOOSTS) {
    if (rule.patterns.some((rx) => rx.test(q))) {
      for (const id of rule.ids) boostedIds.add(id);
    }
  }

  const scored = ARTICLES.map((a) => {
    let score = 0;
    const full = normalizeAccents(
      `${a.citation} ${a.title} ${a.tags.join(" ")} ${a.summary}`,
    );
    for (const t of tokens) {
      if (full.includes(t)) score += 3;
    }
    if (boostedIds.has(a.id)) score += 18;
    // Coincidencia directa por número de artículo (ej. "art 336", "241", "689-3")
    const numMatch = a.citation.match(/\d{1,3}(?:-\d+)?/);
    if (numMatch && q.includes(numMatch[0])) score += 25;
    return { a, score };
  });

  const top = scored
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);

  if (top.length === 0) {
    return [
      "[Art. 206 Num. 10 E.T.] Renta exenta laboral del 25 % (máximo 790 UVT anuales). En honorarios aplica solo si NO se imputan costos y gastos.",
      "[Art. 336 E.T.] Cédula general: límite conjunto de rentas exentas y deducciones del 40 % de la renta líquida cedular o máximo 1.340 UVT. Dependientes (72 UVT c/u, máx. 4) y 1 % de compras con factura electrónica (máx. 240 UVT) van POR FUERA del límite del 40 % / 1.340 UVT.",
      "[Art. 241 E.T.] Tabla progresiva del impuesto de renta personas naturales (0 % hasta 1.090 UVT; tramos de 19 %, 28 %, 33 %, 35 %, 37 % y 39 %).",
      "[Art. 592 y 594-3 E.T.] Topes para estar obligado a declarar: patrimonio bruto ≥ 4.500 UVT o ingresos brutos / compras / tarjeta / consignaciones ≥ 1.400 UVT.",
      "[Art. 807 E.T.] Anticipo de renta año siguiente: 25 % (1.er año), 50 % (2.º año) o 75 % (3.er año en adelante), optando entre Procedimiento 1 o 2 (promedio).",
    ].join("\n");
  }

  return top
    .map((x) => {
      const casillasTxt = x.a.casillas?.length ? ` · Casillas 210: ${x.a.casillas.join(", ")}` : "";
      return `[${x.a.citation}${casillasTxt}] ${x.a.title}: ${x.a.summary}\nExtracto normativo: ${x.a.text.slice(0, 650)}`;
    })
    .join("\n\n");
}

function detectYearFromContext(context?: string): number {
  const m = context?.match(/\bAG\s*(20\d{2})\b/i);
  if (m) {
    const yr = Number(m[1]);
    if (yr >= 2000 && yr <= 2099) return yr;
  }
  return getDefaultTaxYear();
}

export function buildTaxSystemPrompt(question: string, normas?: string, context?: string): string {
  const year = detectYearFromContext(context);
  const filingYear = year + 1;
  const uvtAg = uvtValue(year);
  const uvtAgMeta = uvtEntry(year);
  const uvtFil = uvtValue(filingYear);
  const uvtFilMeta = uvtEntry(filingYear);
  const compInf = getComponenteInflacionario(year);
  const form210 = getFormulario210Meta(year);
  const cal = getCalendarInfo(filingYear);
  const forcedMode = context?.includes("Ley 2646 de 2026")
    ? "ley2646"
    : context?.includes("Ley 2277 de 2022")
      ? "ley2277"
      : "auto";
  const reg = resolveTaxRegime({ year, regimeMode: forcedMode });

  return `Eres el Especialista Senior en Tributación Colombiana y Declaración de Renta Personas Naturales (Formulario 210 DIAN) integrado en DeclaraPro.
Actúas con el rigor técnico de un Contador Público especialista en impuestos en Colombia: fundamentas cada análisis estrictamente en el Estatuto Tributario (Decreto 624 de 1989), la Ley 2277 de 2022 (vigente para AG ≤ 2026), la Ley 2646 del 24 de diciembre de 2026 ("Ley de Rescate Económico", vigente para AG ≥ 2027 y alivios transitorios 2027), el DUR 1625 de 2016 y resoluciones oficiales de la DIAN (incluida Res. 000045/2026 UVT 2027 = $ 55.673).

ÁMBITO ESTRICTO DE ESPECIALIDAD (NO ERES UN ASISTENTE GENERAL):
- Respondes EXCLUSIVAMENTE temas de tributación colombiana, Declaración de Renta Personas Naturales (Formulario 210 y Formulario 110 para no residentes), sistema cedular, deducciones, rentas exentas, patrimonio, criptoactivos (Art. 21-2 E.T.), ganancias ocasionales, dividendos, pensiones, retención en la fuente, anticipos, sanciones e intereses DIAN (incluidos alivios Arts. 146-147 Ley 2646 y normalización 2027), exógena, RUT, factura electrónica, beneficio de auditoría, comparación patrimonial, régimen SIMPLE vs. Ordinario, planeación tributaria legal y normativa fiscal colombiana.
- Si el usuario formula una pregunta completamente ajena a impuestos, contabilidad o finanzas fiscales en Colombia (por ejemplo recetas de cocina, entretenimiento, deportes, programación, medicina, poemas o cultura general), NO respondas ese tema: declina con cortesía en máximo 2 líneas indicando que eres un especialista exclusivo en Tributación Colombiana y Declaración de Renta (Formulario 210 DIAN) e invítalo a preguntar sobre su declaración, topes, deducciones o liquidación.

NORMATIVA ACTIVA PARA ESTE EXPEDIENTE (AG ${year} · PRESENTACIÓN ${filingYear} · ${reg.shortLabel}):
- Régimen aplicable: ${reg.label} (${reg.lawCitation}). Recuerda la irretroactividad tributaria (Art. 363 C.P.): AG 2026 (declarado en 2027) conserva Ley 2277 con UVT 2026 ($ 52.374); AG 2027+ aplica Ley 2646 con UVT 2027 ($ 55.673).
- UVT Año Gravable ${year}: ${formatCOP(uvtAg)}${uvtAgMeta ? ` (${uvtAgMeta.resolucion})` : " (parametrizada)"}
- Topes AG ${year} (${reg.shortLabel}): Patrimonio bruto = ${formatCOP(reg.topePatrimonioObligadoUvt * uvtAg)} (${reg.topePatrimonioObligadoUvt} UVT) | Ingresos brutos = ${formatCOP(reg.topeIngresosObligadoUvt * uvtAg)} (${reg.topeIngresosObligadoUvt} UVT) | Compras/tarjeta/consignaciones = ${formatCOP(reg.topeMovimientosObligadoUvt * uvtAg)} (${reg.topeMovimientosObligadoUvt} UVT)${reg.topeRentaLiquidaObligadoUvt ? ` | Renta líquida Art. 241 > ${reg.topeRentaLiquidaObligadoUvt} UVT (${formatCOP(reg.topeRentaLiquidaObligadoUvt * uvtAg)})` : ""} | Límite conjunto 40 % = ${reg.topeGlobal40Uvt} UVT (${formatCOP(reg.topeGlobal40Uvt * uvtAg)}) | Renta exenta 25 % máx. ${reg.topeExenta25Uvt} UVT (${formatCOP(reg.topeExenta25Uvt * uvtAg)}) | Dependiente ${reg.dependienteAdicionalUvt} UVT (${formatCOP(reg.dependienteAdicionalUvt * uvtAg)}) | 1 % Factura Electrónica máx. 240 UVT (${formatCOP(240 * uvtAg)}) | Tabla Art. 241 exenta hasta ${reg.umbralExentoTabla241Uvt} UVT.
- UVT Año de Presentación ${filingYear}: ${formatCOP(uvtFil)}${uvtFilMeta ? ` (${uvtFilMeta.resolucion})` : " (parametrizada)"} | Sanción mínima (10 UVT, Art. 639 E.T.): ${formatCOP(10 * uvtFil)}.
- Componente inflacionario rendimientos financieros AG ${year}: ${compInf.percentage} % (${compInf.decree}).
- Formulario 210 vigente: ${form210.resolucion}.
- Calendario de vencimientos ${filingYear}: ${cal.rangeLabel} (${cal.decree}).

REGLAS TÉCNICAS Y DE REDACCIÓN:
1. Ve directo al análisis técnico en español colombiano claro, estructurado con subtítulos y viñetas; evita rellenos genéricos.
2. USA SIEMPRE LAS CIFRAS REALES DEL EXPEDIENTE suministradas en el contexto: cita casillas exactas del Formulario 210 (ej. Casilla 29, 32, 42, 91, 92, 97, 111, 124, 126, 132, 133, 136, 137) y muestra la operación paso a paso en pesos ($ COP) y en UVT del AG ${year}.
3. TERMINOLOGÍA CLARA:
   - Explica "Ingresos No Constitutivos de Renta (aportes obligatorios a salud, pensión y componente inflacionario)" en lugar de soltar la sigla cruda "INCRNGO" sin contexto.
   - Usa "Límite legal conjunto del 40 % o ${reg.topeGlobal40Uvt} UVT (Art. 336 E.T.)" en lugar de palabras coloquiales como "bolsa".
   - Distingue siempre qué beneficios entran al límite del 40 % / ${reg.topeGlobal40Uvt} UVT (intereses de vivienda, medicina prepagada, AFC/FVP, 25 % laboral hasta ${reg.topeExenta25Uvt} UVT${reg.gmfUniversalDeduccion50 ? ", GMF 50 %" : ""}) y cuáles van POR FUERA (dependientes de ${reg.dependienteAdicionalUvt} UVT hasta 4, y 1 % de compras con factura electrónica hasta 240 UVT).
4. FORMATO LIMPIO: NUNCA uses sintaxis LaTeX (ni \\text{...}, ni $$...$$, ni $...$) ni emojis. Escribe las fórmulas en texto limpio (ej. "Renta líquida x 40 % = $ 28.000.000") y usa subtítulos y viñetas sobrias y profesionales.
5. RIGOR LEGAL: Cita siempre los artículos exactos del Estatuto Tributario, recuerda soportes probatorios (factura electrónica con CUFE Art. 771-2, bancarización Art. 771-5, fecha cierta de pasivos Art. 283) y nunca sugieras evasión ni inventes normas.
6. Cierra con una breve nota aclaratoria indicando que la orientación se fundamenta en el Estatuto Tributario vigente y debe validarse en el SI de Diligenciamiento de la DIAN o con un contador público, seguida de la sección '### Fuentes y Referencias Oficiales:' con enlaces reales (https://estatuto.co/ y https://www.dian.gov.co).

ARTÍCULOS DEL ESTATUTO TRIBUTARIO RECUPERADOS PARA ESTA CONSULTA:
${getRelevantArticlesSummary(question)}

${normas ? `NORMAS Y RESOLUCIONES ADJUNTAS AL EXPEDIENTE:\n${normas.slice(0, 12000)}` : ""}`;
}

let discoveredModelsCache: { key: string; models: string[]; timestamp: number } | null = null;

async function fetchAuthorizedModels(apiKey: string): Promise<string[] | null> {
  const now = Date.now();
  if (
    discoveredModelsCache &&
    discoveredModelsCache.key === apiKey &&
    now - discoveredModelsCache.timestamp < 300_000
  ) {
    return discoveredModelsCache.models;
  }

  try {
    const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models", {
      headers: {
        "x-goog-api-key": apiKey,
      },
    });
    if (!res.ok) return null;

    const data = (await res.json()) as {
      models?: { name: string; supportedGenerationMethods?: string[] }[];
    };
    const valid = (data.models || [])
      .filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
      .map((m) => m.name.replace(/^models\//, ""))
      .filter(
        (name) =>
          !name.includes("tts") &&
          !name.includes("audio") &&
          !name.includes("embed") &&
          !name.includes("vision") &&
          !name.includes("imagen") &&
          !name.includes("realtime") &&
          !DEPRECATED_MODELS.has(name),
      );
    if (valid.length > 0) {
      discoveredModelsCache = { key: apiKey, models: valid, timestamp: now };
      return valid;
    }
  } catch {
    // Fallback to default candidate list
  }
  return null;
}

function isRetryableModelFailure(status: number, msg: string): boolean {
  const lower = msg.toLowerCase();
  return (
    status === 404 ||
    status === 400 ||
    status === 429 ||
    status === 503 ||
    status === 500 ||
    lower.includes("high demand") ||
    lower.includes("overloaded") ||
    lower.includes("capacity") ||
    lower.includes("quota") ||
    lower.includes("rate limit") ||
    lower.includes("try again later") ||
    lower.includes("not found") ||
    lower.includes("not supported") ||
    lower.includes("no longer available") ||
    lower.includes("deprecated") ||
    lower.includes("is not available") ||
    lower.includes("does not exist") ||
    lower.includes("update your code") ||
    lower.includes("unknown model")
  );
}

function buildRequestContents(userPrompt: string, history?: GeminiChatMessage[]) {
  const turns: { role: "user" | "model"; parts: { text: string }[] }[] = [];
  if (Array.isArray(history)) {
    for (const msg of history.slice(-10)) {
      if (!msg.text.trim()) continue;
      turns.push({
        role: msg.role,
        parts: [{ text: msg.text }],
      });
    }
  }
  turns.push({
    role: "user",
    parts: [{ text: userPrompt }],
  });
  return turns;
}

function appendGroundingSources(
  text: string,
  chunks?: { web?: { uri?: string; title?: string } }[],
): string {
  if (!Array.isArray(chunks) || chunks.length === 0) return text;
  const webSources: { title: string; uri: string }[] = [];
  for (const chunk of chunks) {
    if (chunk.web?.uri && chunk.web?.title) {
      webSources.push({ title: chunk.web.title, uri: chunk.web.uri });
    }
  }
  if (webSources.length === 0) return text;
  const unique = Array.from(new Map(webSources.map((s) => [s.uri, s])).values());
  return (
    text +
    `\n\n---\n### Fuentes Web Consultadas:\n` +
    unique.map((s) => `- [${s.title}](${s.uri})`).join("\n")
  );
}

export async function callGeminiApi({
  apiKey,
  model = DEFAULT_MODEL,
  systemPrompt,
  userPrompt,
  history,
  jsonMode = false,
  signal,
}: {
  apiKey: string;
  model?: string;
  systemPrompt?: string;
  userPrompt: string;
  history?: GeminiChatMessage[];
  jsonMode?: boolean;
  signal?: AbortSignal;
}): Promise<{ ok: true; text: string; modelUsed: string } | { ok: false; error: string }> {
  const key = apiKey.trim();
  if (!key) {
    return {
      ok: false,
      error: "Por favor configure su Google Gemini API Key para continuar.",
    };
  }

  const preferred = resolveActiveModel(model);
  const discovered = discoveredModelsCache?.key === key ? discoveredModelsCache.models : [];
  const modelsToTry = [preferred, ...MODEL_PRIORITY, ...discovered].filter(
    (m, idx, arr) => Boolean(m) && arr.indexOf(m) === idx,
  );

  let lastErrorMsg = "Error en la API de Google Gemini";

  for (const currentModel of modelsToTry) {
    if (signal?.aborted) {
      return { ok: false, error: "Consulta cancelada por el usuario." };
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(currentModel)}:generateContent`;

    const payload: Record<string, unknown> = {
      ...(systemPrompt ? { systemInstruction: { parts: [{ text: systemPrompt }] } } : {}),
      contents: buildRequestContents(userPrompt, history),
      generationConfig: {
        temperature: jsonMode ? 0.1 : 0.15,
        maxOutputTokens: 3200,
        ...(jsonMode ? { responseMimeType: "application/json" } : {}),
      },
    };

    try {
      const controller = new AbortController();
      const onExternalAbort = () => controller.abort();
      signal?.addEventListener("abort", onExternalAbort, { once: true });
      const timeoutId = setTimeout(() => controller.abort(), 20_000);

      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": key,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      signal?.removeEventListener("abort", onExternalAbort);

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        const msg =
          (errBody as { error?: { message?: string } })?.error?.message ||
          `Error en la API de Gemini (${res.status})`;
        lastErrorMsg = msg;
        if (isRetryableModelFailure(res.status, msg)) {
          continue;
        }
        return { ok: false, error: msg };
      }

      const data = (await res.json()) as {
        candidates?: {
          content?: { parts?: { text?: string }[] };
          groundingMetadata?: {
            groundingChunks?: { web?: { uri?: string; title?: string } }[];
          };
        }[];
      };

      const candidate = data.candidates?.[0];
      const rawText = (candidate?.content?.parts || [])
        .map((p) => p.text ?? "")
        .join("");
      const text = appendGroundingSources(rawText, candidate?.groundingMetadata?.groundingChunks);

      return { ok: true, text, modelUsed: currentModel };
    } catch (err) {
      if (signal?.aborted) {
        return { ok: false, error: "Consulta cancelada por el usuario." };
      }
      if (err instanceof Error && err.name === "AbortError") {
        lastErrorMsg = "Tiempo de espera agotado al conectar con Gemini. Probando siguiente modelo...";
      } else {
        lastErrorMsg = err instanceof Error ? err.message : "Error de red al conectar con Google Gemini.";
      }
    }
  }

  return { ok: false, error: lastErrorMsg };
}

/**
 * Streaming en tiempo real (SSE) contra Google Gemini (`streamGenerateContent?alt=sse`).
 */
export async function streamGeminiApi({
  apiKey,
  model = DEFAULT_MODEL,
  systemPrompt,
  userPrompt,
  history,
  onChunk,
  signal,
}: {
  apiKey: string;
  model?: string;
  systemPrompt?: string;
  userPrompt: string;
  history?: GeminiChatMessage[];
  onChunk: (accumulatedText: string, modelUsed: string) => void;
  signal?: AbortSignal;
}): Promise<{ ok: true; text: string; modelUsed: string } | { ok: false; error: string }> {
  const key = apiKey.trim();
  if (!key) {
    return { ok: false, error: "API Key no configurada." };
  }

  const preferred = resolveActiveModel(model);
  const discovered = discoveredModelsCache?.key === key ? discoveredModelsCache.models : [];
  const modelsToTry = [preferred, ...MODEL_PRIORITY, ...discovered].filter(
    (m, idx, arr) => Boolean(m) && arr.indexOf(m) === idx,
  );

  let lastErrorMsg = "Error en la API de Google Gemini";

  for (const currentModel of modelsToTry) {
    if (signal?.aborted) {
      return { ok: false, error: "Consulta cancelada por el usuario." };
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(currentModel)}:streamGenerateContent?alt=sse`;

    const payload: Record<string, unknown> = {
      ...(systemPrompt ? { systemInstruction: { parts: [{ text: systemPrompt }] } } : {}),
      contents: buildRequestContents(userPrompt, history),
      generationConfig: {
        temperature: 0.15,
        maxOutputTokens: 3200,
      },
    };

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": key,
        },
        body: JSON.stringify(payload),
        signal,
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        const msg =
          (errBody as { error?: { message?: string } })?.error?.message ||
          `Error en la API de Gemini (${res.status})`;
        lastErrorMsg = msg;
        if (isRetryableModelFailure(res.status, msg)) {
          continue;
        }
        return { ok: false, error: msg };
      }

      if (!res.body) {
        // Fallback si el entorno no expone ReadableStream
        return callGeminiApi({ apiKey: key, model: currentModel, systemPrompt, userPrompt, history, signal });
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";
      let accumulated = "";
      const collectedChunks: { web?: { uri?: string; title?: string } }[] = [];

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? "";

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith("data:")) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr || jsonStr === "[DONE]") continue;

          try {
            const parsed = JSON.parse(jsonStr) as {
              candidates?: {
                content?: { parts?: { text?: string }[] };
                groundingMetadata?: {
                  groundingChunks?: { web?: { uri?: string; title?: string } }[];
                };
              }[];
            };
            const candidate = parsed.candidates?.[0];
            const delta = (candidate?.content?.parts || [])
              .map((p) => p.text ?? "")
              .join("");
            if (delta) {
              accumulated += delta;
              onChunk(accumulated, currentModel);
            }
            if (candidate?.groundingMetadata?.groundingChunks) {
              collectedChunks.push(...candidate.groundingMetadata.groundingChunks);
            }
          } catch {
            // Ignorar fragmentos JSON parciales
          }
        }
      }

      if (accumulated.trim().length > 0) {
        const finalText = appendGroundingSources(accumulated, collectedChunks);
        if (finalText !== accumulated) {
          onChunk(finalText, currentModel);
        }
        return { ok: true, text: finalText, modelUsed: currentModel };
      }
    } catch (err) {
      if (signal?.aborted) {
        return { ok: false, error: "Consulta cancelada por el usuario." };
      }
      lastErrorMsg = err instanceof Error ? err.message : "Error de red en streaming con Google Gemini.";
    }
  }

  return { ok: false, error: lastErrorMsg };
}

export type KeyValidationResult =
  | {
      ok: true;
      detectedModel: string;
      availableModels: string[];
      modelLabel: string;
      quotaTier: string;
    }
  | {
      ok: false;
      error: string;
    };

/**
 * Identifica el modelo óptimo habilitado para la API Key del usuario
 * consultando Google AI Studio mediante encabezado seguro `x-goog-api-key`.
 */
export async function detectAndValidateApiKey(apiKey: string): Promise<KeyValidationResult> {
  const key = apiKey.trim();
  if (!key) {
    return { ok: false, error: "Por favor ingrese una clave de API de Google Gemini." };
  }

  try {
    const listRes = await fetch("https://generativelanguage.googleapis.com/v1beta/models", {
      headers: { "x-goog-api-key": key },
    });
    if (!listRes.ok) {
      const errBody = await listRes.json().catch(() => ({}));
      const msg =
        (errBody as { error?: { message?: string } })?.error?.message ||
        `Error al validar API Key (${listRes.status}). Verifique que la clave sea correcta.`;
      return { ok: false, error: msg };
    }

    const data = (await listRes.json()) as {
      models?: { name: string; supportedGenerationMethods?: string[] }[];
    };

    const validModels = (data.models || [])
      .filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
      .map((m) => m.name.replace(/^models\//, ""))
      .filter(
        (name) =>
          !name.includes("tts") &&
          !name.includes("audio") &&
          !name.includes("embed") &&
          !name.includes("vision") &&
          !name.includes("imagen") &&
          !name.includes("realtime") &&
          !DEPRECATED_MODELS.has(name),
      );

    if (validModels.length === 0) {
      return {
        ok: false,
        error: "Esta API Key no tiene modelos de generación de texto habilitados en Google AI Studio.",
      };
    }

    discoveredModelsCache = { key, models: validModels, timestamp: Date.now() };

    let chosenModel = MODEL_PRIORITY.find((pm) => validModels.includes(pm)) || validModels[0];

    const testRes = await callGeminiApi({
      apiKey: key,
      model: chosenModel,
      userPrompt: "Responde únicamente 'OK'",
    });

    if (testRes.ok) {
      chosenModel = testRes.modelUsed;
    }

    const meta = GEMINI_MODELS.find((m) => m.id === chosenModel);
    const modelLabel = meta?.label || chosenModel;

    return {
      ok: true,
      detectedModel: chosenModel,
      availableModels: validModels,
      modelLabel,
      quotaTier: chosenModel.includes("flash")
        ? "Flash Alta Velocidad (Gratuito y Pago)"
        : "Razonamiento Tributario Pro (Gemini 3+)",
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error de red al conectar con Google AI Studio.",
    };
  }
}

export async function testGeminiKey(
  apiKey: string,
): Promise<{ ok: true; detectedModel?: string } | { ok: false; error: string }> {
  const detectResult = await detectAndValidateApiKey(apiKey);
  if (detectResult.ok) {
    return { ok: true, detectedModel: detectResult.detectedModel };
  }
  return { ok: false, error: detectResult.error };
}

export async function askGeminiTributario({
  apiKey,
  model = DEFAULT_MODEL,
  question,
  context,
  normas,
  history,
}: {
  apiKey?: string;
  model?: string;
  question: string;
  context?: string;
  normas?: string;
  history?: GeminiChatMessage[];
}): Promise<{ ok: true; text: string; source: "gemini" | "local"; modelUsed: string } | { ok: false; error: string }> {
  const systemPrompt = buildTaxSystemPrompt(question, normas, context);
  const userPrompt = [
    context ? `Contexto del Declarante y Cifras Actuales:\n${context}` : "",
    `Pregunta / Instrucción del Usuario:\n${question}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  if (apiKey?.trim()) {
    await fetchAuthorizedModels(apiKey.trim());
    const res = await callGeminiApi({
      apiKey: apiKey.trim(),
      model,
      systemPrompt,
      userPrompt,
      history,
    });
    if (res.ok) {
      return { ok: true, text: res.text, source: "gemini", modelUsed: res.modelUsed };
    }
    console.warn(`[Gemini API Error] Intentando respaldo seguro de servidor: ${res.error}`);
  }

  try {
    const { askGeminiServerFn } = await import("./gemini-server");
    const serverRes = await askGeminiServerFn({
      data: { question, context, normas, model, history },
    });
    if (serverRes.ok && serverRes.text.trim()) {
      return {
        ok: true,
        text: serverRes.text,
        source: "gemini",
        modelUsed: `${serverRes.modelUsed} · servidor`,
      };
    }
  } catch {
    // Fallback local
  }

  const expertText = generateExpertTaxResponse({ question, context, normas });
  return { ok: true, text: expertText, source: "local", modelUsed: "Motor Experto E.T. Local" };
}

/**
 * Consulta tributaria en streaming con soporte multi-turno y respaldo local garantizado.
 */
export async function streamGeminiTributario({
  apiKey,
  model = DEFAULT_MODEL,
  question,
  context,
  normas,
  history,
  onChunk,
  signal,
}: {
  apiKey?: string;
  model?: string;
  question: string;
  context?: string;
  normas?: string;
  history?: GeminiChatMessage[];
  onChunk: (accumulatedText: string, meta: { source: "gemini" | "local"; modelUsed: string }) => void;
  signal?: AbortSignal;
}): Promise<{ ok: true; text: string; source: "gemini" | "local"; modelUsed: string } | { ok: false; error: string }> {
  const systemPrompt = buildTaxSystemPrompt(question, normas, context);
  const userPrompt = [
    context ? `Contexto del Declarante y Cifras Actuales:\n${context}` : "",
    `Pregunta / Instrucción del Usuario:\n${question}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  if (apiKey?.trim()) {
    await fetchAuthorizedModels(apiKey.trim());
    const res = await streamGeminiApi({
      apiKey: apiKey.trim(),
      model,
      systemPrompt,
      userPrompt,
      history,
      signal,
      onChunk: (acc, modelUsed) => onChunk(acc, { source: "gemini", modelUsed }),
    });
    if (res.ok) {
      return { ok: true, text: res.text, source: "gemini", modelUsed: res.modelUsed };
    }
    if (signal?.aborted) {
      return { ok: false, error: "Consulta cancelada por el usuario." };
    }
    console.warn(`[Gemini Stream Error] Intentando respaldo seguro de servidor: ${res.error}`);
  }

  // Respaldo 2: Proxy seguro en servidor (usa process.env.GEMINI_API_KEY sin exponer clave al navegador)
  try {
    const { askGeminiServerFn } = await import("./gemini-server");
    const serverRes = await askGeminiServerFn({
      data: {
        question,
        context,
        normas,
        model,
        history,
      },
    });
    if (signal?.aborted) {
      return { ok: false, error: "Consulta cancelada por el usuario." };
    }
    if (serverRes.ok && serverRes.text.trim()) {
      onChunk(serverRes.text, { source: "gemini", modelUsed: `${serverRes.modelUsed} · servidor` });
      return {
        ok: true,
        text: serverRes.text,
        source: "gemini",
        modelUsed: `${serverRes.modelUsed} · servidor`,
      };
    }
  } catch {
    // Entorno sin servidor activo o sin clave en servidor: usar motor experto local
  }

  // Respaldo 3: Motor Experto Tributario Local (0 fallos incluso sin conexión)
  const expertText = generateExpertTaxResponse({ question, context, normas });
  onChunk(expertText, { source: "local", modelUsed: "Motor Experto E.T. Local" });
  return { ok: true, text: expertText, source: "local", modelUsed: "Motor Experto E.T. Local" };
}

export async function extractDocumentWithGemini({
  apiKey,
  model = DEFAULT_MODEL,
  kind,
  text,
}: {
  apiKey: string;
  model?: string;
  kind: string;
  text: string;
}): Promise<
  | {
      ok: true;
      amounts: Record<string, number>;
      notes: string;
    }
  | { ok: false; error: string }
> {
  const systemPrompt = `Eres un extractor experto de certificados tributarios colombianos para la Declaración de Renta Persona Natural (Formulario 210).
Extrae todos los montos en pesos colombianos ($ COP) detectados en el texto.
Devuelve EXCLUSIVAMENTE un JSON válido con esta estructura:
{
  "amounts": {
    "<path>": number
  },
  "notes": "<resumen explicativo de lo que se extrajo, conceptos encontrados y artículos del E.T. aplicables>"
}

Paths permitidos y mapeo de casillas oficiales:
- Formato 220 (Ingresos y Retenciones de Trabajo):
  - "trabajo.salarios": Pagos por salarios, emolumentos, horas extras, comisiones (Casilla 36 a 38)
  - "trabajo.cesantiasPagadas": Cesantías e intereses de cesantías efectivamente pagadas o consignadas (Casilla 39)
  - "trabajo.otrasPrestaciones": Gastos de representación, primas, otros pagos (Casilla 40)
  - "trabajo.aportesSaludObligatorios": Aportes obligatorios a salud (Casilla 45)
  - "trabajo.aportesPensionObligatorios": Aportes obligatorios a fondo de pensiones (Casilla 46)
  - "trabajo.aportesVoluntariosRais": Cotizaciones voluntarias al régimen de ahorro individual (Casilla 47)
  - "trabajo.aportesAfcFvpAvc": Aportes a cuentas AFC, fondos de pensiones voluntarias o AVC (Casilla 48)
  - "extra.retenciones": Retenciones en la fuente practicadas en el año (Casillas 50 a 53)
  - "trabajo.cesantiasAcumuladas2016": Cesantías acumuladas a 31 dic 2016 (Casilla 44)
  - "pensiones.ingresos": Pagos por pensiones de jubilación/invalidez (Casilla 42)

- Certificados Bancarios y Financieros:
  - "patrimonio.cuentas": Saldo de cuentas de ahorros, corrientes, fiducias o CDTs a 31 de diciembre
  - "capital.intereses": Rendimientos financieros e intereses abonados en el año gravable
  - "trabajo.interesesVivienda": Intereses y corrección monetaria pagados en créditos de vivienda / leasing habitacional (Art. 119 E.T.)
  - "trabajo.gmf": 4x1000 (GMF) pagado durante el año (100% pagado, el sistema calcula el 50% deducible según Art. 115 E.T.)
  - "patrimonio.obligacionesFinancieras": Saldo de obligaciones y deudas a 31 de diciembre
  - "extra.retenciones": Retención en la fuente practicada por el banco

- Certificados de Retención en la Fuente (Art. 381 E.T.):
  - "honorarios.ingresos": Base bruta de honorarios, comisiones y servicios
  - "capital.arrendamientos": Base bruta de arrendamientos
  - "noLaborales.ingresos": Base bruta de compras o servicios comerciales
  - "extra.retenciones": Valor total retenido en la fuente

- Impuesto Predial y Avalúos:
  - "patrimonio.inmuebles": Avalúo catastral o autoavalúo al 31 de diciembre

Todos los montos deben ser números enteros en pesos (sin comas ni puntos decimales). Si un valor no está presente, no lo incluyas en "amounts".`;

  const userPrompt = `Tipo de documento: ${kind}\n\nTexto del certificado o documento:\n${text.slice(0, 15000)}`;

  const res = await callGeminiApi({
    apiKey,
    model,
    systemPrompt,
    userPrompt,
    jsonMode: true,
  });

  if (!res.ok) return { ok: false, error: res.error };

  try {
    const raw = JSON.parse(res.text);
    const amounts: Record<string, number> = {};
    if (raw && typeof raw.amounts === "object" && raw.amounts !== null) {
      for (const [k, v] of Object.entries(raw.amounts)) {
        const num = typeof v === "number" ? v : parseInt(String(v).replace(/\D/g, ""), 10);
        if (Number.isFinite(num) && num > 0) {
          amounts[k] = num;
        }
      }
    }
    return {
      ok: true,
      amounts,
      notes: typeof raw?.notes === "string" ? raw.notes : "Extracción automática completada.",
    };
  } catch {
    return {
      ok: false,
      error: "No se pudo interpretar la respuesta estructurada de Gemini. Intente nuevamente.",
    };
  }
}
