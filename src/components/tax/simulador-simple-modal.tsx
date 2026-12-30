import { useState, useMemo, useEffect } from "react";
import {
  Scale,
  X,
  AlertTriangle,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatCOP, formatUvt } from "@/lib/tax/format";
import type { ComputedDeclaration, Declaration } from "@/lib/tax/types";
import { uvtFromPesos } from "@/lib/tax/uvt";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  computed: ComputedDeclaration;
  declaration: Declaration;
}

type SimpleGrupo = 1 | 2 | 3 | 4;
type SimpleRegimeVersion = "ley2277" | "ley2646";

interface SimpleRateTier {
  fromUvt: number;
  toUvt: number | null;
  rate: number;
}

const TARIFAS_SIMPLE_2277: Record<SimpleGrupo, { name: string; desc: string; tiers: SimpleRateTier[] }> = {
  1: {
    name: "Grupo 1: Tiendas y Minimercados",
    desc: "Tiendas pequeñas, minimercados, micromercados y peluquerías.",
    tiers: [
      { fromUvt: 0, toUvt: 6000, rate: 0.012 },
      { fromUvt: 6000, toUvt: 15000, rate: 0.028 },
      { fromUvt: 15000, toUvt: 30000, rate: 0.044 },
      { fromUvt: 30000, toUvt: 100000, rate: 0.056 },
    ],
  },
  2: {
    name: "Grupo 2: Comercio e Industria",
    desc: "Actividades comerciales al por mayor/menor, servicios técnicos y manufactura.",
    tiers: [
      { fromUvt: 0, toUvt: 6000, rate: 0.016 },
      { fromUvt: 6000, toUvt: 15000, rate: 0.02 },
      { fromUvt: 15000, toUvt: 30000, rate: 0.035 },
      { fromUvt: 30000, toUvt: 100000, rate: 0.045 },
    ],
  },
  3: {
    name: "Grupo 3: Servicios Profesionales",
    desc: "Consultoría, servicios profesionales, científicos donde predomine el factor intelectual.",
    tiers: [
      { fromUvt: 0, toUvt: 6000, rate: 0.059 },
      { fromUvt: 6000, toUvt: 12000, rate: 0.073 },
      { fromUvt: 12000, toUvt: 30000, rate: 0.12 },
      { fromUvt: 30000, toUvt: 100000, rate: 0.145 },
    ],
  },
  4: {
    name: "Grupo 4: Restaurantes y Transporte",
    desc: "Expendio de comidas y bebidas (restaurantes, bares, cafeterías) y transporte.",
    tiers: [
      { fromUvt: 0, toUvt: 6000, rate: 0.034 },
      { fromUvt: 6000, toUvt: 15000, rate: 0.038 },
      { fromUvt: 15000, toUvt: 30000, rate: 0.055 },
      { fromUvt: 30000, toUvt: 100000, rate: 0.07 },
    ],
  },
};

/** Art. 75 Ley 2646 de 2026 (modifica Art. 908 E.T. · Tope 130.000 UVT desde 01/01/2027). */
const TARIFAS_SIMPLE_2646: Record<SimpleGrupo, { name: string; desc: string; tiers: SimpleRateTier[] }> = {
  1: {
    name: "Grupo 1: Tiendas y Minimercados",
    desc: "Tiendas pequeñas, minimercados, micromercados y peluquerías (hasta 130.000 UVT).",
    tiers: [
      { fromUvt: 0, toUvt: 6000, rate: 0.012 },
      { fromUvt: 6000, toUvt: 15000, rate: 0.028 },
      { fromUvt: 15000, toUvt: 30000, rate: 0.044 },
      { fromUvt: 30000, toUvt: 100000, rate: 0.056 },
      { fromUvt: 100000, toUvt: 130000, rate: 0.081 },
    ],
  },
  2: {
    name: "Grupo 2: Comercio e Industria",
    desc: "Comercio al por mayor/detal, servicios técnicos/mecánicos, construcción, industria y telecomunicaciones.",
    tiers: [
      { fromUvt: 0, toUvt: 6000, rate: 0.018 },
      { fromUvt: 6000, toUvt: 15000, rate: 0.022 },
      { fromUvt: 15000, toUvt: 30000, rate: 0.039 },
      { fromUvt: 30000, toUvt: 100000, rate: 0.054 },
      { fromUvt: 100000, toUvt: 130000, rate: 0.07 },
    ],
  },
  3: {
    name: "Grupo 3: Servicios Profesionales y Liberales",
    desc: "Consultoría, servicios profesionales, científicos y profesiones liberales (factor intelectual).",
    tiers: [
      { fromUvt: 0, toUvt: 6000, rate: 0.059 },
      { fromUvt: 6000, toUvt: 15000, rate: 0.073 },
      { fromUvt: 15000, toUvt: 30000, rate: 0.12 },
      { fromUvt: 30000, toUvt: 100000, rate: 0.145 },
      { fromUvt: 100000, toUvt: 130000, rate: 0.16 },
    ],
  },
  4: {
    name: "Grupo 4: Comidas, Bebidas y Transporte",
    desc: "Expendio de comidas y bebidas (restaurantes, cafeterías) y actividades de transporte.",
    tiers: [
      { fromUvt: 0, toUvt: 6000, rate: 0.034 },
      { fromUvt: 6000, toUvt: 15000, rate: 0.038 },
      { fromUvt: 15000, toUvt: 30000, rate: 0.055 },
      { fromUvt: 30000, toUvt: 100000, rate: 0.063 },
      { fromUvt: 100000, toUvt: 130000, rate: 0.085 },
    ],
  },
};

export function SimuladorSimpleModal({ isOpen, onClose, computed: c, declaration: d }: Props) {
  const [selectedGrupo, setSelectedGrupo] = useState<SimpleGrupo>(3);
  const [simpleVersion, setSimpleVersion] = useState<SimpleRegimeVersion>(c.regime.id);
  const [overrideIngresos, setOverrideIngresos] = useState<string>("");
  const [pensionEmpleador, setPensionEmpleador] = useState<number>(0);

  useEffect(() => {
    setSimpleVersion(c.regime.id);
  }, [c.regime.id]);

  const cas = c.casillas;
  const ingresosDeclaracion =
    (cas[32] ?? 0) +
    (cas[43] ?? 0) +
    (cas[58] ?? 0) +
    (cas[74] ?? 0) +
    (cas[99] ?? 0) +
    (cas[104] ?? 0) +
    (cas[107] ?? 0) +
    (cas[108] ?? 0) +
    (cas[109] ?? 0);

  // Art. 906 num. 8 lit. b E.T. (Ley 2646 Art. 73): rentas pasivas >= 20 % excluyen del SIMPLE
  const rentasPasivas =
    (cas[58] ?? 0) + (cas[104] ?? 0) + (cas[107] ?? 0) + (cas[108] ?? 0) + (cas[109] ?? 0);
  const pctPasivas = ingresosDeclaracion > 0 ? (rentasPasivas / ingresosDeclaracion) * 100 : 0;

  const baseIngresos = overrideIngresos !== "" ? Number(overrideIngresos) || 0 : ingresosDeclaracion;
  const baseUvt = uvtFromPesos(baseIngresos, c.year, d.uvtOverrides);

  const tarifasActivas = simpleVersion === "ley2646" ? TARIFAS_SIMPLE_2646 : TARIFAS_SIMPLE_2277;
  const maxSimpleUvt = simpleVersion === "ley2646" ? 130_000 : 100_000;

  // Cálculo del impuesto SIMPLE (Art. 908 E.T.)
  const simpleCalculation = useMemo(() => {
    const grupoInfo = tarifasActivas[selectedGrupo];
    let matchedTier = grupoInfo.tiers[grupoInfo.tiers.length - 1];

    for (const t of grupoInfo.tiers) {
      if (baseUvt >= t.fromUvt && (t.toUvt === null || baseUvt < t.toUvt)) {
        matchedTier = t;
        break;
      }
    }

    const impuestoBrutoSimple = Math.round(baseIngresos * matchedTier.rate);
    const impuestoNetoSimple = Math.max(0, impuestoBrutoSimple - pensionEmpleador);

    return {
      tier: matchedTier,
      ratePct: (matchedTier.rate * 100).toFixed(2),
      impuestoBruto: impuestoBrutoSimple,
      impuestoNeto: impuestoNetoSimple,
      superaTope: baseUvt >= maxSimpleUvt,
      excluidoPorPasivas20Pct: simpleVersion === "ley2646" && pctPasivas >= 20,
    };
  }, [baseIngresos, baseUvt, maxSimpleUvt, pctPasivas, pensionEmpleador, selectedGrupo, simpleVersion, tarifasActivas]);

  if (!isOpen) return null;

  const impuestoOrdinario = c.impuestoNeto;
  const diferencia = impuestoOrdinario - simpleCalculation.impuestoNeto;
  const convieneSimple =
    diferencia > 0 && !simpleCalculation.superaTope && !simpleCalculation.excluidoPorPasivas20Pct;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="relative w-full max-w-3xl rounded-2xl border border-line bg-surface p-6 sm:p-8 shadow-2xl animate-in zoom-in-95 my-8 max-h-[90vh] overflow-y-auto space-y-6">
        {/* Encabezado */}
        <div className="flex items-center justify-between border-b border-line pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex size-10 items-center justify-center rounded-xl bg-forest-mist text-forest">
              <Scale className="size-5" />
            </span>
            <div>
              <h3 className="font-display text-lg font-bold text-ink">
                Simulador: Régimen Ordinario (210) vs Régimen SIMPLE (260)
              </h3>
              <p className="text-xs text-muted">
                Comparativa bajo {simpleVersion === "ley2646" ? "Ley 2646 de 2026 (Arts. 905, 906 y 908 E.T. · Tope 130.000 UVT)" : "Ley 2277 de 2022 (Art. 908 E.T. · Tope 100.000 UVT)"}.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted hover:bg-forest-mist hover:text-ink transition-colors"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Selector de Versión Normativa del SIMPLE */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-bg/60 px-3.5 py-2.5 text-xs">
          <span className="font-semibold text-ink">Normativa SIMPLE a simular:</span>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setSimpleVersion("ley2277")}
              className={`rounded-lg px-3 py-1.5 font-semibold transition-all ${
                simpleVersion === "ley2277"
                  ? "bg-forest text-primary-fg"
                  : "border border-line bg-surface text-ink-soft hover:bg-forest-mist"
              }`}
            >
              Ley 2277 (AG ≤ 2026 · 100k UVT)
            </button>
            <button
              type="button"
              onClick={() => setSimpleVersion("ley2646")}
              className={`rounded-lg px-3 py-1.5 font-semibold transition-all ${
                simpleVersion === "ley2646"
                  ? "bg-forest text-primary-fg"
                  : "border border-line bg-surface text-ink-soft hover:bg-forest-mist"
              }`}
            >
              Ley 2646 (2027+ · 130k UVT)
            </button>
          </div>
        </div>

        {(simpleCalculation.superaTope || simpleCalculation.excluidoPorPasivas20Pct) && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950">
            <AlertTriangle className="size-4 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              {simpleCalculation.superaTope && (
                <p>
                  <strong>Excede el tope máximo de ingresos del SIMPLE:</strong> Sus ingresos ({formatUvt(baseUvt)}) alcanzan o superan el límite legal de{" "}
                  <strong>{maxSimpleUvt.toLocaleString("es-CO")} UVT</strong> (Art. 905 E.T.).
                </p>
              )}
              {simpleCalculation.excluidoPorPasivas20Pct && (
                <p>
                  <strong>Restricción de rentas pasivas ≥ 20 % (Art. 73 Ley 2646 → Art. 906 num. 8 lit. b E.T.):</strong> Las rentas de capital y dividendos representan el{" "}
                  <strong>{pctPasivas.toFixed(1)} %</strong> de los ingresos brutos, impidiendo pertenecer al SIMPLE desde 2027.
                </p>
              )}
            </div>
          </div>
        )}

        {/* Selección de Parámetros */}
        <div className="space-y-4 rounded-xl border border-line bg-bg-raised p-4 text-xs">
          <div className="space-y-1.5">
            <label className="font-semibold text-ink">1. Selecciona el Grupo de Actividad Económica (RST):</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(Object.keys(tarifasActivas) as unknown as SimpleGrupo[]).map((grpNum) => {
                const g = tarifasActivas[Number(grpNum) as SimpleGrupo];
                const active = selectedGrupo === Number(grpNum);
                return (
                  <button
                    key={grpNum}
                    type="button"
                    onClick={() => setSelectedGrupo(Number(grpNum) as SimpleGrupo)}
                    className={`rounded-xl border p-3 text-left transition-all ${
                      active
                        ? "border-forest bg-forest-mist/40 text-forest ring-1 ring-forest/30"
                        : "border-line bg-surface hover:bg-bg"
                    }`}
                  >
                    <strong className="block font-semibold">{g.name}</strong>
                    <span className="text-[11px] text-muted line-clamp-2 mt-0.5">{g.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-line">
            <div>
              <label className="font-semibold text-ink">Ingresos Brutos a Evaluar:</label>
              <div className="flex items-center gap-2 mt-1">
                <input
                  type="number"
                  placeholder={String(ingresosDeclaracion)}
                  value={overrideIngresos}
                  onChange={(e) => setOverrideIngresos(e.target.value)}
                  className="w-full rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-mono font-bold text-ink"
                />
              </div>
              <span className="text-[10px] text-muted">
                {overrideIngresos === "" ? "Tomado de la declaración activa" : "Valor personalizado"} ({formatUvt(baseUvt)})
              </span>
            </div>

            <div>
              <label className="font-semibold text-ink">Aportes a Pensión Empleador (Descuento SIMPLE):</label>
              <input
                type="number"
                placeholder="0"
                value={pensionEmpleador || ""}
                onChange={(e) => setPensionEmpleador(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-mono text-ink"
              />
              <span className="text-[10px] text-muted">Descontable del impuesto SIMPLE (Art. 903 E.T.)</span>
            </div>
          </div>
        </div>

        {/* Comparativa Lado a Lado */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Régimen Ordinario */}
          <div className="rounded-2xl border border-line bg-surface p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-line pb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-muted">Régimen Ordinario (210)</span>
              <Badge tone="neutral">{c.regime.shortLabel}</Badge>
            </div>
            <div className="space-y-1">
              <span className="text-[11px] text-muted block">Renta Líquida Gravable:</span>
              <strong className="font-mono text-sm">{formatCOP(c.rentaLiquidaGravable)}</strong>
            </div>
            <div className="space-y-1">
              <span className="text-[11px] text-muted block">Impuesto Neto Liquidado:</span>
              <p className="font-mono text-2xl font-bold text-ink">{formatCOP(impuestoOrdinario)}</p>
            </div>
            <p className="text-[11px] text-muted leading-relaxed">
              Tributa sobre la utilidad depurada con salud, pensión, 25 % exento ({c.regime.topeExenta25Uvt} UVT) y límite 40 % / {c.regime.topeGlobal40Uvt} UVT.
            </p>
          </div>

          {/* Régimen SIMPLE */}
          <div className="rounded-2xl border-2 border-forest/50 bg-forest-mist/20 p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-forest/20 pb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-forest">Régimen SIMPLE (260)</span>
              <Badge tone="forest">Tarifa {simpleCalculation.ratePct} %</Badge>
            </div>
            <div className="space-y-1">
              <span className="text-[11px] text-muted block">Base de Ingresos Brutos:</span>
              <strong className="font-mono text-sm">{formatCOP(baseIngresos)}</strong>
            </div>
            <div className="space-y-1">
              <span className="text-[11px] text-muted block">Impuesto Estimado en el SIMPLE:</span>
              <p className="font-mono text-2xl font-bold text-forest">{formatCOP(simpleCalculation.impuestoNeto)}</p>
            </div>
            <p className="text-[11px] text-muted leading-relaxed">
              Tributa con tarifa consolidada sobre ingresos brutos (integra Renta e ICA consolidado; no sujeto a retención en la fuente Art. 911 E.T.).
            </p>
          </div>
        </div>

        {/* Diagnóstico y Recomendación Automatizada */}
        <div
          className={`rounded-2xl border p-5 space-y-2 ${
            convieneSimple
              ? "border-emerald-200 bg-emerald-50 text-emerald-950"
              : "border-amber-200 bg-amber-50 text-amber-950"
          }`}
        >
          <div className="flex items-center gap-2">
            {convieneSimple ? (
              <TrendingDown className="size-5 text-emerald-700" />
            ) : (
              <TrendingUp className="size-5 text-amber-700" />
            )}
            <h4 className="font-display text-base font-bold">
              {convieneSimple
                ? `¡Le conviene pasarse al Régimen SIMPLE! (Ahorro estimado: ${formatCOP(diferencia)})`
                : simpleCalculation.superaTope || simpleCalculation.excluidoPorPasivas20Pct
                  ? "No cumple requisitos legales de permanencia en el Régimen SIMPLE"
                  : `Le conviene permanecer en el Régimen Ordinario (Ahorro: ${formatCOP(Math.abs(diferencia))})`}
            </h4>
          </div>

          <p className="text-xs leading-relaxed">
            {convieneSimple ? (
              <>
                Al acogerse al <strong>Régimen Simple de Tributación</strong>, el contribuyente pagaría{" "}
                <strong>{formatCOP(simpleCalculation.impuestoNeto)}</strong> en lugar de{" "}
                <strong>{formatCOP(impuestoOrdinario)}</strong>, logrando un ahorro tributario neto de{" "}
                <strong>{formatCOP(diferencia)} anuales</strong> e integrando el ICA municipal.
              </>
            ) : (
              <>
                En el <strong>Régimen Ordinario (Formulario 210)</strong>, el impuesto neto es{" "}
                <strong>{formatCOP(impuestoOrdinario)}</strong> frente a{" "}
                <strong>{formatCOP(simpleCalculation.impuestoNeto)}</strong> del SIMPLE (o existe causal de exclusión de los Arts. 905–906 E.T.).
              </>
            )}
          </p>
        </div>

        {/* Pie del modal */}
        <div className="flex items-center justify-end gap-2 pt-3 border-t border-line">
          <Button variant="outline" size="sm" onClick={onClose} className="text-xs">
            Cerrar Simulador
          </Button>
        </div>
      </div>
    </div>
  );
}
