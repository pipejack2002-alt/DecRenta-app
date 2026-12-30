import { createFileRoute, Link } from '@tanstack/react-router';
import {
  AlertTriangle,
  Briefcase,
  Calculator,
  Columns2,
  Eye,
  FileText,
  GripVertical,
  History,
  Info,
  Lightbulb,
  Maximize2,
  Settings2,
  Sliders,
  Sparkles,
  Users,
} from "lucide-react";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Group, Panel, Separator, useGroupRef } from "react-resizable-panels";
import { MoneyField, TextField, ToggleField } from "@/components/layout/money-field";
import { StepFooterNav } from "@/components/layout/step-footer-nav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHint, CardTitle } from "@/components/ui/card";
import { GuideBox } from "@/components/ui/guide-box";
import { PageHeader } from "@/components/ui/page-header";
import { ConceptNote, SectionGuide } from "@/components/ui/section-guide";

const CatalogManagerModal = lazy(() =>
  import("@/components/layout/catalog-manager-modal").then((m) => ({
    default: m.CatalogManagerModal,
  })),
);
const CompensacionesDialog = lazy(() =>
  import("@/components/layout/compensaciones-dialog").then((m) => ({
    default: m.CompensacionesDialog,
  })),
);
const LiveFormPreview = lazy(() =>
  import("@/components/layout/live-form-preview").then((m) => ({
    default: m.LiveFormPreview,
  })),
);
const DependientesManagerModal = lazy(() =>
  import("@/components/tax/dependientes-manager-modal").then((m) => ({
    default: m.DependientesManagerModal,
  })),
);
import { useAppStore, useComputed } from "@/lib/store";
import { formatCOP } from "@/lib/tax/format";
import { CASILLA_LABELS } from "@/lib/tax/engine";
import { deadlineForNit, daysUntil, getCalendarInfo, isZonaSismo1226 } from "@/lib/tax/calendar";
import { getComponenteInflacionario } from "@/lib/tax/componente-inflacionario";
import { getSuggestedTaxYears } from "@/lib/tax/dian-registry";
import { type TipoCompensacion } from "@/lib/tax/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/declaracion")({
  head: () => ({ meta: [{ name: "robots", content: "noindex, nofollow" }] }),
  component: DeclaracionPage,
});

const SECTIONS = [
  { id: "id", label: "Identificación" },
  { id: "pat", label: "Patrimonio" },
  { id: "tr", label: "Trabajo" },
  { id: "hon", label: "Honorarios" },
  { id: "cap", label: "Capital" },
  { id: "nl", label: "No laborales" },
  { id: "pen", label: "Pensiones" },
  { id: "div", label: "Dividendos" },
  { id: "go", label: "Ganancia ocasional" },
  { id: "dsc", label: "Descuentos y cierre" },
] as const;

type SectionId = (typeof SECTIONS)[number]["id"];

const DEFAULT_CASILLA_BY_SECTION: Record<SectionId, number> = {
  id: 5,
  pat: 29,
  tr: 32,
  hon: 43,
  cap: 58,
  nl: 74,
  pen: 99,
  div: 107,
  go: 112,
  dsc: 132,
};

function sectionForCasilla(num: number): SectionId | null {
  if (num >= 1 && num <= 28) return "id";
  if (num >= 29 && num <= 31) return "pat";
  if (num >= 32 && num <= 42) return "tr";
  if (num >= 43 && num <= 57) return "hon";
  if (num >= 58 && num <= 73) return "cap";
  if (num >= 74 && num <= 90) return "nl";
  if (num >= 91 && num <= 98) return "tr";
  if (num >= 99 && num <= 103) return "pen";
  if (num >= 104 && num <= 111) return "div";
  if (num >= 112 && num <= 115) return "go";
  if ((num >= 116 && num <= 141) || num === 980) return "dsc";
  return null;
}

function DeclaracionPage() {
  const [sec, setSec] = useState<SectionId>("id");
  const [splitScreen, setSplitScreen] = useState(true);
  const [activeCasilla, setActiveCasilla] = useState<number | null>(null);
  const [splitRatio, setSplitRatio] = useState<number>(46);
  const [isDesktop, setIsDesktop] = useState(true);
  const splitGroupRef = useGroupRef();
  const [previewModalOpen, setPreviewModalOpen] = useState(false);

  function handleLiveCasillaClick(num: number) {
    setActiveCasilla(num);
    const target = sectionForCasilla(num);
    if (target) setSec(target);
  }

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  function applySplitPreset(ratio: number) {
    setSplitRatio(ratio);
    splitGroupRef.current?.setLayout({ form: ratio, preview: 100 - ratio });
  }
  const [compensacionesOpen, setCompensacionesOpen] = useState(false);
  const [initialCompTipo, setInitialCompTipo] = useState<TipoCompensacion>("capital");
  const [catalogModalOpen, setCatalogModalOpen] = useState(false);
  const [catalogModalTab, setCatalogModalTab] = useState<"seccionales" | "ciiu">("seccionales");
  const [dependientesModalOpen, setDependientesModalOpen] = useState(false);
  const [dependientesModalTarget, setDependientesModalTarget] = useState<"trabajo" | "honorarios">("trabajo");
  const d = useAppStore((s) => s.declaration);
  const patch = useAppStore((s) => s.patch);
  const seccionales = useAppStore((s) => s.customSeccionales);
  const ciiuList = useAppStore((s) => s.customCiiu);
  const c = useComputed();
  const y = d.year;

  const [declYearInput, setDeclYearInput] = useState(String(d.year));
  useEffect(() => {
    setDeclYearInput(String(d.year));
  }, [d.year]);

  function openCompensaciones(tipo: TipoCompensacion) {
    setInitialCompTipo(tipo);
    setCompensacionesOpen(true);
  }

  const live = useMemo(() => {
    const pick = (n: number) => ({ n, v: c.casillas[n] ?? 0, l: CASILLA_LABELS[n] });
    return [29, 30, 31, 32, 42, 97, 126, 136, 137].map(pick);
  }, [c.casillas]);

  const fieldGrid = splitScreen ? "grid grid-cols-1 gap-4" : "grid grid-cols-1 xl:grid-cols-2 gap-4";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Paso 3 · Formulario 210 · Año Gravable ${d.year}`}
        badge={`${c.regime.shortLabel} · UVT ${formatCOP(c.uvt)}`}
        title="Diligenciamiento 210"
        description={`Completa las pestañas en orden. El motor aplica automáticamente el 25 % exento laboral (${c.regime.topeExenta25Uvt} UVT), dependientes (${c.regime.dependienteAdicionalUvt} UVT), intereses de vivienda, 1 % factura electrónica y el límite conjunto del 40 % o ${c.regime.topeGlobal40Uvt.toLocaleString("es-CO")} UVT.`}
        actions={
          <>
            <Button
              variant={splitScreen ? "default" : "outline"}
              size="sm"
              onClick={() => setSplitScreen(!splitScreen)}
              title="Alternar vista dividida con el Formulario 210 en tiempo real"
            >
              <Columns2 className="size-4" />
              {splitScreen ? "210 en vivo activo" : "Mostrar 210 en vivo"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPreviewModalOpen(true)}
              title="Previsualizar el Formulario 210 en ventana flotante"
            >
              <Maximize2 className="size-4" />
              Previsualizar 210
            </Button>
          </>
        }
      />

      <GuideBox
        title="Consejos rápidos para diligenciar sin errores"
        summary="No necesitas llenar todas las pestañas: ingresa solo las cédulas en las que tuviste ingresos o bienes."
        citation="Estructura oficial Formulario 210 DIAN · Art. 336 E.T."
        points={[
          {
            label: "Trabajo vs. Honorarios con costos",
            detail: `Si eres independiente y NO restas costos directos, entra por Rentas de Trabajo para aprovechar el 25 % exento (hasta ${c.regime.topeExenta25Uvt} UVT).`,
          },
          {
            label: "Vista dividida 210 en tiempo real",
            detail: "Cada cifra que escribas llena y resalta al instante su casilla oficial en el Formulario 210 DIAN de la derecha. Haz clic en cualquier casilla del 210 para saltar a su sección.",
          },
          {
            label: "Guardado automático local",
            detail: "Cada cifra se guarda al instante en tu navegador y con Ctrl + S puedes forzar respaldo en IndexedDB.",
          },
        ]}
      />

      {/* Barra moderna de control para paneles redimensionables */}
      {splitScreen && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-2 bg-forest-mist/60 border border-forest/25 rounded-xl shadow-xs animate-in fade-in">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-forest flex items-center gap-1.5">
              <Sliders className="size-3.5" />
              Paneles ajustables:
            </span>
            <div className="flex flex-wrap items-center gap-1">
              {[
                { r: 35, label: "35 / 65" },
                { r: 46, label: "46 / 54" },
                { r: 55, label: "55 / 45" },
                { r: 65, label: "65 / 35" },
              ].map((p) => (
                <button
                  key={p.r}
                  type="button"
                  onClick={() => applySplitPreset(p.r)}
                  className={cn(
                    "px-2.5 py-1 text-xs rounded-md font-mono transition-colors",
                    Math.abs(splitRatio - p.r) <= 2
                      ? "bg-forest text-primary-fg font-bold shadow-xs"
                      : "bg-surface border border-line text-ink hover:bg-forest-mist",
                  )}
                  title={`${p.r}% Formulario · ${100 - p.r}% 210 DIAN`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2 ml-auto text-xs text-muted">
            <GripVertical className="size-3.5 text-forest hidden lg:inline" />
            <span className="hidden lg:inline">
              Arrastra la barra central para fijar cualquier ancho ·{" "}
              <strong className="font-mono text-ink">{Math.round(splitRatio)}%</strong> /{" "}
              <strong className="font-mono text-ink">{Math.round(100 - splitRatio)}%</strong>
            </span>
            <span className="lg:hidden">Vista apilada adaptada a pantalla compacta</span>
          </div>
        </div>
      )}

      <div className="-mx-2 flex gap-1.5 overflow-x-auto px-2 pb-1 scrollbar-subtle">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => {
              setSec(s.id);
              setActiveCasilla(DEFAULT_CASILLA_BY_SECTION[s.id]);
            }}
            className={cn(
              "h-9 shrink-0 rounded-lg px-3.5 text-xs font-semibold transition-all",
              sec === s.id
                ? "bg-forest text-primary-fg shadow-xs"
                : "bg-surface text-ink-soft border border-line hover:border-forest/35 hover:text-ink",
            )}
          >
            {s.label}
          </button>
        ))}
      </div>

      {(() => {
        const formSections = (
          <div
            className="w-full min-w-0 space-y-4"
            onFocusCapture={(e) => {
              const target = e.target as HTMLElement | null;
              const attr = target?.closest("[data-field-casilla]")?.getAttribute("data-field-casilla");
              if (attr) {
                const parsed = Number(attr);
                if (Number.isFinite(parsed) && parsed > 0) setActiveCasilla(parsed);
              }
            }}
          >
              {sec === "id" && (
                <Card className="space-y-4 p-4 sm:p-5 min-w-0">
                  <div>
                    <CardTitle>Datos del declarante y encabezado</CardTitle>
                    <CardHint>Deben coincidir exactamente con la hoja principal de tu RUT (casillas 1 a 12 y 24 a 28).</CardHint>
                  </div>

                  <SectionGuide
                    title="Guía práctica · Identificación y año gravable"
                    summary="Aquí defines de quién es la declaración y qué año estás reportando. Con tu cédula o NIT la app calcula automáticamente tu fecha límite ante la DIAN."
                    includes={[
                      "Año gravable que estás declarando (siempre es el año que ya terminó; por ejemplo, en 2026 declaras el año gravable 2025).",
                      "Tu cédula o NIT sin dígito de verificación, tus nombres y apellidos tal como aparecen en el RUT.",
                      "Tu actividad económica principal (CIIU): si eres empleado asalariado casi siempre es 0010 (Asalariados); si eres pensionado es 0020.",
                      "Compras con factura electrónica (Casilla 28): si pediste factura electrónica a tu nombre y pagaste con tarjeta, PSE o transferencia, puedes descontar el 1 %.",
                    ]}
                    excludes={[
                      "No marques '¿Es una corrección?' (Casilla 25) si es la primera vez que presentas la declaración de este año.",
                      "No marques 'Fracción de año siguiente' (Casilla 27) salvo que estés cerrando una sucesión o cancelando el RUT antes de fin de año.",
                    ]}
                    whereToFind="Hoja 1 de tu RUT actualizado en el portal DIAN (casillas 5 a 12, 24 y 46)."
                  />

                  {/* Año gravable y Número de formulario */}
                  <div className={cn("grid gap-4 p-3.5 sm:p-4 bg-muted-mist/40 rounded-xl border border-line min-w-0", splitScreen ? "grid-cols-1" : "md:grid-cols-2")}>
                    <div className="space-y-1.5 min-w-0" data-field-casilla={1}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="text-xs font-semibold uppercase tracking-[0.12em] text-ink block min-w-0">
                          1. Año Gravable (Formulario 210)
                        </label>
                        <span className="text-[11px] font-mono font-bold text-forest-deep px-2 py-0.5 bg-forest-mist rounded-md whitespace-nowrap shrink-0">
                          Presentación en {d.year + 1}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 min-w-0">
                        <select
                          value={getSuggestedTaxYears(d.year).includes(d.year) ? d.year : "custom"}
                          onChange={(e) => {
                            if (e.target.value === "custom") return;
                            const yr = Number(e.target.value);
                            patch((x) => (x.year = yr));
                            setDeclYearInput(String(yr));
                          }}
                          className="h-10 min-w-0 flex-1 w-full rounded-xl border border-line bg-surface px-3 text-xs font-bold text-ink focus:border-forest focus:ring-1 focus:ring-forest cursor-pointer shadow-2xs"
                        >
                          {getSuggestedTaxYears(d.year).map((yr) => (
                            <option key={yr} value={yr}>
                              {yr} (Declara en {yr + 1})
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={4}
                          value={declYearInput}
                          onChange={(e) => {
                            const clean = e.target.value.replace(/\D/g, "").slice(0, 4);
                            setDeclYearInput(clean);
                            const yr = Number(clean);
                            if (yr >= 1990 && yr <= 2099) {
                              patch((x) => (x.year = yr));
                            }
                          }}
                          onBlur={() => {
                            const yr = Number(declYearInput);
                            if (yr >= 1990 && yr <= 2099) patch((x) => (x.year = yr));
                            else setDeclYearInput(String(d.year));
                          }}
                          placeholder="Ej: 2030"
                          title="Escribe cualquier año gravable (2023, 2030, 2040...)"
                          className="h-10 w-20 shrink-0 rounded-xl border border-line bg-surface px-2 text-center font-mono text-xs font-bold text-forest-deep focus:border-forest focus:ring-1 focus:ring-forest shadow-2xs"
                        />
                      </div>
                      <p className="text-[11px] text-muted leading-relaxed">
                        Aplica automáticamente la UVT {d.year} ({formatCOP(c.uvt)}), topes legales y calendario {c.filingYear}.
                      </p>
                    </div>
                    <TextField
                      label="4. Número de formulario (Autogenerado o Manual)"
                      casilla={4}
                      value={d.identity.numeroFormulario || ""}
                      placeholder={`210${d.year}000${d.identity.nit ? d.identity.nit.slice(-5) : "41029"}`}
                      onChange={(v) => patch((x) => (x.identity.numeroFormulario = v))}
                      hint="Si lo dejas vacío, se autogenera según nomenclatura DIAN."
                    />
                  </div>

                  {/* NIT, DV y Nombres */}
                  <div className={fieldGrid}>
                    <TextField
                      label="5. Cédula / NIT (sin DV)"
                      casilla={5}
                      value={d.identity.nit}
                      inputMode="numeric"
                      onChange={(v) => patch((x) => (x.identity.nit = v.replace(/\D/g, "")))}
                      hint={`Los dos últimos dígitos fijan el vencimiento del calendario DIAN ${c.filingYear}.`}
                    />
                    <TextField
                      label="6. DV (Dígito de verificación)"
                      casilla={6}
                      value={d.identity.dv}
                      onChange={(v) => patch((x) => (x.identity.dv = v.slice(0, 1)))}
                    />
                    <TextField label="7. Primer apellido" casilla={7} value={d.identity.primerApellido} onChange={(v) => patch((x) => (x.identity.primerApellido = v))} />
                    <TextField label="8. Segundo apellido" casilla={8} value={d.identity.segundoApellido} onChange={(v) => patch((x) => (x.identity.segundoApellido = v))} />
                    <TextField label="9. Primer nombre" casilla={9} value={d.identity.primerNombre} onChange={(v) => patch((x) => (x.identity.primerNombre = v))} />
                    <TextField label="10. Otros nombres" casilla={10} value={d.identity.otrosNombres} onChange={(v) => patch((x) => (x.identity.otrosNombres = v))} />
                  </div>

                  <DeadlineInline
                    nit={d.identity.nit}
                    seccional={d.identity.dirSeccional}
                    zonaManual={d.identity.zonaSismo1226}
                    filingYear={c.filingYear}
                  />

                  {/* Seccional y Actividad CIIU */}
                  <div className={fieldGrid}>
                <div className="space-y-2 p-3.5 rounded-xl border border-line bg-surface min-w-0" data-field-casilla={12}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink min-w-0">12. Dirección seccional</p>
                    <button
                      type="button"
                      onClick={() => {
                        setCatalogModalTab("seccionales");
                        setCatalogModalOpen(true);
                      }}
                      className="text-[11px] font-semibold text-forest hover:text-forest-deep flex items-center gap-1 bg-forest-mist/70 hover:bg-forest-mist px-2 py-0.5 rounded-md transition-colors shrink-0 whitespace-nowrap"
                      title="Editar o añadir nuevas direcciones seccionales"
                    >
                      <Settings2 className="size-3" /> Gestionar catálogo
                    </button>
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <input
                      type="text"
                      maxLength={3}
                      className="w-14 h-10 px-2 font-mono text-xs font-bold text-center rounded-lg border border-line bg-surface text-ink shadow-2xs shrink-0"
                      value={d.identity.dirSeccional || "02"}
                      onChange={(e) => patch((x) => (x.identity.dirSeccional = e.target.value.replace(/\D/g, "").slice(0, 3)))}
                      placeholder="02"
                      title="Digita el código de seccional directamente"
                    />
                    <select
                      className="h-10 flex-1 min-w-0 w-full truncate rounded-lg border border-line bg-surface px-2.5 text-xs font-medium focus:ring-1 focus:ring-forest"
                      value={d.identity.dirSeccional || "02"}
                      onChange={(e) => patch((x) => (x.identity.dirSeccional = e.target.value))}
                    >
                      {seccionales.map((s) => (
                        <option key={s.code} value={s.code}>
                          {s.code} · {s.name} {s.isCustom ? "(Personalizada)" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-2 p-3.5 rounded-xl border border-line bg-surface min-w-0" data-field-casilla={24}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink min-w-0">24. Actividad económica CIIU</p>
                    <button
                      type="button"
                      onClick={() => {
                        setCatalogModalTab("ciiu");
                        setCatalogModalOpen(true);
                      }}
                      className="text-[11px] font-semibold text-forest hover:text-forest-deep flex items-center gap-1 bg-forest-mist/70 hover:bg-forest-mist px-2 py-0.5 rounded-md transition-colors shrink-0 whitespace-nowrap"
                      title="Editar o añadir nuevas actividades económicas CIIU"
                    >
                      <Settings2 className="size-3" /> Gestionar catálogo
                    </button>
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <input
                      type="text"
                      maxLength={4}
                      className="w-16 h-10 px-2 font-mono text-xs font-bold text-center rounded-lg border border-line bg-surface text-ink shadow-2xs shrink-0"
                      value={d.identity.actividadCiiu || "0010"}
                      onChange={(e) => patch((x) => (x.identity.actividadCiiu = e.target.value.replace(/\D/g, "").slice(0, 4)))}
                      placeholder="0010"
                      title="Digita cualquier código CIIU de 4 dígitos (ej: 0010 para asalariados)"
                    />
                    <select
                      className="h-10 flex-1 min-w-0 w-full truncate rounded-lg border border-line bg-surface px-2.5 text-xs font-medium focus:ring-1 focus:ring-forest"
                      value={d.identity.actividadCiiu || "0010"}
                      onChange={(e) => patch((x) => (x.identity.actividadCiiu = e.target.value))}
                    >
                      {ciiuList.map((s) => (
                        <option key={s.code} value={s.code}>
                          {s.code} · {s.name} {s.isCustom ? "(Personalizada)" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Correcciones y Fracción de año */}
              <div className="p-3 bg-muted-mist/40 rounded-lg border border-line space-y-3">
                <ToggleField
                  label="25. ¿Esta declaración es una corrección? (Art. 588 y 589 E.T.)"
                  hint="Si marcas SÍ, se habilitarán los campos de código de corrección y número de formulario anterior."
                  checked={d.identity.esCorreccion}
                  onChange={(v) => patch((x) => (x.identity.esCorreccion = v))}
                />
                {d.identity.esCorreccion && (
                  <div className="grid gap-4 sm:grid-cols-2 pt-2 border-t border-line">
                    <div className="space-y-1.5">
                      <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted">25. Código de corrección</p>
                      <select
                        className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm"
                        value={d.identity.codCorreccion || "1"}
                        onChange={(e) => patch((x) => (x.identity.codCorreccion = e.target.value))}
                      >
                        <option value="1">1 · Corrección que aumenta impuesto o disminuye saldo a favor (Art. 588)</option>
                        <option value="2">2 · Corrección que disminuye impuesto o aumenta saldo a favor (Art. 589)</option>
                        <option value="3">3 · Corrección por emplazamiento para corregir o auto de inspección (Art. 709 / 713)</option>
                        <option value="4">4 · Otras correcciones autorizadas</option>
                      </select>
                    </div>
                    <TextField
                      label="26. No. Formulario anterior"
                      casilla={26}
                      value={d.identity.formAnterior}
                      placeholder={`Ej. 210${d.year - 1}00041029`}
                      onChange={(v) => patch((x) => (x.identity.formAnterior = v))}
                      hint="Número de autoadhesivo o radicado de la declaración que se corrige."
                    />
                  </div>
                )}

                <ToggleField
                  label="27. ¿Fracción de año gravable siguiente?"
                  hint="Aplica en liquidación de sucesiones ilíquidas durante el transcurso del año o personas que cancelan su RUT."
                  checked={Boolean(d.identity.fraccionAnioSiguiente)}
                  onChange={(v) => patch((x) => (x.identity.fraccionAnioSiguiente = v))}
                />

                <div className="pt-2 border-t border-line">
                  <MoneyField
                    label="28. Compras con Factura Electrónica (Base para deducción del 1 %)"
                    casilla={28}
                    year={y}
                    value={d.trabajo.comprasFacturaElectronica}
                    onChange={(n) => patch((x) => (x.trabajo.comprasFacturaElectronica = n))}
                    hint={`Art. 336 num. 5 E.T. Ingrese el monto de facturación electrónica. Deducción del 1% calculada: ${formatCOP(c.casillas[28] ?? 0)} (tope 240 UVT).`}
                  />
                </div>
              </div>

              {getCalendarInfo(c.filingYear).specialRegimes.some((r) => r.id === "decreto-1226") && (
                <ToggleField
                  label="Domicilio fiscal en zona de plazo especial (Decreto 1226)"
                  hint="Palmira, Tuluá, Buenaventura o Quibdó (además de Cali, Pereira, Armenia, Manizales y Popayán, detectadas por seccional). Plazo especial para NIT terminados en 01–26."
                  checked={d.identity.zonaSismo1226}
                  onChange={(v) => patch((x) => (x.identity.zonaSismo1226 = v))}
                />
              )}
              <ToggleField
                label="Residente fiscal en Colombia"
                hint="Si no lo es, el formulario correcto es el 110, no el 210 (arts. 9 y 10 E.T.)."
                checked={d.identity.residente}
                onChange={(v) => patch((x) => (x.identity.residente = v))}
              />
              <ToggleField
                label="Miembro activo de la Fuerza Pública (FF.MM. o Policía Nacional)"
                hint="Parágrafo Art. 241 y Par. 4 Art. 383 E.T. (Ley 2646 de 2026): conserva la tarifa 0 % hasta 1.090 UVT anuales en lugar del umbral general de 720 UVT."
                checked={Boolean(d.identity.miembroFuerzaPublica)}
                onChange={(v) => patch((x) => (x.identity.miembroFuerzaPublica = v))}
              />
              <ToggleField
                label="Obligado a llevar libros de contabilidad"
                hint="Los no obligados solo pueden solicitar pasivos de fecha cierta (art. 283 E.T. y arts. 48-61 C. Co.)."
                checked={d.identity.llevaLibros}
                onChange={(v) => patch((x) => (x.identity.llevaLibros = v))}
              />
              <ToggleField
                label="Declara por primera vez"
                hint="El anticipo del año siguiente es 25 %, 50 % o 75 % según sea el 1.º, 2.º o 3.er año (instructivo casilla 133)."
                checked={d.identity.primeraVez}
                onChange={(v) => patch((x) => (x.identity.primeraVez = v))}
              />
              <div className="space-y-1.5">
                <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted">Años que lleva declarando</p>
                <div className="grid grid-cols-[repeat(auto-fit,minmax(84px,1fr))] gap-2">
                  {([1, 2, 3] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => patch((x) => (x.identity.aniosDeclarando = n))}
                      className={cn(
                        "min-h-10 h-auto py-2 px-2 rounded-lg border text-xs font-semibold transition-colors text-center leading-tight",
                        d.identity.aniosDeclarando === n
                          ? "border-forest bg-forest text-primary-fg shadow-xs"
                          : "border-line bg-surface text-ink hover:bg-forest-mist/50",
                      )}
                    >
                      {n === 3 ? "3 o más" : `${n} año${n > 1 ? "s" : ""}`}
                    </button>
                  ))}
                </div>
              </div>
            </Card>
          )}

          {sec === "pat" && (
            <Card className="space-y-5 p-4 sm:p-5 min-w-0">
              <div>
                <CardTitle>Patrimonio Bruto y Deudas (Casillas 29 a 31)</CardTitle>
                <CardHint>
                  Foto de todo lo que tienes a tu nombre el 31 de diciembre del año {y} (bienes, saldos en bancos y cesantías acumuladas), menos las deudas que tenías vigentes esa misma noche.
                </CardHint>
              </div>

              <SectionGuide
                title="Guía práctica · Qué es el Patrimonio (foto a 31 de diciembre)"
                summary="El patrimonio NO paga impuesto de renta directamente (salvo si supera el tope del impuesto al patrimonio), pero la DIAN lo cruza contra tus bancos, predial y año anterior."
                includes={[
                  "Saldo exacto que quedó en tus cuentas de ahorro, Nequi, Daviplata, Nu, Lulo o cuentas corrientes la noche del 31 de diciembre.",
                  "Saldo total acumulado en tu fondo de cesantías (Porvenir, Protección, Colfondos, FNA) a 31 de diciembre.",
                  "Tu casa, apartamento o lote: pon el MAYOR valor entre el avalúo catastral del recibo predial y el precio de escritura/compra.",
                  "Carro o moto a tu nombre (por valor de compra en factura o valor declarado el año pasado, NO por valor comercial de revista).",
                  "Deudas reales a 31 de diciembre: saldo de crédito hipotecario, tarjeta de crédito, libre inversión, libranza o préstamos con documento.",
                ]}
                excludes={[
                  "NO pongas aquí lo que te pagaron de salario durante el año (eso va en la pestaña Trabajo).",
                  "NO pongas el dinero que tienes en tu fondo de pensión obligatoria (Colpensiones o fondo privado): eso NO hace parte del patrimonio.",
                  "NO sumes dos veces tu vivienda: el campo 'Casa o apartamento de habitación' es solo informativo y ya debe estar incluido en 'Inmuebles'.",
                ]}
                whereToFind="Certificados tributarios a 31/12 de tus bancos, fondo de cesantías, recibo de impuesto predial, declaración de renta del año pasado y Reporte de Exógena DIAN (Formatos 1019, 1020 y 1009)."
              />

              <h3 className="font-display text-base sm:text-lg font-semibold text-ink">1. Bienes y Derechos Patrimoniales · Casilla 29</h3>
              <div className={fieldGrid}>
                <MoneyField
                  label="Efectivo en caja y moneda extranjera"
                  casilla={29}
                  year={y}
                  value={d.patrimonio.efectivo}
                  onChange={(n) => patch((x) => (x.patrimonio.efectivo = n))}
                  source="Arqueo de efectivo a 31 de diciembre"
                  hint="Dinero físico en efectivo que tenías en tu poder el 31 de diciembre (si tienes dólares o euros, multiplícalos por la TRM del 31/12)."
                />
                <MoneyField
                  label="Cuentas bancarias, billeteras digitales y depósitos de ahorro"
                  casilla={29}
                  year={y}
                  value={d.patrimonio.cuentas}
                  onChange={(n) => patch((x) => (x.patrimonio.cuentas = n))}
                  source="Certificados tributarios bancarios a 31/12 (Bancolombia, Davivienda, Nu, Nequi, Daviplata, Lulo) / Formato 1019"
                  hint="Saldo exacto que quedó el 31 de diciembre en tus cuentas de ahorro, corrientes y billeteras electrónicas (Art. 268 E.T.). NO pongas todo lo que moviste en el año, solo el saldo final."
                />
                <MoneyField
                  label="Saldo acumulado en fondos de cesantías a 31 de diciembre"
                  casilla={29}
                  year={y}
                  value={d.patrimonio.cesantiasFondos || 0}
                  onChange={(n) => patch((x) => (x.patrimonio.cesantiasFondos = n))}
                  source="Certificado de Cesantías a 31/12 (Porvenir, Protección, Colfondos, Skandia, FNA)"
                  hint="Dinero total que tenías guardado en tu fondo de cesantías a 31 de diciembre (incluye lo de años anteriores que no hayas retirado). Es patrimonio tuyo (Arts. 261 y 271 E.T.)."
                />
                <MoneyField
                  label="Inversiones financieras, CDTs, bolsillos y fiducias"
                  casilla={29}
                  year={y}
                  value={d.patrimonio.inversiones}
                  onChange={(n) => patch((x) => (x.patrimonio.inversiones = n))}
                  source="Certificado tributario de CDT, Fiducuenta, Tyba, Trii o fondos de inversión / Formato 1020"
                  hint="Valor de CDTs vigentes, fondos de inversión colectiva, bonos o fiducias a tu nombre el 31 de diciembre (Art. 271 E.T.)."
                />
                <MoneyField
                  label="Inmuebles (Casa, apartamento, lote, finca, parqueadero)"
                  casilla={29}
                  year={y}
                  value={d.patrimonio.inmuebles}
                  onChange={(n) => patch((x) => (x.patrimonio.inmuebles = n))}
                  source="Escritura de compra / Recibo de Impuesto Predial / Declaración anterior"
                  hint="Incluye TODOS tus bienes raíces (incluida tu vivienda principal). Toma el MAYOR entre: costo de compra en escritura, avalúo catastral del predial o valor declarado el año pasado (Arts. 72 y 277 E.T.)."
                />
                <MoneyField
                  label="Dato informativo: ¿Cuánto de lo anterior es tu vivienda principal?"
                  casilla={29}
                  year={y}
                  value={d.patrimonio.viviendaHabitacion}
                  onChange={(n) => patch((x) => (x.patrimonio.viviendaHabitacion = n))}
                  source="Art. 189 lit. f E.T. · Dato informativo (NO se suma dos veces a Casilla 29)"
                  hint="Escribe aquí solo el valor de la casa o apartamento donde vives (ya debe estar sumado en 'Inmuebles' arriba). No aumenta la Casilla 29; solo sirve para el cálculo de renta presuntiva."
                />
                <MoneyField
                  label="Vehículos (Carro, moto, camioneta)"
                  casilla={29}
                  year={y}
                  value={d.patrimonio.vehiculos}
                  onChange={(n) => patch((x) => (x.patrimonio.vehiculos = n))}
                  source="Factura de compra / Promesa o traspaso / Declaración de renta anterior"
                  hint="Valor de compra original del carro o moto (o el valor por el que lo declaraste el año pasado). NO pongas el avalúo comercial ni el valor del impuesto vehicular (Art. 267 E.T.)."
                />
                <MoneyField
                  label="Muebles, enseres, computadores y maquinaria"
                  casilla={29}
                  year={y}
                  value={d.patrimonio.muebles}
                  onChange={(n) => patch((x) => (x.patrimonio.muebles = n))}
                  hint="Equipos de trabajo, maquinaria, muebles de alto valor o herramientas de uso personal o comercial (opcional si es ajuar común de bajo valor)."
                />
                <MoneyField
                  label="Cuentas por cobrar y préstamos que te deben"
                  casilla={29}
                  year={y}
                  value={d.patrimonio.cuentasPorCobrar}
                  onChange={(n) => patch((x) => (x.patrimonio.cuentasPorCobrar = n))}
                  source="Formato 1008 / Pagarés / Letras / Cuentas de cobro pendientes al 31/12"
                  hint="Dinero que otras personas, clientes o tu empleador te debían a 31 de diciembre y aún no te habían pagado (Art. 270 E.T.)."
                />
                <MoneyField
                  label="Criptoactivos y activos digitales"
                  casilla={29}
                  year={y}
                  value={d.patrimonio.cripto}
                  onChange={(n) => patch((x) => (x.patrimonio.cripto = n))}
                  source="Extractos de Binance, Buda, Coinbase o billeteras virtuales a 31/12"
                  hint={
                    c.regime.criptoRegimenArt21_2
                      ? "Art. 21-2 E.T. (Ley 2646 de 2026): declara por costo fiscal de adquisición (promedio ponderado). Se entienden poseídos en el exterior para efectos del Formulario 160 si tus activos externos superan 2.000 UVT."
                      : "Valor por el que compraste tus Bitcoin, Ethereum, USDT u otros criptoactivos que aún tenías el 31 de diciembre (costo fiscal, Art. 267 E.T.)."
                  }
                />
                <MoneyField
                  label="Otros activos y derechos patrimoniales"
                  casilla={29}
                  year={y}
                  value={d.patrimonio.otrosActivos}
                  onChange={(n) => patch((x) => (x.patrimonio.otrosActivos = n))}
                  hint="Semovientes (ganado), joyas, obras de arte, patentes u otros bienes apreciables en dinero que no encajen arriba."
                />
                <MoneyField
                  label="Acciones o aportes en empresas colombianas"
                  casilla={29}
                  year={y}
                  value={d.patrimonio.aportesSociedadesNacionales}
                  onChange={(n) => patch((x) => (x.patrimonio.aportesSociedadesNacionales = n))}
                  source="Certificado accionario (Deceval, empresa SAS/SA) / Formato 1010"
                  hint="Valor de compra de tus acciones en bolsa de Colombia (Ecopetrol, Bancolombia, etc.) o tu participación en una SAS/Ltda."
                />
              </div>

              <h3 className="font-display text-base sm:text-lg font-semibold text-ink pt-4 border-t border-line">2. Deudas y Obligaciones a 31 de diciembre · Casilla 30</h3>
              <div className={fieldGrid}>
                <MoneyField
                  label="Deudas con bancos, tarjetas de crédito y cooperativas"
                  casilla={30}
                  year={y}
                  value={d.patrimonio.obligacionesFinancieras}
                  onChange={(n) => patch((x) => (x.patrimonio.obligacionesFinancieras = n))}
                  source="Certificados tributarios bancarios de deuda a 31/12 / Formato 1009"
                  hint="Saldo exacto que debías el 31 de diciembre en crédito hipotecario, crédito de vehículo, libre inversión, libranzas, ICETEX y tarjetas de crédito (Art. 283 E.T.)."
                />
                <MoneyField
                  label="Deudas con personas, proveedores o empresas"
                  casilla={30}
                  year={y}
                  value={d.patrimonio.cuentasPorPagar}
                  onChange={(n) => patch((x) => (x.patrimonio.cuentasPorPagar = n))}
                  source="Facturas pendientes / Pagaré o contrato autenticado con fecha cierta"
                  hint="Préstamos con familiares, terceros o proveedores que aún debías a 31/12. Si no llevas contabilidad, la DIAN exige documento de fecha cierta (notariado o respaldado)."
                />
                <MoneyField
                  label="Impuestos y gravámenes por pagar a 31/12"
                  casilla={30}
                  year={y}
                  value={d.patrimonio.impuestosPorPagar}
                  onChange={(n) => patch((x) => (x.patrimonio.impuestosPorPagar = n))}
                  source="Liquidaciones oficiales o recibos de impuestos vencidos"
                  hint="Impuestos ya liquidados (predial, vehículo, IVA o renta de años previos) que aún debías el 31 de diciembre."
                />
                <MoneyField
                  label="Otras deudas y pasivos soportados"
                  casilla={30}
                  year={y}
                  value={d.patrimonio.otrasDeudas}
                  onChange={(n) => patch((x) => (x.patrimonio.otrasDeudas = n))}
                  hint="Otras deudas reales y demostrables a 31 de diciembre según Art. 283 E.T."
                />
                <MoneyField
                  label="Patrimonio líquido declarado el año anterior (Casilla 31 anterior)"
                  casilla={31}
                  year={y}
                  value={d.patrimonio.patrimonioLiquidoAnterior}
                  onChange={(n) => patch((x) => (x.patrimonio.patrimonioLiquidoAnterior = n))}
                  source="Casilla 31 de tu Formulario 210 del año anterior (déjalo en 0 si es tu primera vez)"
                  hint="Sirve para verificar que tu patrimonio no creció sin explicación frente a tus ingresos del año (comparación patrimonial, Arts. 236 a 239 E.T.)."
                />
              </div>
            </Card>
          )}

          {sec === "tr" && (
            <Card className="space-y-4 p-4 sm:p-5 min-w-0">
              <div>
                <CardTitle>Rentas de trabajo (Cédula General)</CardTitle>
                <CardHint>
                  Aquí van todos los ingresos que recibiste por tu empleo o contrato laboral (o por honorarios si prefieres el 25 % exento sin descontar costos). El sistema aplica automáticamente los topes legales (Arts. 103, 206 y 336 E.T.).
                </CardHint>
              </div>

              <SectionGuide
                title="Guía práctica · Para trabajadores y áreas de Recursos Humanos"
                summary="Todo lo que una empresa le paga a un empleado por su trabajo va en esta pestaña. Si eres jefe de RRHH o empleado, toma los valores directamente del Certificado de Ingresos y Retenciones (Formato 220)."
                includes={[
                  "Sueldo básico, salario integral, comisiones por ventas, horas extras, recargos nocturnos, dominicales y festivos.",
                  "Prima de servicios (junio y diciembre), vacaciones pagadas, bonificaciones, auxilios (transporte, alimentación, conectividad, rodamiento) y viáticos permanentes.",
                  "Cesantías consignadas al fondo o pagadas en liquidación e intereses sobre cesantías.",
                  "Descuentos obligatorios de nómina hechos AL TRABAJADOR para EPS (salud 4 %) y pensión (4 % + fondo de solidaridad si aplica).",
                  "Honorarios de independiente cuando decides NO restar gastos/costos para aprovechar la renta exenta laboral del 25 %.",
                ]}
                excludes={[
                  "NO pongas intereses de bancos/CDT ni arriendos de casas o locales: regístralos en la pestaña Capital.",
                  "NO pongas ventas de un negocio propio, tienda o comercio: regístralas en la pestaña No laborales.",
                  "NO pongas mesadas si ya eres pensionado: regístralas en la pestaña Pensiones.",
                  "NO sumes los aportes de salud/pensión que pagó el empleador (empresa): solo ingresa lo que te descontaron a ti en tu nómina.",
                ]}
                whereToFind="Certificado de Ingresos y Retenciones (Formato 220) entregado por tu empleador/RRHH, desprendibles de nómina y Exógena DIAN (Formato 2276)."
              />

              <h3 className="font-display text-base sm:text-lg font-semibold text-ink pt-1">1. Ingresos Laborales del Año · Casilla 32</h3>
              <div className={fieldGrid}>
                <MoneyField
                  label="Sueldo básico, comisiones, horas extras y salarios"
                  casilla={32}
                  year={y}
                  value={d.trabajo.salarios}
                  onChange={(n) => patch((x) => (x.trabajo.salarios = n))}
                  source="Formato 220 casilla 36 (Pagos por salarios) / Formato 2276"
                  hint="Suma todo lo ganado en el año por sueldo básico, salario integral, comisiones, horas extras, recargos nocturnos, dominicales, festivos e incapacidades pagadas por la empresa."
                />
                <MoneyField
                  label="Prima de servicios, vacaciones y prestaciones sociales"
                  casilla={32}
                  year={y}
                  value={d.trabajo.otrasPrestaciones}
                  onChange={(n) => patch((x) => (x.trabajo.otrasPrestaciones = n))}
                  source="Formato 220 casilla 38 / Formato 2276 (Prestaciones sociales)"
                  hint="Primas legales de junio y diciembre, primas extralegales, vacaciones disfrutadas o compensadas en dinero y liquidación de contrato (sin incluir cesantías, que van abajo)."
                />
                <MoneyField
                  label="Bonos, auxilios y otros pagos laborales (no salariales)"
                  casilla={32}
                  year={y}
                  value={d.trabajo.otrosPagosLaborales || 0}
                  onChange={(n) => patch((x) => (x.trabajo.otrosPagosLaborales = n))}
                  source="Formato 220 casillas 37, 41 y 42 / Formato 2276 (Otros pagos)"
                  hint="Bonos de desempeño o fin de año, auxilio de transporte, conectividad, alimentación, rodamiento, viáticos permanentes y pagos no constitutivos de salario (Art. 128 C.S.T.)."
                />
                <MoneyField
                  label="Cesantías e intereses de cesantías consignadas o pagadas"
                  casilla={32}
                  year={y}
                  value={d.trabajo.cesantiasPagadas}
                  onChange={(n) => patch((x) => (x.trabajo.cesantiasPagadas = n))}
                  source="Formato 220 casillas 46-47 / Certificado del fondo de cesantías"
                  hint="Valor que tu empleador consignó a tu fondo de cesantías en febrero (o te pagó directo en tu liquidación) más los intereses de cesantías recibidos en enero. El sistema calcula automáticamente qué parte es exenta."
                />
                <MoneyField
                  label="Honorarios y servicios personales SIN costos (para 25 % exento)"
                  casilla={32}
                  year={y}
                  value={d.trabajo.honorariosSinCostos}
                  onChange={(n) => patch((x) => (x.trabajo.honorariosSinCostos = n))}
                  source="Cuentas de cobro / Facturas emitidas / Formato 2276"
                  hint="Úsalo si prestaste servicios independientes (prestación de servicios, freelance, asesorías) y prefieres NO restar costos/gastos para recibir automáticamente la exención del 25 % (hasta 790 UVT)."
                />
                <MoneyField
                  label="Pagos e ingresos en especie (Art. 29-1 E.T.)"
                  casilla={32}
                  year={y}
                  value={d.trabajo.ingresosEspecie}
                  onChange={(n) => patch((x) => (x.trabajo.ingresosEspecie = n))}
                  source="Formato 220 / Certificado laboral de beneficios en especie"
                  hint="Beneficios que la empresa pagó directamente a terceros por ti como parte de tu remuneración (ej. vivienda, carro de uso personal o bonos de mercado que figuren en tu Formato 220)."
                />
                <MoneyField
                  label="Salarios o ingresos laborales recibidos del exterior"
                  casilla={32}
                  year={y}
                  value={d.trabajo.ingresosExterior}
                  onChange={(n) => patch((x) => (x.trabajo.ingresosExterior = n))}
                  source="Contratos remotos / Extractos bancarios convertidos a COP (TRM fecha de pago)"
                  hint="Si trabajas remoto desde Colombia para una empresa extranjera con relación laboral, registra aquí el total recibido en pesos colombianos (renta mundial)."
                />
                <MoneyField
                  label="Salario mensual promedio de los últimos 6 meses"
                  casilla={36}
                  year={y}
                  value={d.trabajo.promedioMensual6m}
                  onChange={(n) => patch((x) => (x.trabajo.promedioMensual6m = n))}
                  hint={`Solo necesario si ingresaste cesantías arriba: define si tus cesantías son 100 % exentas (cuando tu promedio mensual es ≤ 350 UVT = ${formatCOP(c.uvt * 350)}/mes, Art. 206 Num. 4 E.T.).`}
                />
                <MoneyField
                  label="Cesantías acumuladas antes de 2017 retiradas este año"
                  casilla={36}
                  year={y}
                  value={d.trabajo.cesantiasAcumuladas2016}
                  onChange={(n) => patch((x) => (x.trabajo.cesantiasAcumuladas2016 = n))}
                  hint="Solo si retiraste cesantías viejas acumuladas hasta el 31/12/2016 (régimen tradicional, Art. 1.2.1.20.7 DUR). Si no retiraste cesantías anteriores a 2017, déjalo en $ 0."
                />
              </div>

              <h3 className="font-display text-base sm:text-lg font-semibold text-ink pt-3 border-t border-line">2. Descuentos de Salud y Pensión (No Gravados) · Casilla 33</h3>
              <div className={fieldGrid}>
                <MoneyField
                  label="Aportes obligatorios a pensión (y Fondo de Solidaridad)"
                  casilla={33}
                  year={y}
                  value={d.trabajo.aportesPensionObligatorios}
                  onChange={(n) => patch((x) => (x.trabajo.aportesPensionObligatorios = n))}
                  source="Art. 55 E.T. · Formato 220 casilla de aportes obligatorios a pensión"
                  hint="Lo que te descontaron de tu nómina durante todo el año para pensión obligatoria (4 % + 1 %–2 % de fondo de solidaridad si ganas más de 4 SMMLV). NO incluyas la parte que paga el empleador."
                />
                <MoneyField
                  label="Aportes obligatorios a salud (EPS)"
                  casilla={33}
                  year={y}
                  value={d.trabajo.aportesSaludObligatorios}
                  onChange={(n) => patch((x) => (x.trabajo.aportesSaludObligatorios = n))}
                  source="Art. 56 E.T. · Formato 220 casilla de aportes obligatorios a salud"
                  hint="Total que te descontaron en nómina durante el año para tu EPS (normalmente el 4 % de tu salario). Resta directamente antes del impuesto."
                />
                <MoneyField
                  label="Aportes voluntarios al fondo de pensión obligatoria (RAIS)"
                  casilla={33}
                  year={y}
                  value={d.trabajo.aportesVoluntariosRais}
                  onChange={(n) => patch((x) => (x.trabajo.aportesVoluntariosRais = n))}
                  source="Art. 55 E.T. · Certificado de tu fondo privado (Porvenir, Protección, Colfondos, Skandia)"
                  hint="Solo si hiciste aportes voluntarios adicionales a tu cuenta de pensión obligatoria en fondo privado (no confundir con FVP de ahorro, que va en Casilla 35). Tope 25 % y 2.500 UVT."
                />
                <MoneyField
                  label="Becas o apoyos económicos educativos no reembolsables"
                  casilla={33}
                  year={y}
                  value={d.trabajo.apoyosEducativos}
                  onChange={(n) => patch((x) => (x.trabajo.apoyosEducativos = n))}
                  source="Art. 46 E.T. · Certificado de beca o apoyo educativo"
                  hint="Subsidios o becas otorgadas por el Estado o entidades para financiar programas de estudio (si no aplica, déjalo en $ 0)."
                />
                <MoneyField
                  label="Otros ingresos laborales no constitutivos de renta"
                  casilla={33}
                  year={y}
                  value={d.trabajo.otrosINCRNGO}
                  onChange={(n) => patch((x) => (x.trabajo.otrosINCRNGO = n))}
                  hint="Otros conceptos calificados expresamente por ley como no gravados en rentas de trabajo (ej. pagos a terceros por alimentación en ciertos casos del Art. 387-1 E.T.). Si no tienes, déjalo en $ 0."
                />
              </div>

              <h3 className="font-display text-base sm:text-lg font-semibold text-ink pt-3 border-t border-line">3. Beneficios Tributarios: Exenciones y Deducciones · Casillas 35 a 41</h3>
              <div className={fieldGrid}>
                <MoneyField
                  label="Ahorro voluntario en cuentas AFC / AVC o Fondo de Pensiones Voluntarias (FVP)"
                  casilla={35}
                  year={y}
                  value={d.trabajo.aportesAfcFvpAvc}
                  onChange={(n) => patch((x) => (x.trabajo.aportesAfcFvpAvc = n))}
                  source="Arts. 126-1 y 126-4 E.T. · Certificado del banco (AFC) o fondo voluntario (FVP)"
                  hint="Dinero que ahorraste para compra de vivienda (cuenta AFC/AVC) o pensión voluntaria. Límite: 30 % del ingreso y 3.800 UVT. (Entra en el tope global del 40 % / 1.340 UVT)."
                />
                <MoneyField
                  label="Indemnizaciones por accidente laboral, licencia de maternidad o entierro"
                  casilla={36}
                  year={y}
                  value={d.trabajo.indemnizaciones}
                  onChange={(n) => patch((x) => (x.trabajo.indemnizaciones = n))}
                  source="Art. 206 Nums. 1, 2 y 3 E.T."
                  hint="Indemnizaciones por accidente de trabajo o enfermedad profesional, protección a la maternidad y gastos de entierro del trabajador (100 % exentas fuera del límite del 40 %)."
                />
                <MoneyField
                  label="Gastos de representación exentos (magistrados, jueces, fiscales, docentes públicos)"
                  casilla={36}
                  year={y}
                  value={d.trabajo.gastosRepresentacion}
                  onChange={(n) => patch((x) => (x.trabajo.gastosRepresentacion = n))}
                  source="Art. 206 Nums. 6 y 8 E.T."
                  hint="Solo aplica a cargos públicos específicos (magistrados 50 %, jueces/fiscales 25 %, rectores/profesores de universidad pública 50 %). Empleados del sector privado: déjalo en $ 0."
                />
                <MoneyField
                  label="Prestaciones y seguro por muerte (Fuerzas Militares y Policía)"
                  casilla={36}
                  year={y}
                  value={d.trabajo.ffmmPrestaciones}
                  onChange={(n) => patch((x) => (x.trabajo.ffmmPrestaciones = n))}
                  source="Art. 206 Num. 7 E.T."
                  hint="Solo para miembros de las FF.MM. y Policía Nacional (seguro por muerte y prestaciones sociales). Si no aplica, déjalo en $ 0."
                />
                <MoneyField
                  label="Exceso sobre salario básico (Fuerzas Militares y Policía)"
                  casilla={36}
                  year={y}
                  value={d.trabajo.ffmmExcesoSalario}
                  onChange={(n) => patch((x) => (x.trabajo.ffmmExcesoSalario = n))}
                  source="Art. 206 Num. 7 E.T."
                  hint="Solo para oficiales, suboficiales y soldados profesionales de las FF.MM. y Policía. Si no aplica, déjalo en $ 0."
                />
                <MoneyField
                  label="Salarios exentos por países de la Comunidad Andina (CAN)"
                  casilla={36}
                  year={y}
                  value={d.trabajo.rentasCan}
                  onChange={(n) => patch((x) => (x.trabajo.rentasCan = n))}
                  source="Decisión 578 CAN (Perú, Ecuador, Bolivia)"
                  hint="Solo si obtuviste salarios físicamente en Perú, Ecuador o Bolivia (están exentos en Colombia fuera del 40 % para evitar doble tributación)."
                />
                <MoneyField
                  label="Primas diplomáticas y de costo de vida en el exterior"
                  casilla={36}
                  year={y}
                  value={d.trabajo.primasDiplomaticas}
                  onChange={(n) => patch((x) => (x.trabajo.primasDiplomaticas = n))}
                  source="Art. 206-1 E.T."
                  hint="Solo para funcionarios diplomáticos y consulares en el exterior. Si no aplica, déjalo en $ 0."
                />
                <MoneyField
                  label="Otras rentas exentas laborales sin límite del 40 %"
                  casilla={36}
                  year={y}
                  value={d.trabajo.otrasExentasIlimitadas}
                  onChange={(n) => patch((x) => (x.trabajo.otrasExentasIlimitadas = n))}
                  hint="Solo exenciones especiales por ley expresa que no entran en el tope del 40 %. La mayoría de empleados deja este campo en $ 0."
                />
                <MoneyField
                  label="Otras rentas exentas laborales (sujetas al tope del 40 %)"
                  casilla={36}
                  year={y}
                  value={d.trabajo.otrasExentas}
                  onChange={(n) => patch((x) => (x.trabajo.otrasExentas = n))}
                  hint="No escribas aquí el 25 % exento laboral: la app lo calcula automáticamente sobre tu ingreso neto. Déjalo en $ 0 salvo que tengas otra exención especial."
                />
                <MoneyField
                  label="Intereses pagados por crédito de vivienda o leasing habitacional"
                  casilla={38}
                  year={y}
                  value={d.trabajo.interesesVivienda}
                  onChange={(n) => patch((x) => (x.trabajo.interesesVivienda = n))}
                  source="Art. 119 E.T. · Certificado anual del banco o Fondo Nacional del Ahorro"
                  hint="Pon solo los INTERESES (no el abono a capital) que pagaste durante el año por tu crédito hipotecario o leasing de vivienda. Tope: 1.200 UVT al año."
                />
                <MoneyField
                  label="Medicina prepagada, plan complementario o seguro de salud"
                  casilla={39}
                  year={y}
                  value={d.trabajo.medicinaPrepagada}
                  onChange={(n) => patch((x) => (x.trabajo.medicinaPrepagada = n))}
                  source="Art. 387 E.T. · Certificado anual de Colsanitas, Sura, Coomeva, Bolívar, etc."
                  hint="Total pagado en el año por medicina prepagada o póliza de salud para ti, tu cónyuge e hijos (tope 16 UVT/mes = 192 UVT/año). NO incluyas el aporte obligatorio a la EPS."
                />
                <MoneyField
                  label={
                    c.regime.gmfUniversalDeduccion50
                      ? "4x1000 pagado en el año (GMF · la app deduce automáticamente el 50 %)"
                      : "4x1000 pagado en el año (GMF · Art. 115 Ley 2646)"
                  }
                  casilla={39}
                  year={y}
                  value={d.trabajo.gmf}
                  onChange={(n) => patch((x) => (x.trabajo.gmf = n))}
                  source="Art. 115 E.T. · Certificado tributario anual de tus bancos (renglón GMF)"
                  hint={
                    c.regime.gmfUniversalDeduccion50
                      ? "Escribe el 100 % del 4x1000 que certificaron tus bancos; el sistema aplica automáticamente el 50 % deducible."
                      : "Bajo la Ley 2646 (Art. 69) el 4x1000 ya no es deducible sin causalidad, pero otorga 50 % de DESCUENTO TRIBUTARIO (Casilla 124) si tiene relación de causalidad económica."
                  }
                />
                {!c.regime.gmfUniversalDeduccion50 && (
                  <ToggleField
                    label="¿El 4x1000 (GMF) laboral/independiente tiene relación de causalidad económica?"
                    hint="Art. 115 E.T. (Ley 2646 Art. 69): actívalo solo si el GMF corresponde a cuentas usadas en tu actividad generadora de renta para aplicar el 50 % como descuento directo en Casilla 124."
                    checked={Boolean(d.trabajo.gmfRelacionCausalidad)}
                    onChange={(v) => patch((x) => (x.trabajo.gmfRelacionCausalidad = v))}
                  />
                )}
                <MoneyField
                  label="Intereses pagados en créditos educativos del ICETEX"
                  casilla={39}
                  year={y}
                  value={d.trabajo.icetex}
                  onChange={(n) => patch((x) => (x.trabajo.icetex = n))}
                  source="Art. 119 E.T. · Certificado anual de intereses ICETEX"
                  hint="Intereses que pagaste durante el año en un crédito educativo del ICETEX a tu nombre (tope máximo 100 UVT anuales)."
                />
                <MoneyField
                  label="Inversiones en energías limpias (FNCE) o movilidad eléctrica"
                  casilla={39}
                  year={y}
                  value={d.trabajo.fnceAnual}
                  onChange={(n) => patch((x) => (x.trabajo.fnceAnual = n))}
                  source="Ley 1715/2014 y Ley 2099/2021 · Certificado UPME"
                  hint="Solo si instalaste paneles solares o proyectos de energía renovable con certificado UPME. Si no aplica, déjalo en $ 0."
                />
                <MoneyField
                  label="Otras deducciones imputables laborales"
                  casilla={39}
                  year={y}
                  value={d.trabajo.otrasDeducciones}
                  onChange={(n) => patch((x) => (x.trabajo.otrasDeducciones = n))}
                  hint="Otras deducciones expresamente autorizadas por ley (sujetas al límite conjunto del 40 % o 1.340 UVT). Lo habitual es dejarlo en $ 0."
                />
                <MoneyField
                  label="Compras del año con Factura Electrónica (Base para deducción del 1 %)"
                  casilla={28}
                  year={y}
                  value={d.trabajo.comprasFacturaElectronica}
                  onChange={(n) => patch((x) => (x.trabajo.comprasFacturaElectronica = n))}
                  source="Art. 336 Num. 5 E.T. · Consulta tus facturas recibidas en el portal DIAN"
                  hint="Suma total de compras personales (supermercado, ropa, tecnología, restaurantes) en las que pediste Factura Electrónica con tu cédula y pagaste con tarjeta, PSE o transferencia. El 1 % se resta SIN afectar tu tope del 40 % (máx. 240 UVT)."
                />
              </div>
              {/* Sección Dependientes Económicos con Gestión Profesional */}
              <div className="space-y-3 bg-forest-mist/25 p-3.5 sm:p-4 rounded-xl border border-forest/20 mt-3 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-[160px] flex-1">
                    <Users className="size-4 text-forest shrink-0" />
                    <p className="text-xs font-bold uppercase tracking-wide text-ink leading-snug break-words">
                      Dependientes Económicos a Cargo (Arts. 387 y 336 Num. 2 E.T.)
                    </p>
                  </div>
                  <span className="text-xs font-mono text-forest font-bold bg-surface border border-forest/30 px-2.5 py-0.5 rounded-full shadow-2xs whitespace-nowrap shrink-0">
                    {d.trabajo.dependientes} dependiente(s)
                  </span>
                </div>

                <div className="grid grid-cols-[repeat(auto-fit,minmax(104px,1fr))] gap-2">
                  {[0, 1, 2, 3, 4].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => patch((x) => {
                        x.trabajo.dependientes = n;
                        x.honorarios.dependientes = n;
                        if (x.trabajo.dependientesDetalle && x.trabajo.dependientesDetalle.length > n) {
                          x.trabajo.dependientesDetalle = x.trabajo.dependientesDetalle.slice(0, n);
                          x.honorarios.dependientesDetalle = x.trabajo.dependientesDetalle;
                        }
                      })}
                      className={cn(
                        "min-h-10 h-auto py-2 px-2 rounded-lg border text-xs font-semibold transition-all text-center leading-tight",
                        d.trabajo.dependientes === n
                          ? "border-forest bg-forest text-primary-fg shadow-xs"
                          : "border-line bg-surface text-ink hover:bg-forest-mist/50",
                      )}
                    >
                      {n === 0 ? "Sin dependientes" : n === 1 ? "1 dependiente" : `${n} dependientes`}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setDependientesModalTarget("trabajo");
                      setDependientesModalOpen(true);
                    }}
                    className="text-xs h-auto min-h-8 py-1.5 px-3 bg-surface border-forest/40 text-forest hover:bg-forest-mist font-semibold shadow-2xs whitespace-normal text-left leading-snug"
                  >
                    <Users className="size-3.5 shrink-0" />
                    Gestionar Perfil de Dependientes (Cédulas y Parentesco)
                  </Button>

                  {d.trabajo.dependientes > 0 && (
                    <span className="text-[11px] font-mono text-forest font-bold whitespace-nowrap">
                      Beneficio Casilla 139: {formatCOP(c.casillas[139] ?? 0)}
                    </span>
                  )}
                </div>

                {/* Chips de dependientes guardados */}
                {d.trabajo.dependientesDetalle && d.trabajo.dependientesDetalle.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {d.trabajo.dependientesDetalle.map((dep, idx) => (
                      <span
                        key={dep.id || idx}
                        className="inline-flex max-w-full flex-wrap items-center gap-1.5 px-2.5 py-1 bg-surface border border-line rounded-lg text-[11px] text-ink font-medium shadow-2xs"
                      >
                        <span className="size-4 rounded-full bg-forest/15 text-forest font-mono font-bold text-[9px] flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <strong className="break-words">{dep.nombresApellidos || "Dependiente"}</strong>
                        {dep.numeroDocumento && (
                          <span className="text-muted font-mono">({dep.tipoDocumento} {dep.numeroDocumento})</span>
                        )}
                      </span>
                    ))}
                  </div>
                )}

                <p className="text-[11.5px] text-muted leading-relaxed flex items-start gap-2">
                  <Lightbulb className="size-4 text-gold shrink-0 mt-0.5" />
                  <span className="min-w-0 flex-1 break-words">
                    <strong>¿Quién puede ser dependiente?</strong> Hijos menores de 18 años, hijos de 18 a 23 años estudiando, cónyuge/padres/hermanos en dependencia económica (ingresos &lt; 260 UVT/año) o con discapacidad. En relación laboral aplica beneficio doble: <strong>10 % del ingreso (Casilla 39)</strong> + <strong>{c.regime.dependienteAdicionalUvt} UVT por cada dependiente (Casilla 139, fuera del 40 % · {c.regime.shortLabel})</strong>.
                  </span>
                </p>
              </div>
            </Card>
          )}

          {sec === "hon" && (
            <Card className="space-y-5 p-4 sm:p-5 min-w-0">
              <div>
                <CardTitle>Honorarios y servicios personales (Cédula General)</CardTitle>
                <CardHint>
                  Para trabajadores independientes y contratistas por prestación de servicios que eligen descontar sus costos y gastos reales (Casilla 45) en lugar del 25 % exento laboral (Par. 5 Art. 206 y Art. 336 E.T.).
                </CardHint>
              </div>

              <SectionGuide
                title="Guía práctica · Honorarios y prestación de servicios"
                summary="Si cobras por cuenta de cobro o factura electrónica como profesional independiente, aquí decides qué te conviene más: restar tus costos reales (arriendo de consultorio, equipos, software, asistentes) O pedir el 25 % exento."
                includes={[
                  "Contratos de prestación de servicios (OPS), consultorías, asesorías profesionales, diseño, desarrollo de software, medicina, contaduría, derecho o docencia independiente.",
                  "Comisiones de servicios personales cuando trabajas por tu cuenta sin subordinación laboral.",
                  "Tus aportes propios a salud (12.5 %) y pensión (16 %) pagados mes a mes por planilla PILA.",
                  "Costos directos de tu actividad con factura electrónica (equipos, software, oficina, subcontratistas) si activas la opción de restar costos.",
                ]}
                excludes={[
                  "NO pongas aquí salarios de contrato laboral (con nómina, prima y cesantías): regístralos en la pestaña Trabajo.",
                  "NO pongas compra y venta de mercancía, tienda, restaurante o transporte de carga: regístralos en la pestaña No laborales.",
                  "Si NO tienes gastos altos con factura electrónica, desactiva el interruptor de abajo: el sistema pasará tus honorarios automáticamente a Casilla 32 (Trabajo) para darte el 25 % exento.",
                ]}
                whereToFind="Facturas electrónicas o cuentas de cobro emitidas, planillas PILA pagadas del año y certificados de retención en la fuente de tus clientes (Exógena Formato 1001 / 2276)."
              />

              <ToggleField
                label="Restar costos y gastos reales en honorarios (Casilla 45)"
                hint="ACTIVO: declara en Casillas 43 a 57 y te permite restar costos soportados con factura electrónica (sin 25 % exento). INACTIVO: la app lleva tus honorarios automáticamente a Casilla 32 (Rentas de Trabajo) para aplicar el 25 % exento laboral (hasta 790 UVT)."
                checked={d.honorarios.usarCostos}
                onChange={(v: boolean) => patch((x) => (x.honorarios.usarCostos = v))}
              />

              {/* 1. Ingresos Brutos */}
              <div className="space-y-3 pt-2 border-t border-line">
                <h3 className="font-display text-base font-semibold text-ink">1. Ingresos Brutos de Honorarios · Casilla 43</h3>
                <div className={fieldGrid}>
                  <MoneyField
                    label="Total facturado o cobrado por honorarios y servicios personales (Casilla 43)"
                    casilla={43}
                    year={y}
                    value={d.honorarios.ingresos}
                    onChange={(n) => patch((x) => (x.honorarios.ingresos = n))}
                    hint="Suma bruta (antes de que te descontaran retención en la fuente) de todos tus honorarios, consultorías, asesorías o servicios independientes en Colombia o el exterior."
                    source="Facturas electrónicas emitidas / Cuentas de cobro / Certificados de clientes / Formato 2276"
                  />
                </div>
              </div>

              {/* 2. Ingresos No Constitutivos de Renta */}
              <div className="space-y-3 pt-2 border-t border-line">
                <h3 className="font-display text-base font-semibold text-ink">2. Seguridad Social Pagada en PILA (No Gravados) · Casilla 44</h3>
                <div className={fieldGrid}>
                  <MoneyField
                    label="Aportes obligatorios a pensión del independiente (PILA)"
                    casilla={44}
                    year={y}
                    value={d.honorarios.aportesPension}
                    onChange={(n) => patch((x) => (x.honorarios.aportesPension = n))}
                    hint="Total pagado por ti en planilla PILA a tu fondo de pensión (16 % sobre tu IBC, más fondo de solidaridad si aplica)."
                    source="Art. 55 E.T. · Resumen anual de Planilla PILA (MiPlanilla, SOI, Aportes en Línea)"
                  />
                  <MoneyField
                    label="Aportes obligatorios a salud / EPS del independiente (PILA)"
                    casilla={44}
                    year={y}
                    value={d.honorarios.aportesSalud}
                    onChange={(n) => patch((x) => (x.honorarios.aportesSalud = n))}
                    hint="Total pagado por ti en planilla PILA a tu EPS (12.5 % sobre tu IBC)."
                    source="Art. 56 E.T. · Resumen anual de Planilla PILA"
                  />
                  <MoneyField
                    label="Aportes voluntarios a pensión obligatoria (RAIS)"
                    casilla={44}
                    year={y}
                    value={d.honorarios.aportesRais}
                    onChange={(n) => patch((x) => (x.honorarios.aportesRais = n))}
                    hint="Aportes voluntarios adicionales a tu cuenta de pensión obligatoria en fondo privado (tope 25 % del ingreso y 2.500 UVT). Si no hiciste, déjalo en $ 0."
                    source="Certificado de aportes voluntarios RAIS del fondo de pensiones"
                  />
                  <MoneyField
                    label="Otros ingresos no constitutivos de renta de honorarios"
                    casilla={44}
                    year={y}
                    value={d.honorarios.incrngo}
                    onChange={(n) => patch((x) => (x.honorarios.incrngo = n))}
                    hint="Otros conceptos calificados por ley como no gravados en honorarios (ej. apoyos educativos no reembolsables). Lo habitual es $ 0."
                  />
                </div>
              </div>

              {/* 3. Costos y Deducciones Procedentes */}
              <div className="space-y-3 pt-2 border-t border-line">
                <h3 className="font-display text-base font-semibold text-ink">3. Costos y Gastos Reales de tu Actividad · Casilla 45</h3>
                <div className={fieldGrid}>
                  <MoneyField
                    label="Costos y gastos procedentes para prestar tus servicios"
                    casilla={45}
                    year={y}
                    disabled={!d.honorarios.usarCostos}
                    value={d.honorarios.costos}
                    onChange={(n) => patch((x) => (x.honorarios.costos = n))}
                    hint="Gastos directamente necesarios para generar tus honorarios: arriendo de oficina/consultorio, internet, equipos, licencias de software, insumos, subcontratistas o nómina. Deben tener factura electrónica o documento soporte a tu nombre (Art. 107 E.T.)."
                    source="Facturas electrónicas de compra / Documentos soporte / Nómina electrónica"
                  />
                </div>
                {c.casillas[140] ? (
                  <p className="rounded-lg bg-warn-mist border border-warn/25 px-3 py-2 text-xs text-warn font-medium flex items-start gap-2">
                    <AlertTriangle className="size-4 shrink-0 mt-0.5" />
                    <span className="min-w-0 flex-1 break-words">
                      Casilla 140 marcada: tus costos superan el 60 % de tus ingresos brutos (Art. 336-1 E.T.). Asegúrate de tener factura electrónica o documento soporte por cada peso registrado.
                    </span>
                  </p>
                ) : null}
              </div>

              {/* 4. Rentas Exentas */}
              <div className="space-y-3 pt-2 border-t border-line">
                <h3 className="font-display text-base font-semibold text-ink">4. Rentas Exentas de Honorarios · Casillas 47 a 49</h3>
                <div className={fieldGrid}>
                  <MoneyField
                    label="Ahorro voluntario en fondos FVP y cuentas AFC / AVC (Casilla 47)"
                    casilla={47}
                    year={y}
                    value={d.honorarios.aportesAfc}
                    onChange={(n) => patch((x) => (x.honorarios.aportesAfc = n))}
                    hint="Aportes a pensión voluntaria (FVP) o ahorro para vivienda (AFC/AVC). Tope 30 % del ingreso y 3.800 UVT globales (Arts. 126-1 y 126-4 E.T.)."
                    source="Certificados tributarios bancarios (AFC) / Fondo voluntario (FVP)"
                  />
                  <MoneyField
                    label="Honorarios exentos por Convenios CAN (Decisión 578)"
                    casilla={48}
                    year={y}
                    value={d.honorarios.rentasCan}
                    onChange={(n) => patch((x) => (x.honorarios.rentasCan = n))}
                    hint="Honorarios por servicios prestados en Perú, Ecuador o Bolivia (quedan exentos fuera del tope del 40 %)."
                    source="Certificado de residencia y retención en país miembro CAN"
                  />
                  <MoneyField
                    label="Otras rentas exentas de honorarios (Casilla 48)"
                    casilla={48}
                    year={y}
                    value={d.honorarios.otrasExentas}
                    onChange={(n) => patch((x) => (x.honorarios.otrasExentas = n))}
                    hint="Derechos de autor u otras exenciones legales aplicables a honorarios. Si no tienes, déjalo en $ 0."
                  />
                </div>
              </div>

              {/* 5. Deducciones Imputables */}
              <div className="space-y-3 pt-2 border-t border-line">
                <h3 className="font-display text-base font-semibold text-ink">5. Deducciones Imputables de Honorarios · Casillas 50 a 52</h3>
                <div className={fieldGrid}>
                  <MoneyField
                    label="Intereses de crédito hipotecario o leasing de vivienda (Casilla 50)"
                    casilla={50}
                    year={y}
                    value={d.honorarios.interesesVivienda}
                    onChange={(n) => patch((x) => (x.honorarios.interesesVivienda = n))}
                    hint="Intereses (no capital) pagados en el año por crédito de vivienda propia (Art. 119 E.T. · límite 1.200 UVT). No los repitas si ya los pusiste en Trabajo."
                    source="Certificado bancario anual de crédito hipotecario / Leasing habitacional"
                  />
                  <MoneyField
                    label="4x1000 pagado en el año (GMF · la app deduce el 50 %)"
                    casilla={51}
                    year={y}
                    value={d.honorarios.gmf}
                    onChange={(n) => patch((x) => (x.honorarios.gmf = n))}
                    hint="Escribe el 100 % del 4x1000 certificado por tus bancos; el sistema aplica automáticamente el 50 % deducible (Art. 115 E.T.)."
                    source="Certificado tributario anual del banco (renglón GMF)"
                  />
                  <MoneyField
                    label="Intereses de créditos educativos ICETEX (Casilla 51)"
                    casilla={51}
                    year={y}
                    value={d.honorarios.icetex}
                    onChange={(n) => patch((x) => (x.honorarios.icetex = n))}
                    hint="Intereses pagados al ICETEX en el año para estudios propios (límite anual 100 UVT, Art. 119 E.T.)."
                    source="Certificado anual del ICETEX"
                  />
                  <MoneyField
                    label="Medicina prepagada y seguros privados de salud"
                    casilla={51}
                    year={y}
                    value={d.honorarios.medicinaPrepagada}
                    onChange={(n) => patch((x) => (x.honorarios.medicinaPrepagada = n))}
                    hint="Pagos anuales de medicina prepagada o pólizas de salud para ti, tu cónyuge e hijos (tope 16 UVT/mes = 192 UVT/año, Art. 387 E.T.)."
                    source="Certificado anual de la entidad de medicina prepagada"
                  />
                  <MoneyField
                    label="Aportes voluntarios a cesantías como independiente"
                    casilla={51}
                    year={y}
                    value={d.honorarios.aportesCesantiasIndependiente}
                    onChange={(n) => patch((x) => (x.honorarios.aportesCesantiasIndependiente = n))}
                    hint="Si te afiliaste voluntariamente a un fondo de cesantías como independiente (tope 1/12 del ingreso gravable y 2.500 UVT, Art. 126-1 E.T.)."
                    source="Certificado del fondo de cesantías"
                  />
                  <MoneyField
                    label="Inversiones en energías limpias (FNCE) y movilidad eléctrica"
                    casilla={51}
                    year={y}
                    value={d.honorarios.fnceAnual}
                    onChange={(n) => patch((x) => (x.honorarios.fnceAnual = n))}
                    hint="50 % de la inversión en proyectos de energías renovables con certificado UPME (Ley 1715/2014). Si no aplica, déjalo en $ 0."
                    source="Certificado UPME / Factura de adquisición"
                  />
                  <MoneyField
                    label="Otras deducciones imputables de honorarios (Casilla 51)"
                    casilla={51}
                    year={y}
                    value={d.honorarios.otrasDeducciones}
                    onChange={(n) => patch((x) => (x.honorarios.otrasDeducciones = n))}
                    hint="Otras deducciones expresamente autorizadas por la ley tributaria. Lo habitual es $ 0."
                  />
                </div>

                {/* Dependientes en Honorarios con Control Inteligente de Aplicación */}
                {(c.casillas[32] ?? 0) > 0 ? (
                  <div className="space-y-2.5 bg-bg-raised/80 p-3.5 sm:p-4 rounded-xl border border-forest/25 mt-3 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-[160px] flex-1">
                        <Users className="size-4 text-forest shrink-0" />
                        <p className="text-xs font-bold uppercase tracking-wide text-ink leading-snug break-words">
                          Dependientes Económicos (Asignados en Rentas de Trabajo)
                        </p>
                      </div>
                      <span className="text-xs font-mono text-forest font-bold bg-surface border border-forest/30 px-2.5 py-0.5 rounded-full shadow-2xs whitespace-nowrap shrink-0">
                        {d.trabajo.dependientes} dependiente(s) activo(s)
                      </span>
                    </div>

                    <p className="text-xs text-ink-soft leading-relaxed font-medium flex items-start gap-2">
                      <Info className="size-4 text-forest shrink-0 mt-0.5" />
                      <span className="min-w-0 flex-1 break-words">
                        Como tienes ingresos registrados en <strong>Trabajo (Casilla 32)</strong>, la deducción del <strong>10 % por dependientes</strong> ya se aplica automáticamente en la <strong>Casilla 39</strong> y las <strong>{c.regime.dependienteAdicionalUvt} UVT</strong> en la <strong>Casilla 139</strong>. Por ley (Art. 387 E.T.), no se duplica en honorarios.
                      </span>
                    </p>

                    {d.trabajo.dependientesDetalle && d.trabajo.dependientesDetalle.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {d.trabajo.dependientesDetalle.map((dep, idx) => (
                          <span
                            key={dep.id || idx}
                            className="inline-flex max-w-full flex-wrap items-center gap-1.5 px-2.5 py-1 bg-surface border border-line rounded-lg text-[11px] text-ink font-medium shadow-2xs"
                          >
                            <span className="size-4 rounded-full bg-forest/15 text-forest font-mono font-bold text-[9px] flex items-center justify-center shrink-0">
                              {idx + 1}
                            </span>
                            <strong className="break-words">{dep.nombresApellidos || "Dependiente"}</strong>
                            {dep.numeroDocumento && (
                              <span className="text-muted font-mono">({dep.tipoDocumento} {dep.numeroDocumento})</span>
                            )}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="pt-1 flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setDependientesModalTarget("trabajo");
                          setDependientesModalOpen(true);
                        }}
                        className="text-xs h-auto min-h-8 py-1.5 px-3 bg-surface border-forest/40 text-forest hover:bg-forest-mist font-semibold shadow-2xs whitespace-normal text-left leading-snug"
                      >
                        <Users className="size-3.5 shrink-0" />
                        Modificar Perfil de Dependientes
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setSec("tr")}
                        className="text-xs h-auto min-h-8 py-1.5 px-3 gap-1.5 border-forest/25 text-forest hover:bg-forest-mist whitespace-normal"
                      >
                        <Briefcase className="size-3.5 shrink-0" />
                        <span>Ir a pestaña Trabajo</span>
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 bg-forest-mist/25 p-3.5 sm:p-4 rounded-xl border border-forest/20 mt-3 min-w-0">
                    {/* Caso independiente 100%: los gestiona directamente aquí y se aplican en Casilla 51 */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-[160px] flex-1">
                        <Users className="size-4 text-forest shrink-0" />
                        <p className="text-xs font-bold uppercase tracking-wide text-ink leading-snug break-words">
                          Dependientes Económicos en Honorarios (Arts. 387 y 336 Num. 2 E.T.)
                        </p>
                      </div>
                      <span className="text-xs font-mono text-forest font-bold bg-surface border border-forest/30 px-2.5 py-0.5 rounded-full shadow-2xs whitespace-nowrap shrink-0">
                        {(d.honorarios.dependientes ?? 0)} dependiente(s)
                      </span>
                    </div>

                    <p className="text-xs text-ink-soft leading-relaxed font-medium flex items-start gap-2">
                      <Briefcase className="size-4 text-forest shrink-0 mt-0.5" />
                      <span className="min-w-0 flex-1 break-words">
                        Según el <strong>Decreto 2231 de 2023 (Art. 1.2.1.20.3 DUR 1625)</strong>, cuando solo tienes honorarios con costos, un mismo dependiente da lugar a una deducción: el 1.º aplica el <strong>10 % (Casilla 51)</strong> y los dependientes adicionales (del 2.º al 4.º) aplican <strong>{c.regime.dependienteAdicionalUvt} UVT anuales cada uno (Casilla 139)</strong>.
                      </span>
                    </p>

                    <div className="grid grid-cols-[repeat(auto-fit,minmax(104px,1fr))] gap-2">
                      {[0, 1, 2, 3, 4].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => patch((x) => {
                            x.trabajo.dependientes = n;
                            x.honorarios.dependientes = n;
                            if (x.honorarios.dependientesDetalle && x.honorarios.dependientesDetalle.length > n) {
                              x.honorarios.dependientesDetalle = x.honorarios.dependientesDetalle.slice(0, n);
                              x.trabajo.dependientesDetalle = x.honorarios.dependientesDetalle;
                            }
                          })}
                          className={cn(
                            "min-h-10 h-auto py-2 px-2 rounded-lg border text-xs font-semibold transition-all text-center leading-tight",
                            (d.honorarios.dependientes ?? 0) === n
                              ? "border-forest bg-forest text-primary-fg shadow-xs"
                              : "border-line bg-surface text-ink hover:bg-forest-mist/50",
                          )}
                        >
                          {n === 0 ? "Sin dependientes" : n === 1 ? "1 dependiente" : `${n} dependientes`}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setDependientesModalTarget("honorarios");
                          setDependientesModalOpen(true);
                        }}
                        className="text-xs h-auto min-h-8 py-1.5 px-3 bg-surface border-forest/40 text-forest hover:bg-forest-mist font-semibold shadow-2xs whitespace-normal text-left leading-snug"
                      >
                        <Users className="size-3.5 shrink-0" />
                        Gestionar Perfil de Dependientes de Honorarios
                      </Button>

                      {(d.honorarios.dependientes ?? 0) > 0 && (
                        <span className="text-[11px] font-mono text-forest font-bold whitespace-nowrap">
                          Beneficio Casilla 139: {formatCOP(c.casillas[139] ?? 0)}
                        </span>
                      )}
                    </div>

                    {/* Chips de dependientes guardados */}
                    {d.honorarios.dependientesDetalle && d.honorarios.dependientesDetalle.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {d.honorarios.dependientesDetalle.map((dep, idx) => (
                          <span
                            key={dep.id || idx}
                            className="inline-flex max-w-full flex-wrap items-center gap-1.5 px-2.5 py-1 bg-surface border border-line rounded-lg text-[11px] text-ink font-medium shadow-2xs"
                          >
                            <span className="size-4 rounded-full bg-forest/15 text-forest font-mono font-bold text-[9px] flex items-center justify-center shrink-0">
                              {idx + 1}
                            </span>
                            <strong className="break-words">{dep.nombresApellidos || "Dependiente"}</strong>
                            {dep.numeroDocumento && (
                              <span className="text-muted font-mono">({dep.tipoDocumento} {dep.numeroDocumento})</span>
                            )}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 6. Compensaciones */}
              <div className="space-y-3 pt-2 border-t border-line">
                <h3 className="font-display text-base font-semibold text-ink">6. Compensación de Pérdidas Fiscales de Honorarios · Casilla 56</h3>
                <ConceptNote title="¿Qué significa compensar pérdidas fiscales?">
                  Solo aplica si en tu declaración de renta de un año anterior tus costos de honorarios fueron <strong>mayores que tus ingresos</strong> y declaraste una pérdida fiscal (Casilla 55 de ese año). Esa pérdida se puede restar hoy para pagar menos impuesto. <strong>Si nunca has declarado pérdidas en honorarios, déjalo en $ 0.</strong>
                </ConceptNote>
                <div className={fieldGrid}>
                  <MoneyField
                    label="Pérdidas fiscales de años anteriores a compensar (Casilla 56)"
                    casilla={56}
                    year={y}
                    value={d.honorarios.compensacionPerdidas}
                    onChange={(n) => patch((x) => (x.honorarios.compensacionPerdidas = n))}
                    hint="Valor de pérdidas de honorarios declaradas en años anteriores (hasta 12 años atrás, Art. 147 E.T.) que deseas descontar este año. Déjalo en $ 0 si no tienes pérdidas previas."
                    source="Casilla 55 de tus Formularios 210 de años anteriores"
                  />
                  <div className="col-span-full">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="w-full h-auto min-h-9 py-2 justify-start text-xs text-forest whitespace-normal text-left leading-snug"
                      onClick={() => openCompensaciones("honorarios")}
                    >
                      <History className="size-3.5 shrink-0" />
                      Gestionar historial y reajuste de pérdidas de honorarios (Art. 147 E.T.)
                    </Button>
                  </div>
                </div>
              </div>
            </Card>
          )}

          {sec === "cap" && (
            <Card className="space-y-5 p-4 sm:p-5 min-w-0">
              <div>
                <CardTitle>Rentas de capital (Cédula General)</CardTitle>
                <CardHint>
                  Ingresos que produce tu dinero o tus bienes sin que sean salario ni ventas de un negocio: intereses de bancos y CDTs, arriendos, rendimientos de cesantías, fondos de inversión y regalías (Art. 335 E.T.).
                </CardHint>
              </div>

              <SectionGuide
                title="Guía práctica · Qué es una Renta de Capital"
                summary="Todo lo que ganaste por tener dinero ahorrado o invertido, o por alquilar bienes a tu nombre. Si solo tuviste salario y unos pocos pesos de intereses en tu cuenta de ahorros, esos intereses van aquí (no en Trabajo)."
                includes={[
                  "Intereses pagados por cuentas de ahorro, cuentas remuneradas (Nu, Lulo, Pibank, Ualá, Bancolombia, Davivienda) y CDTs.",
                  "Rendimientos generados durante el año dentro de tu fondo de cesantías (aparecen en el certificado anual del fondo).",
                  "Arriendos cobrados por alquilar un apartamento, casa, habitación, local comercial, parqueadero, bodega o vehículo.",
                  "Rendimientos de fondos de inversión colectiva (FIC), fiducias y regalías por derechos de autor, marcas o patentes.",
                ]}
                excludes={[
                  "NO pongas aquí salarios, primas ni bonos de empleo: regístralos en la pestaña Trabajo.",
                  "NO pongas aquí el saldo que tenías guardado en el banco o CDT a 31/12: eso va en Patrimonio; aquí solo registras los INTERESES ganados en el año.",
                  "NO pongas dividendos de acciones de empresas: regístralos en la pestaña Dividendos.",
                  "NO pongas la venta de un inmueble o carro: va en No laborales (< 2 años) o Ganancia ocasional (≥ 2 años).",
                ]}
                whereToFind="Certificados tributarios anuales de tus bancos y fondo de cesantías (renglón 'Intereses o rendimientos pagados'), certificados de inmobiliaria y Reporte de Exógena DIAN (Formatos 1007, 1014 y 5063)."
              />

              {/* 1. Ingresos Brutos */}
              <div className="space-y-3 pt-2 border-t border-line">
                <h3 className="font-display text-base font-semibold text-ink">1. Ingresos Brutos de Capital · Casilla 58</h3>
                <div className={fieldGrid}>
                  <MoneyField
                    label="Intereses de cuentas de ahorro, cuentas remuneradas y CDTs"
                    casilla={58}
                    year={y}
                    value={d.capital.intereses}
                    onChange={(n) => patch((x) => (x.capital.intereses = n))}
                    hint="Intereses ganados en entidades financieras vigiladas en Colombia (Nu, Lulo, Bancolombia, Davivienda, etc.). Abajo podrás descontar la parte de inflación no gravada (Art. 38 E.T.)."
                    source="Certificados tributarios bancarios anuales / Formato 1007"
                  />
                  <MoneyField
                    label="Rendimientos generados por tu fondo de cesantías"
                    casilla={58}
                    year={y}
                    value={d.capital.rendimientosCesantias || 0}
                    onChange={(n) => patch((x) => (x.capital.rendimientosCesantias = n))}
                    hint="Ganancia financiera que produjo el fondo sobre tu saldo de cesantías durante el año (NO son los intereses legales del 12 % que paga tu empleador en enero). Son 100 % gravados en capital."
                    source="Certificado tributario anual del fondo de cesantías (Porvenir, Protección, Colfondos, FNA) / Formato 5063"
                  />
                  <MoneyField
                    label="Arriendos recibidos (inmuebles, locales, parqueaderos o vehículos)"
                    casilla={58}
                    year={y}
                    value={d.capital.arrendamientos}
                    onChange={(n) => patch((x) => (x.capital.arrendamientos = n))}
                    hint="Total de cánones de arrendamiento que cobraste en el año por apartamentos, casas, locales, oficinas, habitaciones, fincas o maquinaria."
                    source="Certificado de inmobiliaria / Contratos de arrendamiento / Formato 1007"
                  />
                  <MoneyField
                    label="Regalías y derechos de explotación"
                    casilla={58}
                    year={y}
                    value={d.capital.regalias}
                    onChange={(n) => patch((x) => (x.capital.regalias = n))}
                    hint="Pagos recibidos por propiedad intelectual, libros, música, marcas registradas o patentes."
                    source="Certificados de retención / Contratos de cesión de derechos"
                  />
                  <MoneyField
                    label="Otros rendimientos financieros, fondos de inversión (FIC) y fiducias"
                    casilla={58}
                    year={y}
                    value={d.capital.rendimientosFinancieros}
                    onChange={(n) => patch((x) => (x.capital.rendimientosFinancieros = n))}
                    hint="Utilidades ganadas en Fiducuenta, Tyba, Trii (fondos de renta fija), carteras colectivas y patrimonios autónomos."
                    source="Certificados fiduciarios / Formato 1014"
                  />
                  <MoneyField
                    label="Explotación de bienes intangibles (software, franquicias)"
                    casilla={58}
                    year={y}
                    value={d.capital.explotacionIntangibles}
                    onChange={(n) => patch((x) => (x.capital.explotacionIntangibles = n))}
                    hint="Ingresos por licenciamiento de software, franquicias o derechos comerciales propios."
                  />
                  <MoneyField
                    label="Intereses o arriendos recibidos en el exterior"
                    casilla={58}
                    year={y}
                    value={d.capital.ingresosExterior}
                    onChange={(n) => patch((x) => (x.capital.ingresosExterior = n))}
                    hint="Intereses bancarios o arriendos cobrados fuera de Colombia convertidos a pesos (renta mundial)."
                    source="Extractos bancarios del exterior / Cuentas internacionales"
                  />
                </div>
              </div>

              {/* 2. Ingresos no gravados de capital */}
              <div className="space-y-3 pt-2 border-t border-line">
                <h3 className="font-display text-base font-semibold text-ink">2. Ingresos No Gravados (Componente Inflacionario y PILA) · Casilla 59</h3>

                {(() => {
                  const ciInfo = getComponenteInflacionario(y);
                  const baseBancaria = d.capital.intereses || 0;
                  const suggestedAmount = Math.round(baseBancaria * ciInfo.rate);
                  return (
                    <div className="rounded-xl border border-line bg-mist/60 p-3.5 sm:p-4 text-xs space-y-3 text-ink/80 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-medium text-ink min-w-[160px] flex-1">
                          <Sparkles className="size-4 text-forest shrink-0" />
                          <span className="break-words">Beneficio legal por inflación en intereses bancarios (Arts. 38 y 40-1 E.T.):</span>
                        </div>
                        <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-forest-mist text-forest border border-forest/30 whitespace-nowrap shrink-0">
                          {ciInfo.percentage}% · {ciInfo.decree}
                        </span>
                      </div>

                      <p className="text-muted leading-relaxed">
                        Si no estás obligado a llevar contabilidad, una parte de los intereses que te pagó el banco solo compensa la inflación del año y <strong>no paga impuesto</strong>: se resta directamente en la <strong>Casilla 59</strong>.
                      </p>

                      {baseBancaria > 0 && (
                        <div className="rounded-lg bg-surface border border-line p-3 space-y-3 shadow-2xs min-w-0">
                          <div className="grid grid-cols-[repeat(auto-fit,minmax(145px,1fr))] gap-3 text-xs">
                            <div className="space-y-0.5 min-w-0">
                              <span className="text-muted block text-[11px]">Base bancaria con beneficio (Art. 38):</span>
                              <span className="font-mono font-bold text-ink text-sm">{formatCOP(baseBancaria)}</span>
                              {(d.capital.rendimientosCesantias || 0) > 0 && (
                                <span className="text-[10px] text-muted block">
                                  + {formatCOP(d.capital.rendimientosCesantias || 0)} de cesantías (100 % gravado)
                                </span>
                              )}
                            </div>
                            <div className="space-y-0.5 min-w-0">
                              <span className="text-muted block text-[11px]">Porcentaje legal (Año {y}):</span>
                              <span className="font-mono font-bold text-forest text-sm">{ciInfo.percentage}%</span>
                              <span className="text-[10px] text-muted block truncate" title={ciInfo.decree}>
                                {ciInfo.decree}
                              </span>
                            </div>
                            <div className="space-y-0.5 min-w-0">
                              <span className="text-muted block text-[11px]">Monto no gravado a restar (c.59):</span>
                              <span className="font-mono font-bold text-forest text-sm">{formatCOP(suggestedAmount)}</span>
                              <span className="text-[10px] text-muted block">
                                Gravable estimado: {formatCOP((baseBancaria + (d.capital.rendimientosCesantias || 0)) - suggestedAmount)}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-line/60">
                            <span className="text-[11px] text-muted min-w-0 flex-1 break-words">
                              {d.capital.componenteInflacionario > 0
                                ? `Valor actual aplicado en Casilla 59: ${formatCOP(d.capital.componenteInflacionario)}`
                                : "Aún no has restado el beneficio de inflación en la Casilla 59."}
                            </span>
                            <div className="flex flex-wrap items-center gap-2">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-auto min-h-8 py-1.5 px-2.5 text-xs border-forest text-forest hover:bg-forest hover:text-primary-fg font-medium whitespace-normal text-left leading-snug"
                                onClick={() => patch((x) => (x.capital.componenteInflacionario = suggestedAmount))}
                              >
                                Aplicar beneficio oficial ({ciInfo.percentage}%: {formatCOP(suggestedAmount)})
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className="h-auto min-h-8 py-1.5 px-2.5 text-xs text-muted hover:text-ink border border-line bg-mist/30 whitespace-normal"
                                onClick={() => {
                                  const custom = window.prompt("Ingrese el porcentaje de inflación no gravado a aplicar (%):", String(ciInfo.percentage));
                                  if (custom !== null) {
                                    const parsed = parseFloat(custom.replace(",", "."));
                                    if (!isNaN(parsed) && parsed >= 0 && parsed <= 100) {
                                      patch((x) => (x.capital.componenteInflacionario = Math.round(baseBancaria * (parsed / 100))));
                                    }
                                  }
                                }}
                              >
                                Porcentaje personalizado...
                              </Button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                <div className={fieldGrid}>
                  <MoneyField
                    label="Componente inflacionario no gravado de intereses (Casilla 59)"
                    casilla={59}
                    year={y}
                    value={d.capital.componenteInflacionario}
                    onChange={(n) => patch((x) => (x.capital.componenteInflacionario = n))}
                    hint="Parte de tus intereses bancarios que no paga impuesto por inflación (Arts. 38 y 40-1 E.T.). Puedes aplicarlo con el botón verde de arriba."
                    source="Decreto reglamentario anual / Certificados tributarios bancarios"
                  />
                  <MoneyField
                    label="Aportes obligatorios a pensión como rentista de capital (PILA)"
                    casilla={59}
                    year={y}
                    value={d.capital.aportesPension}
                    onChange={(n) => patch((x) => (x.capital.aportesPension = n))}
                    hint="Solo si pagaste planilla PILA como rentista de capital sobre tus arriendos o rendimientos (Art. 55 E.T.). Si eres empleado y ya pusiste tu pensión en Trabajo, déjalo en $ 0."
                    source="Art. 55 E.T. / Planilla PILA"
                  />
                  <MoneyField
                    label="Cotización voluntaria a pensión obligatoria (RAIS)"
                    casilla={59}
                    year={y}
                    value={d.capital.aportesRais}
                    onChange={(n) => patch((x) => (x.capital.aportesRais = n))}
                    hint="Aportes voluntarios adicionales a pensión obligatoria en fondo privado (Art. 135 Ley 100/1993). Si no aplica, déjalo en $ 0."
                  />
                  <MoneyField
                    label="Otros ingresos no constitutivos de renta de capital"
                    casilla={59}
                    year={y}
                    value={d.capital.incrngo}
                    onChange={(n) => patch((x) => (x.capital.incrngo = n))}
                    hint="Otros conceptos calificados por ley como no gravados en rentas de capital. Lo habitual es $ 0."
                  />
                </div>
              </div>

              {/* 3. Costos y Gastos Procedentes */}
              <div className="space-y-3 pt-2 border-t border-line">
                <h3 className="font-display text-base font-semibold text-ink">3. Costos, Gastos de Arriendos y ECE · Casillas 60 y 62</h3>
                <div className={fieldGrid}>
                  <MoneyField
                    label="Costos y gastos de inmuebles arrendados u otros ingresos de capital (Casilla 60)"
                    casilla={60}
                    year={y}
                    value={d.capital.costos}
                    onChange={(n) => patch((x) => (x.capital.costos = n))}
                    hint="Gastos reales y demostrables del bien que produces en arriendo: impuesto predial pagado, administración que pagas tú, comisión de inmobiliaria y reparaciones con factura electrónica (Art. 107 E.T.)."
                    source="Facturas electrónicas / Recibos prediales / Certificados de inmobiliaria"
                  />
                  <MoneyField
                    label="Rentas pasivas ECE - Empresas controladas en el exterior (Casilla 62)"
                    casilla={62}
                    year={y}
                    value={d.capital.ecePasiva}
                    onChange={(n) => patch((x) => (x.capital.ecePasiva = n))}
                    hint="Solo aplica si tienes ≥ 10 % de una sociedad en el exterior sin actividad económica activa allá (Arts. 882–893 E.T.). La gran mayoría de declarantes deja esto en $ 0."
                    source="Estados financieros de sociedades en el exterior"
                  />
                </div>
              </div>

              {/* 4. Rentas Exentas */}
              <div className="space-y-3 pt-2 border-t border-line">
                <h3 className="font-display text-base font-semibold text-ink">4. Rentas Exentas de Capital · Casillas 63 a 65</h3>
                <div className={fieldGrid}>
                  <MoneyField
                    label="Ahorro voluntario en fondos FVP y cuentas AFC / AVC (Casilla 63)"
                    casilla={63}
                    year={y}
                    value={d.capital.aportesAfc}
                    onChange={(n) => patch((x) => (x.capital.aportesAfc = n))}
                    hint="Aportes voluntarios a pensiones (FVP) o cuentas AFC/AVC imputables a rentas de capital (Arts. 126-1 y 126-4 E.T.). No dupliques lo que ya pusiste en Trabajo."
                    source="Certificados tributarios bancarios / FVP"
                  />
                  <MoneyField
                    label="Rentas de capital exentas por Convenios CAN (Decisión 578)"
                    casilla={64}
                    year={y}
                    value={d.capital.rentasCan}
                    onChange={(n) => patch((x) => (x.capital.rentasCan = n))}
                    hint="Intereses o arriendos obtenidos en Ecuador, Perú o Bolivia (exentos fuera del tope del 40 %)."
                    source="Certificado tributario del país miembro CAN"
                  />
                  <MoneyField
                    label="Otras rentas exentas de capital (Casilla 64)"
                    casilla={64}
                    year={y}
                    value={d.capital.otrasExentas}
                    onChange={(n) => patch((x) => (x.capital.otrasExentas = n))}
                    hint="Otras exenciones legales específicas para rentas de capital. Si no tienes, déjalo en $ 0."
                  />
                </div>
              </div>

              {/* 5. Deducciones Imputables */}
              <div className="space-y-3 pt-2 border-t border-line">
                <h3 className="font-display text-base font-semibold text-ink">5. Deducciones Imputables de Capital · Casillas 66 a 68</h3>
                <div className={fieldGrid}>
                  <MoneyField
                    label="Intereses de crédito hipotecario o leasing de vivienda (Casilla 66)"
                    casilla={66}
                    year={y}
                    value={d.capital.interesesVivienda}
                    onChange={(n) => patch((x) => (x.capital.interesesVivienda = n))}
                    hint="Intereses de vivienda propia (límite global 1.200 UVT entre todas las cédulas, Art. 119 E.T.). Si ya los pusiste en Trabajo, no los repitas aquí."
                    source="Certificado bancario de crédito de vivienda"
                  />
                  <MoneyField
                    label="4x1000 pagado en el año (GMF · la app deduce el 50 %)"
                    casilla={67}
                    year={y}
                    value={d.capital.gmf}
                    onChange={(n) => patch((x) => (x.capital.gmf = n))}
                    hint="Escribe el 100 % del 4x1000 certificado por tus bancos; el sistema aplica el 50 % deducible (Art. 115 E.T.). No dupliques lo que ya pusiste en Trabajo."
                    source="Certificados bancarios anuales de GMF"
                  />
                  <MoneyField
                    label="Intereses en créditos educativos ICETEX (Casilla 67)"
                    casilla={67}
                    year={y}
                    value={d.capital.icetex}
                    onChange={(n) => patch((x) => (x.capital.icetex = n))}
                    hint="Intereses pagados al ICETEX (tope global 100 UVT, Art. 119 E.T.). No dupliques si ya está en Trabajo."
                    source="Certificado anual ICETEX"
                  />
                  <MoneyField
                    label="Aportes voluntarios a cesantías del independiente (Casilla 67)"
                    casilla={67}
                    year={y}
                    value={d.capital.aportesCesantiasIndependiente}
                    onChange={(n) => patch((x) => (x.capital.aportesCesantiasIndependiente = n))}
                    hint="Ahorro voluntario en fondo de cesantías para independientes (límite 2.500 UVT y 1/12 del ingreso gravable, Art. 126-1 E.T.)."
                    source="Certificado del fondo de cesantías"
                  />
                  <MoneyField
                    label="Inversiones en energías limpias (FNCE) y movilidad eléctrica"
                    casilla={67}
                    year={y}
                    value={d.capital.fnceAnual}
                    onChange={(n) => patch((x) => (x.capital.fnceAnual = n))}
                    hint="Inversiones en energías renovables con certificado UPME (Ley 1715/2014). Si no aplica, déjalo en $ 0."
                  />
                  <MoneyField
                    label="Otras deducciones imputables de capital (Casilla 67)"
                    casilla={67}
                    year={y}
                    value={d.capital.otrasDeducciones}
                    onChange={(n) => patch((x) => (x.capital.otrasDeducciones = n))}
                    hint="Otras deducciones expresamente autorizadas para rentas de capital. Lo habitual es $ 0."
                  />
                </div>
              </div>

              {/* 6. Compensaciones */}
              <div className="space-y-3 pt-2 border-t border-line">
                <h3 className="font-display text-base font-semibold text-ink">6. Compensación de Pérdidas Fiscales de Capital · Casilla 72</h3>
                <ConceptNote title="¿Cuándo se llena la Casilla 72?">
                  Solo si en un año anterior tus gastos de rentas de capital (por ejemplo, gastos de un inmueble arrendado) fueron <strong>mayores que tus ingresos de capital</strong> y dejaste declarada una pérdida fiscal (Casilla 71 de ese año). <strong>Si solo tienes intereses de banco/CDT o nunca declaraste pérdidas, déjalo en $ 0.</strong>
                </ConceptNote>
                <div className={fieldGrid}>
                  <MoneyField
                    label="Pérdidas fiscales de capital de años anteriores a compensar (Casilla 72)"
                    casilla={72}
                    year={y}
                    value={d.capital.compensacionPerdidas}
                    onChange={(n) => patch((x) => (x.capital.compensacionPerdidas = n))}
                    hint="Pérdidas fiscales declaradas en años anteriores dentro de la subcédula de capital (Art. 147 E.T.). Si no tienes pérdidas previas declaradas, déjalo en $ 0."
                    source="Casilla 71 de tus Formularios 210 de períodos anteriores"
                  />
                  <div className="col-span-full">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="w-full h-auto min-h-9 py-2 justify-start text-xs text-forest whitespace-normal text-left leading-snug"
                      onClick={() => openCompensaciones("capital")}
                    >
                      <History className="size-3.5 shrink-0" />
                      Gestionar historial y reajuste de pérdidas de capital (Art. 147 E.T.)
                    </Button>
                  </div>
                </div>
              </div>
            </Card>
          )}

          {sec === "nl" && (
            <Card className="space-y-5 p-4 sm:p-5 min-w-0">
              <div>
                <CardTitle>Rentas no laborales (Cédula General)</CardTitle>
                <CardHint>
                  Ingresos de negocios propios, comercio, ventas de mercancía, transporte, agricultura o la venta de bienes que tuviste por menos de 2 años (Art. 335 E.T.).
                </CardHint>
              </div>

              <SectionGuide
                title="Guía práctica · Qué es una Renta No Laboral"
                summary="Esta pestaña es para quienes tienen un negocio o actividad comercial por cuenta propia, o vendieron un bien (carro, moto, apartamento) que compraron hace MENOS de 2 años."
                includes={[
                  "Ventas de tienda, comercio electrónico, restaurante, peluquería, taller, consultorio con venta de insumos, cultivo o ganadería.",
                  "Servicios de transporte independiente (carga, taxi, aplicaciones de movilidad/domicilios) donde asumes costos propios (gasolina, mantenimiento, repuestos).",
                  "Venta de un carro, moto, apartamento o lote que estuvo a tu nombre MENOS de 2 años antes de venderlo (en Casilla 77 restas lo que te costó).",
                  "Ingresos de notarías, curadurías urbanas y demás ingresos ordinarios que no encajan en salario, honorarios ni capital.",
                ]}
                excludes={[
                  "NO pongas salarios ni prestaciones de tu empleo: regístralos en Trabajo.",
                  "NO pongas honorarios profesionales (consultoría, asesoría): regístralos en Honorarios o Trabajo.",
                  "NO pongas la venta de una casa o carro que tuviste 2 AÑOS O MÁS: va en la pestaña Ganancia ocasional (tarifa del 15 %).",
                  "NO pongas intereses bancarios ni arriendos: regístralos en Capital.",
                ]}
                whereToFind="Facturas electrónicas emitidas, reportes de ventas/datáfono, libro fiscal del negocio, facturas de proveedores (para costos) y Reporte de Exógena DIAN (Formato 1007)."
              />

              {/* 1. Ingresos Brutos */}
              <div className="space-y-3 pt-2 border-t border-line">
                <h3 className="font-display text-base font-semibold text-ink">1. Ingresos Brutos No Laborales · Casilla 74</h3>
                <div className={fieldGrid}>
                  <MoneyField
                    label="Ventas de comercio, negocio propio y actividades no laborales (Casilla 74)"
                    casilla={74}
                    year={y}
                    value={d.noLaborales.ingresos}
                    onChange={(n) => patch((x) => (x.noLaborales.ingresos = n))}
                    hint="Total de ventas brutas del año (antes de restar compras de mercancía o gastos) de tu negocio, tienda, comercio digital, transporte, agro o servicios empresariales."
                    source="Facturación electrónica emitida / Reporte de ventas / Formato 1007"
                  />
                  <MoneyField
                    label="Venta de bienes (carro, casa, equipo) poseídos MENOS de 2 años"
                    casilla={74}
                    year={y}
                    value={d.noLaborales.ventas}
                    onChange={(n) => patch((x) => (x.noLaborales.ventas = n))}
                    hint="Precio por el que vendiste un vehículo, inmueble o equipo que compraste hace MENOS de 2 años (el costo por el que lo compraste lo restas abajo en Casilla 77)."
                    source="Escritura de venta / Contrato de compraventa / Traspaso"
                  />
                  <MoneyField
                    label="Ingresos por recompensas estatales o distritales"
                    casilla={74}
                    year={y}
                    value={d.noLaborales.recompensas}
                    onChange={(n) => patch((x) => (x.noLaborales.recompensas = n))}
                    hint="Recompensas en dinero otorgadas por autoridades públicas. Si no aplica, déjalo en $ 0."
                  />
                  <MoneyField
                    label="Ingresos de notarías (solo para notarios)"
                    casilla={74}
                    year={y}
                    value={d.noLaborales.notarios}
                    onChange={(n) => patch((x) => (x.noLaborales.notarios = n))}
                    hint="Solo aplica si eres notario público (Art. 335 E.T.). Si no aplica, déjalo en $ 0."
                  />
                  <MoneyField
                    label="Ingresos de curadurías urbanas (solo para curadores)"
                    casilla={74}
                    year={y}
                    value={d.noLaborales.curadores}
                    onChange={(n) => patch((x) => (x.noLaborales.curadores = n))}
                    hint="Solo aplica para curadores urbanos por expensas de licencias. Si no aplica, déjalo en $ 0."
                  />
                  <MoneyField
                    label="Donaciones recibidas para campañas políticas"
                    casilla={74}
                    year={y}
                    value={d.noLaborales.donacionesCampanas}
                    onChange={(n) => patch((x) => (x.noLaborales.donacionesCampanas = n))}
                    hint="Solo si fuiste candidato político y recibiste aportes privados de campaña (Ley 130/1994). Si no aplica, déjalo en $ 0."
                  />
                  <MoneyField
                    label="Otros ingresos ordinarios no laborales"
                    casilla={74}
                    year={y}
                    value={d.noLaborales.demas}
                    onChange={(n) => patch((x) => (x.noLaborales.demas = n))}
                    hint="Otros ingresos recibidos durante el año que no clasifiquen en trabajo, honorarios, capital, pensiones, dividendos ni ganancia ocasional."
                  />
                </div>
              </div>

              {/* 2. Devoluciones, Rebajas y Descuentos */}
              <div className="space-y-3 pt-2 border-t border-line">
                <h3 className="font-display text-base font-semibold text-ink">2. Devoluciones, Rebajas y Descuentos en Ventas · Casilla 75</h3>
                <div className={fieldGrid}>
                  <MoneyField
                    label="Devoluciones y notas crédito en ventas (Casilla 75)"
                    casilla={75}
                    year={y}
                    value={d.noLaborales.devoluciones}
                    onChange={(n) => patch((x) => (x.noLaborales.devoluciones = n))}
                    hint="Ventas anuladas, mercancía devuelta por clientes o descuentos respaldados con notas crédito electrónicas (Art. 26 E.T.)."
                    source="Notas crédito electrónicas / Registros de facturación"
                  />
                </div>
              </div>

              {/* 3. Ingresos No Constitutivos de Renta */}
              <div className="space-y-3 pt-2 border-t border-line">
                <h3 className="font-display text-base font-semibold text-ink">3. Seguridad Social y Conceptos No Gravados · Casilla 76</h3>
                <div className={fieldGrid}>
                  <MoneyField
                    label="Becas o apoyos económicos educativos no gravados (Art. 46 E.T.)"
                    casilla={76}
                    year={y}
                    value={d.noLaborales.apoyosEducativos}
                    onChange={(n) => patch((x) => (x.noLaborales.apoyosEducativos = n))}
                    hint="Becas o subsidios educativos no reembolsables otorgados por entidades públicas o privadas."
                    source="Certificado de la entidad otorgante"
                  />
                  <MoneyField
                    label="Indemnizaciones de aseguradoras por daño emergente (Art. 45 E.T.)"
                    casilla={76}
                    year={y}
                    value={d.noLaborales.indemnizacionesSeguroDano}
                    onChange={(n) => patch((x) => (x.noLaborales.indemnizacionesSeguroDano = n))}
                    hint="Pago recibido de una aseguradora por robo, choque o pérdida de un bien (si se reinvierte en reponer el bien, no es renta gravada)."
                    source="Liquidación de siniestro de la aseguradora"
                  />
                  <MoneyField
                    label="Aportes obligatorios a pensión y salud pagados en PILA"
                    casilla={76}
                    year={y}
                    value={d.noLaborales.aportesPension}
                    onChange={(n) => patch((x) => (x.noLaborales.aportesPension = n))}
                    hint="Aportes a pensión y salud pagados por ti en PILA como comerciante o trabajador por cuenta propia (Arts. 55 y 56 E.T.)."
                    source="Resumen anual de Planilla PILA"
                  />
                  <MoneyField
                    label="Cotización voluntaria a pensión obligatoria (RAIS)"
                    casilla={76}
                    year={y}
                    value={d.noLaborales.aportesRais}
                    onChange={(n) => patch((x) => (x.noLaborales.aportesRais = n))}
                    hint="Aportes voluntarios adicionales a tu pensión obligatoria en fondo privado (Art. 135 Ley 100/1993). Si no aplica, déjalo en $ 0."
                  />
                  <MoneyField
                    label="Otros ingresos no constitutivos de renta (Casilla 76)"
                    casilla={76}
                    year={y}
                    value={d.noLaborales.incrngo}
                    onChange={(n) => patch((x) => (x.noLaborales.incrngo = n))}
                    hint="Otros conceptos calificados por ley como no gravados en actividades no laborales. Lo habitual es $ 0."
                  />
                </div>
              </div>

              {/* 4. Costos y Deducciones Procedentes */}
              <div className="space-y-3 pt-2 border-t border-line">
                <h3 className="font-display text-base font-semibold text-ink">4. Costos del Negocio y Rentas ECE · Casillas 77 y 79</h3>
                <div className={fieldGrid}>
                  <MoneyField
                    label="Costos y gastos procedentes del negocio (Casilla 77)"
                    casilla={77}
                    year={y}
                    value={d.noLaborales.costos}
                    onChange={(n) => patch((x) => (x.noLaborales.costos = n))}
                    hint="Lo que te costó la mercancía vendida, materias primas, arriendo de local, empleados, servicios públicos del negocio, combustible o el precio de compra del carro/casa que vendiste con menos de 2 años. Debe tener factura electrónica o documento soporte (Art. 107 E.T.)."
                    source="Facturas electrónicas de proveedores / Nómina electrónica / Documentos soporte"
                  />
                  <MoneyField
                    label="Rentas pasivas ECE - Sociedades en el exterior (Casilla 79)"
                    casilla={79}
                    year={y}
                    value={d.noLaborales.ecePasiva}
                    onChange={(n) => patch((x) => (x.noLaborales.ecePasiva = n))}
                    hint="Solo aplica si controlas (≥ 10 %) una empresa en el exterior con ingresos pasivos (Arts. 882–893 E.T.). La mayoría de declarantes deja esto en $ 0."
                    source="Estados financieros de sociedades en el exterior"
                  />
                </div>
              </div>

              {/* 5. Rentas Exentas */}
              <div className="space-y-3 pt-2 border-t border-line">
                <h3 className="font-display text-base font-semibold text-ink">5. Rentas Exentas No Laborales · Casillas 80 a 82</h3>
                <div className={fieldGrid}>
                  <MoneyField
                    label="Ahorro voluntario en fondos FVP y cuentas AFC / AVC (Casilla 80)"
                    casilla={80}
                    year={y}
                    value={d.noLaborales.aportesAfc}
                    onChange={(n) => patch((x) => (x.noLaborales.aportesAfc = n))}
                    hint="Ahorro voluntario a pensiones (FVP) o cuentas AFC/AVC (tope global 30 % y 3.800 UVT, Arts. 126-1 y 126-4 E.T.)."
                    source="Certificados tributarios bancarios / FVP"
                  />
                  <MoneyField
                    label="Rentas no laborales exentas por Convenios CAN (Decisión 578)"
                    casilla={81}
                    year={y}
                    value={d.noLaborales.rentasCan}
                    onChange={(n) => patch((x) => (x.noLaborales.rentasCan = n))}
                    hint="Utilidades comerciales obtenidas en Ecuador, Perú o Bolivia (exentas fuera del límite del 40 %)."
                    source="Certificados tributarios de origen CAN"
                  />
                  <MoneyField
                    label="Otras rentas exentas no laborales (Casilla 81)"
                    casilla={81}
                    year={y}
                    value={d.noLaborales.otrasExentas}
                    onChange={(n) => patch((x) => (x.noLaborales.otrasExentas = n))}
                    hint="Otras exenciones legales aplicables a actividades no laborales. Lo habitual es $ 0."
                  />
                </div>
              </div>

              {/* 6. Deducciones Imputables */}
              <div className="space-y-3 pt-2 border-t border-line">
                <h3 className="font-display text-base font-semibold text-ink">6. Deducciones Imputables No Laborales · Casillas 83 a 85</h3>
                <div className={fieldGrid}>
                  <MoneyField
                    label="Intereses de crédito hipotecario o leasing de vivienda (Casilla 83)"
                    casilla={83}
                    year={y}
                    value={d.noLaborales.interesesVivienda}
                    onChange={(n) => patch((x) => (x.noLaborales.interesesVivienda = n))}
                    hint="Intereses de vivienda propia (tope global 1.200 UVT, Art. 119 E.T.). No repitas si ya los pusiste en Trabajo."
                    source="Certificado bancario de crédito de vivienda"
                  />
                  <MoneyField
                    label="4x1000 pagado en el año (GMF · la app deduce el 50 %)"
                    casilla={84}
                    year={y}
                    value={d.noLaborales.gmf}
                    onChange={(n) => patch((x) => (x.noLaborales.gmf = n))}
                    hint="Escribe el 100 % del 4x1000 certificado por tus bancos; el sistema deduce el 50 % (Art. 115 E.T.)."
                    source="Certificado bancario anual de GMF"
                  />
                  <MoneyField
                    label="Intereses en créditos educativos ICETEX (Casilla 84)"
                    casilla={84}
                    year={y}
                    value={d.noLaborales.icetex}
                    onChange={(n) => patch((x) => (x.noLaborales.icetex = n))}
                    hint="Intereses pagados al ICETEX (tope global 100 UVT, Art. 119 E.T.)."
                    source="Certificado anual ICETEX"
                  />
                  <MoneyField
                    label="Aportes voluntarios a cesantías del independiente (Casilla 84)"
                    casilla={84}
                    year={y}
                    value={d.noLaborales.aportesCesantiasIndependiente}
                    onChange={(n) => patch((x) => (x.noLaborales.aportesCesantiasIndependiente = n))}
                    hint="Ahorro voluntario en fondo de cesantías (tope 2.500 UVT y 1/12 del ingreso gravable, Art. 126-1 E.T.)."
                    source="Certificado del fondo de cesantías"
                  />
                  <MoneyField
                    label="Inversiones en energías limpias (FNCE) y movilidad eléctrica"
                    casilla={84}
                    year={y}
                    value={d.noLaborales.fnceAnual}
                    onChange={(n) => patch((x) => (x.noLaborales.fnceAnual = n))}
                    hint="50 % de la inversión en energías renovables con certificado UPME (Ley 1715/2014). Si no aplica, déjalo en $ 0."
                  />
                  <MoneyField
                    label="Otras deducciones imputables no laborales (Casilla 84)"
                    casilla={84}
                    year={y}
                    value={d.noLaborales.otrasDeducciones}
                    onChange={(n) => patch((x) => (x.noLaborales.otrasDeducciones = n))}
                    hint="Otras deducciones autorizadas para la subcédula no laboral. Lo habitual es $ 0."
                  />
                </div>
              </div>

              {/* 7. Compensaciones */}
              <div className="space-y-3 pt-2 border-t border-line">
                <h3 className="font-display text-base font-semibold text-ink">7. Compensación de Pérdidas Fiscales No Laborales · Casilla 89</h3>
                <ConceptNote title="¿Qué va en la Casilla 89?">
                  Solo si en un año anterior tu negocio dio <strong>pérdida fiscal</strong> (tus costos y gastos fueron mayores que tus ventas y declaraste un valor en la Casilla 88 de ese año). Esa pérdida se puede restar de las ganancias de este año. <strong>Si nunca has tenido negocio con pérdida declarada, déjalo en $ 0.</strong>
                </ConceptNote>
                <div className={fieldGrid}>
                  <MoneyField
                    label="Pérdidas fiscales no laborales de años anteriores a compensar (Casilla 89)"
                    casilla={89}
                    year={y}
                    value={d.noLaborales.compensacionPerdidas}
                    onChange={(n) => patch((x) => (x.noLaborales.compensacionPerdidas = n))}
                    hint="Pérdidas fiscales declaradas en años anteriores dentro de la subcédula no laboral (Art. 147 E.T.). Déjalo en $ 0 si no tienes pérdidas previas."
                    source="Casilla 88 de tus Formularios 210 de años anteriores"
                  />
                  <div className="col-span-full">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="w-full h-auto min-h-9 py-2 justify-start text-xs text-forest whitespace-normal text-left leading-snug"
                      onClick={() => openCompensaciones("noLaborales")}
                    >
                      <History className="size-3.5 shrink-0" />
                      Gestionar historial y reajuste de pérdidas no laborales (Art. 147 E.T.)
                    </Button>
                  </div>
                </div>
              </div>
            </Card>
          )}

          {sec === "pen" && (
            <Card className="space-y-5 p-4 sm:p-5 min-w-0">
              <div>
                <CardTitle>Cédula de pensiones</CardTitle>
                <CardHint>
                  Exclusiva para personas que YA reciben mesada pensional (vejez, invalidez, sobrevivientes o riesgos laborales). Están exentas hasta 1.000 UVT mensuales ({formatCOP(c.uvt * 1000)}/mes, Art. 206 Num. 5 E.T.).
                </CardHint>
              </div>

              <SectionGuide
                title="Guía práctica · Solo si ya estás pensionado"
                summary="Esta pestaña es únicamente para quienes reciben mesadas pensionales cada mes. Si eres trabajador activo, no pongas nada aquí."
                includes={[
                  "Total de mesadas ordinarias y mesada adicional (13 o 14) recibidas durante el año de Colpensiones, fondos privados, aseguradoras o pensiones del exterior.",
                  "Descuento obligatorio a salud (EPS) y fondo de solidaridad que te retienen directamente de la mesada pensional (Casilla 100).",
                ]}
                excludes={[
                  "NO pongas aquí el 4 % de aporte a pensión que te descuentan en tu nómina de empleado: eso va en la pestaña Trabajo (Casilla 33).",
                  "NO pongas retiros de ahorros voluntarios (FVP) ni devoluciones de saldos sin requisito de pensión.",
                ]}
                whereToFind="Certificado de Ingresos y Retenciones (Formato 220) emitido por Colpensiones, tu fondo privado o tu aseguradora, más tus desprendibles de mesada."
              />

              {/* 1. Ingresos Brutos */}
              <div className="space-y-3 pt-2 border-t border-line">
                <h3 className="font-display text-base font-semibold text-ink">1. Ingresos Brutos por Pensiones · Casilla 99</h3>
                <div className={fieldGrid}>
                  <MoneyField
                    label="Total de mesadas pensionales recibidas en el año (Casilla 99)"
                    casilla={99}
                    year={y}
                    value={d.pensiones.ingresos}
                    onChange={(n) => patch((x) => (x.pensiones.ingresos = n))}
                    hint="Suma bruta (antes de descuentos de salud) de todas las mesadas ordinarias y extraordinarias recibidas de Colpensiones, fondos privados o del exterior."
                    source="Formato 220 de pensionados / Certificado anual del fondo de pensiones"
                  />
                </div>
              </div>

              {/* 2. Ingresos No Constitutivos de Renta */}
              <div className="space-y-3 pt-2 border-t border-line">
                <h3 className="font-display text-base font-semibold text-ink">2. Descuentos Obligatorios de Salud (No Gravados) · Casilla 100</h3>
                <div className={fieldGrid}>
                  <MoneyField
                    label="Aportes obligatorios a salud y fondo de solidaridad pensional (Casilla 100)"
                    casilla={100}
                    year={y}
                    value={d.pensiones.incrngo}
                    onChange={(n) => patch((x) => (x.pensiones.incrngo = n))}
                    hint="Total que te descontaron de tus mesadas pensionales en el año para la EPS y el Fondo de Solidaridad Pensional (Art. 56 E.T.)."
                    source="Formato 220 de pensionados (renglón aportes a salud) / Desprendibles de pago"
                  />
                </div>
              </div>

              {/* 3. Exención Legal */}
              <div className="space-y-3 pt-2 border-t border-line">
                <h3 className="font-display text-base font-semibold text-ink">3. Exención Pensional Legal (Art. 206 Num. 5 E.T.) · Casilla 102</h3>
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink min-w-0">Mesadas pensionales recibidas en el año</p>
                    <span className="text-xs font-mono text-forest font-bold bg-forest-mist px-2.5 py-1 rounded-md border border-forest/20 whitespace-nowrap shrink-0">
                      {d.pensiones.meses} mesadas seleccionadas
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={13}
                    value={d.pensiones.meses}
                    onChange={(e) => patch((x) => (x.pensiones.meses = Number(e.target.value)))}
                    className="w-full accent-(--color-forest) cursor-pointer"
                  />
                  <p className="text-xs text-muted leading-relaxed">
                    Exención máxima legal calculada para {d.pensiones.meses} mesadas: <strong>{formatCOP((c.casillas[102] ?? 0))}</strong> ({d.pensiones.meses * 1000} UVT). Si tu mesada mensual es menor a 1.000 UVT ({formatCOP(c.uvt * 1000)}/mes), pagas <strong>$ 0</strong> de impuesto sobre tu pensión.
                  </p>
                </div>
              </div>
            </Card>
          )}

          {sec === "div" && (
            <Card className="space-y-5 p-4 sm:p-5 min-w-0">
              <div>
                <CardTitle>Dividendos y participaciones</CardTitle>
                <CardHint>
                  Utilidades repartidas por ser socio o accionista de empresas colombianas o extranjeras (Arts. 49, 242 y 245 E.T.). Si no tienes acciones ni participaciones en empresas, deja esta pestaña en $ 0.
                </CardHint>
              </div>

              <SectionGuide
                title="Guía práctica · Dividendos de acciones o empresas"
                summary="Aplica solo si eres dueño de acciones (por ejemplo Ecopetrol, Bancolombia, Grupo Sura, acciones en EE. UU.) o socio de una SAS / Ltda. que repartió utilidades en el año."
                includes={[
                  "Dividendos recibidos de empresas colombianas (el certificado te dirá exactamente cuánto es 'No gravado / Art. 49 Num. 3' para Casilla 107 y cuánto es 'Gravado / Par. 2' para Casilla 108).",
                  "Dividendos de acciones o ETFs extranjeros recibidos a través de brókers internacionales (Casilla 109).",
                ]}
                excludes={[
                  "NO pongas aquí rendimientos de cuentas de ahorro, CDTs ni fondos de inversión colectiva de renta fija: regístralos en Capital.",
                  "NO pongas el valor total de tus acciones (eso va en Patrimonio / Acciones o aportes en empresas); aquí solo van los DIVIDENDOS pagados en el año.",
                ]}
                whereToFind="Certificado anual de dividendos emitido por la sociedad, Deceval o tu comisionista de bolsa (Trii, Bancolombia Valores, Davivienda Corredores, Interactive Brokers) y Exógena Formato 1010."
              />

              {/* 1. Dividendos Históricos 2016 y Anteriores */}
              <div className="space-y-3 pt-2 border-t border-line">
                <h3 className="font-display text-base font-semibold text-ink">1. Dividendos de Utilidades 2016 y Anteriores · Casillas 104 y 105</h3>
                <div className={fieldGrid}>
                  <MoneyField
                    label="Dividendos 2016 y anteriores gravados (Casilla 104)"
                    casilla={104}
                    year={y}
                    value={d.dividendos.div2016}
                    onChange={(n) => patch((x) => (x.dividendos.div2016 = n))}
                    hint="Solo si el certificado indica expresamente que son utilidades generadas antes de 2017 que NO pagaron impuesto en la empresa (Par. 2 Art. 49 E.T.). Lo habitual es $ 0."
                    source="Certificado tributario de dividendos expedido por la sociedad"
                  />
                  <MoneyField
                    label="Dividendos 2016 y anteriores no gravados (Casilla 105)"
                    casilla={105}
                    year={y}
                    value={d.dividendos.incrngo2016}
                    onChange={(n) => patch((x) => (x.dividendos.incrngo2016 = n))}
                    hint="Utilidades generadas hasta 2016 que ya pagaron impuesto en la sociedad (Num. 3 Art. 49 E.T.). No son gravados en tu declaración."
                    source="Certificado tributario de dividendos"
                  />
                </div>
              </div>

              {/* 2. Dividendos 2017 y Siguientes */}
              <div className="space-y-3 pt-2 border-t border-line">
                <h3 className="font-display text-base font-semibold text-ink">2. Dividendos Año 2017 y Siguientes (Más Comunes) · Casillas 107 y 108</h3>
                <div className={fieldGrid}>
                  <MoneyField
                    label="1ª Subcédula 2017+ · No gravados en sociedad (Casilla 107)"
                    casilla={107}
                    year={y}
                    value={d.dividendos.subcedula1}
                    onChange={(n) => patch((x) => (x.dividendos.subcedula1 = n))}
                    hint={
                      c.regime.dividendosModo === "separado_242_10pct_300uvt"
                        ? "Utilidades que ya pagaron impuesto en la empresa (Num. 3 Art. 49 E.T.). Bajo Ley 2646 (Art. 242 E.T.) NO se suman a la Casilla 111: pagan 0 % hasta 300 UVT y 10 % sobre el exceso."
                        : "El caso más frecuente: utilidades que ya pagaron impuesto en la empresa (Num. 3 Art. 49 E.T.). Se suman a la tabla general con descuento tributario automático del 19 % sobre el exceso de 1.090 UVT (Art. 242 E.T.)."
                    }
                    source="Certificado tributario de dividendos / Formato 1010"
                  />
                  <MoneyField
                    label="2ª Subcédula 2017+ · Gravados en sociedad (Casilla 108)"
                    casilla={108}
                    year={y}
                    value={d.dividendos.subcedula2}
                    onChange={(n) => patch((x) => (x.dividendos.subcedula2 = n))}
                    hint={
                      c.regime.dividendosModo === "separado_242_10pct_300uvt"
                        ? "Utilidades que NO pagaron impuesto en la empresa (Par. 2 Art. 49 E.T.). Tributan primero al 35 % (Art. 240) y el remanente al 10 % sobre el exceso de 300 UVT."
                        : "Utilidades que NO pagaron impuesto en la empresa (Par. 2 Art. 49 E.T.). Tributan primero al 35 % y el remanente a la tabla general."
                    }
                    source="Certificado tributario de dividendos"
                  />
                </div>
              </div>

              {/* 3. Dividendos del Exterior */}
              <div className="space-y-3 pt-2 border-t border-line">
                <h3 className="font-display text-base font-semibold text-ink">3. Dividendos del Exterior · Casillas 109 y 110</h3>
                <div className={fieldGrid}>
                  <MoneyField
                    label="Dividendos recibidos de empresas o acciones en el exterior (Casilla 109)"
                    casilla={109}
                    year={y}
                    value={d.dividendos.exterior}
                    onChange={(n) => patch((x) => (x.dividendos.exterior = n))}
                    hint="Dividendos brutos (antes de retención en EE. UU. u otro país) convertidos a pesos colombianos. El impuesto que te retuvieron afuera lo descuentas en la pestaña Descuentos (Casilla 122)."
                    source="Extracto anual de bróker internacional (Formulario 1042-S o equivalente)"
                  />
                  <MoneyField
                    label="Dividendos del exterior exentos por Convenio CAN / CDI (Casilla 110)"
                    casilla={110}
                    year={y}
                    value={d.dividendos.exentasExterior}
                    onChange={(n) => patch((x) => (x.dividendos.exentasExterior = n))}
                    hint="Solo si provienen de países de la Comunidad Andina (Perú, Ecuador, Bolivia) o convenios que los declaren exentos."
                    source="Certificado de residencia fiscal del país emisor"
                  />
                </div>
              </div>
            </Card>
          )}

          {sec === "go" && (
            <Card className="space-y-5 p-4 sm:p-5 min-w-0">
              <div>
                <CardTitle>Ganancias ocasionales</CardTitle>
                <CardHint>
                  Ingresos extraordinarios que no son parte de tu actividad de todos los días: venta de bienes poseídos 2 años o más, herencias, donaciones, seguros de vida y premios de loterías (Arts. 300 a 317 E.T.). Tarifa: 15 % general · 20 % loterías.
                </CardHint>
              </div>

              <SectionGuide
                title="Guía práctica · Qué es una Ganancia Ocasional"
                summary="Solo llenas esta pestaña si tuviste un evento extraordinario en el año (vendiste una casa o carro antiguo, recibiste una herencia o ganaste un premio). Si no ocurrió nada de esto, déjala en $ 0."
                includes={[
                  "Venta de una casa, apartamento, lote, finca, carro, moto o acciones que tuviste a tu nombre 2 AÑOS O MÁS (pon el precio de venta en Casilla 112 y lo que te costó en Casilla 113).",
                  "Herencias, legados, sucesiones y donaciones en dinero o bienes recibidas durante el año.",
                  "Indemnizaciones de pólizas de seguro de vida (las primeras 3.250 UVT están exentas).",
                  "Premios de loterías, Baloto, chance, rifas o apuestas (tributan al 20 %).",
                ]}
                excludes={[
                  "NO pongas aquí la venta de un carro o apartamento que tuviste MENOS de 2 años: va en la pestaña No laborales.",
                  "NO pongas aquí bonos laborales, primas ni indemnizaciones laborales: regístralos en Trabajo.",
                ]}
                whereToFind="Escritura pública de venta o sucesión, contrato de traspaso vehicular, recibo predial del año anterior a la venta (para el costo fiscal), liquidación de seguro o certificado de lotería."
              />

              {/* 1. Activos Fijos */}
              <div className="space-y-3 pt-2 border-t border-line">
                <h3 className="font-display text-base font-semibold text-ink">1. Venta de Casa, Carro o Bienes Poseídos 2 Años o Más · Casillas 112 y 113</h3>
                <div className={fieldGrid}>
                  <MoneyField
                    label="Precio de venta de bienes poseídos 2 años o más (Casilla 112)"
                    casilla={112}
                    year={y}
                    value={d.gananciasOcasionales.enajenacionActivos}
                    onChange={(n) => patch((x) => (x.gananciasOcasionales.enajenacionActivos = n))}
                    hint="Valor por el que vendiste una casa, lote, carro, moto o acciones que fueron tuyos durante 2 años o más (Art. 300 E.T.)."
                    source="Escritura pública de venta / Contrato de compraventa / Formato 1007"
                  />
                  <MoneyField
                    label="Costo fiscal de los bienes vendidos (Casilla 113)"
                    casilla={113}
                    year={y}
                    value={d.gananciasOcasionales.costos}
                    onChange={(n) => patch((x) => (x.gananciasOcasionales.costos = n))}
                    hint="Valor que restas del precio de venta para pagar impuesto solo sobre la ganancia: toma el mayor entre el costo de compra ajustado y el avalúo catastral/declarado el año anterior (Arts. 72, 73 y 277 E.T.)."
                    source="Declaración de renta anterior / Recibo predial del año anterior a la venta"
                  />
                </div>
              </div>

              {/* 2. Herencias, Donaciones y Loterías */}
              <div className="space-y-3 pt-2 border-t border-line">
                <h3 className="font-display text-base font-semibold text-ink">2. Herencias, Donaciones, Seguros y Premios · Casilla 112</h3>
                <div className={fieldGrid}>
                  <MoneyField
                    label="Herencias, legados y porción conyugal"
                    casilla={112}
                    year={y}
                    value={d.gananciasOcasionales.herencias}
                    onChange={(n) => patch((x) => (x.gananciasOcasionales.herencias = n))}
                    hint="Valor de inmuebles, dinero o bienes recibidos en una sucesión por fallecimiento de un familiar (Art. 302 E.T.). Parte de esto tiene exención en Casilla 114."
                    source="Escritura pública de sucesión o sentencia judicial de partición"
                  />
                  <MoneyField
                    label="Donaciones recibidas en dinero o bienes"
                    casilla={112}
                    year={y}
                    value={d.gananciasOcasionales.donaciones}
                    onChange={(n) => patch((x) => (x.gananciasOcasionales.donaciones = n))}
                    hint="Dinero o bienes recibidos como regalo o donación entre personas vivas (Art. 302 E.T.)."
                    source="Escritura pública de donación / Extractos bancarios"
                  />
                  <MoneyField
                    label="Premios de loterías, Baloto, rifas y apuestas"
                    casilla={112}
                    year={y}
                    value={d.gananciasOcasionales.loterias}
                    onChange={(n) => patch((x) => (x.gananciasOcasionales.loterias = n))}
                    hint="Valor bruto del premio (antes del descuento del 20 % que retuvo la lotería; esa retención la ingresas en Descuentos Casilla 132 para no pagarla dos veces)."
                    source="Certificado de retención expedido por el operador del juego"
                  />
                  <MoneyField
                    label="Indemnizaciones por seguro de vida"
                    casilla={112}
                    year={y}
                    value={d.gananciasOcasionales.seguroVida}
                    onChange={(n) => patch((x) => (x.gananciasOcasionales.seguroVida = n))}
                    hint="Valor recibido como beneficiario de una póliza de seguro de vida. Las primeras 3.250 UVT están exentas (Art. 303-1 E.T.) y se descuentan en Casilla 114."
                    source="Liquidación de póliza expedida por la aseguradora"
                  />
                  <MoneyField
                    label="Venta de tu casa o apartamento de habitación (vivienda donde vivías)"
                    casilla={112}
                    year={y}
                    value={d.gananciasOcasionales.ventaVivienda}
                    onChange={(n) => patch((x) => (x.gananciasOcasionales.ventaVivienda = n))}
                    hint="Si vendiste tu vivienda principal y depositaste el dinero en cuenta AFC para comprar otra vivienda o pagar tu hipoteca, las primeras 5.000 UVT de utilidad son exentas (Art. 311-1 E.T.)."
                    source="Escritura de venta y soporte de abono en cuenta AFC / Hipoteca"
                  />
                  <MoneyField
                    label="Otros ingresos por ganancia ocasional"
                    casilla={112}
                    year={y}
                    value={d.gananciasOcasionales.otros}
                    onChange={(n) => patch((x) => (x.gananciasOcasionales.otros = n))}
                    hint="Otros ingresos ocasionales extraordinarios no listados arriba. Lo habitual es $ 0."
                  />
                </div>
              </div>

              {/* 3. Exenciones y Tax Credit */}
              <div className="space-y-3 pt-2 border-t border-line">
                <h3 className="font-display text-base font-semibold text-ink">3. Exenciones y Descuentos de Ganancias Ocasionales · Casillas 114 y 128</h3>
                <div className={fieldGrid}>
                  <MoneyField
                    label="Ganancias ocasionales no gravadas y exentas (Casilla 114)"
                    casilla={114}
                    year={y}
                    value={d.gananciasOcasionales.goNoGravadas}
                    onChange={(n) => patch((x) => (x.gananciasOcasionales.goNoGravadas = n))}
                    hint="Porción legalmente exenta de herencias (Art. 307 E.T.), seguros de vida (hasta 3.250 UVT) o utilidad exenta por venta de vivienda principal (hasta 5.000 UVT, Art. 311-1 E.T.)."
                  />
                  <MoneyField
                    label="Impuesto pagado en el exterior por ganancia ocasional (Casilla 128)"
                    casilla={128}
                    year={y}
                    value={d.gananciasOcasionales.impuestoExterior}
                    onChange={(n) => patch((x) => (x.gananciasOcasionales.impuestoExterior = n))}
                    hint="Descuento directo por impuestos ya pagados en otro país sobre una ganancia ocasional obtenida afuera (Art. 254 E.T.)."
                    source="Certificado de impuesto pagado de la autoridad fiscal extranjera"
                  />
                </div>
              </div>
            </Card>
          )}

          {sec === "dsc" && (
            <Card className="space-y-5 p-4 sm:p-5 min-w-0">
              <div>
                <CardTitle>Descuentos tributarios, retenciones y liquidación privada</CardTitle>
                <CardHint>
                  Aquí ingresas lo que YA pagaste por adelantado durante el año (retenciones en la fuente, anticipos y saldos a favor previos) más descuentos que bajan directamente tu impuesto (Arts. 254 a 258 y 807 E.T.).
                </CardHint>
              </div>

              <SectionGuide
                title="Guía práctica · Lo que reduce directamente tu pago (o genera saldo a favor)"
                summary="¡No olvides llenar tus retenciones en la fuente (Casilla 132)! Todo lo que tu empresa, bancos o clientes ya te retuvieron durante el año se descuenta peso a peso de tu impuesto final."
                includes={[
                  "Retenciones en la fuente practicadas durante el año (Casilla 132): suma la retención laboral de tu Formato 220 + retenciones de bancos + retenciones de clientes.",
                  "1 % de tus compras personales con Factura Electrónica pagadas con tarjeta, PSE o transferencia (Casilla 28).",
                  "Anticipo que pagaste el año pasado (Casilla 130) y saldo a favor del año pasado que dejaste sin pedir devolución (Casilla 131).",
                  "Donaciones certificadas a fundaciones del Régimen Tributario Especial (Casilla 123) e impuestos pagados en el exterior (Casilla 122).",
                ]}
                excludes={[
                  "Si es tu PRIMERA VEZ declarando renta, deja en $ 0 las casillas 130 (anticipo anterior), 131 (saldo a favor anterior), 94 y 95.",
                  "Las casillas 94, 95, 96 y 98 (pérdidas históricas, omisión de activos y renta presuntiva) casi nunca aplican para empleados o declarantes comunes: déjalas en $ 0 salvo que un contador te indique lo contrario.",
                ]}
                whereToFind="Formato 220 casilla 60 (retención laboral), certificados tributarios bancarios, Exógena DIAN (Formato 1003) y tu Formulario 210 del año pasado (Casillas 126, 133 y 137)."
              />

              {/* 1. Deducción 1% Factura Electrónica */}
              <div className="space-y-3 pt-2 border-t border-line">
                <h3 className="font-display text-base font-semibold text-ink">1. Deducción Especial por Factura Electrónica (1 %) · Casilla 28</h3>
                <div className={fieldGrid}>
                  <MoneyField
                    label="Total de compras con Factura Electrónica (Base para el 1 %)"
                    casilla={28}
                    year={y}
                    value={d.trabajo.comprasFacturaElectronica}
                    onChange={(n) => patch((x) => (x.trabajo.comprasFacturaElectronica = n))}
                    hint={`Escribe el total de tus compras personales con factura electrónica pagadas por banco/tarjeta/PSE (Art. 336 Num. 5 E.T.). Deducción del 1 % aplicada hoy: ${formatCOP(c.casillas[28] ?? 0)} (máx. 240 UVT, fuera del 40 %).`}
                    source="Portal DIAN / Facturación electrónica / Documentos recibidos"
                  />
                </div>
              </div>

              {/* 2. Descuentos Tributarios */}
              <div className="space-y-3 pt-2 border-t border-line">
                <h3 className="font-display text-base font-semibold text-ink">2. Descuentos Directos al Impuesto · Casillas 122 a 125</h3>
                <div className={fieldGrid}>
                  {c.regime.aplicaDescuento50IcaGmfConCausalidad && (
                    <>
                      <MoneyField
                        label="ICA, avisos y tableros pagado con relación de causalidad (Base 100 % · 50 % descuento Casilla 124)"
                        casilla={124}
                        year={y}
                        value={d.descuentos.icaConCausalidad || 0}
                        onChange={(n) => patch((x) => (x.descuentos.icaConCausalidad = n))}
                        hint="Art. 115 E.T. (mod. Art. 69 Ley 2646 de 2026): ingresa el 100 % del ICA efectivamente pagado con relación de causalidad económica (que no hayas tomado como costo/deducción); el motor aplica el 50 % como descuento tributario."
                        source="Declaraciones y recibos oficiales de pago de ICA municipal / distrital"
                      />
                      <MoneyField
                        label="GMF (4x1000) total con relación de causalidad (Base 100 % · opcional si difiere de cédulas)"
                        casilla={124}
                        year={y}
                        value={d.descuentos.gmfConCausalidad || 0}
                        onChange={(n) => patch((x) => (x.descuentos.gmfConCausalidad = n))}
                        hint="Si lo dejas en $ 0, el motor toma automáticamente el GMF con causalidad registrado en tus cédulas. Si ingresas un valor aquí, aplica el 50 % de este monto como descuento en Casilla 124 (Art. 115 E.T.)."
                        source="Certificados tributarios bancarios anuales de GMF"
                      />
                    </>
                  )}
                  <MoneyField
                    label="Impuestos pagados en el exterior (Tax Credit · Casilla 122)"
                    casilla={122}
                    year={y}
                    value={d.descuentos.impuestosExterior}
                    onChange={(n) => patch((x) => (x.descuentos.impuestosExterior = n))}
                    hint="Si declaraste ingresos del exterior y ya pagaste impuesto de renta allá (por ejemplo retención sobre dividendos o salarios en EE. UU./Europa), descuéntalo aquí para no tributar doble (Art. 254 E.T.)."
                    source="Certificado fiscal del país extranjero / Formulario 1042-S"
                  />
                  <MoneyField
                    label="Donaciones a fundaciones sin ánimo de lucro ESAL (Casilla 123)"
                    casilla={123}
                    year={y}
                    value={d.descuentos.donaciones}
                    onChange={(n) => patch((x) => (x.descuentos.donaciones = n))}
                    hint="Escribe el valor total donado; el motor aplica el descuento del 25 % sobre el impuesto (Art. 257 E.T.). Exige certificado de donación firmado por contador/revisor fiscal de la fundación."
                    source="Certificado oficial de donación de la fundación (RTE)"
                  />
                  <MoneyField
                    label="IVA pagado en compra de maquinaria productiva (Casilla 124)"
                    casilla={124}
                    year={y}
                    value={d.descuentos.ivaActivosFijos}
                    onChange={(n) => patch((x) => (x.descuentos.ivaActivosFijos = n))}
                    hint="Solo para negocios/independientes que compraron maquinaria o bienes de capital productivos y pagaron IVA en la factura (Art. 258-1 E.T.). Empleados: déjalo en $ 0."
                    source="Facturas electrónicas de compra / Declaraciones de importación"
                  />
                  <MoneyField
                    label="Otros descuentos tributarios autorizados (Casilla 124)"
                    casilla={124}
                    year={y}
                    value={d.descuentos.otros}
                    onChange={(n) => patch((x) => (x.descuentos.otros = n))}
                    hint="Otros descuentos fiscales especiales (p. ej. becas deportivas o inversiones ambientales). Lo habitual es $ 0."
                  />
                </div>
              </div>

              {/* 3. Retenciones y Anticipos */}
              <div className="space-y-3 pt-2 border-t border-line">
                <h3 className="font-display text-base font-semibold text-ink">3. Retenciones en la Fuente y Anticipos · Casillas 130 a 133</h3>
                <div className={fieldGrid}>
                  <MoneyField
                    label="Total retenciones en la fuente que te practicaron en el año (Casilla 132)"
                    casilla={132}
                    year={y}
                    value={d.extra.retenciones}
                    onChange={(n) => patch((x) => (x.extra.retenciones = n))}
                    hint="Suma TODAS las retenciones en la fuente que te descontaron durante el año: en nómina (tu empleador), en intereses bancarios/CDT y en cuentas de cobro o facturas. Se descuentan 100 % del impuesto a pagar."
                    source="Formato 220 casilla 60 / Certificados tributarios bancarios y de clientes / Exógena Formato 1003"
                  />
                  <MoneyField
                    label="Anticipo de renta que liquidaste el año anterior (Casilla 130)"
                    casilla={130}
                    year={y}
                    value={d.extra.anticipoAnterior}
                    onChange={(n) => patch((x) => (x.extra.anticipoAnterior = n))}
                    hint="Si en tu declaración del año pasado te cobraron 'Anticipo renta año siguiente' (Casilla 133 del 210 anterior), pon ese valor aquí para descontarlo hoy."
                    source="Casilla 133 de tu Formulario 210 del año anterior"
                  />
                  <MoneyField
                    label="Saldo a favor del año anterior sin solicitar devolución (Casilla 131)"
                    casilla={131}
                    year={y}
                    value={d.extra.saldoFavorAnterior}
                    onChange={(n) => patch((x) => (x.extra.saldoFavorAnterior = n))}
                    hint="Si el año pasado te quedó saldo a favor (Casilla 137) y NO pediste que la DIAN te devolviera el dinero, puedes arrastrarlo aquí para cruzarlo contra este año."
                    source="Casilla 137 de tu Formulario 210 del año anterior"
                  />
                  <MoneyField
                    label="Impuesto neto de renta del año anterior (para calcular Anticipo Proc. 2)"
                    casilla={133}
                    year={y}
                    value={d.extra.impuestoNetoAnterior}
                    onChange={(n) => patch((x) => (x.extra.impuestoNetoAnterior = n))}
                    hint="Valor de la Casilla 126 de tu declaración del año pasado. Sirve para evaluar el Beneficio de Auditoría (Art. 689-3 E.T.) y para elegir el procedimiento más bajo en el Anticipo del próximo año."
                    source="Casilla 126 de tu Formulario 210 del año anterior"
                  />
                  {/* Selector y Sincronizador de Anticipo de Renta Siguiente (Casilla 133) */}
                  <div className="col-span-full rounded-xl border border-line bg-muted-mist/40 p-3.5 space-y-2.5 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-[160px] flex-1">
                        <span className="font-mono text-[10.5px] font-bold text-forest bg-forest-mist border border-forest/20 px-2 py-0.5 rounded shrink-0">
                          c.133
                        </span>
                        <span className="text-xs font-bold text-ink leading-snug break-words">
                          Anticipo de renta año gravable siguiente (Art. 807 E.T.)
                        </span>
                      </div>
                      <span className="font-mono text-sm font-bold text-forest-deep whitespace-nowrap">
                        {formatCOP(c.casillas[133] ?? 0)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-line/60">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[11px] text-muted font-medium">Método seleccionado:</span>
                        <button
                          type="button"
                          onClick={() => patch((x) => (x.extra.usarPromedioAnticipo = false))}
                          className={cn(
                            "px-2.5 py-1.5 text-xs rounded-lg font-medium transition-colors border h-auto whitespace-normal text-left leading-snug",
                            !d.extra.usarPromedioAnticipo
                              ? "bg-forest text-primary-fg border-forest font-bold shadow-2xs"
                              : "bg-surface border-line text-ink hover:bg-forest-mist"
                          )}
                        >
                          Procedimiento 1 (Año actual)
                        </button>
                        <button
                          type="button"
                          disabled={d.identity.primeraVez || d.identity.aniosDeclarando === 1}
                          onClick={() => patch((x) => (x.extra.usarPromedioAnticipo = true))}
                          className={cn(
                            "px-2.5 py-1.5 text-xs rounded-lg font-medium transition-colors border h-auto whitespace-normal text-left leading-snug",
                            d.identity.primeraVez || d.identity.aniosDeclarando === 1
                              ? "opacity-50 cursor-not-allowed bg-muted-mist border-line text-muted"
                              : d.extra.usarPromedioAnticipo
                              ? "bg-forest text-primary-fg border-forest font-bold shadow-2xs"
                              : "bg-surface border-line text-ink hover:bg-forest-mist"
                          )}
                        >
                          Procedimiento 2 (Promedio 2 años)
                        </button>
                      </div>
                      <Link
                        to="/liquidacion"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-forest/25 bg-forest-mist/60 px-2.5 py-1 text-[11px] font-semibold text-forest-deep hover:bg-forest hover:text-primary-fg transition-colors whitespace-nowrap"
                      >
                        <Calculator className="size-3.5 shrink-0" />
                        <span>Ver simulador en Liquidación</span>
                      </Link>
                    </div>
                  </div>
                </div>
              </div>

              {/* 4. Rentas Gravables Especiales y Compensaciones Globales */}
              <div className="space-y-3 pt-2 border-t border-line">
                <h3 className="font-display text-base font-semibold text-ink">4. Compensaciones Históricas y Casillas Especiales · Casillas 94 a 98</h3>
                <ConceptNote title="¿Debo llenar estas casillas especiales?">
                  En el <strong>95 % de los casos</strong> (empleados, pensionados e independientes sin pérdidas declaradas antes de 2019), <strong>todas las casillas de esta sección van en $ 0</strong>. Solo se usan si arrastras pérdidas fiscales anteriores a 2019, excesos de renta presuntiva viejos o si estás declarando activos omitidos de años anteriores.
                </ConceptNote>
                <div className={fieldGrid}>
                  <MoneyField
                    label="Rentas gravables por activos omitidos o pasivos inexistentes (Casilla 96)"
                    casilla={96}
                    year={y}
                    value={d.extra.rentasGravables}
                    onChange={(n) => patch((x) => (x.extra.rentasGravables = n))}
                    hint="Solo si estás corrigiendo bienes que olvidaste declarar en años anteriores o existe un incremento patrimonial sin justificar (Arts. 236 a 239 E.T.). Si todo está en orden, déjalo en $ 0."
                  />
                  <MoneyField
                    label="Compensación de pérdidas fiscales 2018 y anteriores (Casilla 94)"
                    casilla={94}
                    year={y}
                    value={d.extra.compensacionPerdidas2018}
                    onChange={(n) => patch((x) => (x.extra.compensacionPerdidas2018 = n))}
                    hint="Solo si en 2018 o antes declaraste una pérdida fiscal que todavía tiene saldo pendiente por compensar (Art. 147 E.T.). De lo contrario, déjalo en $ 0."
                  />
                  <MoneyField
                    label="Compensación de exceso de renta presuntiva (Casilla 95)"
                    casilla={95}
                    year={y}
                    value={d.extra.compensacionExcesoPresuntiva}
                    onChange={(n) => patch((x) => (x.extra.compensacionExcesoPresuntiva = n))}
                    hint="Solo si en los últimos 5 años tributaste por renta presuntiva por encima de tu renta ordinaria (Art. 189 E.T.). Desde 2021 la renta presuntiva es 0 %, así que casi siempre va en $ 0."
                  />
                  <div className="col-span-full">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="w-full h-auto min-h-9 py-2 justify-start text-xs text-forest whitespace-normal text-left leading-snug"
                      onClick={() => openCompensaciones("presuntiva")}
                    >
                      <History className="size-3.5 shrink-0" />
                      Gestionar historial de pérdidas históricas y exceso de renta presuntiva (Arts. 147, 189 y 330 E.T.)
                    </Button>
                  </div>
                  <MoneyField
                    label="Renta presuntiva manual (si aplica · Casilla 98)"
                    casilla={98}
                    year={y}
                    value={d.extra.rentaPresuntivaManual}
                    onChange={(n) => patch((x) => (x.extra.rentaPresuntivaManual = n))}
                    hint="Para los años gravables 2021 en adelante la tarifa legal de renta presuntiva es 0 %. Déjalo en $ 0 salvo que declares un año gravable 2020 o anterior."
                  />
                </div>
              </div>

              {/* 5. Sanciones y Aportes Voluntarios */}
              <div className="space-y-3 pt-2 border-t border-line">
                <h3 className="font-display text-base font-semibold text-ink">5. Sanciones y Aportes Voluntarios · Casillas 135 y 141</h3>
                <div className={fieldGrid}>
                  <MoneyField
                    label="Sanciones tributarias por extemporaneidad o corrección (Casilla 135)"
                    casilla={135}
                    year={y}
                    value={d.extra.sanciones}
                    onChange={(n) => patch((x) => (x.extra.sanciones = n))}
                    hint={`Si presentas a tiempo, déjalo en $ 0. Solo aplica si declaras después de tu fecha límite (Art. 641 E.T.) o corriges aumentando impuesto (Art. 644 E.T.). Sanción mínima legal de 10 UVT: ${formatCOP(c.uvtFiling * 10)}.`}
                    source="Liquidación de sanciones tributarias (Art. 639 E.T.)"
                  />
                  <MoneyField
                    label="Aporte voluntario adicional para programas sociales (Casilla 141)"
                    casilla={141}
                    year={y}
                    value={d.extra.aporteVoluntario}
                    onChange={(n) => patch((x) => (x.extra.aporteVoluntario = n))}
                    hint="Totalmente opcional: dinero extra que decides donar voluntariamente al Estado (no es reembolsable, Art. 244-1 E.T.). Lo normal es dejarlo en $ 0."
                  />
                </div>
              </div>
            </Card>
          )}
          </div>
        );

        if (splitScreen && isDesktop) {
          return (
            <div className="h-[calc(100vh-8.5rem)] min-h-[580px] max-h-[960px] w-full overflow-hidden">
              <Group
                orientation="horizontal"
                groupRef={splitGroupRef}
                onLayoutChanged={(layout) => {
                  if (typeof layout.form === "number" && layout.form >= 20 && layout.form <= 80) {
                    setSplitRatio(Math.round(layout.form));
                  }
                }}
                className="h-full w-full items-stretch"
              >
                <Panel
                  id="form"
                  defaultSize="46%"
                  minSize="25%"
                  maxSize="75%"
                  className="min-w-0 h-full"
                >
                  <div
                    data-testid="form-scroll-panel"
                    className="h-full min-w-0 overflow-y-auto pr-2 pb-6 scrollbar-subtle"
                  >
                    {formSections}
                  </div>
                </Panel>

                <Separator
                  id="split-divider"
                  data-testid="split-resize-handle"
                  title="Arrastra para ajustar el ancho de los paneles · Doble clic para restablecer"
                  className="group relative mx-1 flex w-3.5 shrink-0 cursor-col-resize items-center justify-center rounded-md transition-colors hover:bg-forest-mist/70 active:bg-forest-mist focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
                >
                  <span className="h-full w-[2px] rounded-full bg-line group-hover:bg-forest/70 group-active:bg-forest transition-colors" />
                  <span className="absolute flex h-9 w-5 items-center justify-center rounded-md border border-line bg-surface text-muted shadow-xs group-hover:border-forest group-hover:bg-forest group-hover:text-primary-fg group-active:border-forest group-active:bg-forest group-active:text-primary-fg transition-all">
                    <GripVertical className="size-3.5" />
                  </span>
                </Separator>

                <Panel
                  id="preview"
                  defaultSize="54%"
                  minSize="25%"
                  maxSize="75%"
                  className="min-w-0 h-full pl-1"
                >
                  <div className="h-full overflow-hidden">
                    <Suspense
                      fallback={
                        <div className="flex h-full items-center justify-center rounded-xl border border-line bg-surface p-8 text-xs text-muted">
                          Cargando Formulario 210 en vivo…
                        </div>
                      }
                    >
                      <LiveFormPreview
                        activeCasilla={activeCasilla}
                        onCasillaClick={handleLiveCasillaClick}
                      />
                    </Suspense>
                  </div>
                </Panel>
              </Group>
            </div>
          );
        }

        if (splitScreen) {
          return (
            <div className="flex flex-col gap-5 w-full">
              {formSections}
              <div className="min-h-[540px]">
                <Suspense
                  fallback={
                    <div className="flex h-64 items-center justify-center rounded-xl border border-line bg-surface p-8 text-xs text-muted">
                      Cargando Formulario 210 en vivo…
                    </div>
                  }
                >
                  <LiveFormPreview
                    activeCasilla={activeCasilla}
                    onCasillaClick={handleLiveCasillaClick}
                  />
                </Suspense>
              </div>
            </div>
          );
        }

        return (
          <div className="flex flex-col lg:flex-row gap-6 w-full items-start">
            <div className="w-full min-w-0 flex-1">{formSections}</div>
            <aside className="space-y-3 lg:sticky lg:top-20 lg:h-[calc(100vh-6rem)] flex flex-col min-h-0 w-full lg:w-72 shrink-0">
              <Card className="flex flex-col h-full overflow-hidden p-3.5 sm:p-4 gap-2">
                {/* 1. Encabezado Fijo */}
                <div className="shrink-0 flex items-center justify-between border-b border-line pb-2">
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted">Cifras vivas</p>
                  {c.casillas[136] > 0 ? (
                    <Badge tone="warn" className="text-[10px]">Saldo a pagar</Badge>
                  ) : c.casillas[137] > 0 ? (
                    <Badge tone="forest" className="text-[10px]">Saldo a favor</Badge>
                  ) : (
                    <Badge tone="ok" className="text-[10px]">En tiempo real</Badge>
                  )}
                </div>

                {/* 2. Indicador Principal Fijo */}
                <div
                  className={cn(
                    "shrink-0 rounded-xl p-2.5 border space-y-0.5",
                    c.casillas[136] > 0
                      ? "border-stamp/30 bg-stamp-mist/70"
                      : c.casillas[137] > 0
                        ? "border-ok/30 bg-ok-mist/70"
                        : "border-line bg-bg-raised/60",
                  )}
                >
                  <span className="text-[10.5px] font-medium text-muted block">
                    {c.casillas[136] > 0
                      ? "136. Total Saldo a Pagar"
                      : c.casillas[137] > 0
                        ? "137. Total Saldo a Favor"
                        : "126. Impuesto Neto de Renta"}
                  </span>
                  <span
                    className={cn(
                      "text-xl font-bold tracking-tight font-mono tabular-nums block leading-tight",
                      c.casillas[136] > 0
                        ? "text-stamp"
                        : c.casillas[137] > 0
                          ? "text-ok"
                          : "text-ink",
                    )}
                  >
                    {formatCOP(c.casillas[136] || c.casillas[137] || c.casillas[126] || 0)}
                  </span>
                </div>

              {/* 3. Cuerpo Desplazable Autónomo */}
              <div className="flex-1 overflow-y-auto pr-1 space-y-3 min-h-0 text-xs">
                {/* Sección 1: Patrimonio */}
                <div className="space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted/80 block">Patrimonio</span>
                  <div className="flex justify-between py-0.5">
                    <span className="text-muted">
                      <span className="font-mono text-[10px] text-faint">29</span> Patrimonio bruto
                    </span>
                    <span className="font-medium tabular-nums text-ink">{formatCOP(c.casillas[29] ?? 0)}</span>
                  </div>
                  {Boolean(c.casillas[30]) && (
                    <div className="flex justify-between py-0.5 text-stamp">
                      <span>
                        <span className="font-mono text-[10px] opacity-70">30</span> Deudas
                      </span>
                      <span className="font-medium tabular-nums">−{formatCOP(c.casillas[30] ?? 0)}</span>
                    </div>
                  )}
                  <div className="flex justify-between py-0.5 font-semibold text-ink border-t border-line/50 pt-1">
                    <span>
                      <span className="font-mono text-[10px] text-faint">31</span> Patrimonio líquido
                    </span>
                    <span className="tabular-nums">{formatCOP(c.casillas[31] ?? 0)}</span>
                  </div>
                </div>

                {/* Sección 2: Cédulas e Ingresos Activos */}
                <div className="space-y-1 border-t border-line pt-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted/80 block">Cédula General e Ingresos</span>

                  {Boolean(c.casillas[32]) && (
                    <div className="flex justify-between py-0.5">
                      <span className="text-muted">
                        <span className="font-mono text-[10px] text-faint">32</span> Ingresos trabajo
                      </span>
                      <span className="font-medium tabular-nums text-ink">{formatCOP(c.casillas[32])}</span>
                    </div>
                  )}
                  {Boolean(c.casillas[33]) && (
                    <div className="flex justify-between py-0.5 text-forest">
                      <span>
                        <span className="font-mono text-[10px] opacity-70">33</span> Aportes salud y pensión
                      </span>
                      <span className="font-medium tabular-nums">−{formatCOP(c.casillas[33])}</span>
                    </div>
                  )}
                  {Boolean(c.casillas[41]) && (
                    <div className="flex justify-between py-0.5 text-forest">
                      <span>
                        <span className="font-mono text-[10px] opacity-70">41</span> Exentas y deducciones
                      </span>
                      <span className="font-medium tabular-nums">−{formatCOP(c.casillas[41])}</span>
                    </div>
                  )}
                  {Boolean(c.casillas[42]) && (
                    <div className="flex justify-between py-0.5">
                      <span className="text-muted">
                        <span className="font-mono text-[10px] text-faint">42</span> Renta líquida trabajo
                      </span>
                      <span className="font-medium tabular-nums text-ink">{formatCOP(c.casillas[42])}</span>
                    </div>
                  )}

                  {Boolean(c.casillas[43]) && (
                    <div className="flex justify-between py-0.5">
                      <span className="text-muted">
                        <span className="font-mono text-[10px] text-faint">43</span> Ingresos honorarios
                      </span>
                      <span className="font-medium tabular-nums text-ink">{formatCOP(c.casillas[43])}</span>
                    </div>
                  )}
                  {Boolean(c.casillas[58]) && (
                    <div className="flex justify-between py-0.5">
                      <span className="text-muted">
                        <span className="font-mono text-[10px] text-faint">58</span> Ingresos capital
                      </span>
                      <span className="font-medium tabular-nums text-ink">{formatCOP(c.casillas[58])}</span>
                    </div>
                  )}
                  {Boolean(c.casillas[74]) && (
                    <div className="flex justify-between py-0.5">
                      <span className="text-muted">
                        <span className="font-mono text-[10px] text-faint">74</span> Ingresos no laborales
                      </span>
                      <span className="font-medium tabular-nums text-ink">{formatCOP(c.casillas[74])}</span>
                    </div>
                  )}
                  {Boolean(c.casillas[99]) && (
                    <div className="flex justify-between py-0.5">
                      <span className="text-muted">
                        <span className="font-mono text-[10px] text-faint">99</span> Pensiones
                      </span>
                      <span className="font-medium tabular-nums text-ink">{formatCOP(c.casillas[99])}</span>
                    </div>
                  )}
                  {Boolean((c.casillas[104] || 0) + (c.casillas[107] || 0)) && (
                    <div className="flex justify-between py-0.5">
                      <span className="text-muted">
                        <span className="font-mono text-[10px] text-faint">107</span> Dividendos
                      </span>
                      <span className="font-medium tabular-nums text-ink">{formatCOP((c.casillas[104] || 0) + (c.casillas[107] || 0))}</span>
                    </div>
                  )}
                  {Boolean(c.casillas[112]) && (
                    <div className="flex justify-between py-0.5">
                      <span className="text-muted">
                        <span className="font-mono text-[10px] text-faint">112</span> Ganancia ocasional
                      </span>
                      <span className="font-medium tabular-nums text-ink">{formatCOP(c.casillas[112])}</span>
                    </div>
                  )}

                  <div className="flex justify-between py-0.5 font-semibold text-ink border-t border-line/50 pt-1">
                    <span>
                      <span className="font-mono text-[10px] text-faint">97</span> Renta gravable general
                    </span>
                    <span className="tabular-nums">{formatCOP(c.casillas[97] ?? 0)}</span>
                  </div>
                </div>

                {/* Sección 3: Liquidación e Impuesto */}
                <div className="space-y-1 border-t border-line pt-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted/80 block">Liquidación Privada</span>
                  <div className="flex justify-between py-0.5">
                    <span className="text-muted">
                      <span className="font-mono text-[10px] text-faint">126</span> Impuesto neto renta
                    </span>
                    <span className="font-medium tabular-nums text-ink">{formatCOP(c.casillas[126] ?? 0)}</span>
                  </div>
                  {Boolean(c.casillas[127]) && (
                    <div className="flex justify-between py-0.5">
                      <span className="text-muted">
                        <span className="font-mono text-[10px] text-faint">127</span> Impuesto ganancia ocasional
                      </span>
                      <span className="font-medium tabular-nums text-ink">{formatCOP(c.casillas[127])}</span>
                    </div>
                  )}
                  {Boolean(c.casillas[132]) && (
                    <div className="flex justify-between py-0.5 text-ok">
                      <span>
                        <span className="font-mono text-[10px] opacity-70">132</span> Retenciones a favor
                      </span>
                      <span className="font-medium tabular-nums">−{formatCOP(c.casillas[132])}</span>
                    </div>
                  )}
                  {Boolean(c.casillas[130]) && (
                    <div className="flex justify-between py-0.5 text-ok">
                      <span>
                        <span className="font-mono text-[10px] opacity-70">130</span> Anticipo año anterior
                      </span>
                      <span className="font-medium tabular-nums">−{formatCOP(c.casillas[130])}</span>
                    </div>
                  )}
                  {Boolean(c.casillas[131]) && (
                    <div className="flex justify-between py-0.5 text-ok">
                      <span>
                        <span className="font-mono text-[10px] opacity-70">131</span> Saldo a favor anterior
                      </span>
                      <span className="font-medium tabular-nums">−{formatCOP(c.casillas[131])}</span>
                    </div>
                  )}
                  {Boolean(c.casillas[133]) && (
                    <div className="flex justify-between py-0.5">
                      <span className="text-muted">
                        <span className="font-mono text-[10px] text-faint">133</span> Anticipo año siguiente
                      </span>
                      <span className="font-medium tabular-nums text-ink">{formatCOP(c.casillas[133])}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* 4. Botones de Acción Fijos al Pie */}
              <div className="shrink-0 pt-2 border-t border-line space-y-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setPreviewModalOpen(true)}
                  className="w-full justify-center text-xs h-8"
                >
                  <Eye className="mr-1.5 size-3.5" />
                  Previsualizar 210
                </Button>
                <Button asChild variant="secondary" size="sm" className="w-full justify-center text-xs h-8">
                  <Link to="/formulario">
                    <FileText className="mr-1.5 size-3.5" />
                    Ir al Formulario 210
                  </Link>
                </Button>
              </div>
            </Card>
          </aside>
          </div>
        );
      })()}

      <Suspense fallback={null}>
        {previewModalOpen ? (
          <LiveFormPreview
            isModal
            activeCasilla={activeCasilla}
            onCasillaClick={handleLiveCasillaClick}
            onClose={() => setPreviewModalOpen(false)}
          />
        ) : null}

        {compensacionesOpen ? (
          <CompensacionesDialog
            open={compensacionesOpen}
            onClose={() => setCompensacionesOpen(false)}
            initialTipo={initialCompTipo}
          />
        ) : null}

        {catalogModalOpen ? (
          <CatalogManagerModal
            isOpen={catalogModalOpen}
            onClose={() => setCatalogModalOpen(false)}
            defaultTab={catalogModalTab}
            onSelectSeccional={(code) => patch((x) => (x.identity.dirSeccional = code))}
            onSelectCiiu={(code) => patch((x) => (x.identity.actividadCiiu = code))}
          />
        ) : null}

        {dependientesModalOpen ? (
          <DependientesManagerModal
            isOpen={dependientesModalOpen}
            onClose={() => setDependientesModalOpen(false)}
            dependientes={dependientesModalTarget === "trabajo" ? d.trabajo.dependientes : (d.honorarios.dependientes ?? 0)}
            dependientesDetalle={dependientesModalTarget === "trabajo" ? d.trabajo.dependientesDetalle : d.honorarios.dependientesDetalle}
            uvt={c.uvt || 0}
            salarioBase={dependientesModalTarget === "trabajo" ? d.trabajo.salarios : d.honorarios.ingresos}
            onSave={(count, detalle) => {
              patch((x) => {
                x.trabajo.dependientes = count;
                x.trabajo.dependientesDetalle = detalle;
                x.honorarios.dependientes = count;
                x.honorarios.dependientesDetalle = detalle;
              });
            }}
          />
        ) : null}
      </Suspense>

      {/* Navegación entre pasos */}
      <StepFooterNav
        prev={{
          to: "/documentos",
          step: "02",
          eyebrow: "Paso anterior",
          label: "Soportes y Documentos",
        }}
        next={{
          to: "/cedulas",
          step: "04",
          eyebrow: "Siguiente paso",
          label: "Depuración Cedular",
        }}
      />
    </div>
  );
}

function DeadlineInline({
  nit,
  seccional,
  zonaManual,
  filingYear,
}: {
  nit: string;
  seccional: string;
  zonaManual: boolean;
  filingYear: number;
}) {
  const calInfo = getCalendarInfo(filingYear);
  const zona = calInfo.specialRegimes.some((r) => r.id === "decreto-1226") && isZonaSismo1226(seccional, zonaManual);
  const hit = deadlineForNit(nit, { zonaSismo1226: zona, seccional, filingYear });
  if (!hit) return null;
  const days = daysUntil(hit.iso);
  return (
    <div className={cn("rounded-lg px-4 py-3", hit.regime !== "general" ? "bg-warn-mist" : "bg-forest-mist")}>
      <p className="text-[11px] uppercase tracking-[0.14em] text-muted">
        Vencimiento {hit.filingYear} · dígitos {hit.digits.join(" y ")}
      </p>
      <p className="mt-1 font-display text-2xl leading-none">{hit.date}</p>
      <p className="mt-1 text-xs text-ink-soft">
        {days > 0 ? `Faltan ${days} días.` : days === 0 ? "Vence hoy." : `Venció hace ${Math.abs(days)} días.`}
        {hit.regime !== "general" && hit.regimeLabel ? ` ${hit.regimeLabel}.` : ""}
      </p>
    </div>
  );
}
