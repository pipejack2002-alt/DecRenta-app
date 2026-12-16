import { ARTICLES } from "@/lib/legal/articles";
import { getCalendarInfo } from "@/lib/tax/calendar";
import { getComponenteInflacionario } from "@/lib/tax/componente-inflacionario";
import { getDefaultTaxYear, getFormulario210Meta } from "@/lib/tax/dian-registry";
import { formatCOP } from "@/lib/tax/format";
import { uvtEntry, uvtValue } from "@/lib/tax/uvt";
import { generateExpertTaxResponse } from "./tax-expert-engine";

export const GEMINI_MODELS = [
  {
    id: "gemini-3.8-flash",
    label: "Gemini 3.8 Flash (Recomendado)",
    desc: "Alta velocidad y máxima precisión para análisis tributario del Formulario 210",
    badge: "Recomendado",
  },
  {
    id: "gemini-3.5-flash-lite",
    label: "Gemini 3.5 Flash-Lite",
    desc: "Ultra rápido y eficiente en cuota para consultas frecuentes",
    badge: "Flash-Lite",
  },
  {
    id: "gemini-4-carbon",
    label: "Gemini 4 Carbon",
    desc: "Razonamiento profundo para casos complejos, planeación y auditoría DIAN",
    badge: "Gemini 4",
  },
  {
    id: "gemini-4-neon",
    label: "Gemini 4 Neon",
    desc: "Máxima capacidad analítica multicedular y revisión documental avanzada",
    badge: "Gemini 4 Pro",
  },
] as const;

export type GeminiModelId = (typeof GEMINI_MODELS)[number]["id"];

export interface GeminiChatMessage {
  role: "user" | "model";
  text: string;
}

const DEFAULT_MODEL: GeminiModelId = "gemini-3.8-flash";

const MODEL_PRIORITY: string[] = [
  "gemini-3.8-flash",
  "gemini-3.5-flash-lite",
  "gemini-4-carbon",
  "gemini-4-neon",
  "gemini-4-hydrogen",
  "gemini-2.5-flash",
  "gemini-2.5-pro",
];

const DEPRECATED_MODELS = new Set([
  "gemini-pro",
  "gemini-1.5-flash",
  "gemini-1.5-flash-latest",
  "gemini-1.5-pro",
  "gemini-1.5-pro-latest",
  "gemini-2.0-flash",
]);

export function resolveActiveModel(model?: string): string {
  const clean = (model || "").trim().replace(/-latest$/, "");
  if (!clean || DEPRECATED_MODELS.has(clean)) return DEFAULT_MODEL;
  return clean;
}

function getRelevantArticlesSummary(question: string): string {
  const q = question.toLowerCase();
  const tokens = q.split(/\s+/).filter((t) => t.length > 3);

  const scored = ARTICLES.map((a) => {
    let score = 0;
    const full = `${a.citation} ${a.title} ${a.tags.join(" ")} ${a.summary}`.toLowerCase();
    for (const t of tokens) {
      if (full.includes(t)) score += 3;
    }
    if (q.includes("25%") || q.includes("exenta") || q.includes("honorarios") || q.includes("costos")) {
      if (a.id === "et-206" || a.id === "et-336" || a.id === "et-103") score += 15;
    }
    if (q.includes("uvt") || q.includes("tope") || q.includes("1340") || q.includes("40%")) {
      if (a.id === "et-336" || a.id === "et-868") score += 15;
    }
    if (q.includes("dependiente") || q.includes("vivienda") || q.includes("salud") || q.includes("pension")) {
      if (a.id === "et-387" || a.id === "et-119" || a.id === "et-55" || a.id === "et-56") score += 15;
    }
    if (q.includes("ganancia") || q.includes("ocasional") || q.includes("loter") || q.includes("herencia")) {
      if (a.id === "et-300" || a.id === "et-307") score += 15;
    }
    return { a, score };
  });

  const top = scored
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);

  if (top.length === 0) {
    return [
      "[Art. 206 Num 10 E.T.] Renta exenta laboral del 25 % (máximo 790 UVT anuales). Para independientes/honorarios aplica si no imputan costos y deducciones.",
      "[Art. 336 E.T.] Límite legal conjunto de rentas exentas y deducciones: 40 % de la renta líquida cedular o máximo 1.340 UVT.",
      "[Art. 241 E.T.] Tabla progresiva de tarifas del impuesto de renta (0 %, 19 %, 28 %, 33 %, 35 %, 37 %, 39 %).",
      "[Art. 103 / 336 E.T.] Cédula general: Rentas de trabajo, de capital y no laborales.",
    ].join("\n");
  }

  return top
    .map(
      (x) =>
        `[${x.a.citation}] ${x.a.title}: ${x.a.summary} (Norma: ${x.a.text.slice(0, 320)}...)`,
    )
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

function buildTaxSystemPrompt(question: string, normas?: string, context?: string): string {
  const year = detectYearFromContext(context);
  const filingYear = year + 1;
  const uvtAg = uvtValue(year);
  const uvtAgMeta = uvtEntry(year);
  const uvtFil = uvtValue(filingYear);
  const uvtFilMeta = uvtEntry(filingYear);
  const compInf = getComponenteInflacionario(year);
  const form210 = getFormulario210Meta(year);
  const cal = getCalendarInfo(filingYear);

  return `Eres el Asistente Experto en Tributación Colombiana y Formulario 210 (Personas Naturales, plataforma multianual).
Tu labor es orientar al usuario con base estricta en el Estatuto Tributario (E.T.), la Ley 2277 de 2022, decretos reglamentarios (DUR 1625 de 2016) y resoluciones vigentes de la DIAN para el año gravable consultado.

NORMATIVA ACTIVA PARA ESTE EXPEDIENTE (AG ${year} · PRESENTACIÓN ${filingYear}):
- UVT Año Gravable ${year}: ${formatCOP(uvtAg)}${uvtAgMeta ? ` (${uvtAgMeta.resolucion})` : " (proyectada/parametrizada)"}
- UVT Año de Presentación ${filingYear}: ${formatCOP(uvtFil)}${uvtFilMeta ? ` (${uvtFilMeta.resolucion})` : " (parametrizada)"}
- Componente inflacionario rendimientos financieros AG ${year}: ${compInf.percentage} % (${compInf.decree})
- Formulario 210 vigente: ${form210.resolucion}
- Calendario de vencimientos ${filingYear}: ${cal.rangeLabel} (${cal.decree})

REGLAS DE RESPUESTA (LENGUAJE PROFESIONAL Y 100% COLOMBIANO):
1. Responde en español formal, claro, pedagógico, directo y bien estructurado.
2. TERMINOLOGÍA CLARA Y NATURAL EN COLOMBIA:
   - NUNCA uses la sigla técnica "INCRNGO" de forma aislada o cruda. Escribe siempre la expresión completa y clara: "Ingresos No Constitutivos de Renta (como aportes obligatorios a Salud y Pensión)".
   - NUNCA uses términos coloquiales como "bolsa" o "meter en la bolsa". Emplea la terminología oficial: "Límite legal conjunto del 40 % o 1.340 UVT (Art. 336 E.T.)" o "Tope global unificado".
   - Explica los conceptos en términos claros (aportes de nómina o PILA, dependientes a cargo, intereses de vivienda, medicina prepagada, ahorro en AFC, 1 % de compras con factura electrónica, retenciones practicadas).
3. FORMATO LIMPIO: NUNCA uses sintaxis LaTeX como \\text{...}, $$...$$ o $...$. Usa texto natural legible para fórmulas.
4. CITA SIEMPRE los artículos aplicables del Estatuto Tributario (ej: Art. 103, Art. 206, Art. 336, Art. 241, Art. 115, Art. 119).
5. Si el usuario pregunta por cifras o depuración, explica la fórmula paso a paso con las cifras reales del contexto.
6. No des consejos ilegales ni inventes normas. Recuerda requisitos de factura electrónica y bancarización (Arts. 771-2 y 771-5 E.T.).
7. Concluye siempre aclarando que la orientación se basa en el Estatuto Tributario y no sustituye la asesoría formal de un contador público ni el SI de Diligenciamiento DIAN.
8. FUENTES OFICIALES: Al final de cada respuesta, incluye la sección '### 📚 Fuentes y Referencias Oficiales:' con viñetas y enlaces oficiales (Estatuto Tributario https://estatuto.co/, Portal DIAN https://www.dian.gov.co).

Normas y Artículos Aplicables del Estatuto Tributario:
${getRelevantArticlesSummary(question)}

${normas ? `Normas aportadas al expediente:\n${normas.slice(0, 12000)}` : ""}`;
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
    `\n\n---\n### 🌐 Fuentes Web Consultadas:\n` +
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
        temperature: jsonMode ? 0.1 : 0.25,
        maxOutputTokens: 2400,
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
        temperature: 0.25,
        maxOutputTokens: 2400,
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
        : "Razonamiento Avanzado (Gemini 4 / Pro)",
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
    console.warn(`[Gemini API Error] Fallback a motor experto tributario: ${res.error}`);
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
    console.warn(`[Gemini Stream Error] Fallback a motor experto local: ${res.error}`);
  }

  // Motor Experto Tributario Local (0 fallos, incluso sin API Key o sin conexión)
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
