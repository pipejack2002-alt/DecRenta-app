import { createServerFn } from "@tanstack/react-start";
import { BUNDLED_DIAN_REGISTRY, type DianRegistry } from "./dian-registry";
import type { DianSyncLogEntry } from "./dian-bot-engine";

export interface SyncDianServerInput {
  gravableYear?: number;
  geminiApiKey?: string;
}

export interface SyncDianServerOutput {
  ok: boolean;
  checkedAt: string;
  changed: boolean;
  changes: string[];
  logs: DianSyncLogEntry[];
  patch: Partial<DianRegistry>;
  error?: string;
}

/**
 * Server Function de sincronización en vivo con la DIAN (evita bloqueos CORS del navegador).
 * Importa el motor del bot dinámicamente solo en servidor para no incluir módulos Node en el bundle cliente.
 */
export const syncDianNormativaServerFn = createServerFn({ method: "POST" })
  .validator((input: SyncDianServerInput | undefined) => input ?? {})
  .handler(async ({ data }): Promise<SyncDianServerOutput> => {
    try {
      const { runDianSync } = await import("./dian-bot-engine");
      const nowYear = new Date().getFullYear();
      const targetSet = new Set<number>([nowYear - 1, nowYear, nowYear + 1, nowYear + 2]);
      if (data.gravableYear && data.gravableYear >= 2024 && data.gravableYear <= 2099) {
        targetSet.add(data.gravableYear);
        targetSet.add(data.gravableYear + 1);
      }

      const apiKey = data.geminiApiKey?.trim() || process.env.GEMINI_API_KEY || undefined;

      const result = await runDianSync({
        registry: BUNDLED_DIAN_REGISTRY,
        targetYears: Array.from(targetSet).sort((a, b) => a - b),
        geminiApiKey: apiKey,
        timeoutMs: 9_000,
      });

      return {
        ok: result.ok,
        checkedAt: result.checkedAt,
        changed: result.changed,
        changes: result.changes,
        logs: result.logs,
        patch: result.patch,
      };
    } catch (err) {
      return {
        ok: false,
        checkedAt: new Date().toISOString(),
        changed: false,
        changes: [],
        logs: [],
        patch: {},
        error:
          err instanceof Error
            ? err.message
            : "No se pudo completar la consulta en vivo con la DIAN.",
      };
    }
  });
