import { lazy, Suspense, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertList } from "@/components/layout/alert-list";
import { ComparacionPatrimonialCard } from "@/components/layout/comparacion-patrimonial-card";
import { BeneficioAuditoriaCard } from "@/components/layout/beneficio-auditoria-card";
import { AnticipoCard } from "@/components/layout/anticipo-card";
import { StepFooterNav } from "@/components/layout/step-footer-nav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHint, CardTitle } from "@/components/ui/card";
import { GuideBox } from "@/components/ui/guide-box";
import { PageHeader } from "@/components/ui/page-header";
import { useAppStore, useComputed } from "@/lib/store";
import { getArt241Table } from "@/lib/tax/tarifas";
import { CASILLA_LABELS } from "@/lib/tax/engine";
import { formatCOP, formatUvt } from "@/lib/tax/format";
import { uvtFromPesos } from "@/lib/tax/uvt";
import type { ExplicacionTopic } from "@/components/layout/liquidacion-explicacion-modal";
import { BarChart3, FileText, Info, Scale, Sparkles } from "lucide-react";

const TaxCharts = lazy(() =>
  import("@/components/layout/tax-charts").then((m) => ({ default: m.TaxCharts })),
);
const InformeClienteModal = lazy(() =>
  import("@/components/tax/informe-cliente-modal").then((m) => ({ default: m.InformeClienteModal })),
);
const SimuladorSimpleModal = lazy(() =>
  import("@/components/tax/simulador-simple-modal").then((m) => ({ default: m.SimuladorSimpleModal })),
);
const ComparativoMultianualModal = lazy(() =>
  import("@/components/tax/comparativo-multianual-modal").then((m) => ({
    default: m.ComparativoMultianualModal,
  })),
);
const ComparadorReformaModal = lazy(() =>
  import("@/components/tax/comparador-reforma-modal").then((m) => ({
    default: m.ComparadorReformaModal,
  })),
);
const LiquidacionExplicacionModal = lazy(() =>
  import("@/components/layout/liquidacion-explicacion-modal").then((m) => ({
    default: m.LiquidacionExplicacionModal,
  })),
);

export const Route = createFileRoute("/liquidacion")({
  head: () => ({ meta: [{ name: "robots", content: "noindex, nofollow" }] }),
  component: LiquidacionPage,
});

const BLOCKS: { title: string; ids: number[] }[] = [
  { title: "Patrimonio", ids: [29, 30, 31] },
  { title: "Cédula general — trabajo", ids: [32, 33, 34, 35, 36, 37, 38, 40, 41, 42] },
  { title: "Honorarios", ids: [43, 45, 46, 53, 55, 57, 140] },
  { title: "Capital y no laborales", ids: [58, 61, 69, 73, 74, 78, 86, 90] },
  { title: "Depuración cédula general", ids: [28, 91, 92, 93, 96, 97, 98, 139] },
  { title: "Pensiones y dividendos", ids: [99, 102, 103, 107, 108, 111] },
  { title: "Ganancias ocasionales", ids: [112, 113, 114, 115, 127] },
  { title: "Impuesto y saldo", ids: [116, 118, 121, 125, 126, 129, 132, 133, 135, 136, 137, 141] },
];

function LiquidacionPage() {
  const [topic, setTopic] = useState<ExplicacionTopic | null>(null);
  const [informeOpen, setInformeOpen] = useState(false);
  const [simpleOpen, setSimpleOpen] = useState(false);
  const [comparativoOpen, setComparativoOpen] = useState(false);
  const [reformaOpen, setReformaOpen] = useState(false);

  const c = useComputed();
  const d = useAppStore((s) => s.declaration);
  const ov = d.uvtOverrides;
  const tabla241Activa = getArt241Table(c.regime.tabla241Variante);
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Paso 5 · Determinación del Impuesto y Anticipos"
        badge={`AG ${c.year} · ${c.regime.shortLabel} · UVT ${formatCOP(c.uvt)}`}
        title="Liquidación y Anticipos"
        description={`Cálculo progresivo del impuesto según la tabla del Art. 241 E.T. (${c.regime.shortLabel} · UVT AG ${c.year} = ${formatCOP(c.uvt)}; UVT presentación ${c.filingYear} = ${formatCOP(c.uvtFiling)}). Haz clic en cualquier tarjeta para ver su fórmula paso a paso.`}
        actions={
          <>
            <Button
              size="sm"
              onClick={() => setInformeOpen(true)}
              title="Generar certificado e informe ejecutivo para entregar al cliente"
            >
              <FileText className="size-3.5" />
              Informe Cliente (PDF)
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setReformaOpen(true)}
              className="border-forest/35 text-forest"
              title="Comparar el impuesto de este expediente bajo Ley 2277 vs Reforma Ley 2646 (AG 2027)"
            >
              <Sparkles className="size-3.5 text-forest" />
              Impacto Reforma 2646
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setSimpleOpen(true)}
              title="Simular conveniencia entre Régimen Ordinario (210) vs Régimen SIMPLE (260)"
            >
              <Scale className="size-3.5 text-forest" />
              Ordinario vs SIMPLE
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setComparativoOpen(true)}
              title="Ver evolución histórica multianual del contribuyente"
            >
              <BarChart3 className="size-3.5 text-forest" />
              Historial Multianual
            </Button>
          </>
        }
      />

      <GuideBox
        title="Cómo interpretar tu liquidación final (Impuesto, Retenciones y Anticipo)"
        summary="Por qué el impuesto del Art. 241 es marginal por tramos y cómo las retenciones pueden generar saldo a favor."
        citation={`Arts. 241, 236–239, 689-3 y 807 E.T. · ${c.regime.shortLabel}`}
        points={[
          {
            label: "Tarifa marginal (Art. 241 E.T.)",
            detail: `Las primeras ${c.regime.umbralExentoTabla241Uvt.toLocaleString("es-CO")} UVT de renta gravable siempre pagan 0 %. Las tarifas progresivas solo aplican al excedente de cada tramo.`,
          },
          {
            label: "Retenciones ya pagadas (Casilla 132)",
            detail: "Son pagos anticipados que te descontaron durante el año. Si superan tu impuesto neto + anticipo, obtienes Saldo a Favor (Casilla 137).",
          },
          {
            label: "Anticipo y Conciliación",
            detail: "Puedes comparar Procedimiento 1 vs. 2 del Art. 807 para pagar el menor anticipo legal y revisar si tu patrimonio creció justificado.",
          },
        ]}
      />

      {/* Modales Pro (cargados bajo demanda) */}
      <Suspense fallback={null}>
        {informeOpen ? (
          <InformeClienteModal
            isOpen={informeOpen}
            onClose={() => setInformeOpen(false)}
            computed={c}
            declaration={d}
          />
        ) : null}

        {simpleOpen ? (
          <SimuladorSimpleModal
            isOpen={simpleOpen}
            onClose={() => setSimpleOpen(false)}
            computed={c}
            declaration={d}
          />
        ) : null}

        {comparativoOpen ? (
          <ComparativoMultianualModal
            isOpen={comparativoOpen}
            onClose={() => setComparativoOpen(false)}
          />
        ) : null}

        {reformaOpen ? (
          <ComparadorReformaModal
            isOpen={reformaOpen}
            onClose={() => setReformaOpen(false)}
            declaration={d}
            computed={c}
          />
        ) : null}
      </Suspense>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {/* Tarjeta 1: Renta Líquida Gravable */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => setTopic("renta-gravable")}
          onKeyDown={(e) => e.key === "Enter" && setTopic("renta-gravable")}
          className="cursor-pointer group text-left rounded-2xl border border-line bg-surface p-4 shadow-sm hover:border-forest/50 hover:shadow-md hover:-translate-y-0.5 transition-all focus:outline-none focus:ring-2 focus:ring-forest/30 min-w-0"
          title="Haz clic para ver la fórmula y explicación técnica de la Casilla 97"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted group-hover:text-forest transition-colors leading-tight">
              Renta Líquida Gravable
            </p>
            <span className="font-mono text-[10px] font-bold bg-surface px-1.5 py-0.5 rounded border border-line text-muted group-hover:border-forest/40 group-hover:text-forest transition-colors shrink-0 whitespace-nowrap">
              Casilla 97
            </span>
          </div>
          <p className="mt-2 font-display text-2xl 2xl:text-[26px] font-bold tabular-nums text-ink whitespace-nowrap">{formatCOP(c.rentaLiquidaGravable)}</p>
          <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-muted">
            <span className="truncate">{formatUvt(uvtFromPesos(c.rentaLiquidaGravable, c.year, ov))} · Base Cédula General</span>
            <span className="text-[10px] font-semibold text-forest flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0 whitespace-nowrap">
              <Info className="size-3" /> Ver fórmula
            </span>
          </div>
        </div>

        {/* Tarjeta 2: Impuesto Neto de Renta */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => setTopic("impuesto-neto")}
          onKeyDown={(e) => e.key === "Enter" && setTopic("impuesto-neto")}
          className="cursor-pointer group text-left rounded-2xl border border-line bg-surface p-4 shadow-sm hover:border-forest/50 hover:shadow-md hover:-translate-y-0.5 transition-all focus:outline-none focus:ring-2 focus:ring-forest/30 min-w-0"
          title="Haz clic para ver cómo opera la tabla del Art. 241 E.T. y la tarifa del 0%"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted group-hover:text-forest transition-colors leading-tight">
              Impuesto Neto de Renta
            </p>
            <span className="font-mono text-[10px] font-bold bg-surface px-1.5 py-0.5 rounded border border-line text-muted group-hover:border-forest/40 group-hover:text-forest transition-colors shrink-0 whitespace-nowrap">
              Casilla 126
            </span>
          </div>
          <p className="mt-2 font-display text-2xl 2xl:text-[26px] font-bold tabular-nums text-ink whitespace-nowrap">{formatCOP(c.impuestoNeto)}</p>
          <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-muted">
            <span className="truncate">Art. 241 E.T. · Tarifa 0 % (≤ {c.regime.umbralExentoTabla241Uvt.toLocaleString("es-CO")} UVT)</span>
            <span className="text-[10px] font-semibold text-forest flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0 whitespace-nowrap">
              <Info className="size-3" /> Ver tabla
            </span>
          </div>
        </div>

        {/* Tarjeta 3: Anticipo Año Siguiente */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => setTopic("anticipo")}
          onKeyDown={(e) => e.key === "Enter" && setTopic("anticipo")}
          className="cursor-pointer group text-left rounded-2xl border border-line bg-surface p-4 shadow-sm hover:border-forest/50 hover:shadow-md hover:-translate-y-0.5 transition-all focus:outline-none focus:ring-2 focus:ring-forest/30 min-w-0"
          title="Haz clic para ver el procedimiento de cálculo del Anticipo (Art. 807 E.T.)"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted group-hover:text-forest transition-colors leading-tight">
              Anticipo Año Siguiente
            </p>
            <span className="font-mono text-[10px] font-bold bg-surface px-1.5 py-0.5 rounded border border-line text-muted group-hover:border-forest/40 group-hover:text-forest transition-colors shrink-0 whitespace-nowrap">
              Casilla 133
            </span>
          </div>
          <p className="mt-2 font-display text-2xl 2xl:text-[26px] font-bold tabular-nums text-ink whitespace-nowrap">{formatCOP(c.casillas[133] ?? 0)}</p>
          <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-muted">
            <span className="truncate">Art. 807 E.T. · Anticipo AG {c.filingYear}</span>
            <span className="text-[10px] font-semibold text-forest flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0 whitespace-nowrap">
              <Info className="size-3" /> Ver cálculo
            </span>
          </div>
        </div>

        {/* Tarjeta 4: Total Saldo a Pagar / a Favor */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => setTopic("saldo-pagar")}
          onKeyDown={(e) => e.key === "Enter" && setTopic("saldo-pagar")}
          className={`cursor-pointer group text-left rounded-2xl border p-4 shadow-sm hover:border-forest/50 hover:shadow-md hover:-translate-y-0.5 transition-all focus:outline-none focus:ring-2 focus:ring-forest/30 min-w-0 ${
            c.saldoPagar > 0
              ? "border-stamp/30 bg-stamp-mist/70"
              : c.saldoFavor > 0
                ? "border-ok/30 bg-ok-mist/70"
                : "border-line bg-surface"
          }`}
          title="Haz clic para ver la fórmula de cierre de saldos a pagar / a favor"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted group-hover:text-forest transition-colors leading-tight">
              {c.saldoPagar > 0 ? "Total Saldo a Pagar" : c.saldoFavor > 0 ? "Total Saldo a Favor" : "Total Saldo a Pagar"}
            </p>
            <span className="font-mono text-[10px] font-bold bg-surface px-1.5 py-0.5 rounded border border-line text-muted group-hover:border-forest/40 group-hover:text-forest transition-colors shrink-0 whitespace-nowrap">
              {c.saldoPagar > 0 ? "Casilla 136" : c.saldoFavor > 0 ? "Casilla 137" : "Casilla 136"}
            </span>
          </div>
          <p className={`mt-2 font-display text-2xl 2xl:text-[26px] font-bold tabular-nums whitespace-nowrap ${c.saldoPagar > 0 ? "text-stamp" : c.saldoFavor > 0 ? "text-ok" : "text-ink"}`}>
            {formatCOP(c.saldoPagar || c.saldoFavor)}
          </p>
          <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-muted">
            <span className="truncate">{c.saldoPagar > 0 ? "Impuesto + Anticipo − Retenciones" : c.saldoFavor > 0 ? "Retenciones superiores al impuesto" : "Sin impuesto a cargo"}</span>
            <span className="text-[10px] font-semibold text-forest flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0 whitespace-nowrap">
              <Info className="size-3" /> Ver cierre
            </span>
          </div>
        </div>
      </div>

      {/* Modal Interactivo de Explicación Técnica y Fórmulas */}
      <Suspense fallback={null}>
        {topic ? (
          <LiquidacionExplicacionModal
            topic={topic}
            onClose={() => setTopic(null)}
            computed={c}
            declaration={d}
          />
        ) : null}
      </Suspense>

      {/* Analítica visual con Recharts (cargada bajo demanda) */}
      <Suspense
        fallback={
          <div className="h-64 animate-pulse rounded-2xl border border-line bg-surface p-6" />
        }
      >
        <TaxCharts computed={c} declaration={d} />
      </Suspense>

      {/* Conciliación Patrimonial (Arts. 236 a 239 E.T.) */}
      <ComparacionPatrimonialCard />

      {/* Beneficio de Auditoría y Sanciones (Arts. 689-3 y 641 E.T.) */}
      <BeneficioAuditoriaCard />

      {/* Anticipo de Renta año siguiente (Art. 807 E.T.) */}
      <AnticipoCard />

      <DepuracionCard />

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-lg">
            Tabla art. 241 E.T. ({c.regime.usaTablaFuerzaPublica ? "Parágrafo Fuerza Pública · Ley 2646" : c.regime.shortLabel})
          </CardTitle>
          <Badge tone="forest" className="text-[11px]">
            {tabla241Activa.length} tramos · Exento hasta {c.regime.umbralExentoTabla241Uvt.toLocaleString("es-CO")} UVT
          </Badge>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-[11px] uppercase tracking-[0.12em] text-muted">
              <tr>
                <th className="py-2">Desde UVT</th>
                <th>Hasta</th>
                <th>Tarifa</th>
                <th>Más</th>
              </tr>
            </thead>
            <tbody>
              {tabla241Activa.map((b) => (
                <tr key={b.from} className="border-t border-line">
                  <td className="py-2 tabular-nums">{b.from}</td>
                  <td className="tabular-nums">{b.to ?? "en adelante"}</td>
                  <td>{Math.round(b.rate * 100)} %</td>
                  <td className="tabular-nums">{b.plusUvt ? `${b.plusUvt} UVT` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {BLOCKS.map((b) => (
        <Card key={b.title}>
          <CardTitle className="text-lg">{b.title}</CardTitle>
          <ul className="mt-3 divide-y divide-line">
            {b.ids.map((id) => (
              <li key={id} className="flex items-baseline justify-between gap-3 py-2 text-sm">
                <span>
                  <span className="font-mono text-[10px] text-faint">{id}</span> {CASILLA_LABELS[id]}
                </span>
                <span className="tabular-nums">
                  {id === 140 ? (c.casillas[id] ? "X" : "—") : formatCOP(c.casillas[id] ?? 0)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ))}

      <section>
        <div className="mb-3 flex items-center gap-2">
          <h2 className="font-display text-2xl">Por qué quedó así</h2>
          <Badge tone="forest">{c.alerts.length}</Badge>
        </div>
        <AlertList alerts={c.alerts} />
      </section>

      {/* Navegación entre pasos */}
      <StepFooterNav
        prev={{
          to: "/cedulas",
          step: "04",
          eyebrow: "Paso anterior",
          label: "Depuración Cedular",
        }}
        next={{
          to: "/formulario",
          step: "06",
          eyebrow: "Siguiente paso",
          label: "Formulario 210 DIAN",
        }}
      />
    </div>
  );
}

function DepuracionCard() {
  const c = useComputed();
  const d = c.depuracion;
  const tope40Str = d.topeGlobalUvt.toLocaleString("es-CO");
  const rows: { k: string; v: number; hint?: string }[] = [
    { k: "Ingresos brutos cédula general", v: d.ingresosBrutos },
    { k: "(−) Ingresos no constitutivos (Salud, Pensión, Inflación Art. 38)", v: d.incrngo },
    { k: "Base neta para el límite del 40 % (Subtotal)", v: d.subtotal },
    { k: `Tope conjunto del 40 % (máx. ${tope40Str} UVT)`, v: d.poolLimit, hint: `40 % = ${formatCOP(d.cuarentaPct)} · ${tope40Str} UVT = ${formatCOP(d.tope1340)}` },
    { k: "Exentas y deducciones independientes (fuera del 40 %)", v: d.ilimitadas, hint: "Indemnizaciones laborales, gastos de representación, CAN." },
    { k: `Deducción dependientes adicionales (${d.dependientesUvtUnit} UVT c/u · Casilla 139)`, v: d.dependientes72 },
    { k: "1 % compras con factura electrónica (Casilla 28)", v: d.facturaElectronica, hint: "Deducción especial independiente (Art. 336 num. 5)." },
    { k: "Rentas exentas y deducciones imputables (Casilla 92)", v: d.total92 },
  ];
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle>Depuración y Límite del 40 % / {tope40Str} UVT</CardTitle>
          <CardHint>Art. 336 E.T. ({c.regime.shortLabel}) y Art. 1.2.1.20.4 DUR 1625. Metodología oficial de depuración de la Cédula General DIAN.</CardHint>
        </div>
        <Link to="/cedulas" className="text-sm text-forest underline-offset-2 hover:underline">
          Ver matriz cedular
        </Link>
      </div>
      <ul className="mt-3 divide-y divide-line">
        {rows.map((r) => (
          <li key={r.k} className="flex items-baseline justify-between gap-3 py-2 text-sm">
            <span>
              {r.k}
              {r.hint ? <span className="mt-0.5 block text-[11px] text-muted">{r.hint}</span> : null}
            </span>
            <span className="tabular-nums">{formatCOP(r.v)}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
