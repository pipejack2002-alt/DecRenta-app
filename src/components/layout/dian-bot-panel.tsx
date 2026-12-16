import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Bot,
  CalendarCheck2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  MinusCircle,
  Percent,
  RefreshCw,
  RotateCcw,
  Save,
  Scale,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAppStore, useComputed } from "@/lib/store";
import { getCalendarInfo } from "@/lib/tax/calendar";
import { getComponenteInflacionario } from "@/lib/tax/componente-inflacionario";
import {
  getDianRegistry,
  getFormulario210Meta,
  type DianRegistry,
} from "@/lib/tax/dian-registry";
import { formatCOP, formatNumber, parseMoney } from "@/lib/tax/format";
import { syncDianNormativaServerFn } from "@/lib/tax/dian-sync";
import type { DianSyncLogEntry } from "@/lib/tax/dian-bot-engine";
import { filingYearOf, uvtEntry } from "@/lib/tax/uvt";

export function DianBotPanel({ compact = false }: { compact?: boolean }) {
  const year = useAppStore((s) => s.declaration.year);
  const aiSettings = useAppStore((s) => s.aiSettings);
  const customRegistry = useAppStore((s) => s.customRegistry);
  const applyDianRegistryPatch = useAppStore((s) => s.applyDianRegistryPatch);
  const resetDianRegistryPatch = useAppStore((s) => s.resetDianRegistryPatch);
  const c = useComputed();

  const filingYear = filingYearOf(year);
  const registry = getDianRegistry();
  const uvtAgMeta = uvtEntry(year);
  const compInf = getComponenteInflacionario(year);
  const form210 = getFormulario210Meta(year);
  const calInfo = getCalendarInfo(filingYear);

  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<{
    ok: boolean;
    checkedAt: string;
    changed: boolean;
    changes: string[];
    logs: DianSyncLogEntry[];
    error?: string;
  } | null>(null);
  const [logsOpen, setLogsOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  // Campos de edición manual de normativa del año activo (ej. 2030, 2040)
  const [manualUvt, setManualUvt] = useState(String(c.uvt || ""));
  const [manualUvtRes, setManualUvtRes] = useState(uvtAgMeta?.resolucion ?? "");
  const [manualCompPct, setManualCompPct] = useState(String(compInf.percentage));
  const [manualCompDecree, setManualCompDecree] = useState(compInf.decree);
  const [manualForm210Res, setManualForm210Res] = useState(form210.resolucion);

  useEffect(() => {
    setManualUvt(String(c.uvt || ""));
    setManualUvtRes(uvtAgMeta?.resolucion ?? `Resolución DIAN UVT ${year}`);
    setManualCompPct(String(compInf.percentage));
    setManualCompDecree(compInf.decree);
    setManualForm210Res(form210.resolucion);
  }, [year, c.uvt, uvtAgMeta?.resolucion, compInf.percentage, compInf.decree, form210.resolucion]);

  // Verificación silenciosa automática en segundo plano (máximo 1 vez cada 7 días)
  useEffect(() => {
    if (typeof window === "undefined" || !navigator.onLine) return;
    const STORAGE_KEY = "declarapro_dian_bot_last_auto_check";
    const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
    try {
      const last = Number(localStorage.getItem(STORAGE_KEY) || "0");
      if (Date.now() - last < SEVEN_DAYS_MS) return;
    } catch {
      return;
    }

    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, String(Date.now()));
      } catch {
        // ignorar errores de almacenamiento privado
      }
      void syncDianNormativaServerFn({
        data: {
          gravableYear: year,
          geminiApiKey: aiSettings.geminiApiKey || undefined,
        },
      })
        .then((res) => {
          if (res.ok && res.changed && res.patch && Object.keys(res.patch).length > 0) {
            applyDianRegistryPatch(res.patch);
            setSyncResult(res);
          }
        })
        .catch(() => {
          // Modo offline o sin acceso a DIAN: conservar registro empaquetado sin ruido
        });
    }, 3500);

    return () => window.clearTimeout(timer);
  }, [year, aiSettings.geminiApiKey, applyDianRegistryPatch]);

  async function handleLiveSync() {
    setSyncing(true);
    setSyncResult(null);
    try {
      const res = await syncDianNormativaServerFn({
        data: {
          gravableYear: year,
          geminiApiKey: aiSettings.geminiApiKey || undefined,
        },
      });
      setSyncResult(res);
      setLogsOpen(true);
      if (res.ok && res.patch && Object.keys(res.patch).length > 0) {
        applyDianRegistryPatch(res.patch);
      }
    } catch (err) {
      setSyncResult({
        ok: false,
        checkedAt: new Date().toISOString(),
        changed: false,
        changes: [],
        logs: [],
        error: err instanceof Error ? err.message : "Error de red al invocar el Bot DIAN.",
      });
    } finally {
      setSyncing(false);
    }
  }

  function handleSaveManualNormativa() {
    const parsedUvt = parseMoney(manualUvt);
    const parsedPct = parseFloat(manualCompPct.replace(",", "."));
    const yearKey = String(year);
    const nowIso = new Date().toISOString();

    const yearPatch: NonNullable<DianRegistry["years"][string]> = {};

    if (parsedUvt >= 10_000 && parsedUvt <= 5_000_000) {
      yearPatch.uvt = {
        value: parsedUvt,
        resolucion: manualUvtRes.trim() || `Resolución DIAN UVT ${year}`,
        fuente: "https://www.dian.gov.co",
        provisional: false,
      };
    }

    if (Number.isFinite(parsedPct) && parsedPct >= 0 && parsedPct <= 100) {
      yearPatch.componenteInflacionario = {
        rate: Number((parsedPct / 100).toFixed(4)),
        percentage: Number(parsedPct.toFixed(2)),
        decree: manualCompDecree.trim() || `Decreto Componente Inflacionario AG ${year}`,
        isOfficial: true,
        notes: `${parsedPct.toFixed(2).replace(".", ",")} % registrado manualmente para AG ${year}.`,
      };
    }

    if (manualForm210Res.trim()) {
      yearPatch.formulario210 = {
        resolucion: manualForm210Res.trim(),
        fuente: form210.fuente || "https://www.dian.gov.co",
        templatePath: form210.templatePath || "/templates/formulario-210-template.pdf",
        prescritoPara: `Año gravable ${year} y siguientes`,
      };
    }

    applyDianRegistryPatch({
      lastUpdatedAt: nowIso,
      years: {
        [yearKey]: yearPatch,
      },
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  }

  const lastCheckedFormatted = (() => {
    try {
      return new Intl.DateTimeFormat("es-CO", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(registry.lastCheckedAt));
    } catch {
      return registry.lastCheckedAt.slice(0, 10);
    }
  })();

  return (
    <div className="rounded-xl border border-forest/25 bg-linear-to-br from-forest-mist/40 via-surface to-surface p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-forest text-primary-fg shadow-xs">
            <Bot className="size-4.5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-ink">
                Bot Normativo DIAN · Vigencia AG {year}
              </h3>
              <Badge tone="ok" className="text-[10px]">
                Sync Automático Activo
              </Badge>
              {customRegistry ? (
                <Badge tone="warn" className="text-[10px]">
                  Personalizado localmente
                </Badge>
              ) : null}
            </div>
            <p className="mt-0.5 text-xs text-muted leading-relaxed">
              Arrastra automáticamente la UVT, decreto de componente inflacionario, resolución del Formulario 210 y calendario tributario ({filingYear}) para cualquier año (2025, 2030, 2040+).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            onClick={handleLiveSync}
            disabled={syncing}
            className="gap-1.5 bg-forest text-primary-fg hover:bg-forest-deep text-xs font-semibold h-8"
          >
            <RefreshCw className={`size-3.5 ${syncing ? "animate-spin" : ""}`} />
            {syncing ? "Consultando DIAN..." : "Ejecutar Bot DIAN ahora"}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setEditorOpen((v) => !v)}
            className="gap-1.5 text-xs h-8"
          >
            <SlidersHorizontal className="size-3.5" />
            {editorOpen ? "Ocultar editor" : `Parametrizar AG ${year}`}
          </Button>
        </div>
      </div>

      {/* Tarjetas de las 4 fuentes normativas resueltas para el año activo */}
      {!compact && (
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          <div className="rounded-xl border border-line bg-surface p-3 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-semibold text-muted">
              <span className="flex items-center gap-1">
                <Scale className="size-3 text-forest" /> UVT {year}
              </span>
              <span className="font-mono font-bold text-forest">{formatCOP(c.uvt)}</span>
            </div>
            <p className="text-[11px] text-ink-soft line-clamp-2" title={uvtAgMeta?.resolucion}>
              {uvtAgMeta?.resolucion ?? `Sin resolución registrada para ${year} (editable manualmente)`}
            </p>
          </div>

          <div className="rounded-xl border border-line bg-surface p-3 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-semibold text-muted">
              <span className="flex items-center gap-1">
                <Percent className="size-3 text-forest" /> Comp. Inflacionario
              </span>
              <span className="font-mono font-bold text-forest">{compInf.percentage} %</span>
            </div>
            <p className="text-[11px] text-ink-soft line-clamp-2" title={compInf.decree}>
              {compInf.decree}
            </p>
          </div>

          <div className="rounded-xl border border-line bg-surface p-3 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-semibold text-muted">
              <span className="flex items-center gap-1">
                <FileText className="size-3 text-forest" /> Formulario 210
              </span>
              <span className="font-mono text-[10px] font-bold text-ok">DIAN</span>
            </div>
            <p className="text-[11px] text-ink-soft line-clamp-2" title={form210.resolucion}>
              {form210.resolucion}
            </p>
          </div>

          <div className="rounded-xl border border-line bg-surface p-3 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-semibold text-muted">
              <span className="flex items-center gap-1">
                <CalendarCheck2 className="size-3 text-forest" /> Calendario {filingYear}
              </span>
              <span className="font-mono text-[10px] font-bold text-ok">
                {calInfo.official ? "Oficial" : "D. 2229"}
              </span>
            </div>
            <p className="text-[11px] text-ink-soft line-clamp-2" title={calInfo.decree}>
              {calInfo.rangeLabel} · {calInfo.decree}
            </p>
          </div>
        </div>
      )}

      {/* Meta de automatización y última verificación */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted border-t border-line/70 pt-2.5">
        <span className="flex items-center gap-1.5">
          <Sparkles className="size-3.5 text-forest shrink-0" />
          <span>
            Última verificación del bot: <strong className="text-ink">{lastCheckedFormatted}</strong> · Programado en GitHub Actions (semanal y diario en jul/ago/nov/dic) + auto-verificación en vivo.
          </span>
        </span>
        {customRegistry ? (
          <button
            type="button"
            onClick={resetDianRegistryPatch}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 hover:underline"
          >
            <RotateCcw className="size-3" /> Restaurar registro base
          </button>
        ) : null}
      </div>

      {/* Resultado de la corrida en vivo */}
      {syncResult && (
        <div
          className={`rounded-xl border p-3.5 text-xs space-y-2 ${
            !syncResult.ok
              ? "border-stamp/30 bg-stamp-mist text-stamp"
              : syncResult.changed
                ? "border-ok/30 bg-ok-mist text-ok"
                : "border-line bg-bg/70 text-ink"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-semibold">
              <CheckCircle2 className="size-4 text-emerald-700 shrink-0" />
              <span>
                {!syncResult.ok
                  ? syncResult.error || "Error al consultar la DIAN."
                  : syncResult.changed
                    ? `Se aplicaron ${syncResult.changes.length} actualización(es) normativa(s) oficial(es).`
                    : "Verificación completada: la normativa activa ya se encuentra actualizada."}
              </span>
            </div>
            {syncResult.logs.length > 0 && (
              <button
                type="button"
                onClick={() => setLogsOpen((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-forest hover:underline"
              >
                {logsOpen ? "Ocultar bitácora" : "Ver bitácora"}
                {logsOpen ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />}
              </button>
            )}
          </div>

          {syncResult.changes.length > 0 && (
            <ul className="list-disc pl-5 space-y-0.5 text-[11px]">
              {syncResult.changes.map((ch) => (
                <li key={ch}>{ch}</li>
              ))}
            </ul>
          )}

          {logsOpen && syncResult.logs.length > 0 && (
            <div className="space-y-1 border-t border-line/60 pt-2 font-mono text-[11px] text-muted">
              {syncResult.logs.map((entry, idx) => (
                <div key={`${entry.source}-${idx}`} className="flex items-start gap-2">
                  <span className="mt-0.5 shrink-0">
                    {entry.status === "updated" ? (
                      <Sparkles className="size-3.5 text-forest" />
                    ) : entry.status === "ok" ? (
                      <CheckCircle2 className="size-3.5 text-ok" />
                    ) : entry.status === "unchanged" ? (
                      <MinusCircle className="size-3.5 text-muted" />
                    ) : (
                      <AlertTriangle className="size-3.5 text-warn" />
                    )}
                  </span>
                  <span>
                    <strong className="text-ink">[{entry.source}]</strong> {entry.message}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Editor manual de normativa por año (para años futuros como 2030, 2040 o decretos recién expedidos) */}
      {editorOpen && (
        <div className="rounded-xl border border-line bg-surface p-4 space-y-3.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
            <div>
              <h4 className="font-bold text-ink">
                Parametrización Normativa Directa · Año Gravable {year}
              </h4>
              <p className="text-[11px] text-muted">
                Guarda la resolución de UVT, el decreto de componente inflacionario y el Formulario 210 para cualquier año (se persiste localmente).
              </p>
            </div>
            {savedNotice && (
              <Badge tone="ok" className="text-[10px]">
                ✓ Normativa AG {year} guardada
              </Badge>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="bot-uvt-val" className="text-[11px] font-semibold">
                UVT {year} ($ COP)
              </Label>
              <Input
                id="bot-uvt-val"
                inputMode="numeric"
                className="h-9 font-mono text-xs"
                value={manualUvt ? formatNumber(parseMoney(manualUvt)) : ""}
                onChange={(e) => setManualUvt(e.target.value.replace(/\D/g, ""))}
                placeholder="Ej: 62.500"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="bot-uvt-res" className="text-[11px] font-semibold">
                Resolución DIAN de UVT {year}
              </Label>
              <Input
                id="bot-uvt-res"
                className="h-9 text-xs"
                value={manualUvtRes}
                onChange={(e) => setManualUvtRes(e.target.value)}
                placeholder={`Ej: Resolución 000XXX de ${year - 1}`}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="bot-comp-pct" className="text-[11px] font-semibold">
                Componente Inflacionario AG {year} (%)
              </Label>
              <Input
                id="bot-comp-pct"
                className="h-9 font-mono text-xs"
                value={manualCompPct}
                onChange={(e) => setManualCompPct(e.target.value)}
                placeholder="Ej: 55.43"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="bot-comp-decree" className="text-[11px] font-semibold">
                Decreto MinHacienda (Art. 40-1 E.T.)
              </Label>
              <Input
                id="bot-comp-decree"
                className="h-9 text-xs"
                value={manualCompDecree}
                onChange={(e) => setManualCompDecree(e.target.value)}
                placeholder={`Ej: Decreto XXXX de ${filingYear}`}
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor="bot-f210-res" className="text-[11px] font-semibold">
                Resolución Prescripción Formulario 210 (AG {year})
              </Label>
              <Input
                id="bot-f210-res"
                className="h-9 text-xs"
                value={manualForm210Res}
                onChange={(e) => setManualForm210Res(e.target.value)}
                placeholder={`Ej: Resolución 000XXX de ${filingYear}`}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setEditorOpen(false)}
              className="text-xs h-8"
            >
              Cerrar
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleSaveManualNormativa}
              className="gap-1.5 bg-forest text-primary-fg hover:bg-forest-deep text-xs h-8 font-semibold"
            >
              <Save className="size-3.5" /> Guardar normativa AG {year}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
