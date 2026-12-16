import {
  BookOpen,
  Calculator,
  FileCode,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  GripVertical,
  Info,
  Lightbulb,
  ListChecks,
  Maximize2,
  Pencil,
  Printer,
  Scale,
  Search,
  Settings2,
  UserCheck,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { type PointerEvent as ReactPointerEvent, useCallback, useEffect, useRef, useState } from "react";
import { CatalogManagerModal } from "@/components/layout/catalog-manager-modal";
import { Button } from "@/components/ui/button";
import { useAppStore, useComputed } from "@/lib/store";
import { getCasillaItemizedBreakdown } from "@/lib/tax/casilla-breakdowns";
import { getSuggestedTaxYears } from "@/lib/tax/dian-registry";
import {
  CASILLAS_OFICIALES_210,
  downloadFile,
  downloadStyledFormulario210Xlsx,
  downloadXlsxFile,
  generateFormulario210Csv,
  generateFormulario210Workbook,
  generateFormulario210Xml,
} from "@/lib/tax/export-dian";
import { downloadOfficialDian210Pdf } from "@/lib/tax/export-dian-pdf";
import { formatCOP, formatNumber, parseMoney } from "@/lib/tax/format";
import { CASILLA_NOMBRES_CLAROS, FORMULAS_EXPLICADAS_210, INSTRUCTIVO_DIAN_210 } from "@/lib/tax/instructivo-dian";
import type { Declaration, TaxYear } from "@/lib/tax/types";
import {
  UVT_BY_YEAR,
  filingYearOf,
  officialUvt,
} from "@/lib/tax/uvt";

interface OfficialDian210Props {
  compact?: boolean;
  hideHeaderActions?: boolean;
  hideExportActions?: boolean;
  activeCasilla?: number | null;
  onCasillaClick?: (num: number) => void;
  className?: string;
}

const FORM_BASE_WIDTH = 1020;

export function OfficialDian210({
  compact = false,
  hideHeaderActions = false,
  hideExportActions = false,
  activeCasilla = null,
  onCasillaClick,
  className = "",
}: OfficialDian210Props) {
  const d = useAppStore((s) => s.declaration);
  const patch = useAppStore((s) => s.patch);
  const setYear = useAppStore((s) => s.setYear);
  const overrides = useAppStore((s) => s.declaration.uvtOverrides);
  const setUvtOverride = useAppStore((s) => s.setUvtOverride);
  const seccionales = useAppStore((s) => s.customSeccionales);
  const ciiuList = useAppStore((s) => s.customCiiu);
  const c = useComputed();
  const id = d.identity;

  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"fit" | "custom">("fit");
  const [customScale, setCustomScale] = useState<number>(compact ? 0.75 : 1);
  const [stageWidth, setStageWidth] = useState<number>(0);
  const [sheetHeight, setSheetHeight] = useState<number>(0);
  const [isDraggingWidth, setIsDraggingWidth] = useState(false);
  const [selectedCasilla, setSelectedCasilla] = useState<number | null>(null);
  const [changedCasillas, setChangedCasillas] = useState<Set<number>>(() => new Set());
  const [isEditingDeclarante, setIsEditingDeclarante] = useState(false);
  const [catalogModalOpen, setCatalogModalOpen] = useState(false);
  const [catalogModalTab, setCatalogModalTab] = useState<"seccionales" | "ciiu">("seccionales");

  const stageRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ startX: number; startWidth: number } | null>(null);
  const prevCasillasRef = useRef<Record<number, number> | null>(null);

  const [modalYearInput, setModalYearInput] = useState(String(d.year));
  useEffect(() => {
    setModalYearInput(String(d.year));
  }, [d.year]);

  // Detectar en vivo qué casillas cambiaron al diligenciar para resaltarlas instantáneamente
  useEffect(() => {
    const prev = prevCasillasRef.current;
    const nextSnapshot: Record<number, number> = { ...c.casillas };
    prevCasillasRef.current = nextSnapshot;
    if (!prev) return;

    const changed: number[] = [];
    const keys = new Set([...Object.keys(prev), ...Object.keys(nextSnapshot)]);
    for (const k of keys) {
      const n = Number(k);
      if ((prev[n] ?? 0) !== (nextSnapshot[n] ?? 0)) {
        changed.push(n);
      }
    }
    if (changed.length === 0) return;

    setChangedCasillas(new Set(changed));
    const timer = window.setTimeout(() => {
      setChangedCasillas(new Set());
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [c.casillas]);

  // Auto-desplazar suavemente SOLO el contenedor del Formulario 210 (sin mover la ventana principal)
  useEffect(() => {
    if (!activeCasilla || !sheetRef.current) return;
    const target = sheetRef.current.querySelector<HTMLElement>(`[data-casilla="${activeCasilla}"]`);
    if (!target) return;

    let scrollParent: HTMLElement | null = sheetRef.current.parentElement;
    while (scrollParent && scrollParent !== document.body && scrollParent !== document.documentElement) {
      const style = window.getComputedStyle(scrollParent);
      if (
        (style.overflowY === "auto" || style.overflowY === "scroll") &&
        scrollParent.scrollHeight > scrollParent.clientHeight + 4
      ) {
        const parentRect = scrollParent.getBoundingClientRect();
        const targetRect = target.getBoundingClientRect();
        const relativeTop = targetRect.top - parentRect.top + scrollParent.scrollTop;
        const desiredTop = Math.max(0, relativeTop - parentRect.height / 2 + targetRect.height / 2);
        scrollParent.scrollTo({ top: desiredTop, behavior: "smooth" });
        return;
      }
      scrollParent = scrollParent.parentElement;
    }
  }, [activeCasilla]);

  // ResizeObserver moderno para autoadaptar el Formulario 210 a cualquier ancho de pantalla o panel
  useEffect(() => {
    const stageEl = stageRef.current;
    const sheetEl = sheetRef.current;
    if (typeof ResizeObserver === "undefined") return;

    const ro = new ResizeObserver(() => {
      if (stageEl) {
        setStageWidth(stageEl.clientWidth);
      }
      if (sheetEl) {
        setSheetHeight(sheetEl.offsetHeight);
      }
    });
    if (stageEl) ro.observe(stageEl);
    if (sheetEl) ro.observe(sheetEl);
    return () => ro.disconnect();
  }, []);

  const fitScale =
    stageWidth > 0
      ? Math.min(1.18, Math.max(0.32, (stageWidth - 28) / FORM_BASE_WIDTH))
      : compact
        ? 0.72
        : 1;
  const activeScale = viewMode === "fit" ? fitScale : customScale;
  const zoomPercent = Math.round(activeScale * 100);
  const displayWidth = Math.round(FORM_BASE_WIDTH * activeScale);
  const displayHeight = sheetHeight > 0 ? Math.ceil(sheetHeight * activeScale) : undefined;

  const setExactPercent = useCallback((pct: number) => {
    const clamped = Math.min(150, Math.max(35, pct));
    setViewMode("custom");
    setCustomScale(clamped / 100);
  }, []);

  const handleWidthPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      dragRef.current = { startX: e.clientX, startWidth: displayWidth };
      setIsDraggingWidth(true);
      document.body.classList.add("is-resizing-panel");
    },
    [displayWidth],
  );

  const handleWidthPointerMove = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    // Al estar centrado, arrastrar el borde derecho amplía ambos lados visualmente o el ancho directo
    const nextWidth = Math.max(360, Math.min(1550, drag.startWidth + (e.clientX - drag.startX) * 1.4));
    setViewMode("custom");
    setCustomScale(nextWidth / FORM_BASE_WIDTH);
  }, []);

  const handleWidthPointerUp = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    setIsDraggingWidth(false);
    document.body.classList.remove("is-resizing-panel");
  }, []);

  const fullName =
    [id.primerApellido, id.segundoApellido, id.primerNombre, id.otrosNombres]
      .filter(Boolean)
      .join(" ") || "CONTRIBUYENTE PERSONA NATURAL";

  const normalizedQuery = searchQuery.toLowerCase().trim();

  // Helper para formatear valor de casilla en el Formulario 210 oficial con redondeo al múltiplo de mil más cercano (Art. 577 E.T.)
  function v(num: number): string {
    const val = num === 980 ? (c.casillas[980] ?? c.casillas[136] ?? (c.saldoPagar > 0 ? c.saldoPagar : 0)) : c.casillas[num];
    if (num === 140) return val ? "X" : "";
    if (num === 138) return String(val ?? 0);
    if (val === undefined || val === null || val === 0) return "0";
    const rounded = Math.round(val / 1000) * 1000;
    return formatNumber(rounded);
  }

  function isMatch(num: number): boolean {
    if (!normalizedQuery) return false;
    const meta = CASILLAS_OFICIALES_210.find((x) => x.num === num);
    return (
      String(num).includes(normalizedQuery) ||
      (meta?.label.toLowerCase().includes(normalizedQuery) ?? false)
    );
  }

  // Export handlers
  async function handleExportXlsx() {
    const filename = `Formulario_210_AG${d.year}_${id.nit || "DIAN"}.xlsx`;
    try {
      await downloadStyledFormulario210Xlsx(filename, d, c);
    } catch {
      const wb = await generateFormulario210Workbook(d, c);
      await downloadXlsxFile(filename, wb);
    }
  }

  function handleExportXml() {
    const xml = generateFormulario210Xml(d, c);
    downloadFile(`declaracion-210-ag${d.year}-${id.nit || "dian"}.xml`, xml, "application/xml");
  }

  function handleExportCsv() {
    const csv = generateFormulario210Csv(d, c);
    downloadFile(`formulario-210-ag${d.year}-${id.nit || "dian"}.csv`, csv, "text/csv");
  }

  function handleCasillaActivate(num: number) {
    setSelectedCasilla(num);
    onCasillaClick?.(num);
  }

  function Cell({
    num,
    className = "",
    bold = false,
  }: {
    num: number;
    className?: string;
    bold?: boolean;
  }) {
    const valStr = v(num);
    const highlighted = isMatch(num);
    const isActive = activeCasilla === num;
    const isFlashing = changedCasillas.has(num);
    const isSelected = selectedCasilla === num;
    const hasValue = valStr !== "" && valStr !== "0";
    const meta = CASILLAS_OFICIALES_210.find((x) => x.num === num);

    return (
      <div
        data-casilla={num}
        onClick={() => handleCasillaActivate(num)}
        title={meta ? `Casilla ${num}: ${meta.label} (${meta.legal})` : `Casilla ${num}`}
        className={`relative flex items-stretch cursor-pointer font-mono text-[10.5px] leading-none transition-all duration-200 select-text ${
          isActive
            ? "bg-[#fff3b0] ring-2 ring-[#d97706] z-20 font-bold shadow-xs"
            : isFlashing
              ? "bg-[#d1fae5] ring-1 ring-[#059669] z-10 font-bold"
              : highlighted || isSelected
                ? "bg-[#ffeb99] ring-2 ring-amber-500 z-10 font-bold"
                : "bg-white text-black hover:bg-[#eef5fa]"
        } ${className}`}
      >
        <span
          className={`flex items-center justify-center w-[22px] shrink-0 border-r border-[#8da3b8] font-sans text-[8px] font-bold select-none pointer-events-none print:text-[6.5px] print:w-[16px] ${
            isActive
              ? "bg-[#f59e0b]/25 text-[#78350f]"
              : isFlashing
                ? "bg-[#10b981]/20 text-[#065f46]"
                : "bg-[#f2f6fa] text-[#1e3a52]"
          }`}
        >
          {num}
        </span>
        <span
          className={`flex items-center justify-end flex-1 px-1.5 py-0.5 tabular-nums text-right whitespace-nowrap print:text-[7.5px] print:px-1 ${
            bold || hasValue ? "font-bold text-black" : "font-normal text-[#4b5563]"
          }`}
        >
          {num === 140 ? valStr || "" : valStr || "0"}
        </span>
      </div>
    );
  }

  const requiereContador = (c.casillas[29] ?? 0) >= c.uvt * 100000 || id.llevaLibros;

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Barra de herramientas moderna y autoadaptable */}
      {!hideHeaderActions && (
        <div
          className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-line bg-surface p-2.5 shadow-(--shadow-raise) print:hidden no-print"
          data-print-hide
        >
          <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
            {/* Buscador de casillas */}
            <div className="relative flex-1 min-w-[180px] max-w-xs">
              <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted pointer-events-none" />
              <input
                type="text"
                placeholder="Buscar casilla o concepto..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-8 w-full rounded-lg border border-line bg-bg/50 pl-8 pr-7 text-xs text-ink placeholder:text-faint focus:border-forest focus:bg-surface focus:outline-none transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            {/* Controles de Autoadaptación y Zoom */}
            <div className="flex items-center gap-1 rounded-lg border border-line bg-bg-raised/70 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("fit")}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition-colors ${
                  viewMode === "fit"
                    ? "bg-forest text-primary-fg shadow-xs"
                    : "text-ink-soft hover:bg-surface hover:text-ink"
                }`}
                title="Autoadaptar automáticamente al ancho disponible"
              >
                <Maximize2 className="size-3" />
                <span>Auto</span>
              </button>
              <button
                type="button"
                onClick={() => setExactPercent(zoomPercent - 10)}
                className="flex size-6 items-center justify-center rounded-md text-muted hover:bg-surface hover:text-ink transition-colors"
                title="Reducir escala"
                aria-label="Reducir escala"
              >
                <ZoomOut className="size-3.5" />
              </button>
              <span
                className="font-mono text-[11px] font-bold text-ink w-10 text-center tabular-nums"
                title={`Ancho visible: ${displayWidth}px`}
              >
                {zoomPercent}%
              </span>
              <button
                type="button"
                onClick={() => setExactPercent(zoomPercent + 10)}
                className="flex size-6 items-center justify-center rounded-md text-muted hover:bg-surface hover:text-ink transition-colors"
                title="Aumentar escala"
                aria-label="Aumentar escala"
              >
                <ZoomIn className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setExactPercent(100)}
                className={`hidden sm:inline-flex rounded-md px-2 py-1 font-mono text-[10px] font-semibold transition-colors ${
                  viewMode === "custom" && zoomPercent === 100
                    ? "bg-forest text-primary-fg shadow-xs"
                    : "text-muted hover:bg-surface hover:text-ink"
                }`}
                title="Escala real 100%"
              >
                100%
              </button>
            </div>
          </div>

          {/* Botones de Acción y Exportación */}
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsEditingDeclarante(true)}
              className="h-8 text-xs border-forest/40 text-forest hover:bg-forest-mist font-semibold"
              title="Editar Año, Número de formulario, NIT, Nombres, Seccional y Actividad CIIU"
            >
              <Pencil className="size-3.5 text-forest" />
              Editar Cabecera / RUT
            </Button>
            {!hideExportActions && (
              <>
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => downloadOfficialDian210Pdf(`Formulario_210_Oficial_AG${d.year}_${id.nit || "DIAN"}.pdf`, d, c)}
                  className="h-8 text-xs font-semibold"
                  title="Descargar el PDF Oficial idéntico al de la DIAN"
                >
                  <FileText className="size-3.5" />
                  PDF Oficial
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleExportXlsx}
                  className="h-8 text-xs font-semibold border border-line"
                  title="Descargar Formulario 210 en Excel (.xlsx) estructurado"
                >
                  <FileSpreadsheet className="size-3.5 text-forest" />
                  Excel
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleExportXml}
                  className="h-8 text-xs"
                  title="Descargar archivo XML oficial para el Prevalidador DIAN"
                >
                  <FileCode className="size-3.5 text-forest" />
                  XML
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleExportCsv}
                  className="h-8 text-xs"
                  title="Descargar archivo CSV compatible con Excel"
                >
                  CSV
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => window.print()}
                  className="h-8 text-xs"
                  title="Imprimir en 1 sola hoja vertical exacta"
                >
                  <Printer className="size-3.5" />
                  Imprimir
                </Button>
              </>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          ESCENARIO AUTOADAPTABLE + REDIMENSIONABLE DEL FORMULARIO 210 DIAN
          ========================================================================= */}
      <div
        ref={stageRef}
        className="relative overflow-x-auto rounded-xl border border-line bg-bg-raised/65 p-2 sm:p-3.5 shadow-inner print:p-0 print:m-0 print:border-none print:bg-transparent print:shadow-none print:overflow-visible"
      >
        <div className="mx-auto flex items-start justify-center min-w-fit">
          {/* Caja escalada con altura real sincronizada por ResizeObserver */}
          <div
            className="relative shrink-0 print:w-full! print:h-auto!"
            style={{
              width: `${displayWidth}px`,
              height: displayHeight ? `${displayHeight}px` : undefined,
            }}
          >
            <div
              ref={sheetRef}
              id="dian-form-pdf-container"
              className="relative bg-white text-black border border-black shadow-md origin-top-left select-text print:transform-none! print:m-0! print:w-full! print:max-w-none! print:min-w-0! print:border-black print:bg-white!"
              style={{
                width: `${FORM_BASE_WIDTH}px`,
                transform: `scale(${activeScale})`,
                transformOrigin: "top left",
                fontFamily: "Arial, 'Helvetica Neue', Helvetica, sans-serif",
              }}
            >
          {/* Marca de agua oficial sutil diagonal */}
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center overflow-hidden opacity-[0.045] print:hidden">
            <span className="-rotate-35 font-sans text-[92px] font-black uppercase tracking-[0.22em] text-[#2b5d82] select-none whitespace-nowrap">
              BORRADOR · DIAN 210
            </span>
          </div>

          {/* ———————————————————————————————————————————————————————————
              1. ENCABEZADO OFICIAL DIAN (Réplica 1:1 del Formulario 210 PDF)
              ——————————————————————————————————————————————————————————— */}
          <div className="grid grid-cols-12 border-b border-black">
            {/* Logo DIAN y Casilla 1 (4 cajillas individuales de año) */}
            <div
              data-casilla={1}
              className={`col-span-3 border-r border-black flex flex-col justify-between cursor-pointer transition-colors ${
                selectedCasilla === 1 || activeCasilla === 1
                  ? "bg-[#fff3b0] ring-2 ring-[#d97706]"
                  : "hover:bg-[#eef5fa]"
              }`}
              onClick={() => handleCasillaActivate(1)}
              onDoubleClick={() => setIsEditingDeclarante(true)}
              title="Casilla 1: Año gravable (Art. 596 E.T.) - Clic para instructivo / Doble clic para editar"
            >
              {/* Logotipo DIAN geométrico oficial */}
              <div className="border-b border-black px-3 py-1.5 flex items-center justify-center bg-white">
                <svg viewBox="0 0 180 34" className="h-7 w-auto" aria-label="DIAN">
                  <path d="M6 5h22c9 0 15 5 15 12s-6 12-15 12H6V5zm4.5 3.6v16.8H27.5c6.5 0 10.6-3.4 10.6-8.4s-4.1-8.4-10.6-8.4H10.5z" fill="#1e293b" />
                  <rect x="57" y="5" width="4.5" height="24" fill="#2b5d82" />
                  <path d="M92 5h4.5l18 24h-5.3l-4.5-6.2H83.5L79 29h-5L92 5zm2.1 5.4L86 20.1h16.2l-8.1-9.7z" fill="#1e293b" />
                  <path d="M126 5h4.6l22.4 18.2V5h4.4v24h-4.4L130.4 10.8V29H126V5z" fill="#1e293b" />
                </svg>
              </div>
              <div className="px-2.5 py-1.5 flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <span className="text-[9.5px] font-bold text-black shrink-0">1. Año</span>
                  <div className="inline-flex border border-black divide-x divide-black bg-white">
                    {String(d.year)
                      .padStart(4, "0")
                      .slice(0, 4)
                      .split("")
                      .map((digit, idx) => (
                        <span
                          key={idx}
                          className="flex h-5 w-5 items-center justify-center font-mono text-xs font-bold text-black"
                        >
                          {digit}
                        </span>
                      ))}
                  </div>
                </div>
                <p className="text-[8px] text-[#374151] leading-none">
                  Espacio reservado para la DIAN
                </p>
              </div>
            </div>

            {/* Título Central y Casilla 4 */}
            <div className="col-span-7 border-r border-black flex flex-col justify-between bg-white">
              <div className="px-4 pt-2 pb-1.5 text-center border-b border-[#cbd5e1]">
                <h1 className="font-sans text-[13px] font-bold tracking-tight leading-snug text-black">
                  Declaración de renta y complementario
                  <br />
                  personas naturales y asimiladas residentes
                  <br />
                  y sucesiones ilíquidas de causantes residentes
                </h1>
              </div>
              <div
                data-casilla={4}
                className={`px-3 py-1.5 flex items-center justify-between gap-2 text-[10px] cursor-pointer transition-colors ${
                  selectedCasilla === 4 || activeCasilla === 4
                    ? "bg-[#fff3b0] ring-2 ring-[#d97706]"
                    : "hover:bg-[#eef5fa]"
                }`}
                onClick={() => handleCasillaActivate(4)}
                onDoubleClick={() => setIsEditingDeclarante(true)}
                title="Casilla 4: Número de formulario único (Art. 578 E.T.) - Clic para instructivo / Doble clic para editar"
              >
                <span className="text-[9px] font-semibold text-black">4. Número de formulario</span>
                <span className="font-mono font-bold text-xs tracking-wider bg-[#f8fafc] px-2.5 py-0.5 border border-[#64748b] text-black">
                  {id.numeroFormulario || `210${d.year}000${id.nit ? id.nit.slice(-5) : "41029"}`}
                </span>
              </div>
            </div>

            {/* Caja Azul Oficial 210 */}
            <div className="col-span-2 bg-[#2b5d82] text-white flex items-center justify-center p-2 print:bg-[#2b5d82]! print:text-white!">
              <span className="font-sans text-[52px] leading-none font-bold tracking-tight print:text-white!">
                210
              </span>
            </div>
          </div>

          {/* ———————————————————————————————————————————————————————————
              2. DATOS DEL DECLARANTE (Casillas 5 a 28)
              ——————————————————————————————————————————————————————————— */}
          <div className="border-b border-black text-[9.5px]">
            <div className="flex">
              <div className="w-[22px] bg-[#e2e8f0] border-r border-black flex items-center justify-center shrink-0">
                <span className="[writing-mode:vertical-lr] rotate-180 font-sans text-[7.5px] font-bold tracking-tight text-black py-1 text-center leading-none">
                  Datos del declarante
                </span>
              </div>

              <div className="flex-1">
                {/* Fila 1: 5 a 12 */}
                <div className="grid grid-cols-12 divide-x divide-black border-b border-black">
                  <div
                    data-casilla={5}
                    className={`col-span-3 px-1.5 py-1 cursor-pointer transition-colors ${
                      selectedCasilla === 5 || activeCasilla === 5 ? "bg-[#fff3b0] ring-2 ring-[#d97706]" : "bg-white hover:bg-[#eef5fa]"
                    }`}
                    onClick={() => handleCasillaActivate(5)}
                    onDoubleClick={() => setIsEditingDeclarante(true)}
                    title="Casilla 5: Número de Identificación Tributaria (NIT)"
                  >
                    <span className="block text-[7.5px] text-[#1f2937] leading-tight">
                      5. Número de Identificación Tributaria (NIT)
                    </span>
                    <span className="mt-0.5 block font-mono font-bold text-xs tracking-[0.14em] text-black">
                      {id.nit || "—"}
                    </span>
                  </div>
                  <div
                    data-casilla={6}
                    className={`col-span-1 px-1 py-1 text-center cursor-pointer transition-colors ${
                      selectedCasilla === 6 || activeCasilla === 6 ? "bg-[#fff3b0] ring-2 ring-[#d97706]" : "bg-white hover:bg-[#eef5fa]"
                    }`}
                    onClick={() => handleCasillaActivate(6)}
                    onDoubleClick={() => setIsEditingDeclarante(true)}
                    title="Casilla 6: Dígito de Verificación (DV)"
                  >
                    <span className="block text-[7.5px] text-[#1f2937] leading-tight">6.DV</span>
                    <span className="mt-0.5 block font-mono font-bold text-xs text-black">{id.dv || "0"}</span>
                  </div>
                  <div
                    data-casilla={7}
                    className={`col-span-2 px-1.5 py-1 cursor-pointer transition-colors ${
                      selectedCasilla === 7 || activeCasilla === 7 ? "bg-[#fff3b0] ring-2 ring-[#d97706]" : "bg-white hover:bg-[#eef5fa]"
                    }`}
                    onClick={() => handleCasillaActivate(7)}
                    onDoubleClick={() => setIsEditingDeclarante(true)}
                    title="Casilla 7: Primer apellido"
                  >
                    <span className="block text-[7.5px] text-[#1f2937] leading-tight">7. Primer apellido</span>
                    <span className="mt-0.5 block font-bold uppercase text-[10.5px] truncate text-black">{id.primerApellido || "—"}</span>
                  </div>
                  <div
                    data-casilla={8}
                    className={`col-span-2 px-1.5 py-1 cursor-pointer transition-colors ${
                      selectedCasilla === 8 || activeCasilla === 8 ? "bg-[#fff3b0] ring-2 ring-[#d97706]" : "bg-white hover:bg-[#eef5fa]"
                    }`}
                    onClick={() => handleCasillaActivate(8)}
                    onDoubleClick={() => setIsEditingDeclarante(true)}
                    title="Casilla 8: Segundo apellido"
                  >
                    <span className="block text-[7.5px] text-[#1f2937] leading-tight">8. Segundo apellido</span>
                    <span className="mt-0.5 block font-bold uppercase text-[10.5px] truncate text-black">{id.segundoApellido || "—"}</span>
                  </div>
                  <div
                    data-casilla={9}
                    className={`col-span-1 px-1.5 py-1 cursor-pointer transition-colors ${
                      selectedCasilla === 9 || activeCasilla === 9 ? "bg-[#fff3b0] ring-2 ring-[#d97706]" : "bg-white hover:bg-[#eef5fa]"
                    }`}
                    onClick={() => handleCasillaActivate(9)}
                    onDoubleClick={() => setIsEditingDeclarante(true)}
                    title="Casilla 9: Primer nombre"
                  >
                    <span className="block text-[7.5px] text-[#1f2937] leading-tight">9. Primer nombre</span>
                    <span className="mt-0.5 block font-bold uppercase text-[10.5px] truncate text-black">{id.primerNombre || "—"}</span>
                  </div>
                  <div
                    data-casilla={10}
                    className={`col-span-2 px-1.5 py-1 cursor-pointer transition-colors ${
                      selectedCasilla === 10 || activeCasilla === 10 ? "bg-[#fff3b0] ring-2 ring-[#d97706]" : "bg-white hover:bg-[#eef5fa]"
                    }`}
                    onClick={() => handleCasillaActivate(10)}
                    onDoubleClick={() => setIsEditingDeclarante(true)}
                    title="Casilla 10: Otros nombres"
                  >
                    <span className="block text-[7.5px] text-[#1f2937] leading-tight">10. Otros nombres</span>
                    <span className="mt-0.5 block font-bold uppercase text-[10.5px] truncate text-black">{id.otrosNombres || "—"}</span>
                  </div>
                  <div
                    data-casilla={12}
                    className={`col-span-1 px-1 py-1 text-center cursor-pointer transition-colors ${
                      selectedCasilla === 12 || activeCasilla === 12 ? "bg-[#fff3b0] ring-2 ring-[#d97706]" : "bg-white hover:bg-[#eef5fa]"
                    }`}
                    onClick={() => handleCasillaActivate(12)}
                    onDoubleClick={() => setIsEditingDeclarante(true)}
                    title="Casilla 12: Código Dirección Seccional"
                  >
                    <span className="block text-[7px] text-[#1f2937] leading-none">12. Cód. Dir. secc.</span>
                    <span className="mt-0.5 block font-mono font-bold text-xs text-black">{id.dirSeccional || "03"}</span>
                  </div>
                </div>

                {/* Fila 2: 24 a 28 */}
                <div className="grid grid-cols-12 divide-x divide-black bg-[#f4f7fa]">
                  <div
                    data-casilla={24}
                    className={`col-span-2 px-1.5 py-1 cursor-pointer transition-colors ${
                      selectedCasilla === 24 || activeCasilla === 24 ? "bg-[#fff3b0] ring-2 ring-[#d97706]" : "hover:bg-[#eef5fa]"
                    }`}
                    onClick={() => handleCasillaActivate(24)}
                    onDoubleClick={() => setIsEditingDeclarante(true)}
                  >
                    <span className="block text-[7.5px] text-[#1f2937] leading-none">24. Actividad económica principal</span>
                    <span className="mt-0.5 block font-mono font-bold text-xs tracking-widest text-black">{id.actividadCiiu || "0010"}</span>
                  </div>
                  <div
                    data-casilla={25}
                    className={`col-span-2 px-1.5 py-1 cursor-pointer transition-colors ${
                      selectedCasilla === 25 || activeCasilla === 25 ? "bg-[#fff3b0] ring-2 ring-[#d97706]" : "hover:bg-[#eef5fa]"
                    }`}
                    onClick={() => handleCasillaActivate(25)}
                    onDoubleClick={() => setIsEditingDeclarante(true)}
                  >
                    <span className="block text-[7px] text-[#1f2937] leading-none">Si es una corrección indique: 25. Cód.</span>
                    <span className="mt-0.5 block font-mono font-bold text-xs text-black">{id.esCorreccion ? (id.codCorreccion || "1") : "—"}</span>
                  </div>
                  <div
                    data-casilla={26}
                    className={`col-span-2 px-1.5 py-1 cursor-pointer transition-colors ${
                      selectedCasilla === 26 || activeCasilla === 26 ? "bg-[#fff3b0] ring-2 ring-[#d97706]" : "hover:bg-[#eef5fa]"
                    }`}
                    onClick={() => handleCasillaActivate(26)}
                    onDoubleClick={() => setIsEditingDeclarante(true)}
                  >
                    <span className="block text-[7.5px] text-[#1f2937] leading-none">26. No. Formulario anterior</span>
                    <span className="mt-0.5 block font-mono text-xs text-black">{id.esCorreccion ? (id.formAnterior || "—") : "—"}</span>
                  </div>
                  <div
                    data-casilla={27}
                    className={`col-span-2 px-1.5 py-1 flex items-center justify-between gap-1 cursor-pointer transition-colors ${
                      selectedCasilla === 27 || activeCasilla === 27 ? "bg-[#fff3b0] ring-2 ring-[#d97706]" : "hover:bg-[#eef5fa]"
                    }`}
                    onClick={() => handleCasillaActivate(27)}
                    onDoubleClick={() => setIsEditingDeclarante(true)}
                  >
                    <span className="text-[7px] text-[#1f2937] leading-tight">27. Fracción año gravable siguiente</span>
                    <span className="flex size-4 shrink-0 items-center justify-center border border-black bg-white font-mono text-[10px] font-bold">
                      {id.fraccionAnioSiguiente ? "X" : ""}
                    </span>
                  </div>
                  <div className="col-span-4 flex items-stretch bg-white">
                    <div className="flex-1 px-1.5 py-1 flex items-center text-[7.5px] text-[#1f2937] leading-tight">
                      28. Uno por ciento (1%) de compras con factura electrónica
                    </div>
                    <Cell num={28} className="w-[126px] shrink-0 border-l border-black" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ———————————————————————————————————————————————————————————
              3. SECCIÓN PATRIMONIO (Casillas 29 a 31 — Horizontal 1:1 DIAN PDF)
              ——————————————————————————————————————————————————————————— */}
          <div className="grid grid-cols-12 divide-x divide-black border-b border-black bg-[#eaf1f7] text-[9.5px]">
            <div className="col-span-1 bg-[#dbe7f0] flex items-center justify-center px-1 py-1 font-bold text-[9.5px] text-black">
              Patrimonio
            </div>
            <div className="col-span-4 flex items-stretch bg-white">
              <div className="flex-1 px-2 py-1 flex items-center text-[9px] font-medium text-black">
                Total patrimonio bruto
              </div>
              <Cell num={29} className="w-[140px] shrink-0 border-l border-black" bold />
            </div>
            <div className="col-span-3 flex items-stretch bg-white">
              <div className="flex-1 px-2 py-1 flex items-center text-[9px] font-medium text-black">
                Deudas
              </div>
              <Cell num={30} className="w-[132px] shrink-0 border-l border-black" />
            </div>
            <div className="col-span-4 flex items-stretch bg-[#eaf1f7]">
              <div className="flex-1 px-2 py-1 flex items-center text-[9px] font-bold text-black">
                Total patrimonio líquido
              </div>
              <Cell num={31} className="w-[142px] shrink-0 border-l border-black" bold />
            </div>
          </div>

          {/* ———————————————————————————————————————————————————————————
              4. CÉDULA GENERAL: TABLA MULTICOLUMNA (32 a 90)
              ——————————————————————————————————————————————————————————— */}
          <div className="border-b border-black text-[9px] text-black">
            <div className="flex">
              {/* Etiqueta vertical izquierda: Cédula general */}
              <div className="w-[22px] bg-[#e2e8f0] border-r border-black flex items-center justify-center shrink-0">
                <span className="[writing-mode:vertical-lr] rotate-180 font-sans text-[8px] font-bold tracking-wider text-black py-4">
                  Cédula general
                </span>
              </div>

              {/* Contenedor de la Matriz Cedular */}
              <div className="flex-1">
                {/* Cabecera de Columnas */}
                <div className="grid grid-cols-12 border-b border-black bg-[#dbe7f0] text-[8.5px] font-bold text-center divide-x divide-black items-stretch">
                  <div className="col-span-4 px-2 py-1 text-left flex items-center">Conceptos/rentas</div>
                  <div className="col-span-2 px-1 py-1 flex items-center justify-center">Rentas de trabajo</div>
                  <div className="col-span-2 px-1 py-1 leading-tight flex items-center justify-center text-[7.5px]">
                    Rentas de trabajo que no provengan de una relación laboral o legal y reglamentaria
                  </div>
                  <div className="col-span-2 px-1 py-1 flex items-center justify-center">Rentas de capital</div>
                  <div className="col-span-2 px-1 py-1 flex items-center justify-center">Rentas no laborales</div>
                </div>

                {/* Filas de la Cédula General */}
                <div className="divide-y divide-[#9fb2c2]">
                  {/* Ingresos brutos */}
                  <div className="grid grid-cols-12 divide-x divide-black min-h-[21px]">
                    <div className="col-span-4 px-2 py-0.5 bg-[#f9fbfd] flex items-center">Ingresos brutos</div>
                    <Cell num={32} className="col-span-2" />
                    <Cell num={43} className="col-span-2" />
                    <Cell num={58} className="col-span-2" />
                    <Cell num={74} className="col-span-2" />
                  </div>

                  {/* Devoluciones, rebajas y descuentos */}
                  <div className="grid grid-cols-12 divide-x divide-black min-h-[21px]">
                    <div className="col-span-4 px-2 py-0.5 bg-[#f9fbfd] flex items-center">
                      Devoluciones, rebajas y descuentos
                    </div>
                    <div className="col-span-6 bg-[#c8d5e0]" />
                    <Cell num={75} className="col-span-2" />
                  </div>

                  {/* Ingresos no constitutivos de renta */}
                  <div className="grid grid-cols-12 divide-x divide-black min-h-[21px]">
                    <div className="col-span-4 px-2 py-0.5 bg-[#f9fbfd] flex items-center">
                      Ingresos no constitutivos de renta
                    </div>
                    <Cell num={33} className="col-span-2" />
                    <Cell num={44} className="col-span-2" />
                    <Cell num={59} className="col-span-2" />
                    <Cell num={76} className="col-span-2" />
                  </div>

                  {/* Costos y deducciones procedentes */}
                  <div className="grid grid-cols-12 divide-x divide-black min-h-[21px]">
                    <div className="col-span-4 px-2 py-0.5 bg-[#f9fbfd] flex items-center">
                      Costos y deducciones procedentes
                    </div>
                    <div className="col-span-2 bg-[#c8d5e0]" />
                    <Cell num={45} className="col-span-2" />
                    <Cell num={60} className="col-span-2" />
                    <Cell num={77} className="col-span-2" />
                  </div>

                  {/* Renta líquida */}
                  <div className="grid grid-cols-12 divide-x divide-black bg-[#eaf1f7] font-semibold min-h-[21px]">
                    <div className="col-span-4 px-2 py-0.5 flex items-center">Renta líquida</div>
                    <Cell num={34} className="col-span-2" bold />
                    <Cell num={46} className="col-span-2" bold />
                    <Cell num={61} className="col-span-2" bold />
                    <Cell num={78} className="col-span-2" bold />
                  </div>

                  {/* Rentas líquidas pasivas - ECE */}
                  <div className="grid grid-cols-12 divide-x divide-black min-h-[21px]">
                    <div className="col-span-4 px-2 py-0.5 bg-[#f9fbfd] flex items-center">
                      Rentas líquidas pasivas - ECE
                    </div>
                    <div className="col-span-4 bg-[#c8d5e0]" />
                    <Cell num={62} className="col-span-2" />
                    <Cell num={79} className="col-span-2" />
                  </div>

                  {/* Sub-bloque anidado: Rentas exentas (con barra vertical oficial) */}
                  <div className="grid grid-cols-12 divide-x divide-black">
                    <div className="col-span-4 flex">
                      <div className="w-[18px] bg-[#edf3f8] border-r border-black flex items-center justify-center shrink-0">
                        <span className="[writing-mode:vertical-lr] rotate-180 font-sans text-[6.5px] font-bold tracking-tight text-black py-1 text-center leading-none">
                          Rentas exentas
                        </span>
                      </div>
                      <div className="flex-1 grid grid-rows-3 divide-y divide-[#9fb2c2]">
                        <div className="px-2 py-0.5 bg-[#f9fbfd] flex items-center min-h-[21px]">
                          Aportes voluntarios AFC, FVP y/o AVC
                        </div>
                        <div className="px-2 py-0.5 bg-[#f9fbfd] flex items-center min-h-[21px]">
                          Otras rentas exentas
                        </div>
                        <div className="px-2 py-0.5 bg-[#eef4f8] font-semibold flex items-center min-h-[21px]">
                          Total rentas exentas
                        </div>
                      </div>
                    </div>
                    <div className="col-span-2 grid grid-rows-3 divide-y divide-[#9fb2c2]">
                      <Cell num={35} />
                      <Cell num={36} />
                      <Cell num={37} bold />
                    </div>
                    <div className="col-span-2 grid grid-rows-3 divide-y divide-[#9fb2c2]">
                      <Cell num={47} />
                      <Cell num={48} />
                      <Cell num={49} bold />
                    </div>
                    <div className="col-span-2 grid grid-rows-3 divide-y divide-[#9fb2c2]">
                      <Cell num={63} />
                      <Cell num={64} />
                      <Cell num={65} bold />
                    </div>
                    <div className="col-span-2 grid grid-rows-3 divide-y divide-[#9fb2c2]">
                      <Cell num={80} />
                      <Cell num={81} />
                      <Cell num={82} bold />
                    </div>
                  </div>

                  {/* Sub-bloque anidado: Deducciones imputables (con barra vertical oficial) */}
                  <div className="grid grid-cols-12 divide-x divide-black">
                    <div className="col-span-4 flex">
                      <div className="w-[18px] bg-[#edf3f8] border-r border-black flex items-center justify-center shrink-0">
                        <span className="[writing-mode:vertical-lr] rotate-180 font-sans text-[6.5px] font-bold tracking-tight text-black py-1 text-center leading-none">
                          Deducciones imputables
                        </span>
                      </div>
                      <div className="flex-1 grid grid-rows-3 divide-y divide-[#9fb2c2]">
                        <div className="px-2 py-0.5 bg-[#f9fbfd] flex items-center min-h-[21px]">
                          Intereses de vivienda
                        </div>
                        <div className="px-2 py-0.5 bg-[#f9fbfd] flex items-center min-h-[21px]">
                          Otras deducciones imputables
                        </div>
                        <div className="px-2 py-0.5 bg-[#eef4f8] font-semibold flex items-center min-h-[21px]">
                          Total deducciones imputables
                        </div>
                      </div>
                    </div>
                    <div className="col-span-2 grid grid-rows-3 divide-y divide-[#9fb2c2]">
                      <Cell num={38} />
                      <Cell num={39} />
                      <Cell num={40} bold />
                    </div>
                    <div className="col-span-2 grid grid-rows-3 divide-y divide-[#9fb2c2]">
                      <Cell num={50} />
                      <Cell num={51} />
                      <Cell num={52} bold />
                    </div>
                    <div className="col-span-2 grid grid-rows-3 divide-y divide-[#9fb2c2]">
                      <Cell num={66} />
                      <Cell num={67} />
                      <Cell num={68} bold />
                    </div>
                    <div className="col-span-2 grid grid-rows-3 divide-y divide-[#9fb2c2]">
                      <Cell num={83} />
                      <Cell num={84} />
                      <Cell num={85} bold />
                    </div>
                  </div>

                  {/* Rentas exentas y/o deduc. imputables (Limitadas) */}
                  <div className="grid grid-cols-12 divide-x divide-black bg-[#e8f0f7] font-semibold min-h-[21px]">
                    <div className="col-span-4 px-2 py-0.5 flex items-center">
                      Rentas exentas y/o deduc. imputables (Limitadas)
                    </div>
                    <Cell num={41} className="col-span-2" bold />
                    <Cell num={53} className="col-span-2" bold />
                    <Cell num={69} className="col-span-2" bold />
                    <Cell num={86} className="col-span-2" bold />
                  </div>

                  {/* Bloque de 3 filas con columna de trabajo bloqueada continua */}
                  <div className="grid grid-cols-12 divide-x divide-black">
                    <div className="col-span-4 grid grid-rows-3 divide-y divide-[#9fb2c2]">
                      <div className="px-2 py-0.5 bg-[#f9fbfd] flex items-center min-h-[21px]">
                        Renta líquida ordinaria del ejercicio
                      </div>
                      <div className="px-2 py-0.5 bg-[#f9fbfd] flex items-center min-h-[21px]">
                        Pérdida líquida del ejercicio
                      </div>
                      <div className="px-2 py-0.5 bg-[#f9fbfd] flex items-center min-h-[21px]">
                        Compensaciones por pérdidas
                      </div>
                    </div>
                    {/* Columna Rentas de Trabajo bloqueada 100% continua */}
                    <div className="col-span-2 bg-[#c8d5e0]" />
                    <div className="col-span-2 grid grid-rows-3 divide-y divide-[#9fb2c2]">
                      <Cell num={54} />
                      <Cell num={55} />
                      <Cell num={56} />
                    </div>
                    <div className="col-span-2 grid grid-rows-3 divide-y divide-[#9fb2c2]">
                      <Cell num={70} />
                      <Cell num={71} />
                      <Cell num={72} />
                    </div>
                    <div className="col-span-2 grid grid-rows-3 divide-y divide-[#9fb2c2]">
                      <Cell num={87} />
                      <Cell num={88} />
                      <Cell num={89} />
                    </div>
                  </div>

                  {/* Renta líquida ordinaria */}
                  <div className="grid grid-cols-12 divide-x divide-black bg-[#dbe7f0] font-bold min-h-[22px]">
                    <div className="col-span-4 px-2 py-0.5 flex items-center">Renta líquida ordinaria</div>
                    <Cell num={42} className="col-span-2" bold />
                    <Cell num={57} className="col-span-2" bold />
                    <Cell num={73} className="col-span-2" bold />
                    <Cell num={90} className="col-span-2" bold />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ———————————————————————————————————————————————————————————
              5. DEPURACIÓN CÉDULA GENERAL (Casillas 91 a 98 — 2×4 ancho completo oficial)
              ——————————————————————————————————————————————————————————— */}
          <div className="border-b border-black bg-[#eef4f8] text-[8.5px] text-black">
            <div className="grid grid-cols-12 divide-x divide-black border-b border-black">
              <div className="col-span-3 flex items-stretch bg-white">
                <div className="flex-1 px-1.5 py-1 flex items-center leading-tight">
                  Renta líquida cédula general
                </div>
                <Cell num={91} className="w-[106px] shrink-0 border-l border-black" bold />
              </div>
              <div className="col-span-3 flex items-stretch bg-white">
                <div className="flex-1 px-1.5 py-1 flex items-center leading-tight">
                  Rentas exentas y deducciones imputables limitadas
                </div>
                <Cell num={92} className="w-[106px] shrink-0 border-l border-black" bold />
              </div>
              <div className="col-span-3 flex items-stretch bg-[#eaf1f7] font-semibold">
                <div className="flex-1 px-1.5 py-1 flex items-center leading-tight">
                  Renta líquida ordinaria cédula general
                </div>
                <Cell num={93} className="w-[106px] shrink-0 border-l border-black" bold />
              </div>
              <div className="col-span-3 flex items-stretch bg-white">
                <div className="flex-1 px-1.5 py-1 flex items-center leading-tight">
                  Compensaciones por pérdidas año gravable 2018 y anteriores
                </div>
                <Cell num={94} className="w-[106px] shrink-0 border-l border-black" />
              </div>
            </div>

            <div className="grid grid-cols-12 divide-x divide-black">
              <div className="col-span-3 flex items-stretch bg-white">
                <div className="flex-1 px-1.5 py-1 flex items-center leading-tight">
                  Compensaciones por exceso de renta presuntiva
                </div>
                <Cell num={95} className="w-[106px] shrink-0 border-l border-black" />
              </div>
              <div className="col-span-3 flex items-stretch bg-white">
                <div className="flex-1 px-1.5 py-1 flex items-center leading-tight">
                  Rentas gravables
                </div>
                <Cell num={96} className="w-[106px] shrink-0 border-l border-black" />
              </div>
              <div className="col-span-3 flex items-stretch bg-[#dbe7f0] font-bold">
                <div className="flex-1 px-1.5 py-1 flex items-center leading-tight">
                  Renta líquida gravable cédula general
                </div>
                <Cell num={97} className="w-[106px] shrink-0 border-l border-black" bold />
              </div>
              <div className="col-span-3 flex items-stretch bg-white">
                <div className="flex-1 px-1.5 py-1 flex items-center leading-tight">
                  Renta presuntiva
                </div>
                <Cell num={98} className="w-[106px] shrink-0 border-l border-black" />
              </div>
            </div>
          </div>

          {/* ———————————————————————————————————————————————————————————
              6. DIVISIÓN INFERIOR EN 2 COLUMNAS (PENSIONES/DIVIDENDOS/GO + LIQUIDACIÓN)
              ——————————————————————————————————————————————————————————— */}
          <div className="grid grid-cols-12 divide-x divide-black border-b border-black text-[8.5px] text-black">
            {/* ==================== COLUMNA IZQUIERDA ==================== */}
            <div className="col-span-6 flex flex-col justify-between">
              {/* CÉDULA DE PENSIONES (99 a 103) */}
              <div className="border-b border-black">
                <div className="flex">
                  <div className="w-[22px] bg-[#e2e8f0] border-r border-black flex items-center justify-center shrink-0">
                    <span className="[writing-mode:vertical-lr] rotate-180 font-sans text-[7px] font-bold text-black py-1 text-center leading-none">
                      Cédula de pensiones
                    </span>
                  </div>
                  <div className="flex-1 divide-y divide-[#9fb2c2]">
                    <div className="flex items-stretch justify-between min-h-[21px]">
                      <span className="px-2 py-0.5 flex items-center">Ingresos brutos por rentas de pensiones del país y del exterior</span>
                      <Cell num={99} className="w-[126px] shrink-0 border-l border-black" />
                    </div>
                    <div className="flex items-stretch justify-between min-h-[21px]">
                      <span className="px-2 py-0.5 flex items-center">Ingresos no constitutivos de renta</span>
                      <Cell num={100} className="w-[126px] shrink-0 border-l border-black" />
                    </div>
                    <div className="flex items-stretch justify-between bg-[#eef4f8] font-semibold min-h-[21px]">
                      <span className="px-2 py-0.5 flex items-center">Renta líquida</span>
                      <Cell num={101} className="w-[126px] shrink-0 border-l border-black" bold />
                    </div>
                    <div className="flex items-stretch justify-between min-h-[21px]">
                      <span className="px-2 py-0.5 flex items-center">Rentas exentas de pensiones</span>
                      <Cell num={102} className="w-[126px] shrink-0 border-l border-black" />
                    </div>
                    <div className="flex items-stretch justify-between bg-[#dbe7f0] font-bold min-h-[21px]">
                      <span className="px-2 py-0.5 flex items-center">Renta líquida gravable cédula de pensiones</span>
                      <Cell num={103} className="w-[126px] shrink-0 border-l border-black" bold />
                    </div>
                  </div>
                </div>
              </div>

              {/* CÉDULA DE DIVIDENDOS Y PARTICIPACIONES (104 a 110 + fila 111 ancho completo) */}
              <div className="border-b border-black">
                <div className="flex border-b border-black">
                  <div className="w-[22px] bg-[#e2e8f0] border-r border-black flex items-center justify-center shrink-0">
                    <span className="[writing-mode:vertical-lr] rotate-180 font-sans text-[6.5px] font-bold text-black py-1.5 text-center leading-none">
                      Cédula de dividendos y/o participaciones
                    </span>
                  </div>
                  <div className="flex-1 divide-y divide-[#9fb2c2]">
                    <div className="flex items-stretch justify-between min-h-[21px]">
                      <span className="px-2 py-0.5 flex items-center">Dividendos y participaciones año 2016 y anteriores, y otros</span>
                      <Cell num={104} className="w-[126px] shrink-0 border-l border-black" />
                    </div>
                    <div className="flex items-stretch justify-between min-h-[21px]">
                      <span className="px-2 py-0.5 flex items-center">Ingresos no constitutivos de renta</span>
                      <Cell num={105} className="w-[126px] shrink-0 border-l border-black" />
                    </div>
                    <div className="flex items-stretch justify-between bg-[#eef4f8] font-semibold min-h-[21px]">
                      <span className="px-2 py-0.5 flex items-center">Renta líquida ordinaria año 2016 y anteriores</span>
                      <Cell num={106} className="w-[126px] shrink-0 border-l border-black" bold />
                    </div>
                    <div className="flex items-stretch justify-between min-h-[21px]">
                      <span className="px-2 py-0.5 flex items-center">1a. Subcédula años 2017 y siguientes numeral 3 art. 49 del E.T.</span>
                      <Cell num={107} className="w-[126px] shrink-0 border-l border-black" />
                    </div>
                    <div className="flex items-stretch justify-between min-h-[21px]">
                      <span className="px-2 py-0.5 flex items-center">2a. Subcédula años 2017 y siguientes parágrafo 2 art. 49 del E.T.</span>
                      <Cell num={108} className="w-[126px] shrink-0 border-l border-black" />
                    </div>
                    <div className="flex items-stretch justify-between min-h-[21px]">
                      <span className="px-2 py-0.5 flex items-center">Dividendos y participaciones recibidas del exterior</span>
                      <Cell num={109} className="w-[126px] shrink-0 border-l border-black" />
                    </div>
                    <div className="flex items-stretch justify-between min-h-[21px]">
                      <span className="px-2 py-0.5 flex items-center">Rentas exentas de la casilla 109</span>
                      <Cell num={110} className="w-[126px] shrink-0 border-l border-black" />
                    </div>
                  </div>
                </div>
                {/* Fila 111 a ancho completo de la columna izquierda (tal como en el PDF DIAN) */}
                <div className="flex items-stretch justify-between bg-[#dbe7f0] font-bold min-h-[24px]">
                  <span className="px-2 py-0.5 text-[7.8px] leading-tight flex items-center">
                    Renta líquida gravable (Cédula general o Renta presuntiva, de pensiones y de dividendos y participaciones art. 241 E.T.)
                  </span>
                  <Cell num={111} className="w-[126px] shrink-0 border-l border-black" bold />
                </div>
              </div>

              {/* GANANCIAS OCASIONALES (112 a 115) */}
              <div className="flex-1 flex">
                <div className="w-[22px] bg-[#e2e8f0] border-r border-black flex items-center justify-center shrink-0">
                  <span className="[writing-mode:vertical-lr] rotate-180 font-sans text-[7px] font-bold text-black py-1 text-center leading-none">
                    Ganancias ocasionales
                  </span>
                </div>
                <div className="flex-1 divide-y divide-[#9fb2c2] flex flex-col justify-between">
                  <div className="flex items-stretch justify-between flex-1 min-h-[21px]">
                    <span className="px-2 py-0.5 flex items-center">Ingresos por ganancias ocasionales del país y del exterior</span>
                    <Cell num={112} className="w-[126px] shrink-0 border-l border-black" />
                  </div>
                  <div className="flex items-stretch justify-between flex-1 min-h-[21px]">
                    <span className="px-2 py-0.5 flex items-center">Costos por ganancias ocasionales</span>
                    <Cell num={113} className="w-[126px] shrink-0 border-l border-black" />
                  </div>
                  <div className="flex items-stretch justify-between flex-1 min-h-[21px]">
                    <span className="px-2 py-0.5 flex items-center">Ganancias ocasionales no gravadas y exentas</span>
                    <Cell num={114} className="w-[126px] shrink-0 border-l border-black" />
                  </div>
                  <div className="flex items-stretch justify-between flex-1 bg-[#dbe7f0] font-bold min-h-[21px]">
                    <span className="px-2 py-0.5 flex items-center">Ganancias ocasionales gravables</span>
                    <Cell num={115} className="w-[126px] shrink-0 border-l border-black" bold />
                  </div>
                </div>
              </div>
            </div>

            {/* ==================== COLUMNA DERECHA: LIQUIDACIÓN PRIVADA ==================== */}
            <div className="col-span-6 flex">
              <div className="w-[22px] bg-[#e2e8f0] border-r border-black flex items-center justify-center shrink-0">
                <span className="[writing-mode:vertical-lr] rotate-180 font-sans text-[8px] font-bold tracking-wider text-black py-4">
                  Liquidación privada
                </span>
              </div>

              <div className="flex-1 flex flex-col justify-between">
                {/* Sub-bloque anidado: Impuesto sobre las rentas líquidas gravables (116 a 121) */}
                <div className="flex border-b border-black">
                  <div className="w-[18px] bg-[#edf3f8] border-r border-black flex items-center justify-center shrink-0">
                    <span className="[writing-mode:vertical-lr] rotate-180 font-sans text-[6.2px] font-bold text-black py-1 text-center leading-none">
                      Impuesto sobre las rentas líquidas gravables
                    </span>
                  </div>
                  <div className="flex-1 divide-y divide-[#9fb2c2]">
                    <div className="flex items-stretch justify-between min-h-[21px]">
                      <span className="px-2 py-0.5 flex items-center">Cédula general, de pensiones y de dividendos y participaciones</span>
                      <Cell num={116} className="w-[124px] shrink-0 border-l border-black" />
                    </div>
                    <div className="flex items-stretch justify-between min-h-[21px]">
                      <span className="px-2 py-0.5 flex items-center">Renta presuntiva, de pensiones y de dividendos y participaciones</span>
                      <Cell num={117} className="w-[124px] shrink-0 border-l border-black" />
                    </div>
                    <div className="flex items-stretch justify-between min-h-[21px]">
                      <span className="px-2 py-0.5 flex items-center">Por dividendos y participaciones año 2017 y sig., 2a subcédula (Art. 240)</span>
                      <Cell num={118} className="w-[124px] shrink-0 border-l border-black" />
                    </div>
                    <div className="flex items-stretch justify-between min-h-[21px]">
                      <span className="px-2 py-0.5 flex items-center">Por dividendos y participaciones año 2016</span>
                      <Cell num={119} className="w-[124px] shrink-0 border-l border-black" />
                    </div>
                    <div className="flex items-stretch justify-between min-h-[21px]">
                      <span className="px-2 py-0.5 flex items-center">Por dividendos y participaciones recibidas del exterior</span>
                      <Cell num={120} className="w-[124px] shrink-0 border-l border-black" />
                    </div>
                    <div className="flex items-stretch justify-between bg-[#eef4f8] font-bold min-h-[21px]">
                      <span className="px-2 py-0.5 flex items-center">Total impuesto sobre las rentas líquidas gravables</span>
                      <Cell num={121} className="w-[124px] shrink-0 border-l border-black" bold />
                    </div>
                  </div>
                </div>

                {/* Sub-bloque anidado: Descuentos tributarios (122 a 125 en matriz 2×2) */}
                <div className="flex border-b border-black bg-[#f9fbfd]">
                  <div className="w-[18px] bg-[#edf3f8] border-r border-black flex items-center justify-center shrink-0">
                    <span className="[writing-mode:vertical-lr] rotate-180 font-sans text-[6.2px] font-bold text-black py-1 text-center leading-none">
                      Descuentos tributarios
                    </span>
                  </div>
                  <div className="flex-1 divide-y divide-black">
                    <div className="grid grid-cols-2 divide-x divide-black min-h-[22px]">
                      <div className="flex items-stretch justify-between">
                        <span className="px-1.5 py-0.5 text-[7.5px] leading-tight flex items-center">
                          Impuestos pagados en el exterior
                        </span>
                        <Cell num={122} className="w-[92px] shrink-0 border-l border-black" />
                      </div>
                      <div className="flex items-stretch justify-between">
                        <span className="px-1.5 py-0.5 text-[7.5px] leading-tight flex items-center">
                          Donaciones
                        </span>
                        <Cell num={123} className="w-[92px] shrink-0 border-l border-black" />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 divide-x divide-black min-h-[22px]">
                      <div className="flex items-stretch justify-between">
                        <span className="px-1.5 py-0.5 text-[7.5px] leading-tight flex items-center">
                          Dividendos, participaciones y otros
                        </span>
                        <Cell num={124} className="w-[92px] shrink-0 border-l border-black" />
                      </div>
                      <div className="flex items-stretch justify-between bg-[#eef4f8] font-bold">
                        <span className="px-1.5 py-0.5 text-[7.5px] leading-tight flex items-center">
                          Total descuentos tributarios
                        </span>
                        <Cell num={125} className="w-[92px] shrink-0 border-l border-black" bold />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Totales y Liquidación Final (126 a 133) */}
                <div className="flex-1 divide-y divide-[#9fb2c2] flex flex-col justify-between">
                  <div className="flex items-stretch justify-between bg-[#eef4f8] font-semibold flex-1 min-h-[21px]">
                    <span className="px-2 py-0.5 flex items-center">Impuesto neto de renta</span>
                    <Cell num={126} className="w-[126px] shrink-0 border-l border-black" bold />
                  </div>
                  <div className="flex items-stretch justify-between flex-1 min-h-[21px]">
                    <span className="px-2 py-0.5 flex items-center">Impuesto de ganancias ocasionales</span>
                    <Cell num={127} className="w-[126px] shrink-0 border-l border-black" />
                  </div>
                  <div className="flex items-stretch justify-between flex-1 min-h-[21px]">
                    <span className="px-2 py-0.5 flex items-center leading-tight">
                      Descuento por impuestos pagados en el exterior por ganancias ocasionales
                    </span>
                    <Cell num={128} className="w-[126px] shrink-0 border-l border-black" />
                  </div>
                  <div className="flex items-stretch justify-between bg-[#dbe7f0] font-bold flex-1 min-h-[22px]">
                    <span className="px-2 py-0.5 flex items-center">Total impuesto a cargo</span>
                    <Cell num={129} className="w-[126px] shrink-0 border-l border-black" bold />
                  </div>
                  <div className="flex items-stretch justify-between flex-1 min-h-[21px]">
                    <span className="px-2 py-0.5 flex items-center">Anticipo renta liquidado año gravable anterior</span>
                    <Cell num={130} className="w-[126px] shrink-0 border-l border-black" />
                  </div>
                  <div className="flex items-stretch justify-between flex-1 min-h-[21px]">
                    <span className="px-2 py-0.5 flex items-center leading-tight">
                      Saldo a favor del año gravable anterior sin solicitud de devolución y/o compensación
                    </span>
                    <Cell num={131} className="w-[126px] shrink-0 border-l border-black" />
                  </div>
                  <div className="flex items-stretch justify-between flex-1 min-h-[21px]">
                    <span className="px-2 py-0.5 flex items-center">Retenciones año gravable a declarar</span>
                    <Cell num={132} className="w-[126px] shrink-0 border-l border-black" />
                  </div>
                  <div className="flex items-stretch justify-between flex-1 min-h-[21px]">
                    <span className="px-2 py-0.5 flex items-center">Anticipo renta para el año gravable siguiente</span>
                    <Cell num={133} className="w-[126px] shrink-0 border-l border-black" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ———————————————————————————————————————————————————————————
              7. TOTALES DE SALDO Y DATOS INFORMATIVOS (134 a 141)
              ——————————————————————————————————————————————————————————— */}
          <div className="border-b border-black text-[8.5px] text-black">
            {/* Saldos y Sanciones */}
            <div className="grid grid-cols-12 divide-x divide-black border-b border-black bg-[#f4f7f9]">
              <div className="col-span-3 flex items-stretch bg-white">
                <span className="flex-1 px-1.5 py-1 flex items-center leading-tight">Saldo a pagar por impuesto</span>
                <Cell num={134} className="w-[106px] shrink-0 border-l border-black" bold />
              </div>
              <div className="col-span-3 flex items-stretch bg-white">
                <span className="flex-1 px-1.5 py-1 flex items-center leading-tight">Sanciones</span>
                <Cell num={135} className="w-[106px] shrink-0 border-l border-black" />
              </div>
              <div className="col-span-3 flex items-stretch bg-[#fbeae8] font-bold text-[#7f1d1d]">
                <span className="flex-1 px-1.5 py-1 flex items-center leading-tight">Total saldo a pagar</span>
                <Cell num={136} className="w-[106px] shrink-0 border-l border-black" bold />
              </div>
              <div className="col-span-3 flex items-stretch bg-[#e6f4ec] font-bold text-[#064e3b]">
                <span className="flex-1 px-1.5 py-1 flex items-center leading-tight">Total saldo a favor</span>
                <Cell num={137} className="w-[106px] shrink-0 border-l border-black" bold />
              </div>
            </div>

            {/* Datos Informativos (138 a 141) */}
            <div className="grid grid-cols-12 divide-x divide-black bg-white">
              <div className="col-span-3 flex items-stretch">
                <span className="flex-1 px-1.5 py-1 flex items-center text-[8px] leading-tight">
                  Número de dependientes económicos
                </span>
                <Cell num={138} className="w-[74px] shrink-0 border-l border-black" bold />
              </div>
              <div className="col-span-3 flex items-stretch">
                <span className="flex-1 px-1.5 py-1 flex items-center text-[8px] leading-tight">
                  Adición por dependientes a la casilla 92
                </span>
                <Cell num={139} className="w-[106px] shrink-0 border-l border-black" />
              </div>
              <div className="col-span-3 flex items-stretch">
                <span className="flex-1 px-1.5 py-1 flex items-center text-[7.5px] leading-tight">
                  Si superó tope indicativo art. 336-1 E.T., marque X
                </span>
                <Cell num={140} className="w-[54px] shrink-0 border-l border-black" bold />
              </div>
              <div className="col-span-3 flex items-stretch">
                <span className="flex-1 px-1.5 py-1 flex items-center text-[8px] leading-tight">
                  Aporte voluntario
                </span>
                <Cell num={141} className="w-[106px] shrink-0 border-l border-black" />
              </div>
            </div>
          </div>

          {/* ———————————————————————————————————————————————————————————
              8. SECCIÓN DE FIRMAS Y RECAUDO OFICIAL (980 a 997)
              ——————————————————————————————————————————————————————————— */}
          <div className="grid grid-cols-12 divide-x divide-black text-[8.5px] bg-white text-black">
            {/* Firmas Declarante y Contador */}
            <div className="col-span-5 flex flex-col justify-between divide-y divide-black">
              {/* Representación y Firma Declarante */}
              <div className="p-1.5 space-y-1">
                <div className="flex items-center justify-between text-[7.5px] text-[#1f2937]">
                  <span>981. Cód. Representación</span>
                  <span className="border border-black px-2 py-0.5 font-mono font-bold text-black">0</span>
                </div>
                <div className="h-9 border border-dashed border-[#64748b] bg-[#f8fafc] flex items-center justify-center text-[8px] text-[#334155] italic px-2 text-center">
                  Firma del declarante o de quien lo representa: {fullName}
                </div>
              </div>

              {/* Firma Contador */}
              <div className="p-1.5 space-y-1">
                <div className="flex items-center justify-between text-[7.5px] text-[#1f2937]">
                  <span>
                    982. Cód. Contador:{" "}
                    <strong className="ml-1 border border-black px-1.5 py-0.2 text-black">
                      {requiereContador ? "1" : "0"}
                    </strong>
                  </span>
                  <span>
                    994. Con salvedades:{" "}
                    <strong className="ml-1 border border-black px-1.5 py-0.2 text-black">&nbsp;</strong>
                  </span>
                </div>
                <div className="h-9 border border-dashed border-[#64748b] bg-[#f8fafc] flex items-center justify-center text-[8px] text-[#334155] italic text-center px-2">
                  {requiereContador
                    ? "Firma de Contador Público obligatoria (Art. 596 E.T.)"
                    : "Firma de contador no requerida por topes legales"}
                </div>
                <div className="text-[7.5px] text-[#1f2937]">
                  983. No. Tarjeta profesional: <span className="font-mono text-black">__________-T</span>
                </div>
              </div>
            </div>

            {/* Espacio Sello Recaudadora y Pago Total (980) */}
            <div className="col-span-7 flex flex-col justify-between">
              <div className="p-2 text-center text-[#334155] flex-1 flex flex-col justify-center border-b border-black bg-[#f8fafc]">
                <p className="text-[8.5px] font-bold text-black">
                  997. Espacio exclusivo para el sello de la entidad recaudadora
                </p>
                <p className="text-[7.5px] text-[#475569] mt-1">
                  (Fecha de presentación y sello oficial de la entidad recaudadora / Certificación MUISCA)
                </p>
              </div>

              <div className="grid grid-cols-12 divide-x divide-black bg-[#eaf1f7]">
                <div
                  data-casilla={980}
                  className={`col-span-7 flex items-stretch justify-between cursor-pointer transition-colors ${
                    selectedCasilla === 980 || activeCasilla === 980
                      ? "bg-[#fff3b0] ring-2 ring-[#d97706] font-bold"
                      : changedCasillas.has(980)
                        ? "bg-[#d1fae5] ring-1 ring-[#059669]"
                        : "hover:bg-[#eef5fa]"
                  }`}
                  onClick={() => handleCasillaActivate(980)}
                  title="Casilla 980: Pago total $ (Art. 800 E.T.) - Clic para instructivo oficial"
                >
                  <span className="px-2 py-1.5 font-bold text-[9.5px] flex items-center text-black">
                    980. Pago total $
                  </span>
                  <span className="font-mono text-sm font-black tabular-nums bg-white px-2.5 py-1 border-l border-black flex items-center text-black">
                    {c.saldoPagar > 0 ? v(980) : "0"}
                  </span>
                </div>
                <div className="col-span-5 p-1 text-[7.2px] text-[#334155] flex items-center justify-center text-center leading-tight">
                  996. Espacio para el número interno de la DIAN / Adhesivo
                </div>
              </div>
            </div>
          </div>
            </div>

            {/* Tirador de arrastre lateral para cambiar libremente el ancho del Formulario 210 */}
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Arrastrar para redimensionar el ancho del Formulario 210"
              data-print-hide
              data-testid="form210-resize-handle"
              onPointerDown={handleWidthPointerDown}
              onPointerMove={handleWidthPointerMove}
              onPointerUp={handleWidthPointerUp}
              onPointerCancel={handleWidthPointerUp}
              onDoubleClick={() => setViewMode("fit")}
              title="Arrastra para ajustar el ancho del formulario · Doble clic para autoadaptar"
              className="hidden md:flex print:hidden no-print absolute top-0 -right-3.5 bottom-0 w-4 cursor-col-resize items-center justify-center group select-none z-20"
            >
              <div
                className={`h-24 w-1.5 rounded-full transition-all flex items-center justify-center ${
                  isDraggingWidth
                    ? "h-36 w-4 bg-forest text-primary-fg shadow-md"
                    : "bg-line-strong/70 group-hover:w-4 group-hover:bg-forest group-hover:text-primary-fg"
                }`}
              >
                <GripVertical className="size-3 opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Popover Explicativo de Casilla con Instructivo Oficial DIAN */}
      {selectedCasilla && (
        <div
          data-print-hide
          className="rounded-2xl border border-forest/30 bg-forest-mist/50 p-4 text-xs shadow-sm transition-all space-y-3"
        >
          {(() => {
            const meta = CASILLAS_OFICIALES_210.find((x) => x.num === selectedCasilla);
            const val = c.casillas[selectedCasilla] ?? 0;
            const instructivo = INSTRUCTIVO_DIAN_210[selectedCasilla];

            return (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-forest/20 pb-3">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex size-9 items-center justify-center rounded-lg bg-[#2D6187] text-sm font-bold text-white font-mono shadow-sm">
                      {selectedCasilla}
                    </span>
                    <div>
                      <h4 className="text-sm font-bold text-ink">{meta?.label || `Casilla ${selectedCasilla}`}</h4>
                      <p className="text-muted">
                        <span className="font-semibold text-ink-soft">{meta?.section}</span> ·{" "}
                        <span className="font-mono text-forest-deep font-semibold">{meta?.legal}</span>
                        {meta?.formula && ` · Fórmula: ${meta.formula}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {selectedCasilla <= 27 && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setIsEditingDeclarante(true)}
                        className="h-8 text-xs border-forest/40 text-forest-deep hover:bg-forest-mist font-medium"
                      >
                        <Pencil className="mr-1.5 size-3" />
                        Editar este dato
                      </Button>
                    )}
                    <div className="text-right">
                      <span className="text-[10px] uppercase tracking-wider text-muted">Valor liquidado</span>
                      <p className="font-mono text-lg font-bold text-forest-deep">
                        {selectedCasilla === 140 ? (val ? "Marcado (X)" : "No") : formatCOP(val)}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedCasilla(null)}
                      className="h-8 px-2 text-muted hover:text-ink"
                    >
                      ✕
                    </Button>
                  </div>
                </div>

                {instructivo && (
                  <div className="bg-surface/90 rounded-xl p-3 border border-forest/15 space-y-1">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-forest">
                      <BookOpen className="size-3.5" />
                      Instructivo Oficial DIAN (MUISCA):
                    </span>
                    <p className="text-ink text-xs leading-relaxed">
                      {instructivo}
                    </p>
                  </div>
                )}
              </>
            );
          })()}
        </div>
      )}

      {/* =========================================================================
          MODAL DE EDICIÓN DE DATOS DEL DECLARANTE Y ENCABEZADO (Casillas 1 a 27)
          ========================================================================= */}
      {isEditingDeclarante && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-surface w-full max-w-2xl rounded-2xl border border-line shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            {/* Cabecera del modal */}
            <div className="flex items-center justify-between p-4 border-b border-line bg-forest-mist/30">
              <div className="flex items-center gap-2.5">
                <span className="size-9 rounded-xl bg-forest/15 text-forest flex items-center justify-center font-bold">
                  <Pencil className="size-4" />
                </span>
                <div>
                  <h3 className="font-bold text-ink text-base">Editar Datos del Declarante y Encabezado</h3>
                  <p className="text-xs text-muted">Casillas 1 a 27 del Formulario 210 y Registro Único Tributario (RUT)</p>
                </div>
              </div>
              <button
                onClick={() => setIsEditingDeclarante(false)}
                className="size-8 rounded-lg text-muted hover:text-ink hover:bg-muted-mist flex items-center justify-center transition-colors"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Contenido scrolleable del modal */}
            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              {/* Bloque 1: Año, UVT y Número de Formulario */}
              <div className="p-3.5 bg-muted-mist/40 rounded-xl border border-line space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="font-semibold text-ink flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <span className="size-4 rounded bg-forest/20 text-forest text-[10px] flex items-center justify-center font-mono">1</span>
                        1. Año Gravable
                      </span>
                      <span className="font-mono text-xs font-bold text-forest-deep">AG {d.year} (Presentación en {filingYearOf(d.year)})</span>
                    </label>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {getSuggestedTaxYears(d.year).slice(0, 4).map((yr) => (
                        <button
                          key={yr}
                          type="button"
                          onClick={() => setYear(yr)}
                          className={`h-8 px-2.5 rounded-md border text-xs font-mono font-bold transition-all ${
                            d.year === yr
                              ? "bg-forest text-white shadow-xs border-forest"
                              : "bg-surface border-line text-ink-soft hover:bg-forest-mist"
                          }`}
                        >
                          {yr}
                        </button>
                      ))}
                      <div className="flex items-center gap-1 ml-auto">
                        <span className="text-[11px] text-muted">Otro:</span>
                        <input
                          type="text"
                          maxLength={4}
                          placeholder="2030"
                          className="w-16 h-8 font-mono text-xs font-bold text-center rounded-md border border-line bg-white"
                          value={modalYearInput}
                          onChange={(e) => {
                            const val = e.target.value.replace(/\D/g, "").slice(0, 4);
                            setModalYearInput(val);
                            const y = Number(val);
                            if (y >= 1990 && y <= 2100) setYear(y as TaxYear);
                          }}
                          onBlur={() => {
                            const y = Number(modalYearInput);
                            if (y >= 1990 && y <= 2100) {
                              setYear(y as TaxYear);
                            } else {
                              setModalYearInput(String(d.year));
                            }
                          }}
                          title="Digita cualquier año libremente"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="font-semibold text-ink flex items-center gap-1.5">
                      <span className="size-4 rounded bg-forest/20 text-forest text-[10px] flex items-center justify-center font-mono">4</span>
                      4. Número de Formulario
                    </label>
                    <input
                      type="text"
                      className="h-8 w-full rounded-md border border-line bg-surface px-2.5 font-mono text-xs font-semibold"
                      placeholder={`210${d.year}000${id.nit ? id.nit.slice(-5) : "41029"}`}
                      value={id.numeroFormulario || ""}
                      onChange={(e) => patch((x) => (x.identity.numeroFormulario = e.target.value.replace(/\D/g, "")))}
                    />
                    <p className="text-[10px] text-muted">Vacío = autogenerado oficial DIAN.</p>
                  </div>
                </div>

                {/* Parámetros UVT de Año Gravable y Presentación */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-line">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-ink">UVT {d.year} (Año Gravable)</span>
                      {overrides[d.year] ? (
                        <span className="text-[9px] font-semibold text-amber-700 bg-amber-100 px-1 rounded">Personalizada</span>
                      ) : (
                        <span className="text-[9px] font-semibold text-emerald-700 bg-emerald-100 px-1 rounded">Oficial</span>
                      )}
                    </div>
                    <div className="relative">
                      <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted">$</span>
                      <input
                        type="text"
                        className="h-8 w-full pl-6 pr-2 rounded-md border border-line bg-surface font-mono text-xs font-bold text-forest-deep"
                        placeholder="Ej: 55.000"
                        value={formatNumber(overrides[d.year] || officialUvt(d.year) || 0)}
                        onChange={(e) => {
                          const n = parseMoney(e.target.value);
                          setUvtOverride(d.year, n > 0 ? n : null);
                        }}
                      />
                    </div>
                    <p className="text-[9.5px] text-muted truncate">
                      {officialUvt(d.year) ? UVT_BY_YEAR[d.year]?.resolucion : "Valor UVT para liquidar topes y rentas"}
                    </p>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-ink">UVT {filingYearOf(d.year)} (Presentación)</span>
                      {overrides[filingYearOf(d.year)] ? (
                        <span className="text-[9px] font-semibold text-amber-700 bg-amber-100 px-1 rounded">Personalizada</span>
                      ) : (
                        <span className="text-[9px] font-semibold text-emerald-700 bg-emerald-100 px-1 rounded">Oficial</span>
                      )}
                    </div>
                    <div className="relative">
                      <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted">$</span>
                      <input
                        type="text"
                        className="h-8 w-full pl-6 pr-2 rounded-md border border-line bg-surface font-mono text-xs font-bold text-forest-deep"
                        placeholder="Ej: 58.000"
                        value={formatNumber(overrides[filingYearOf(d.year)] || officialUvt(filingYearOf(d.year)) || 0)}
                        onChange={(e) => {
                          const n = parseMoney(e.target.value);
                          setUvtOverride(filingYearOf(d.year), n > 0 ? n : null);
                        }}
                      />
                    </div>
                    <p className="text-[9.5px] text-muted truncate">
                      {officialUvt(filingYearOf(d.year)) ? UVT_BY_YEAR[filingYearOf(d.year)]?.resolucion : "Aplica para sanciones mínimas"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Bloque 2: NIT y Nombres */}
              <div className="space-y-3 p-3 bg-white rounded-xl border border-line">
                <h4 className="font-bold text-ink-soft text-[11px] uppercase tracking-wider">Identificación y Nombres (RUT)</h4>
                <div className="grid grid-cols-12 gap-2">
                  <div className="col-span-8 space-y-1">
                    <label className="font-semibold text-ink">5. Cédula / NIT (sin DV)</label>
                    <input
                      type="text"
                      className="h-9 w-full rounded-lg border border-line bg-surface px-2.5 font-mono text-xs font-semibold"
                      value={id.nit || ""}
                      onChange={(e) => patch((x) => (x.identity.nit = e.target.value.replace(/\D/g, "")))}
                      placeholder="Ej: 1045678901"
                    />
                  </div>
                  <div className="col-span-4 space-y-1">
                    <label className="font-semibold text-ink text-center block">6. DV</label>
                    <input
                      type="text"
                      maxLength={1}
                      className="h-9 w-full rounded-lg border border-line bg-surface px-2.5 font-mono text-xs font-bold text-center"
                      value={id.dv || "0"}
                      onChange={(e) => patch((x) => (x.identity.dv = e.target.value.slice(0, 1)))}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="space-y-1">
                    <label className="font-semibold text-ink text-[11px]">7. Primer Apellido</label>
                    <input
                      type="text"
                      className="h-9 w-full rounded-lg border border-line bg-surface px-2 text-xs uppercase"
                      value={id.primerApellido || ""}
                      onChange={(e) => patch((x) => (x.identity.primerApellido = e.target.value.toUpperCase()))}
                      placeholder="PÉREZ"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-ink text-[11px]">8. Segundo Apellido</label>
                    <input
                      type="text"
                      className="h-9 w-full rounded-lg border border-line bg-surface px-2 text-xs uppercase"
                      value={id.segundoApellido || ""}
                      onChange={(e) => patch((x) => (x.identity.segundoApellido = e.target.value.toUpperCase()))}
                      placeholder="GÓMEZ"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-ink text-[11px]">9. Primer Nombre</label>
                    <input
                      type="text"
                      className="h-9 w-full rounded-lg border border-line bg-surface px-2 text-xs uppercase"
                      value={id.primerNombre || ""}
                      onChange={(e) => patch((x) => (x.identity.primerNombre = e.target.value.toUpperCase()))}
                      placeholder="JUAN"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-ink text-[11px]">10. Otros Nombres</label>
                    <input
                      type="text"
                      className="h-9 w-full rounded-lg border border-line bg-surface px-2 text-xs uppercase"
                      value={id.otrosNombres || ""}
                      onChange={(e) => patch((x) => (x.identity.otrosNombres = e.target.value.toUpperCase()))}
                      placeholder="CARLOS"
                    />
                  </div>
                </div>
              </div>

              {/* Bloque 3: Seccional y Actividad CIIU */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-muted-mist/40 rounded-xl border border-line">
                <div className="space-y-1.5 min-w-0 overflow-hidden">
                  <div className="flex items-center justify-between gap-1">
                    <label className="font-semibold text-ink flex items-center gap-1 truncate">
                      <span className="size-4 rounded bg-forest/20 text-forest text-[10px] flex items-center justify-center font-mono shrink-0">12</span>
                      12. Dirección Seccional
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setCatalogModalTab("seccionales");
                        setCatalogModalOpen(true);
                      }}
                      className="text-[10px] font-semibold text-forest hover:text-forest-deep flex items-center gap-1 bg-forest-mist/80 hover:bg-forest-mist px-1.5 py-0.5 rounded transition-colors shrink-0"
                      title="Editar o añadir nuevas direcciones seccionales"
                    >
                      <Settings2 className="size-3" /> Gestionar
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5 min-w-0">
                    <input
                      type="text"
                      maxLength={3}
                      className="w-12 h-8 px-1.5 font-mono text-xs font-bold text-center rounded-lg border border-line bg-white shadow-2xs shrink-0"
                      value={id.dirSeccional || "02"}
                      onChange={(e) => patch((x) => (x.identity.dirSeccional = e.target.value.replace(/\D/g, "").slice(0, 3)))}
                      placeholder="02"
                      title="Digita el código de seccional"
                    />
                    <select
                      className="h-8 flex-1 min-w-0 w-full truncate rounded-lg border border-line bg-surface px-2 text-xs font-medium focus:ring-1 focus:ring-forest"
                      value={id.dirSeccional || "02"}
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

                <div className="space-y-1.5 min-w-0 overflow-hidden">
                  <div className="flex items-center justify-between gap-1">
                    <label className="font-semibold text-ink flex items-center gap-1 truncate">
                      <span className="size-4 rounded bg-forest/20 text-forest text-[10px] flex items-center justify-center font-mono shrink-0">24</span>
                      24. Actividad CIIU
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setCatalogModalTab("ciiu");
                        setCatalogModalOpen(true);
                      }}
                      className="text-[10px] font-semibold text-forest hover:text-forest-deep flex items-center gap-1 bg-forest-mist/80 hover:bg-forest-mist px-1.5 py-0.5 rounded transition-colors shrink-0"
                      title="Editar o añadir nuevas actividades CIIU"
                    >
                      <Settings2 className="size-3" /> Gestionar
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5 min-w-0">
                    <input
                      type="text"
                      maxLength={4}
                      className="w-16 h-8 px-1.5 font-mono text-xs font-bold text-center rounded-lg border border-line bg-white shadow-2xs shrink-0"
                      value={id.actividadCiiu || "0010"}
                      onChange={(e) => patch((x) => (x.identity.actividadCiiu = e.target.value.replace(/\D/g, "").slice(0, 4)))}
                      placeholder="0010"
                      title="Digita cualquier código CIIU de 4 dígitos"
                    />
                    <select
                      className="h-8 flex-1 min-w-0 w-full truncate rounded-lg border border-line bg-surface px-2 text-xs font-medium focus:ring-1 focus:ring-forest"
                      value={id.actividadCiiu || "0010"}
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

              {/* Bloque 4: Corrección y Fracción */}
              <div className="p-3 bg-white rounded-xl border border-line space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-bold text-ink text-xs">25. ¿Esta declaración es una corrección?</span>
                    <p className="text-[10px] text-muted">Habilita casillas 25 y 26 según Art. 588 / 589 E.T.</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      className="sr-only peer"
                      checked={!!id.esCorreccion}
                      onChange={(e) => patch((x) => (x.identity.esCorreccion = e.target.checked))}
                    />
                    <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-forest"></div>
                  </label>
                </div>

                {id.esCorreccion && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-line">
                    <div className="space-y-1">
                      <label className="font-semibold text-ink text-[11px]">25. Código de Corrección</label>
                      <select
                        className="h-9 w-full rounded-lg border border-line bg-surface px-2.5 text-xs"
                        value={id.codCorreccion || "1"}
                        onChange={(e) => patch((x) => (x.identity.codCorreccion = e.target.value))}
                      >
                        <option value="1">1 · Corrección declaración privada (Art. 588)</option>
                        <option value="2">2 · Disminuye impuesto o aumenta saldo (Art. 589)</option>
                        <option value="3">3 · Provocada por acto administrativo DIAN</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="font-semibold text-ink text-[11px]">26. No. Formulario Anterior</label>
                      <input
                        type="text"
                        className="h-9 w-full rounded-lg border border-line bg-surface px-2.5 font-mono text-xs"
                        placeholder={`Ej: 210${d.year - 1}00012345`}
                        value={id.formAnterior || ""}
                        onChange={(e) => patch((x) => (x.identity.formAnterior = e.target.value.replace(/\D/g, "")))}
                      />
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-line">
                  <div>
                    <span className="font-bold text-ink text-xs">27. Fracción de año gravable siguiente</span>
                    <p className="text-[10px] text-muted">Sucesión ilíquida o cancelación de RUT</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      className="sr-only peer"
                      checked={!!id.fraccionAnioSiguiente}
                      onChange={(e) => patch((x) => (x.identity.fraccionAnioSiguiente = e.target.checked))}
                    />
                    <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-forest"></div>
                  </label>
                </div>
              </div>
            </div>

            {/* Footer del modal */}
            <div className="p-4 border-t border-line bg-surface flex items-center justify-between">
              <span className="text-[11px] text-muted">Los cambios se aplican automáticamente en vivo.</span>
              <Button
                variant="default"
                size="sm"
                onClick={() => setIsEditingDeclarante(false)}
                className="bg-forest hover:bg-forest-deep text-white font-semibold"
              >
                <UserCheck className="mr-1.5 size-3.5" />
                Guardar y Cerrar
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Gestor de Catálogos */}
      <CatalogManagerModal
        isOpen={catalogModalOpen}
        onClose={() => setCatalogModalOpen(false)}
        defaultTab={catalogModalTab}
        onSelectSeccional={(code) => patch((x) => (x.identity.dirSeccional = code))}
        onSelectCiiu={(code) => patch((x) => (x.identity.actividadCiiu = code))}
      />

      {/* Modal Inspector de Casilla y Fórmula Oficial DIAN */}
      {selectedCasilla !== null && (
        <CasillaInspectorModal
          casillaNum={selectedCasilla}
          computed={c}
          declaration={d}
          onClose={() => setSelectedCasilla(null)}
          onEditDeclarante={() => {
            setSelectedCasilla(null);
            setIsEditingDeclarante(true);
          }}
        />
      )}
    </div>
  );
}

function CasillaInspectorModal({
  casillaNum,
  computed,
  declaration,
  onClose,
  onEditDeclarante,
}: {
  casillaNum: number;
  computed: any;
  declaration: Declaration;
  onClose: () => void;
  onEditDeclarante: () => void;
}) {
  const patch = useAppStore((s) => s.patch);
  const meta = CASILLAS_OFICIALES_210.find((x) => x.num === casillaNum);
  const formulaInfo = FORMULAS_EXPLICADAS_210[casillaNum];
  const itemized = getCasillaItemizedBreakdown(casillaNum, declaration, computed);
  const instructivoText = INSTRUCTIVO_DIAN_210[casillaNum];
  const rawVal = computed.casillas[casillaNum] ?? 0;
  const uvtValue = computed.uvt > 0 ? (rawVal / computed.uvt).toFixed(1) : "0";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
      <div className="bg-surface w-full max-w-2xl rounded-2xl border border-line shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Cabecera del Inspector */}
        <div className="flex items-center justify-between p-4 border-b border-line bg-forest-mist/30">
          <div className="flex items-center gap-2.5">
            <span className="size-9 rounded-xl bg-forest/15 text-forest flex items-center justify-center font-bold text-sm font-mono shrink-0">
              {casillaNum}
            </span>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-bold text-ink text-base">
                  {meta?.label || `Casilla ${casillaNum}`}
                </h3>
                {formulaInfo ? (
                  <span className="text-[10px] font-semibold text-forest bg-forest/15 px-2 py-0.5 rounded-full flex items-center gap-1 border border-forest/20">
                    <Calculator className="size-2.5" /> Formulada
                  </span>
                ) : itemized ? (
                  <span className="text-[10px] font-semibold text-forest bg-forest/15 px-2 py-0.5 rounded-full flex items-center gap-1 border border-forest/20">
                    <ListChecks className="size-2.5" /> Desglose de Conceptos
                  </span>
                ) : (
                  <span className="text-[10px] font-semibold text-forest bg-forest/15 px-2 py-0.5 rounded-full border border-forest/20">
                    Dato de Entrada
                  </span>
                )}
              </div>
              <p className="text-xs text-muted font-mono">{meta?.legal || "Estatuto Tributario Nacional"}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="size-8 rounded-lg text-muted hover:text-ink hover:bg-muted-mist flex items-center justify-center transition-colors shrink-0"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Contenido scrolleable */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {/* Tarjeta de Valor Liquidado */}
          <div className="p-4 rounded-xl border border-forest/20 bg-forest-mist/40 flex items-center justify-between">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">Valor Liquidado en Formulario</span>
              <p className="text-2xl font-bold font-mono text-forest-deep mt-0.5">
                {casillaNum === 140 ? (computed.casillas[140] ? "SÍ (Marcado X)" : "NO") : formatCOP(rawVal)}
              </p>
            </div>
            {casillaNum !== 140 && (
              <div className="text-right">
                <span className="text-[10px] uppercase tracking-wider text-muted">Equivalente en UVT</span>
                <p className="font-mono text-sm font-bold text-ink-soft">
                  {formatNumber(Number(uvtValue))} UVT
                </p>
                <p className="text-[9px] text-muted">UVT AG: ${formatNumber(computed.uvt)}</p>
              </div>
            )}
          </div>

          {/* Desglose de Fórmula Matemática */}
          {formulaInfo && (
            <div className="p-4 rounded-xl border border-forest/25 bg-forest-mist/35 space-y-3">
              <div className="flex items-center gap-2 text-forest font-bold text-xs uppercase tracking-wide">
                <Calculator className="size-4 text-forest" />
                <span>Fórmula Matemática Explicada</span>
              </div>
              <div className="bg-surface p-3.5 rounded-lg border border-line font-sans text-xs text-ink font-bold leading-relaxed shadow-2xs">
                {formulaInfo.formula}
              </div>

              {/* Cálculo en vivo con valores del usuario */}
              {formulaInfo.casillasInvolucradas && formulaInfo.casillasInvolucradas.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <span className="text-[11px] font-semibold text-ink">Desglose de valores del declarante:</span>
                  <div className="grid gap-2 bg-surface p-3 rounded-lg border border-line text-xs shadow-2xs">
                    {formulaInfo.casillasInvolucradas.map((cn: number) => {
                      const clearLabel = CASILLA_NOMBRES_CLAROS[cn] || CASILLAS_OFICIALES_210.find((x) => x.num === cn)?.label || "Concepto";
                      const cVal = computed.casillas[cn] ?? 0;
                      const opItem = formulaInfo.operadores?.find((o) => o.num === cn);
                      const isNegative = opItem?.op === "-";

                      return (
                        <div key={cn} className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-4 border-b border-line pb-2 last:border-none last:pb-0">
                          <div className="min-w-0 flex-1 flex items-center gap-2">
                            {opItem && (
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 border ${
                                  isNegative
                                    ? "bg-rose-100 text-rose-800 border-rose-300"
                                    : "bg-emerald-100 text-emerald-800 border-emerald-300"
                                }`}
                              >
                                {isNegative ? "(-) Resta" : "(+) Suma"}
                              </span>
                            )}
                            <span className="text-ink text-[11.5px] font-medium leading-snug">
                              <strong className="text-forest font-mono font-bold">Casilla {cn}</strong> · {clearLabel}:
                            </span>
                          </div>
                          <div className="shrink-0 self-end sm:self-auto">
                            <span
                              className={`font-bold font-mono text-xs sm:text-sm px-2.5 py-0.5 rounded border inline-block ${
                                isNegative
                                  ? "bg-rose-50 text-rose-700 border-rose-200"
                                  : "bg-emerald-50/60 text-ink border-emerald-200"
                              }`}
                            >
                              {cn === 138 ? String(cVal) : isNegative ? `- ${formatCOP(cVal)}` : `+ ${formatCOP(cVal)}`}
                            </span>
                          </div>
                        </div>
                      );
                    })}

                    {/* Resumen Total de la Fórmula */}
                    <div className="flex items-center justify-between p-2.5 bg-forest-mist/70 rounded-lg border-2 border-forest text-xs mt-1">
                      <span className="font-bold text-forest-deep text-xs sm:text-sm">
                        (=) Total Liquidado en Casilla {casillaNum}:
                      </span>
                      <span className="font-mono font-black text-forest-deep text-sm sm:text-base bg-white px-3 py-0.5 rounded-md border border-forest shadow-2xs">
                        {formatCOP(rawVal)}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <p className="text-xs text-ink-soft leading-relaxed">
                {formulaInfo.descripcion}
              </p>
            </div>
          )}

          {/* Desglose Interactivo de Conceptos y Soportes Incluidos */}
          {itemized && (
            <div className="p-4 rounded-xl border border-forest/25 bg-forest-mist/35 space-y-3">
              <div className="flex items-center gap-2 text-forest font-bold text-xs uppercase tracking-wide">
                <ListChecks className="size-4 text-forest" />
                <span>{itemized.title}</span>
              </div>
              <p className="text-xs text-ink-soft leading-relaxed font-medium">
                {itemized.description}
              </p>

              {/* Lista Desglosada de Conceptos */}
              <div className="grid gap-2 bg-surface p-3 rounded-lg border border-line text-xs shadow-2xs">
                {itemized.items.map((it, idx) => {
                  const valStr = String(it.value).trim();
                  const isCurrency = valStr.includes("$") || /^\d+$/.test(valStr.replace(/[.,\s]/g, ""));
                  const isNegative =
                    it.sign === "-" ||
                    valStr.startsWith("-") ||
                    it.label.toLowerCase().startsWith("menos") ||
                    it.label.toLowerCase().includes("descuento obligatorio") ||
                    it.label.toLowerCase().includes("retención");
                  const isInfo = it.sign === "info" || it.sign === "none" || (!isCurrency && it.sign !== "+" && it.sign !== "-");

                  let displayValue = valStr;
                  if (isCurrency && !valStr.startsWith("+") && !valStr.startsWith("-")) {
                    if (valStr.startsWith("$")) {
                      const cleanNum = valStr.substring(1).trim();
                      displayValue = isNegative ? `- $ ${cleanNum}` : `+ $ ${cleanNum}`;
                    } else {
                      displayValue = isNegative ? `- ${valStr}` : `+ ${valStr}`;
                    }
                  }

                  return (
                    <div key={idx} className="border-b border-line pb-2.5 last:border-none last:pb-0 space-y-1">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-1.5 sm:gap-3">
                        <div className="flex items-start gap-2 min-w-0 flex-1">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold shrink-0 border mt-0.5 ${
                              isInfo
                                ? "bg-forest-mist text-forest border-forest/25"
                                : isNegative
                                ? "bg-stamp-mist text-stamp border-stamp/30"
                                : "bg-ok-mist text-ok border-ok/30"
                            }`}
                          >
                            {isInfo ? (
                              <>
                                <Info className="size-3" /> Dato
                              </>
                            ) : isNegative ? (
                              "(-) Resta"
                            ) : (
                              "(+) Suma"
                            )}
                          </span>
                          <span className="font-semibold text-ink leading-snug wrap-break-word">{it.label}</span>
                        </div>
                        <span
                          className={`font-bold text-xs sm:text-sm self-start sm:self-auto px-2.5 py-0.5 rounded border max-w-full text-right wrap-break-word ${
                            isInfo
                              ? "bg-sky-50/70 text-ink border-sky-200 font-sans"
                              : isNegative
                              ? "bg-rose-50 text-rose-700 border-rose-200 font-mono shrink-0"
                              : "bg-emerald-50/60 text-ink border-emerald-200 font-mono shrink-0"
                          }`}
                        >
                          {displayValue}
                        </span>
                      </div>
                      {it.source && (
                        <p className="text-[10.5px] text-muted font-mono flex items-center gap-1.5 pl-1">
                          <FolderOpen className="size-3 text-forest shrink-0" />
                          <span className="text-ink-soft font-medium">{it.source}</span>
                        </p>
                      )}
                      {it.legal && (
                        <p className="text-[10px] text-forest font-medium flex items-center gap-1.5 pl-1">
                          <Scale className="size-3 shrink-0" />
                          <span>{it.legal}</span>
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Subtotal del Desglose */}
              {itemized.totalLabel && itemized.totalValue !== undefined && (
                <div className="flex items-center justify-between p-3 bg-forest-mist/70 rounded-lg border-2 border-forest text-xs">
                  <span className="font-bold text-forest-deep text-xs sm:text-sm">
                    {itemized.totalLabel.startsWith("(=)") ? itemized.totalLabel : `(=) ${itemized.totalLabel}`}:
                  </span>
                  <span className="font-mono font-black text-forest-deep text-sm sm:text-base bg-white px-3 py-0.5 rounded-md border border-forest shadow-2xs">
                    {formatCOP(itemized.totalValue)}
                  </span>
                </div>
              )}

              {/* Nota probatoria / Explicativa */}
              {itemized.footnote && (
                <p className="text-[11px] text-ink-soft leading-relaxed bg-bg-raised/70 p-2.5 rounded-lg border border-line flex items-start gap-2">
                  <Lightbulb className="size-3.5 text-gold shrink-0 mt-0.5" />
                  <span>{itemized.footnote}</span>
                </p>
              )}

              {/* Sincronizador interactivo de Procedimiento en Casilla 133 */}
              {casillaNum === 133 && !(declaration.identity.primeraVez || declaration.identity.aniosDeclarando === 1) && (
                <div className="flex flex-wrap items-center justify-between gap-2.5 p-3 rounded-xl border border-forest/30 bg-forest-mist/50">
                  <div>
                    <span className="text-xs font-bold text-forest-deep block">
                      Alternar Procedimiento de Anticipo (Art. 807 E.T.):
                    </span>
                    <span className="text-[11px] text-muted">
                      Seleccione el método más favorable para liquidar en el Formulario 210
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant={!declaration.extra.usarPromedioAnticipo ? "default" : "outline"}
                      onClick={() => patch((draft) => { draft.extra.usarPromedioAnticipo = false; })}
                      className="text-xs h-7"
                    >
                      {!declaration.extra.usarPromedioAnticipo ? "✓ Procedimiento 1" : "Procedimiento 1"}
                    </Button>
                    <Button
                      size="sm"
                      variant={declaration.extra.usarPromedioAnticipo ? "default" : "outline"}
                      onClick={() => patch((draft) => { draft.extra.usarPromedioAnticipo = true; })}
                      className="text-xs h-7"
                    >
                      {declaration.extra.usarPromedioAnticipo ? "✓ Procedimiento 2" : "Procedimiento 2"}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Instructivo Oficial Completo */}
          {instructivoText && (
            <div className="p-4 rounded-xl border border-line bg-muted-mist/30 space-y-2">
              <div className="flex items-center gap-2 text-ink font-bold text-xs">
                <BookOpen className="size-4 text-forest" />
                <span>Instructivo Oficial Formulario 210 DIAN</span>
              </div>
              <p className="text-ink-soft leading-relaxed text-xs">
                {instructivoText}
              </p>
            </div>
          )}

          {/* Sección de Origen */}
          {meta?.section && (
            <div className="flex items-center justify-between p-3 rounded-lg border border-line bg-surface text-muted text-xs">
              <span>Sección en el Formulario:</span>
              <span className="font-semibold text-ink">{meta.section}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-line bg-surface flex items-center justify-between">
          {casillaNum <= 27 ? (
            <Button
              variant="outline"
              size="sm"
              onClick={onEditDeclarante}
              className="text-xs"
            >
              <Pencil className="mr-1.5 size-3.5" />
              Editar en RUT / Cabecera
            </Button>
          ) : (
            <span className="text-[11px] text-muted">Calculado automáticamente según el Estatuto Tributario.</span>
          )}
          <Button
            variant="default"
            size="sm"
            onClick={onClose}
            className="bg-forest hover:bg-forest-deep text-white font-semibold ml-auto"
          >
            Entendido
          </Button>
        </div>
      </div>
    </div>
  );
}
