import { createServerFn } from "@tanstack/react-start";
import {
  buildTaxSystemPrompt,
  callGeminiApi,
  DEFAULT_GEMINI_MODEL,
  extractDocumentWithGemini,
  type GeminiChatMessage,
} from "./gemini";

export const getServerAiStatusFn = createServerFn({ method: "GET" }).handler(async () => {
  const configured = Boolean(process.env.GEMINI_API_KEY?.trim());
  return {
    configured,
    defaultModel: DEFAULT_GEMINI_MODEL,
  };
});

export const askGeminiServerFn = createServerFn({ method: "POST" })
  .validator(
    (input: {
      question: string;
      context?: string;
      normas?: string;
      model?: string;
      history?: GeminiChatMessage[];
    }) => input,
  )
  .handler(async ({ data }) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return {
        ok: false as const,
        error: "No hay GEMINI_API_KEY configurada en el servidor.",
      };
    }

    const systemPrompt = buildTaxSystemPrompt(data.question, data.normas, data.context);
    const userPrompt = [
      data.context ? `Contexto del Declarante y Cifras Actuales:\n${data.context}` : "",
      `Pregunta / Instrucción del Usuario:\n${data.question}`,
    ]
      .filter(Boolean)
      .join("\n\n");

    const res = await callGeminiApi({
      apiKey,
      model: data.model || DEFAULT_GEMINI_MODEL,
      systemPrompt,
      userPrompt,
      history: data.history,
    });

    if (!res.ok) {
      return { ok: false as const, error: res.error };
    }
    return { ok: true as const, text: res.text, modelUsed: res.modelUsed };
  });

export const extractDocumentServerFn = createServerFn({ method: "POST" })
  .validator((input: { kind: string; text: string; model?: string }) => input)
  .handler(async ({ data }) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return {
        ok: false as const,
        error: "No hay GEMINI_API_KEY configurada en el servidor.",
      };
    }
    return extractDocumentWithGemini({
      apiKey,
      model: data.model || DEFAULT_GEMINI_MODEL,
      kind: data.kind,
      text: data.text,
    });
  });
