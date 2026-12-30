import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  Calculator,
  CalendarDays,
  CheckCircle2,
  ClipboardPen,
  FileCheck,
  FileSpreadsheet,
  FileStack,
  FileUp,
  Gauge,
  Info,
  Landmark,
  Layers,
  Lock,
  Play,
  Scale,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
  Zap,
} from "lucide-react";
import { lazy, Suspense, useState } from "react";
import { AlertList } from "@/components/layout/alert-list";
import { DeadlineLookup } from "@/components/layout/deadline-lookup";
import { UvtPanel } from "@/components/layout/uvt-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHint, CardTitle } from "@/components/ui/card";
import { GuideBox } from "@/components/ui/guide-box";
import { MetricCard } from "@/components/ui/metric-card";
import { auditExpediente, findingsSummary } from "@/lib/docs/audit";
import { useAppStore, useComputed } from "@/lib/store";
import { getCalendarInfo } from "@/lib/tax/calendar";
import { getComponenteInflacionario } from "@/lib/tax/componente-inflacionario";
import { getFormulario210Meta } from "@/lib/tax/dian-registry";
import { CASILLA_LABELS } from "@/lib/tax/engine";
import { formatCOP, formatUvt } from "@/lib/tax/format";
import { uvtEntry, uvtFromPesos } from "@/lib/tax/uvt";

const ExogenaImportModal = lazy(() =>
  import("@/components/layout/exogena-import-modal").then((m) => ({
    default: m.ExogenaImportModal,
  })),
);
const ClientChecklistModal = lazy(() =>
  import("@/components/layout/client-checklist-modal").then((m) => ({
    default: m.ClientChecklistModal,
  })),
);
const GeminiAsistenteModal = lazy(() =>
  import("@/components/layout/gemini-asistente-modal").then((m) => ({
    default: m.GeminiAsistenteModal,
  })),
);

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [{ property: "og:url", content: "https://decrenta.tributoapp.me/" }],
    links: [{ rel: "canonical", href: "https://decrenta.tributoapp.me/" }],
  }),
  component: Home,
});

function Home() {
  const [exogenaOpen, setExogenaOpen] = useState(false);
  const [checklistOpen, setChecklistOpen] = useState(false);
  const [geminiOpen, setGeminiOpen] = useState(false);

  const [simPatrimonio, setSimPatrimonio] = useState<number>(180_000_000);
  const [simIngresos, setSimIngresos] = useState<number>(55_000_000);
  const [simCompras, setSimCompras] = useState<number>(30_000_000);

  const d = useAppStore((s) => s.declaration);
  const docs = useAppStore((s) => s.docs);
  const loadExample = useAppStore((s) => s.loadExample);
  const reset = useAppStore((s) => s.reset);
  const computed = useComputed();
  const findings = auditExpediente(d, computed, docs);
  const sum = findingsSummary(findings);

  const calInfo = getCalendarInfo(computed.filingYear);
  const form210Meta = getFormulario210Meta(d.year);
  const compInf = getComponenteInflacionario(d.year);
  const uvtAgMeta = uvtEntry(d.year);
  const uvtFilingMeta = uvtEntry(computed.filingYear);
  const name =
    [d.identity.primerNombre, d.identity.primerApellido].filter(Boolean).join(" ") ||
    "Cliente Principal";

  const uvtVal = computed.uvt;
  const topePatrimonio = computed.regime.topePatrimonioObligadoUvt * uvtVal;
  const topeIngresos = computed.regime.topeIngresosObligadoUvt * uvtVal;
  const topeCompras = computed.regime.topeMovimientosObligadoUvt * uvtVal;

  const simObligado =
    simPatrimonio >= topePatrimonio ||
    simIngresos >= topeIngresos ||
    simCompras >= topeCompras;

  const patPct = Math.min(100, Math.round((simPatrimonio / Math.max(topePatrimonio, 1)) * 100));
  const ingPct = Math.min(100, Math.round((simIngresos / Math.max(topeIngresos, 1)) * 100));
  const comPct = Math.min(100, Math.round((simCompras / Math.max(topeCompras, 1)) * 100));

  return (
    <div className="space-y-8">
      <Suspense fallback={null}>
        {exogenaOpen ? (
          <ExogenaImportModal isOpen={exogenaOpen} onClose={() => setExogenaOpen(false)} />
        ) : null}
        {checklistOpen ? (
          <ClientChecklistModal isOpen={checklistOpen} onClose={() => setChecklistOpen(false)} />
        ) : null}
        {geminiOpen ? (
          <GeminiAsistenteModal isOpen={geminiOpen} onClose={() => setGeminiOpen(false)} />
        ) : null}
      </Suspense>

      {/* =========================================================================
          1. HERO EDITORIAL FINTECH (Compacto, equilibrado y 100 % responsivo)
         ========================================================================= */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-hero text-white shadow-(--shadow-emerald) border border-white/10">
        <div className="bg-grid-subtle p-4 sm:p-5 lg:p-6">
          <div className="grid gap-5 xl:grid-cols-[1.22fr_0.78fr] xl:items-center">
            {/* Columna Izquierda */}
            <div className="space-y-3.5 min-w-0">
              <div className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-xl sm:rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold text-emerald-100 backdrop-blur-md">
                <span className="inline-flex items-center gap-1.5 font-mono">
                  <span className="size-1.5 rounded-full bg-emerald-400" />
                  AG {d.year} · UVT {formatCOP(computed.uvt)}
                </span>
                <span className="hidden sm:inline text-white/30">|</span>
                <span className="text-amber-300">{computed.regime.shortLabel} · Bot DIAN</span>
              </div>

              <h1 className="font-display text-2xl sm:text-[28px] lg:text-[32px] font-extrabold leading-[1.12] tracking-tight text-white">
                Declaración de Renta 210,{" "}
                <span className="text-gradient-gold">clara, guiada y blindada</span> ante la DIAN.
              </h1>

              <p className="max-w-xl text-xs sm:text-[13.5px] leading-relaxed text-emerald-50/85">
                Importa la <strong className="text-white">Exógena en Excel</strong>, depura tus cédulas con el motor multirrégimen (<strong className="text-white">{computed.regime.shortLabel}</strong>) y genera el{" "}
                <strong className="text-white">Formulario 210 oficial en PDF, Excel y XML Muisca</strong>.
              </p>

              {/* Acciones Principales */}
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <Button
                  asChild
                  size="sm"
                  className="h-10 bg-white text-[#07332b] hover:bg-emerald-50 font-bold shadow-md gap-1.5 px-4 text-xs sm:text-sm"
                >
                  <Link to="/declaracion">
                    <Zap className="size-4 text-[#0c4a3e]" />
                    <span>Iniciar Declaración</span>
                  </Link>
                </Button>

                <Button
                  onClick={() => setExogenaOpen(true)}
                  size="sm"
                  variant="outline"
                  className="h-10 border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white backdrop-blur-sm gap-1.5 px-4 text-xs sm:text-sm"
                >
                  <FileSpreadsheet className="size-4 text-emerald-300" />
                  <span>Importar Exógena</span>
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-2 border-t border-white/12 text-[11.5px] text-emerald-100/80">
                <button
                  type="button"
                  onClick={loadExample}
                  className="inline-flex items-center gap-1.5 font-semibold text-amber-200 hover:text-amber-100 transition-colors"
                >
                  <Play className="size-3 fill-current" />
                  Cargar caso de ejemplo
                </button>
                <button
                  type="button"
                  onClick={() => setChecklistOpen(true)}
                  className="inline-flex items-center gap-1.5 font-semibold text-emerald-100 hover:text-white transition-colors"
                >
                  <FileCheck className="size-3.5 text-emerald-300" />
                  Checklist de documentos
                </button>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="size-3.5 text-emerald-300" />
                  100 % privado en tu dispositivo
                </span>
              </div>
            </div>

            {/* Columna Derecha: Vencimiento Integrado + Resumen del Expediente */}
            <div className="grid gap-2.5 md:grid-cols-[1.28fr_0.72fr] xl:grid-cols-1 min-w-0">
              <div className="rounded-xl border border-white/15 bg-black/25 p-3.5 sm:p-4 backdrop-blur-md min-w-0">
                <DeadlineLookup variant="hero" />
              </div>

              <div className="rounded-xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-sm flex flex-col justify-between gap-2.5 min-w-0">
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <span className="text-[10px] uppercase font-bold tracking-[0.14em] text-emerald-200/80 block">
                      Expediente Activo
                    </span>
                    <p className="font-display text-sm font-bold text-white truncate">{name}</p>
                    <p className="font-mono text-[11px] text-emerald-100/75 truncate">
                      NIT: {d.identity.nit || "Sin registrar"}
                    </p>
                  </div>
                  <Link
                    to="/declaracion"
                    className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-100 hover:bg-white/20 hover:text-white transition-colors shrink-0 whitespace-nowrap"
                  >
                    <ClipboardPen className="size-3" />
                    <span>Abrir 210</span>
                  </Link>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-white/12 pt-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-200 whitespace-nowrap">
                    <span
                      className={`size-1.5 rounded-full shrink-0 ${
                        computed.saldoPagar > 0
                          ? "bg-rose-400"
                          : computed.saldoFavor > 0
                            ? "bg-emerald-400"
                            : "bg-amber-300"
                      }`}
                    />
                    {computed.saldoPagar > 0
                      ? "Saldo a pagar"
                      : computed.saldoFavor > 0
                        ? "Saldo a favor"
                        : "Impuesto a cargo"}
                  </span>
                  <span className="font-mono text-sm sm:text-[15px] font-bold tabular-nums text-white whitespace-nowrap">
                    {formatCOP(computed.saldoPagar || computed.saldoFavor || computed.impuestoCargo)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          2. INDICADORES FINANCIEROS EN VIVO (KPI BENTO)
         ========================================================================= */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Patrimonio Líquido"
          value={formatCOP(computed.casillas[31] ?? 0)}
          hint={formatUvt(uvtFromPesos(computed.casillas[31] ?? 0, d.year, d.uvtOverrides))}
          casilla="c. 31"
          icon={Landmark}
        />
        <MetricCard
          label="Renta Gravable"
          value={formatCOP(computed.rentaLiquidaGravable)}
          hint={CASILLA_LABELS[97]}
          casilla="c. 97"
          icon={Layers}
        />
        <MetricCard
          label="Impuesto Neto"
          value={formatCOP(computed.impuestoNeto)}
          hint={`Art. 241 E.T. · UVT AG ${d.year}`}
          casilla="c. 126"
          icon={TrendingUp}
        />
        <MetricCard
          label={
            computed.saldoPagar > 0
              ? "Saldo a Pagar"
              : computed.saldoFavor > 0
                ? "Saldo a Favor"
                : "Impuesto a Cargo"
          }
          value={formatCOP(computed.saldoPagar || computed.saldoFavor || computed.impuestoCargo)}
          hint={
            computed.saldoPagar > 0
              ? "Valor neto a pagar en Formulario 490"
              : computed.saldoFavor > 0
                ? "Disponible para imputar o solicitar devolución"
                : "Sin saldo pendiente por pagar"
          }
          casilla={
            computed.saldoPagar > 0 ? "c. 136" : computed.saldoFavor > 0 ? "c. 137" : "c. 129"
          }
          icon={Wallet}
          tone={computed.saldoPagar > 0 ? "stamp" : computed.saldoFavor > 0 ? "ok" : "forest"}
        />
      </section>

      {/* Guía explicativa para quienes declaran por primera vez o buscan claridad */}
      <GuideBox
        title="¿Cómo funciona la Declaración de Renta en Colombia? (Explicación en 30 segundos)"
        summary="Entiende en lenguaje claro qué revisa la DIAN, por qué declarar no siempre es pagar y cómo usar DeclaraPro."
        citation={`Arts. 26, 206, 241, 336, 592 y 594-3 del Estatuto Tributario · ${computed.regime.shortLabel}`}
        points={[
          {
            label: "1. Declarar no siempre significa pagar",
            detail:
              "Si superas uno de los topes de ley debes presentar el Formulario 210, pero tus deducciones, rentas exentas y retenciones ya pagadas pueden dejar tu saldo en $ 0 o incluso a favor.",
          },
          {
            label: `2. ¿Qué entra al límite del 40 % / ${computed.regime.topeGlobal40Uvt.toLocaleString("es-CO")} UVT?`,
            detail:
              `Intereses de vivienda, medicina prepagada, cuentas AFC y el 25 % exento laboral (${computed.regime.topeExenta25Uvt} UVT) se suman hasta el tope. Los dependientes (${computed.regime.dependienteAdicionalUvt} UVT c/u) y el 1 % de factura electrónica van por fuera.`,
          },
          {
            label: "3. Multianual y multirrégimen (Ley 2277 & Ley 2646)",
            detail:
              "Liquida AG ≤ 2026 con Ley 2277 y AG 2027+ con la Reforma Ley 2646 de 2026 (UVT 2027 = $ 55.673), o compara ambos regímenes en vivo.",
          },
        ]}
      />

      {/* =========================================================================
          3. SIMULADOR EXPRÉS "¿DEBES DECLARAR RENTA?"
         ========================================================================= */}
      <section className="rounded-2xl bg-surface p-5 sm:p-6 shadow-(--shadow-raise) space-y-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-line pb-4">
          <div className="space-y-1">
            <Badge tone="forest">
              <Calculator className="size-3" />
              Simulador Exprés en Vivo
            </Badge>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-ink">
              ¿Debes declarar renta por el Año Gravable {d.year}?
            </h2>
            <p className="text-xs sm:text-sm text-muted">
              Desliza tus cifras aproximadas para verificar al instante los topes legales con la UVT de {d.year} ({formatCOP(uvtVal)}).
            </p>
          </div>

          <div
            className={`shrink-0 rounded-2xl border px-4 py-3 flex items-center gap-3 transition-colors ${
              simObligado
                ? "bg-warn-mist border-warn/30 text-warn"
                : "bg-ok-mist border-ok/30 text-ok"
            }`}
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-surface/80">
              {simObligado ? (
                <AlertTriangle className="size-5" />
              ) : (
                <CheckCircle2 className="size-5" />
              )}
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider">
                {simObligado ? "Estás obligado a declarar" : "No obligado por estos topes"}
              </p>
              <p className="text-[11px] opacity-85">
                {simObligado
                  ? "Superas al menos 1 umbral legal DIAN"
                  : "Tus cifras están debajo de los umbrales"}
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              label: "Patrimonio Bruto (Bienes)",
              value: simPatrimonio,
              setValue: setSimPatrimonio,
              max: 500_000_000,
              step: 5_000_000,
              tope: topePatrimonio,
              uvtLabel: `${computed.regime.topePatrimonioObligadoUvt.toLocaleString("es-CO")} UVT`,
              pct: patPct,
              exceeded: simPatrimonio >= topePatrimonio,
            },
            {
              label: "Ingresos Brutos Anuales",
              value: simIngresos,
              setValue: setSimIngresos,
              max: 200_000_000,
              step: 2_000_000,
              tope: topeIngresos,
              uvtLabel: `${computed.regime.topeIngresosObligadoUvt.toLocaleString("es-CO")} UVT`,
              pct: ingPct,
              exceeded: simIngresos >= topeIngresos,
            },
            {
              label: "Compras / Consignaciones",
              value: simCompras,
              setValue: setSimCompras,
              max: 200_000_000,
              step: 2_000_000,
              tope: topeCompras,
              uvtLabel: `${computed.regime.topeMovimientosObligadoUvt.toLocaleString("es-CO")} UVT`,
              pct: comPct,
              exceeded: simCompras >= topeCompras,
            },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-line bg-bg/60 p-4 space-y-2.5"
            >
              <div className="flex justify-between items-baseline gap-2 text-xs">
                <span className="font-semibold text-ink">{item.label}</span>
                <span className="font-mono font-bold tabular-nums text-forest">
                  {formatCOP(item.value)}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max={item.max}
                step={item.step}
                value={item.value}
                onChange={(e) => item.setValue(Number(e.target.value))}
                aria-label={item.label}
                className="w-full cursor-pointer"
              />
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-bg-raised">
                <div
                  className={`h-full rounded-full transition-[width] duration-150 ${
                    item.exceeded ? "bg-warn" : "bg-ok"
                  }`}
                  style={{ width: `${item.pct}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-muted">
                <span>
                  Tope: {formatCOP(item.tope)} ({item.uvtLabel})
                </span>
                <span className={item.exceeded ? "text-warn font-bold" : "text-ok font-semibold"}>
                  {item.exceeded ? "Supera tope" : "Bajo el tope"}
                </span>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3.5 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5">
            <Info className="size-4 text-forest shrink-0" />
            ¿Necesitas verificar los 5 topes oficiales (incluyendo tarjeta de crédito y compras totales)?
          </span>
          <Button asChild size="sm" variant="outline" className="gap-1.5">
            <Link to="/topes">
              <Gauge className="size-3.5 text-forest" />
              <span>Diagnóstico Completo de Topes</span>
            </Link>
          </Button>
        </div>
      </section>

      {/* =========================================================================
          4. FLUJO GUIADO EN 4 ETAPAS CLARAS
         ========================================================================= */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-forest">
              Paso a paso sin enredos
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-ink">
              Ruta Guiada de Liquidación
            </h2>
          </div>
          <p className="text-xs text-muted">
            Sigue este orden para preparar tu Formulario 210 con respaldo documental.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            {
              step: "01",
              to: "/documentos",
              badge: "Exógena & Docs",
              tone: "ok" as const,
              title: "Carga de Soportes",
              desc: "Sube el Excel de Exógena DIAN o certificados. El motor clasifica ingresos, cuentas, deudas y retenciones.",
              cta: "Cargar archivos",
              ctaIcon: FileUp,
            },
            {
              step: "02",
              to: "/declaracion",
              badge: "Formulario 210",
              tone: "forest" as const,
              title: "Captura y Cédulas",
              desc: "Diligencia patrimonio, trabajo, honorarios, capital, dividendos y ganancias ocasionales con ayudas por casilla.",
              cta: "Diligenciar casillas",
              ctaIcon: ClipboardPen,
            },
            {
              step: "03",
              to: "/cedulas",
              badge: computed.regime.shortLabel,
              tone: "gold" as const,
              title: "Exenciones y Límites",
              desc: `Visualiza la depuración del 25 % laboral (${computed.regime.topeExenta25Uvt} UVT), dependientes (${computed.regime.dependienteAdicionalUvt} UVT), 1 % FE y el tope del 40 % / ${computed.regime.topeGlobal40Uvt.toLocaleString("es-CO")} UVT.`,
              cta: "Ver depuración",
              ctaIcon: Scale,
            },
            {
              step: "04",
              to: "/formulario",
              badge: "Radicación",
              tone: "stamp" as const,
              title: "Descarga Oficial DIAN",
              desc: "Exporta tu PDF oficial 210, Excel formulado, XML Muisca e Informe Ejecutivo listo para entregar.",
              cta: "Generar descargables",
              ctaIcon: FileCheck,
            },
          ].map((card) => {
            const CtaIcon = card.ctaIcon;
            return (
              <Link key={card.step} to={card.to} className="group block">
                <Card className="h-full hover-lift flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex size-8 items-center justify-center rounded-xl bg-forest-mist font-mono text-xs font-bold text-forest">
                        {card.step}
                      </span>
                      <Badge tone={card.tone}>{card.badge}</Badge>
                    </div>
                    <h3 className="mt-3.5 font-display text-base font-bold text-ink group-hover:text-forest transition-colors">
                      {card.title}
                    </h3>
                    <p className="mt-1.5 text-xs text-muted leading-relaxed">{card.desc}</p>
                  </div>
                  <div className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-forest/20 bg-forest-mist/70 px-3 py-1.5 text-xs font-semibold text-forest-deep group-hover:border-forest group-hover:bg-forest group-hover:text-primary-fg transition-colors">
                    <CtaIcon className="size-3.5 shrink-0" />
                    <span>{card.cta}</span>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      </section>

      {/* =========================================================================
          5. PANEL UVT MULTIANUAL & BOT NORMATIVO DIAN
         ========================================================================= */}
      <UvtPanel />

      {/* =========================================================================
          6. EXPEDIENTE ACTIVO + ESPECIALISTA IA GEMINI
         ========================================================================= */}
      <section className="grid gap-4 xl:grid-cols-[1.18fr_0.82fr]">
        <Card className="flex flex-col justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle>Expediente de {name}</CardTitle>
                <CardHint>
                  {computed.obligado
                    ? `Obligado a declarar por AG ${d.year} al cruzar al menos un tope legal.`
                    : "Con los datos actuales no se cruza ningún tope de obligación. Puedes declarar voluntariamente."}
                </CardHint>
              </div>
              <Badge tone={computed.obligado ? "stamp" : "ok"}>
                {computed.obligado ? "Obligado" : "Revise topes"}
              </Badge>
            </div>
            <ul className="mt-4 space-y-2 text-sm text-ink-soft">
              {(computed.razonesObligado.length
                ? computed.razonesObligado
                : [
                    "Ingresos, patrimonio, consignaciones, compras y consumos con tarjeta aún no cruzan un umbral legal.",
                  ]
              ).map((r) => (
                <li
                  key={r}
                  className="rounded-lg bg-bg/70 px-3 py-2 text-xs border-l-2 border-forest"
                >
                  {r}
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-wrap gap-2 pt-2 border-t border-line/70">
            <Button asChild size="sm">
              <Link to="/declaracion">Continuar declaración</Link>
            </Button>
            <Button asChild size="sm" variant="secondary">
              <Link to="/documentos">
                <FileStack className="size-3.5" />
                {sum.block + sum.warn > 0 ? `${sum.block + sum.warn} hallazgos` : "Soportes"}
              </Link>
            </Button>
            <Button size="sm" variant="ghost" onClick={reset}>
              Limpiar expediente
            </Button>
          </div>
        </Card>

        <Card className="bg-gradient-emerald-card border border-forest/20 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-xl bg-forest text-primary-fg">
                <Sparkles className="size-4.5" />
              </span>
              <div>
                <Badge tone="gold" className="mb-1">
                  Especialista Tributario IA
                </Badge>
                <CardTitle className="text-lg leading-tight">
                  Copiloto Experto en Renta 210
                </CardTitle>
              </div>
            </div>
            <p className="mt-3 text-xs sm:text-sm leading-relaxed text-ink-soft">
              Entrenado estrictamente en el Estatuto Tributario colombiano, Ley 2277 de 2022, Reforma Ley 2646 de 2026 y las cifras reales de tu Formulario 210. Pregunta sobre deducciones, dependientes, alivios de sanciones o cómo optimizar legalmente tu impuesto.
            </p>
          </div>

          <div className="pt-3 border-t border-forest/15 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-muted">
              Gemini 3.5 · Respuestas con artículos E.T.
            </span>
            <Button onClick={() => setGeminiOpen(true)} size="sm" className="gap-1.5">
              <Sparkles className="size-3.5" />
              <span>Consultar Especialista</span>
            </Button>
          </div>
        </Card>
      </section>

      {/* =========================================================================
          7. ACCESOS DIRECTOS A MÓDULOS CLAVE
         ========================================================================= */}
      <section className="grid gap-4 md:grid-cols-3">
        {[
          {
            to: "/biblioteca",
            icon: Scale,
            title: "Estatuto Tributario y Normas",
            desc: "Índice completo de artículos oficiales DIAN, DUR 1625 y Ley 2277 con buscador instantáneo.",
          },
          {
            to: "/liquidacion",
            icon: Wallet,
            title: "Liquidación Privada y Anticipos",
            desc: `Impuesto neto ${formatCOP(computed.impuestoNeto)}, comparación patrimonial, beneficio de auditoría y anticipo.`,
          },
          {
            to: "/clientes",
            icon: Users,
            title: "Portafolio Multi-Cliente",
            desc: "Administra múltiples contribuyentes y años gravables con traspaso automático al año siguiente.",
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Link key={item.to} to={item.to} className="group block">
              <Card className="h-full hover-lift">
                <span className="flex size-9 items-center justify-center rounded-xl bg-forest-mist text-forest">
                  <Icon className="size-4.5" />
                </span>
                <CardTitle className="mt-3.5 text-base group-hover:text-forest transition-colors">
                  {item.title}
                </CardTitle>
                <CardHint>{item.desc}</CardHint>
              </Card>
            </Link>
          );
        })}
      </section>

      {/* =========================================================================
          8. AUDITORÍA PREVENTIVA ANTI-SANCIONES
         ========================================================================= */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-ink">
              Auditoría Preventiva Anti-Sanciones
            </h2>
            <p className="text-xs text-muted">
              Validaciones automáticas de consistencia patrimonial, soportes y límites legales antes de radicar.
            </p>
          </div>
          <Badge tone={findings.length > 0 ? "warn" : "ok"}>
            {findings.length > 0 ? `${findings.length} Alertas` : "Expediente Limpio"}
          </Badge>
        </div>
        <AlertList
          alerts={(findings.length ? findings : computed.alerts).slice(0, 6).map((a) => ({
            id: a.id,
            level: a.level,
            title: a.title,
            detail: a.detail,
            source: a.source,
          }))}
        />
      </section>

      {/* =========================================================================
          9. BARRA DE AUTORIDAD NORMATIVA DINÁMICA
         ========================================================================= */}
      <section className="rounded-2xl border border-line bg-bg-raised/80 p-5 text-xs leading-relaxed text-muted space-y-2">
        <div className="flex items-center gap-2 text-ink font-bold">
          <Lock className="size-4 text-forest" />
          <span>Privacidad Local y Fuentes Oficiales DIAN</span>
        </div>
        <p>
          <strong>DeclaraPro 210</strong> opera como sistema profesional multianual basado en la estructura oficial del Formulario 210 (<strong>{form210Meta.resolucion}</strong>), el Estatuto Tributario compilado y el DUR 1625 de 2016. Normativa activa para <strong>AG {d.year}</strong> (presentación {computed.filingYear}): UVT {d.year} = <strong>{formatCOP(computed.uvt)}</strong>
          {uvtAgMeta ? ` (${uvtAgMeta.resolucion})` : " (valor parametrizado)"}; UVT {computed.filingYear} ={" "}
          <strong>{formatCOP(computed.uvtFiling)}</strong>
          {uvtFilingMeta ? ` (${uvtFilingMeta.resolucion})` : ""}; Componente inflacionario ={" "}
          <strong>{compInf.percentage} %</strong> ({compInf.decree}). Calendario {computed.filingYear}:{" "}
          <strong>{calInfo.rangeLabel}</strong> ({calInfo.decree}).
        </p>
      </section>
    </div>
  );
}
