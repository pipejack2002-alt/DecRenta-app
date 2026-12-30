import { useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Lightbulb,
  Scale,
  Sparkles,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAppStore } from "@/lib/store";
import { compute } from "@/lib/tax/engine";
import { formatCOP, formatNumber } from "@/lib/tax/format";
import type { ComputedDeclaration, Declaration } from "@/lib/tax/types";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  declaration: Declaration;
  computed: ComputedDeclaration;
}

export function ComparadorReformaModal({
  isOpen,
  onClose,
  declaration,
}: Props) {
  const [mode, setMode] = useState<"transicion_2026_2027" | "misma_uvt">(
    "transicion_2026_2027",
  );
  const setYear = useAppStore((s) => s.setYear);
  const setRegimeMode = useAppStore((s) => s.setRegimeMode);

  const { sim2277, sim2646 } = useMemo(() => {
    const year2277 = mode === "transicion_2026_2027" ? 2026 : declaration.year;
    const year2646 = mode === "transicion_2026_2027" ? 2027 : declaration.year;

    const d2277: Declaration = {
      ...declaration,
      year: year2277,
      regimeMode: "ley2277",
      ruleOverrides: {},
    };
    const d2646: Declaration = {
      ...declaration,
      year: year2646,
      regimeMode: "ley2646",
      ruleOverrides: {},
    };

    return {
      sim2277: compute(d2277),
      sim2646: compute(d2646),
    };
  }, [declaration, mode]);

  if (!isOpen) return null;

  const imp2277 = sim2277.impuestoCargo;
  const imp2646 = sim2646.impuestoCargo;
  const deltaImp = imp2646 - imp2277;
  const deltaPct =
    imp2277 > 0 ? ((deltaImp / imp2277) * 100).toFixed(1) : imp2646 > 0 ? "Nuevo" : "0.0";

  const rows: {
    label: string;
    casilla?: string;
    v2277: number | string;
    v2646: number | string;
    delta?: number;
    invertTone?: boolean;
    bold?: boolean;
  }[] = [
    {
      label: "UVT del año gravable aplicada",
      v2277: `${formatCOP(sim2277.uvt)} (AG ${sim2277.year})`,
      v2646: `${formatCOP(sim2646.uvt)} (AG ${sim2646.year})`,
    },
    {
      label: "¿Obligado a presentar declaración?",
      v2277: sim2277.obligado ? "SÍ (Obligado)" : "NO obligado",
      v2646: sim2646.obligado ? "SÍ (Obligado)" : "NO obligado",
    },
    {
      label: "Exención laboral 25 % y otras exentas trabajo",
      casilla: "c. 36",
      v2277: sim2277.casillas[36] ?? 0,
      v2646: sim2646.casillas[36] ?? 0,
      delta: (sim2646.casillas[36] ?? 0) - (sim2277.casillas[36] ?? 0),
      invertTone: true,
    },
    {
      label: "Cupo máximo global del 40 % (1.340 vs 1.180 UVT)",
      v2277: sim2277.depuracion.poolLimit,
      v2646: sim2646.depuracion.poolLimit,
      delta: sim2646.depuracion.poolLimit - sim2277.depuracion.poolLimit,
      invertTone: true,
    },
    {
      label: "Deducción adicional dependientes (72 vs 40 UVT c/u)",
      casilla: "c. 139",
      v2277: sim2277.casillas[139] ?? 0,
      v2646: sim2646.casillas[139] ?? 0,
      delta: (sim2646.casillas[139] ?? 0) - (sim2277.casillas[139] ?? 0),
      invertTone: true,
    },
    {
      label: "Total rentas exentas y deducciones aceptadas",
      casilla: "c. 92",
      v2277: sim2277.casillas[92] ?? 0,
      v2646: sim2646.casillas[92] ?? 0,
      delta: (sim2646.casillas[92] ?? 0) - (sim2277.casillas[92] ?? 0),
      invertTone: true,
    },
    {
      label: "Base gravable Tabla Art. 241 (>1.090 vs >720 UVT)",
      casilla: "c. 111",
      v2277: sim2277.casillas[111] ?? 0,
      v2646: sim2646.casillas[111] ?? 0,
      delta: (sim2646.casillas[111] ?? 0) - (sim2277.casillas[111] ?? 0),
    },
    {
      label: "Impuesto Tabla Art. 241 (Cédula General y Pensiones)",
      casilla: "c. 116",
      v2277: (sim2277.casillas[116] ?? 0) + (sim2277.casillas[117] ?? 0),
      v2646: (sim2646.casillas[116] ?? 0) + (sim2646.casillas[117] ?? 0),
      delta:
        (sim2646.casillas[116] ?? 0) +
        (sim2646.casillas[117] ?? 0) -
        ((sim2277.casillas[116] ?? 0) + (sim2277.casillas[117] ?? 0)),
    },
    {
      label: "Impuesto Cédula de Dividendos (Casillas 118+119+120)",
      casilla: "c. 118–120",
      v2277:
        (sim2277.casillas[118] ?? 0) +
        (sim2277.casillas[119] ?? 0) +
        (sim2277.casillas[120] ?? 0),
      v2646:
        (sim2646.casillas[118] ?? 0) +
        (sim2646.casillas[119] ?? 0) +
        (sim2646.casillas[120] ?? 0),
      delta:
        (sim2646.casillas[118] ?? 0) +
        (sim2646.casillas[119] ?? 0) +
        (sim2646.casillas[120] ?? 0) -
        ((sim2277.casillas[118] ?? 0) +
          (sim2277.casillas[119] ?? 0) +
          (sim2277.casillas[120] ?? 0)),
    },
    {
      label: "Descuentos tributarios (Art. 254-1 vs Art. 115 ICA/GMF)",
      casilla: "c. 125",
      v2277: sim2277.casillas[125] ?? 0,
      v2646: sim2646.casillas[125] ?? 0,
      delta: (sim2646.casillas[125] ?? 0) - (sim2277.casillas[125] ?? 0),
      invertTone: true,
    },
    {
      label: "Total Impuesto a Cargo (Renta + Ganancia Ocasional)",
      casilla: "c. 129",
      v2277: imp2277,
      v2646: imp2646,
      delta: deltaImp,
      bold: true,
    },
    {
      label: "Anticipo año siguiente (Art. 807 E.T.)",
      casilla: "c. 133",
      v2277: sim2277.casillas[133] ?? 0,
      v2646: sim2646.casillas[133] ?? 0,
      delta: (sim2646.casillas[133] ?? 0) - (sim2277.casillas[133] ?? 0),
    },
    {
      label: "Saldo neto final (+ a pagar c.136 / − a favor c.137)",
      casilla: "c. 136/137",
      v2277: sim2277.saldoPagar - sim2277.saldoFavor,
      v2646: sim2646.saldoPagar - sim2646.saldoFavor,
      delta:
        sim2646.saldoPagar -
        sim2646.saldoFavor -
        (sim2277.saldoPagar - sim2277.saldoFavor),
      bold: true,
    },
  ];

  // Recomendaciones automáticas de planeación fiscal 2027
  const tips: string[] = [];
  const feCupoRestante = Math.max(
    0,
    sim2646.uvt * 240 - (sim2646.casillas[28] ?? 0),
  );
  if (feCupoRestante > 0 && imp2646 > 0) {
    tips.push(
      `Factura Electrónica 1 % (Art. 336 num. 5): se mantuvo intacta en Ley 2646 fuera del límite del 40 %. Aún tienes ${formatCOP(feCupoRestante)} de cupo deducible adicional (hasta 240 UVT).`,
    );
  }
  const cupo40Libre = Math.max(
    0,
    sim2646.depuracion.poolLimit - sim2646.depuracion.limitedUsed,
  );
  if (cupo40Libre > sim2646.uvt * 20 && imp2646 > 0) {
    tips.push(
      `Aportes AFC / FVP (Arts. 126-1 y 126-4): tienes ${formatCOP(cupo40Libre)} de cupo libre dentro del nuevo tope de 1.180 UVT para reducir la base sometida al Art. 241.`,
    );
  }
  if (
    (declaration.trabajo.gmf > 0 ||
      declaration.honorarios.gmf > 0 ||
      declaration.capital.gmf > 0 ||
      declaration.noLaborales.gmf > 0 ||
      (declaration.descuentos.icaConCausalidad ?? 0) === 0) &&
    imp2646 > 0
  ) {
    tips.push(
      `Nuevo descuento 50 % ICA y GMF (Art. 69 Ley 2646 → Art. 115 E.T.): si eres independiente, rentista o comerciante con relación de causalidad económica, registra el ICA y GMF en Descuentos para restar el 50 % directo del impuesto (Casilla 124).`,
    );
  }
  if (tips.length === 0) {
    tips.push(
      "Tu estructura actual optimiza adecuadamente los beneficios vigentes bajo la Ley 2646 de 2026.",
    );
  }

  const nombre =
    [declaration.identity.primerNombre, declaration.identity.primerApellido]
      .filter(Boolean)
      .join(" ") || "Contribuyente Activo";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
      <div className="relative flex max-h-[92vh] w-full max-w-4xl flex-col rounded-2xl border border-line bg-surface shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-line bg-forest-mist/35 px-6 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="forest">
                <Scale className="size-3" /> Reforma Tributaria · Ley 2646 de 2026
              </Badge>
              <span className="font-mono text-xs text-muted">
                UVT 2027 = $ 55.673 (Res. 000045/2026)
              </span>
            </div>
            <h2 className="mt-1 font-display text-xl sm:text-2xl font-bold text-ink">
              Comparador de Impacto: Ley 2277 vs. Ley 2646 ({nombre})
            </h2>
            <p className="text-xs text-muted">
              Evalúa línea por línea cómo cambian tus topes, deducciones, dividendos e impuesto a cargo con las mismas cifras de tu expediente.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-muted hover:bg-muted-mist hover:text-ink transition-colors"
            title="Cerrar comparador"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Selector de modo de comparación */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-bg/60 p-3">
            <span className="text-xs font-semibold text-ink">
              Base de UVT para el comparativo:
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setMode("transicion_2026_2027")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  mode === "transicion_2026_2027"
                    ? "bg-forest text-primary-fg shadow-xs"
                    : "bg-surface border border-line text-ink-soft hover:text-ink"
                }`}
              >
                Transición Real AG 2026 ($52.374) → AG 2027 ($55.673)
              </button>
              <button
                type="button"
                onClick={() => setMode("misma_uvt")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  mode === "misma_uvt"
                    ? "bg-forest text-primary-fg shadow-xs"
                    : "bg-surface border border-line text-ink-soft hover:text-ink"
                }`}
              >
                Misma UVT de AG {declaration.year} (Efecto normativo puro)
              </button>
            </div>
          </div>

          {/* KPIs */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-line bg-surface p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
                Impuesto a Cargo · Ley 2277
              </p>
              <p className="mt-1 font-display text-2xl font-bold font-mono text-ink">
                {formatCOP(imp2277)}
              </p>
              <p className="mt-0.5 text-[11px] text-muted">
                AG {sim2277.year} · 0 % hasta 1.090 UVT · Tope 1.340 UVT
              </p>
            </div>

            <div className="rounded-xl border border-forest/30 bg-forest-mist/25 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-forest">
                Impuesto a Cargo · Ley 2646
              </p>
              <p className="mt-1 font-display text-2xl font-bold font-mono text-ink">
                {formatCOP(imp2646)}
              </p>
              <p className="mt-0.5 text-[11px] text-muted">
                AG {sim2646.year} · {sim2646.regime.usaTablaFuerzaPublica ? "Fuerza Pública 1.090 UVT" : "9 % desde 720 UVT"} · Tope 1.180 UVT
              </p>
            </div>

            <div
              className={`rounded-xl border p-4 ${
                deltaImp > 0
                  ? "border-stamp/30 bg-stamp-mist/40"
                  : deltaImp < 0
                    ? "border-ok/30 bg-ok-mist/40"
                    : "border-line bg-surface"
              }`}
            >
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
                Variación Neta (Δ Reforma)
              </p>
              <p
                className={`mt-1 font-display text-2xl font-bold font-mono flex items-center gap-1.5 ${
                  deltaImp > 0
                    ? "text-stamp"
                    : deltaImp < 0
                      ? "text-ok"
                      : "text-ink"
                }`}
              >
                {deltaImp > 0 ? (
                  <TrendingUp className="size-5 shrink-0" />
                ) : deltaImp < 0 ? (
                  <TrendingDown className="size-5 shrink-0" />
                ) : (
                  <CheckCircle2 className="size-5 shrink-0 text-ok" />
                )}
                <span>
                  {deltaImp > 0 ? "+" : ""}
                  {formatCOP(deltaImp)}
                </span>
              </p>
              <p className="mt-0.5 text-[11px] text-muted">
                {deltaPct === "Nuevo"
                  ? "Pasa de $ 0 a tributar bajo Ley 2646"
                  : `Variación porcentual: ${Number(deltaPct) > 0 ? "+" : ""}${deltaPct} %`}
              </p>
            </div>
          </div>

          {/* Tabla comparativa */}
          <div className="rounded-xl border border-line overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-forest text-primary-fg border-b border-line">
                  <th className="px-4 py-2.5 font-semibold">Concepto Formulario 210</th>
                  <th className="px-3 py-2.5 text-right font-semibold">
                    Ley 2277 (AG {sim2277.year})
                  </th>
                  <th className="px-3 py-2.5 text-right font-semibold">
                    Ley 2646 (AG {sim2646.year})
                  </th>
                  <th className="px-4 py-2.5 text-right font-semibold">
                    Diferencia (Δ)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((r) => {
                  const hasDelta = typeof r.delta === "number";
                  const dVal = r.delta ?? 0;
                  const bad = r.invertTone ? dVal < 0 : dVal > 0;
                  const good = r.invertTone ? dVal > 0 : dVal < 0;
                  return (
                    <tr
                      key={r.label}
                      className={
                        r.bold
                          ? "bg-forest-mist/35 font-bold text-ink"
                          : "hover:bg-bg-raised/60"
                      }
                    >
                      <td className="px-4 py-2.5">
                        <span>{r.label}</span>
                        {r.casilla ? (
                          <span className="ml-2 font-mono text-[10px] text-muted bg-bg px-1.5 py-0.5 rounded border border-line">
                            {r.casilla}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        {typeof r.v2277 === "number"
                          ? formatCOP(r.v2277)
                          : r.v2277}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        {typeof r.v2646 === "number"
                          ? formatCOP(r.v2646)
                          : r.v2646}
                      </td>
                      <td
                        className={`px-4 py-2.5 text-right font-mono tabular-nums font-semibold ${
                          !hasDelta || dVal === 0
                            ? "text-muted"
                            : bad
                              ? "text-stamp"
                              : good
                                ? "text-ok"
                                : "text-ink"
                        }`}
                      >
                        {!hasDelta
                          ? "—"
                          : dVal === 0
                            ? "$ 0"
                            : `${dVal > 0 ? "+" : ""}${formatCOP(dVal)}`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Recomendaciones de planeación tributaria 2027 */}
          <div className="rounded-xl border border-forest/25 bg-forest-mist/25 p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-forest-deep">
              <Lightbulb className="size-4 text-gold shrink-0" />
              <span>Recomendaciones de Planeación Tributaria para AG 2027 (UVT $ {formatNumber(55673)}):</span>
            </div>
            <ul className="space-y-1.5 text-xs text-ink-soft list-disc pl-5">
              {tips.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-bg-raised/60 px-6 py-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setYear(2027);
                setRegimeMode("auto");
                onClose();
              }}
              className="gap-1.5 text-xs border-forest/35 text-forest"
            >
              <Sparkles className="size-3.5" />
              Pasar expediente a AG 2027 (Ley 2646)
              <ArrowRight className="size-3.5" />
            </Button>
          </div>
          <Button type="button" size="sm" onClick={onClose}>
            Cerrar comparador
          </Button>
        </div>
      </div>
    </div>
  );
}
