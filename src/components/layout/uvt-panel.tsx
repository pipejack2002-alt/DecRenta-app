import { useEffect, useState } from "react";
import { Calendar, CheckCircle2, ChevronDown, ChevronUp, Info, RotateCcw, Scale, SlidersHorizontal, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHint, CardTitle } from "@/components/ui/card";
import { DianBotPanel } from "@/components/layout/dian-bot-panel";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAppStore, useComputed } from "@/lib/store";
import { formatCOP, formatNumber, parseMoney } from "@/lib/tax/format";
import { getSuggestedTaxYears } from "@/lib/tax/dian-registry";
import type { NormativeRegimeMode } from "@/lib/tax/regimes";
import {
  UVT_BY_YEAR,
  filingYearOf,
  officialUvt,
  officialYears,
} from "@/lib/tax/uvt";

export function UvtPanel() {
  const year = useAppStore((s) => s.declaration.year);
  const overrides = useAppStore((s) => s.declaration.uvtOverrides);
  const regimeMode = useAppStore((s) => s.declaration.regimeMode ?? "auto");
  const ruleOverrides = useAppStore((s) => s.declaration.ruleOverrides ?? {});
  const setYear = useAppStore((s) => s.setYear);
  const setUvtOverride = useAppStore((s) => s.setUvtOverride);
  const setRegimeMode = useAppStore((s) => s.setRegimeMode);
  const setRuleOverrides = useAppStore((s) => s.setRuleOverrides);
  const c = useComputed();
  const filing = filingYearOf(year);
  const [fineTuneOpen, setFineTuneOpen] = useState(false);

  const [inputYear, setInputYear] = useState(String(year));
  useEffect(() => {
    setInputYear(String(year));
  }, [year]);

  const gravableOfficial = officialUvt(year);
  const filingOfficial = officialUvt(filing);
  const gravableValue = overrides[year] || gravableOfficial || 0;
  const filingValue = overrides[filing] || filingOfficial || 0;

  const quickYears = getSuggestedTaxYears(year).slice(0, 5);

  function handleYearChange(newYearStr: string) {
    setInputYear(newYearStr);
    const y = Number(newYearStr);
    if (y >= 1990 && y <= 2100) {
      setYear(y);
    }
  }

  return (
    <Card className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] uppercase tracking-[0.16em] font-semibold text-forest">Art. 868 E.T.</span>
            <Badge tone="neutral" className="text-[10px]">Parámetro Universal</Badge>
          </div>
          <CardTitle className="text-lg sm:text-xl mt-1">Unidad de Valor Tributario (UVT) por Año</CardTitle>
          <CardHint>
            Los topes de ingresos, patrimonio, deducciones ({formatNumber(c.regime.topeGlobal40Uvt)} UVT, {formatNumber(c.regime.topeExenta25Uvt)} UVT, 1.200 UVT) y la tabla del Art. 241 se liquidan con la UVT del <strong>año gravable</strong>. Las sanciones y anticipos mínimos usan la UVT del <strong>año de presentación</strong>.
            Puedes seleccionar un año sugerido, alternar entre <strong>Ley 2277 (AG ≤ 2026)</strong> y <strong>Ley 2646 (Reforma 2027+)</strong> o <strong>digitar libremente cualquier año (2025, 2027, 2030...)</strong>.
          </CardHint>
        </div>
        {c.uvtOverridden ? (
          <Badge tone="warn" className="font-semibold shadow-xs">UVT personalizada activa</Badge>
        ) : !gravableOfficial ? (
          <Badge tone="warn" className="font-semibold shadow-xs">Año futuro · UVT referencia</Badge>
        ) : UVT_BY_YEAR[year]?.provisional ? (
          <Badge tone="warn" className="font-semibold shadow-xs">Proyecto DIAN</Badge>
        ) : (
          <Badge tone="ok" className="font-semibold shadow-xs">UVT oficial DIAN</Badge>
        )}
      </div>

      {/* Selector Rápido y Campo Libre de Año */}
      <div className="p-4 rounded-xl bg-forest-mist/30 border border-line space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label className="text-xs font-bold uppercase tracking-wider text-ink">
            1. Seleccionar o Digitar Año Gravable:
          </Label>
          <span className="font-mono text-xs font-bold text-forest-deep">
            Año Activo: {year} (Declaración en {filing})
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Botones de Años Comunes */}
          {quickYears.map((y) => (
            <button
              key={y}
              type="button"
              onClick={() => {
                setYear(y);
                setInputYear(String(y));
              }}
              className={`h-9 px-3.5 rounded-lg font-mono text-xs font-bold transition-all ${
                year === y
                  ? "bg-forest text-primary-fg shadow-xs"
                  : "bg-surface border border-line text-ink-soft hover:bg-forest-mist hover:text-ink"
              }`}
            >
              {y}
            </button>
          ))}

          {/* Campo para Digitar CUALQUIER Año Libremente */}
          <div className="flex items-center gap-1.5 ml-auto">
            <span className="text-xs font-medium text-muted">Otro año:</span>
            <div className="relative">
              <Input
                type="text"
                inputMode="numeric"
                maxLength={4}
                placeholder="Ej: 2030"
                className="w-24 h-9 font-mono text-xs font-bold text-center pl-2 pr-2"
                value={inputYear}
                onChange={(e) => handleYearChange(e.target.value.replace(/\D/g, "").slice(0, 4))}
                onBlur={() => {
                  const y = Number(inputYear);
                  if (y >= 1990 && y <= 2100) {
                    setYear(y);
                  } else {
                    setInputYear(String(year));
                  }
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Inputs de UVT Gravable y de Presentación */}
      <div className="grid gap-4 sm:grid-cols-2">
        {/* UVT Año Gravable */}
        <div className="p-4 rounded-xl border border-line bg-bg/50 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="uvt-ag" className="text-xs font-bold text-ink">
              UVT {year} (Año Gravable a Liquidar)
            </Label>
            {overrides[year] ? (
              <Badge tone="warn">Personalizada</Badge>
            ) : !gravableOfficial ? (
              <Badge tone="warn">Pendiente DIAN</Badge>
            ) : UVT_BY_YEAR[year]?.provisional ? (
              <Badge tone="warn">Proyecto DIAN</Badge>
            ) : (
              <Badge tone="ok">Oficial</Badge>
            )}
          </div>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted">$</span>
            <Input
              id="uvt-ag"
              className="pl-7 font-mono text-sm font-bold text-forest"
              inputMode="numeric"
              placeholder="Ej: 55.000"
              value={gravableValue ? formatNumber(gravableValue) : ""}
              onChange={(e) => {
                const n = parseMoney(e.target.value);
                setUvtOverride(year, n > 0 ? n : null);
              }}
            />
          </div>
          <p className="text-[11px] text-muted leading-snug">
            {gravableOfficial ? (
              <>Resolución oficial: <strong className="text-ink">{UVT_BY_YEAR[year]?.resolucion}</strong> ({formatCOP(gravableOfficial)})</>
            ) : (
              <span className="text-warn font-medium">
                Año futuro sin resolución registrada. Digita aquí el valor que fije la DIAN para liquidar topes y tablas.
              </span>
            )}
          </p>
        </div>

        {/* UVT Año de Presentación */}
        <div className="p-4 rounded-xl border border-line bg-bg/50 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="uvt-fil" className="text-xs font-bold text-ink">
              UVT {filing} (Año de Presentación / Sanciones)
            </Label>
            {overrides[filing] ? (
              <Badge tone="warn">Personalizada</Badge>
            ) : !filingOfficial ? (
              <Badge tone="warn">Pendiente DIAN</Badge>
            ) : UVT_BY_YEAR[filing]?.provisional ? (
              <Badge tone="warn">Proyecto DIAN</Badge>
            ) : (
              <Badge tone="ok">Oficial</Badge>
            )}
          </div>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted">$</span>
            <Input
              id="uvt-fil"
              className="pl-7 font-mono text-sm font-bold text-forest"
              inputMode="numeric"
              placeholder="Ej: 58.000"
              value={filingValue ? formatNumber(filingValue) : ""}
              onChange={(e) => {
                const n = parseMoney(e.target.value);
                setUvtOverride(filing, n > 0 ? n : null);
              }}
            />
          </div>
          <p className="text-[11px] text-muted leading-snug">
            {filingOfficial ? (
              <>
                {UVT_BY_YEAR[filing]?.provisional ? "Proyecto DIAN: " : "Resolución oficial: "}
                <strong className="text-ink">{UVT_BY_YEAR[filing]?.resolucion}</strong> ({formatCOP(filingOfficial)})
              </>
            ) : (
              <span className="text-warn font-medium">
                Aplica para la sanción mínima legal (10 UVT ≈ {formatCOP((filingValue || c.uvtFiling) * 10)}) y extemporaneidad.
              </span>
            )}
          </p>
        </div>
      </div>

      {/* Botón Restaurar si hay override */}
      {(overrides[year] || overrides[filing]) && (
        <div className="flex justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setUvtOverride(year, null);
              setUvtOverride(filing, null);
            }}
            className="text-xs text-muted hover:text-ink"
          >
            <RotateCcw className="mr-1.5 size-3" />
            Restaurar valores oficiales de la DIAN
          </Button>
        </div>
      )}

      {/* Selector de Régimen Normativo (Ley 2277 vs Ley 2646 de 2026) */}
      <div className="p-4 rounded-xl border border-forest/25 bg-forest-mist/25 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Scale className="size-4 text-forest shrink-0" />
            <Label className="text-xs font-bold uppercase tracking-wider text-ink">
              2. Régimen Normativo Tributario (Estatuto Tributario):
            </Label>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone={c.regime.isOverridden ? "warn" : "ok"} className="text-[10px]">
              {c.regime.isOverridden
                ? `Simulación manual · ${c.regime.shortLabel}`
                : `Oficial AG ${year} · ${c.regime.shortLabel}`}
            </Badge>
            {(regimeMode !== "auto" || c.regime.hasCustomRules) && (
              <button
                type="button"
                onClick={() => {
                  setRegimeMode("auto");
                  setRuleOverrides(null);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-forest hover:underline"
              >
                <RotateCcw className="size-3" />
                Restaurar régimen oficial
              </button>
            )}
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-3">
          {(
            [
              {
                id: "auto",
                title: "Automático por Año (Recomendado)",
                desc: "Aplica Ley 2277 hasta AG 2026 y Ley 2646 desde AG 2027 (o fracción 2027).",
              },
              {
                id: "ley2277",
                title: "Ley 2277 de 2022 (AG 2023–2026)",
                desc: "40 % hasta 1.340 UVT · Exenta 25 %: 790 UVT · Dep.: 72 UVT · Tabla 241 > 1.090 UVT.",
              },
              {
                id: "ley2646",
                title: "Ley 2646 de 2026 (Reforma 2027+)",
                desc: "40 % hasta 1.180 UVT · Exenta 25 %: 630 UVT · Dep.: 40 UVT · Tabla 241 > 720 UVT (9 %).",
              },
            ] as { id: NormativeRegimeMode; title: string; desc: string }[]
          ).map((opt) => {
            const active = regimeMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRegimeMode(opt.id)}
                className={`text-left p-3 rounded-xl border transition-all ${
                  active
                    ? "border-forest bg-surface ring-1 ring-forest shadow-xs"
                    : "border-line bg-surface/70 hover:bg-surface hover:border-forest/40"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-ink">{opt.title}</span>
                  {active ? <CheckCircle2 className="size-3.5 text-forest shrink-0" /> : null}
                </div>
                <p className="mt-1 text-[11px] text-muted leading-snug">{opt.desc}</p>
              </button>
            );
          })}
        </div>

        {/* Resumen en vivo de reglas activas */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-ink-soft">
          <div className="flex flex-wrap items-center gap-1.5 font-mono">
            <span className="rounded-md bg-surface border border-line px-2 py-0.5">
              25 % exenta: <strong>{formatNumber(c.regime.topeExenta25Uvt)} UVT</strong>
            </span>
            <span className="rounded-md bg-surface border border-line px-2 py-0.5">
              Tope 40 %: <strong>{formatNumber(c.regime.topeGlobal40Uvt)} UVT</strong>
            </span>
            <span className="rounded-md bg-surface border border-line px-2 py-0.5">
              Dependiente: <strong>{c.regime.dependienteAdicionalUvt} UVT</strong>
            </span>
            <span className="rounded-md bg-surface border border-line px-2 py-0.5">
              Tabla 241: <strong>&gt;{formatNumber(c.regime.umbralExentoTabla241Uvt)} UVT</strong>
            </span>
            <span className="rounded-md bg-surface border border-line px-2 py-0.5">
              Tope ingresos: <strong>{formatNumber(c.regime.topeIngresosObligadoUvt)} UVT</strong>
            </span>
          </div>

          <button
            type="button"
            onClick={() => setFineTuneOpen((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-forest hover:underline"
          >
            <SlidersHorizontal className="size-3.5" />
            {fineTuneOpen ? "Ocultar ajuste fino UVT" : "Ajustar topes UVT (simulación)"}
            {fineTuneOpen ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
          </button>
        </div>

        {fineTuneOpen && (
          <div className="rounded-xl border border-line bg-surface p-3.5 space-y-3 animate-in fade-in">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-muted">
                Personaliza topes individuales en UVT sobre el régimen seleccionado para simular escenarios futuros o proyectos de reforma:
              </p>
              {c.regime.hasCustomRules && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setRuleOverrides(null)}
                  className="h-7 text-[11px] text-forest"
                >
                  <RotateCcw className="size-3 mr-1" /> Limpiar topes personalizados
                </Button>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold">Tope 25 % laboral (UVT)</Label>
                <Input
                  type="number"
                  min={1}
                  max={10000}
                  className="h-8 font-mono text-xs"
                  value={ruleOverrides.topeExenta25Uvt ?? c.regime.topeExenta25Uvt}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setRuleOverrides({
                      ...ruleOverrides,
                      topeExenta25Uvt: Number.isFinite(v) && v > 0 ? Math.round(v) : undefined,
                    });
                  }}
                />
              </div>

              <div className="space-y-1">
                <Label className="text-[11px] font-semibold">Tope global 40 % (UVT)</Label>
                <Input
                  type="number"
                  min={1}
                  max={20000}
                  className="h-8 font-mono text-xs"
                  value={ruleOverrides.topeGlobal40Uvt ?? c.regime.topeGlobal40Uvt}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setRuleOverrides({
                      ...ruleOverrides,
                      topeGlobal40Uvt: Number.isFinite(v) && v > 0 ? Math.round(v) : undefined,
                    });
                  }}
                />
              </div>

              <div className="space-y-1">
                <Label className="text-[11px] font-semibold">UVT por dependiente (c. 139)</Label>
                <Input
                  type="number"
                  min={0}
                  max={1000}
                  className="h-8 font-mono text-xs"
                  value={ruleOverrides.dependienteAdicionalUvt ?? c.regime.dependienteAdicionalUvt}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setRuleOverrides({
                      ...ruleOverrides,
                      dependienteAdicionalUvt: Number.isFinite(v) && v >= 0 ? Math.round(v) : undefined,
                    });
                  }}
                />
              </div>

              <div className="space-y-1">
                <Label className="text-[11px] font-semibold">Tope ingresos obligado (UVT)</Label>
                <Input
                  type="number"
                  min={1}
                  max={50000}
                  className="h-8 font-mono text-xs"
                  value={ruleOverrides.topeIngresosObligadoUvt ?? c.regime.topeIngresosObligadoUvt}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setRuleOverrides({
                      ...ruleOverrides,
                      topeIngresosObligadoUvt: Number.isFinite(v) && v > 0 ? Math.round(v) : undefined,
                    });
                  }}
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-ink cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={c.regime.gmfUniversalDeduccion50}
                onChange={(e) =>
                  setRuleOverrides({
                    ...ruleOverrides,
                    gmfUniversalDeduccion50: e.target.checked,
                  })
                }
                className="rounded border-line accent-(--color-forest)"
              />
              <span>
                Permitir deducción universal del 50 % del GMF (4x1000) en Cédula General sin exigir causalidad (Art. 115 Ley 2277)
              </span>
            </label>
          </div>
        )}
      </div>

      {/* Tabla Referencial de Resoluciones Oficiales */}
      <div className="space-y-2 pt-2 border-t border-line">
        <h4 className="text-[11px] font-bold uppercase tracking-wider text-ink-soft">
          Histórico de Resoluciones DIAN Registradas:
        </h4>
        <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
          {officialYears().map((y) => {
            const info = UVT_BY_YEAR[y];
            const isCurrent = y === year;
            return (
              <div
                key={y}
                onClick={() => {
                  setYear(y);
                  setInputYear(String(y));
                }}
                className={`p-2.5 rounded-lg border text-xs cursor-pointer transition-all ${
                  isCurrent
                    ? "border-forest bg-forest-mist/50 ring-1 ring-forest"
                    : "border-line bg-muted-mist/20 hover:bg-muted-mist/60"
                }`}
              >
                <div className="flex items-center justify-between font-bold">
                  <span className="font-mono">{y}</span>
                  <span className="font-mono text-forest-deep">{formatCOP(info.value)}</span>
                </div>
                <p className="text-[10px] text-muted mt-1 truncate" title={info.resolucion}>
                  {info.resolucion}
                </p>
              </div>
            );
          })}
        </div>
      </div>
      {/* Panel de Bot Normativo DIAN y Decretos/Resoluciones del Año Activo */}
      <DianBotPanel />
    </Card>
  );
}
