import { Link, useRouterState } from "@tanstack/react-router";
import {
  BookOpen,
  Calculator,
  CalendarDays,
  CheckCircle2,
  ClipboardPen,
  FileCheck2,
  FolderOpen,
  Gauge,
  GripVertical,
  Layers,
  LayoutDashboard,
  Lock,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
  Sun,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  lazy,
  Suspense,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { NAV } from "@/lib/catalogs";
import { useAppStore, useComputed } from "@/lib/store";
import { useAppTheme } from "@/lib/theme";
import { formatCOP } from "@/lib/tax/format";
import { dianRoundThousands } from "@/lib/tax/uvt";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/ui/logo";
import { ClientSwitcher } from "@/components/layout/client-switcher";

const GeminiAsistenteModal = lazy(() =>
  import("@/components/layout/gemini-asistente-modal").then((m) => ({
    default: m.GeminiAsistenteModal,
  })),
);

const SIDEBAR_STORAGE_KEY = "declarapro_sidebar_width";
const DEFAULT_SIDEBAR_WIDTH = 256;
const MIN_SIDEBAR_WIDTH = 200;
const MAX_SIDEBAR_WIDTH = 380;
const COLLAPSE_THRESHOLD = 148;

const NAV_ICONS: Record<string, LucideIcon> = {
  "/": LayoutDashboard,
  "/clientes": Users,
  "/topes": Gauge,
  "/documentos": FolderOpen,
  "/declaracion": ClipboardPen,
  "/cedulas": Layers,
  "/liquidacion": Calculator,
  "/formulario": FileCheck2,
  "/calendario": CalendarDays,
  "/biblioteca": BookOpen,
  "/asistente": Sparkles,
};

const NAV_GROUPS: { title: string; paths: string[] }[] = [
  { title: "Resumen y Portafolio", paths: ["/", "/clientes"] },
  {
    title: "Ruta Guiada 210",
    paths: ["/topes", "/documentos", "/declaracion", "/cedulas", "/liquidacion", "/formulario"],
  },
  { title: "Normativa e Inteligencia", paths: ["/calendario", "/biblioteca", "/asistente"] },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const computed = useComputed();
  const declaration = useAppStore((s) => s.declaration);
  const docs = useAppStore((s) => s.docs);
  const profiles = useAppStore((s) => s.profiles);
  const activeProfileId = useAppStore((s) => s.activeProfileId);
  const flushBackup = useAppStore((s) => s.flushBackup);
  const activeProfile = profiles.find((p) => p.id === activeProfileId);
  const { theme, toggleTheme } = useAppTheme();

  const [open, setOpen] = useState(false);
  const [asistenteOpen, setAsistenteOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState<number>(DEFAULT_SIDEBAR_WIDTH);
  const [isDraggingSidebar, setIsDraggingSidebar] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  const dragStartRef = useRef<{ x: number; startWidth: number } | null>(null);

  // Restaurar ancho guardado del menú lateral en el navegador
  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem(SIDEBAR_STORAGE_KEY));
      if (Number.isFinite(saved) && saved >= MIN_SIDEBAR_WIDTH && saved <= MAX_SIDEBAR_WIDTH) {
        setSidebarWidth(saved);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const persistSidebarWidth = useCallback((w: number) => {
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, String(Math.round(w)));
    } catch {
      // ignore
    }
  }, []);

  const handleSidebarPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      const currentWidth = sidebarCollapsed ? 64 : sidebarWidth;
      dragStartRef.current = { x: e.clientX, startWidth: currentWidth };
      setIsDraggingSidebar(true);
      document.body.classList.add("is-resizing-panel");
    },
    [sidebarCollapsed, sidebarWidth],
  );

  const handleSidebarPointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const drag = dragStartRef.current;
      if (!drag) return;
      const next = drag.startWidth + (e.clientX - drag.x);
      if (next < COLLAPSE_THRESHOLD) {
        setSidebarCollapsed(true);
      } else {
        setSidebarCollapsed(false);
        const clamped = Math.max(MIN_SIDEBAR_WIDTH, Math.min(MAX_SIDEBAR_WIDTH, Math.round(next)));
        setSidebarWidth(clamped);
      }
    },
    [],
  );

  const handleSidebarPointerUp = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (!dragStartRef.current) return;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      dragStartRef.current = null;
      setIsDraggingSidebar(false);
      document.body.classList.remove("is-resizing-panel");
      if (!sidebarCollapsed) {
        persistSidebarWidth(sidebarWidth);
      }
    },
    [persistSidebarWidth, sidebarCollapsed, sidebarWidth],
  );

  // Cálculo de progreso en los 6 pasos del expediente activo
  const stepStatus = useMemo(() => {
    const C = computed.casillas;
    const hasTopes =
      declaration.topes.ingresosBrutos > 0 ||
      declaration.topes.patrimonioBruto > 0 ||
      declaration.topes.consignaciones > 0 ||
      (C[29] ?? 0) > 0;
    const hasDocs = docs.length > 0;
    const hasIdentityAndData =
      Boolean(declaration.identity.nit) ||
      (C[29] ?? 0) > 0 ||
      (C[32] ?? 0) > 0 ||
      (C[43] ?? 0) > 0 ||
      (C[58] ?? 0) > 0 ||
      (C[74] ?? 0) > 0;
    const hasCedulas = (C[91] ?? 0) > 0 || (C[99] ?? 0) > 0 || (C[112] ?? 0) > 0;
    const hasLiquidacion =
      computed.impuestoNeto > 0 ||
      computed.saldoPagar > 0 ||
      computed.saldoFavor > 0 ||
      (C[132] ?? 0) > 0;
    const readyForm = hasIdentityAndData && Boolean(declaration.identity.nit);

    const map: Record<string, boolean> = {
      "/topes": hasTopes,
      "/documentos": hasDocs,
      "/declaracion": hasIdentityAndData,
      "/cedulas": hasCedulas,
      "/liquidacion": hasLiquidacion,
      "/formulario": readyForm,
    };
    const completed = Object.values(map).filter(Boolean).length;
    return { map, completed, total: 6, pct: Math.round((completed / 6) * 100) };
  }, [computed, declaration, docs.length]);

  // Atajos de teclado globales (Ctrl+K: Asistente IA, Ctrl+S: Respaldo IndexedDB, Ctrl+B: Colapsar Menú)
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setAsistenteOpen((prev) => !prev);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void flushBackup().then((ok) => {
          setSaveToast(
            ok
              ? "Respaldo sincronizado en IndexedDB y almacenamiento local (Ctrl + S)"
              : "Declaración guardada en almacenamiento local (Ctrl + S)",
          );
          setTimeout(() => setSaveToast(null), 2400);
        });
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        setSidebarCollapsed((prev) => !prev);
      } else if (e.key === "Escape" && open) {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [flushBackup, open]);

  const balanceLabel =
    computed.saldoPagar > 0
      ? "Saldo a pagar"
      : computed.saldoFavor > 0
        ? "Saldo a favor"
        : "Impuesto a cargo";
  const balanceShortLabel =
    computed.saldoPagar > 0
      ? "A pagar"
      : computed.saldoFavor > 0
        ? "A favor"
        : "Impuesto";
  const balanceValue = dianRoundThousands(
    computed.saldoPagar || computed.saldoFavor || computed.impuestoCargo,
  );
  const balanceToneClass =
    computed.saldoPagar > 0
      ? "text-stamp"
      : computed.saldoFavor > 0
        ? "text-ok"
        : "text-ink";
  const balanceDotClass =
    computed.saldoPagar > 0
      ? "bg-stamp"
      : computed.saldoFavor > 0
        ? "bg-ok"
        : "bg-forest";

  const navByPath = useMemo(() => new Map<string, (typeof NAV)[number]>(NAV.map((item) => [item.to, item])), []);

  return (
    <div className="min-h-screen bg-bg text-ink transition-colors duration-200 flex flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-forest focus:px-4 py-2 text-primary-fg font-semibold"
      >
        Saltar al contenido principal
      </a>

      {/* Barra Superior Ejecutiva (Uniforme h-9 en todos los controles · 100 % responsiva) */}
      <header
        className="sticky top-0 z-40 border-b border-line surface-glass print:hidden no-print"
        data-print-hide
      >
        <div className="mx-auto flex w-full max-w-[1920px] items-center justify-between gap-2 sm:gap-3 px-3 sm:px-5 h-14 sm:h-15">
          {/* Izquierda: Marca + Toggle Sidebar + Cliente Activo + Vigencia */}
          <div className="flex items-center gap-2 min-w-0">
            <Link
              to="/"
              className="flex shrink-0 items-center gap-2 hover:opacity-95 transition-opacity"
            >
              <Logo size="sm" hideTextOnMobile />
            </Link>

            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              className="hidden lg:flex items-center justify-center size-9 rounded-xl border border-line bg-surface hover:bg-forest-mist hover:border-forest/35 hover:text-forest text-muted transition-colors shrink-0"
              aria-label={sidebarCollapsed ? "Expandir menú lateral" : "Colapsar menú lateral"}
              title={
                sidebarCollapsed
                  ? "Expandir menú lateral (Ctrl + B)"
                  : "Colapsar menú lateral (Ctrl + B)"
              }
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="size-4" />
              ) : (
                <PanelLeftClose className="size-4" />
              )}
            </button>

            <span className="hidden sm:block h-5 w-px bg-line shrink-0" aria-hidden="true" />

            <ClientSwitcher />

            <Link
              to="/topes"
              title={`Año gravable ${declaration.year} (presentación ${computed.filingYear}) · ${computed.regime.label}. Clic para cambiar año, UVT o régimen.`}
              className="hidden lg:inline-flex h-9 items-center gap-1.5 rounded-xl border border-forest/25 bg-forest-mist/80 px-2.5 font-mono text-[11px] font-bold text-forest hover:bg-forest-mist hover:border-forest/45 transition-colors shrink-0 whitespace-nowrap"
            >
              <span>AG {declaration.year}</span>
              <span className="hidden xl:inline text-forest/50">·</span>
              <span className="hidden xl:inline font-sans text-[11px] font-semibold">
                {computed.regime.shortLabel}
              </span>
            </Link>
          </div>

          {/* Derecha: Indicador Financiero en Línea + Especialista IA + Tema + Menú */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Indicador Financiero en Vivo (una sola línea equilibrada h-9) */}
            <Link
              to="/liquidacion"
              className="hidden md:inline-flex h-9 items-center gap-2 rounded-xl border border-line bg-surface px-3 hover:border-forest/40 hover:bg-bg-raised/60 transition-colors whitespace-nowrap"
              title={`${balanceLabel}: ${formatCOP(balanceValue)} · Clic para ver liquidación privada`}
            >
              <span className={cn("size-2 rounded-full shrink-0", balanceDotClass)} />
              <span className="text-[11px] font-semibold text-muted">
                <span className="xl:hidden">{balanceShortLabel}</span>
                <span className="hidden xl:inline">{balanceLabel}</span>
              </span>
              <span className="h-3.5 w-px bg-line" aria-hidden="true" />
              <span
                className={cn(
                  "font-mono text-[13px] font-bold tabular-nums",
                  balanceToneClass,
                )}
              >
                {formatCOP(balanceValue)}
              </span>
            </Link>

            {/* Botón Especialista IA (sin símbolo Mac ilegible en Windows) */}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setAsistenteOpen(true)}
              className="hidden sm:inline-flex h-9 gap-1.5 rounded-xl border-forest/35 bg-forest-mist text-forest hover:bg-forest hover:text-primary-fg hover:border-forest px-3 font-semibold shadow-2xs whitespace-nowrap"
              title="Abrir Especialista Tributario IA (Atajo: Ctrl + K)"
            >
              <Sparkles className="size-3.5 shrink-0" />
              <span>Especialista IA</span>
            </Button>

            {/* Selector Modo Claro / Oscuro */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
              title={theme === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
              className={cn(
                "flex size-9 items-center justify-center rounded-xl border border-line bg-surface transition-colors shrink-0",
                theme === "dark"
                  ? "text-gold hover:bg-gold-mist hover:border-gold/40"
                  : "text-ink-soft hover:bg-forest-mist hover:text-forest hover:border-forest/35",
              )}
            >
              {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </button>

            {/* Menú Móvil / Tablet */}
            <div className="lg:hidden">
              <Button
                variant="ghost"
                size="icon"
                className="size-9 rounded-xl border border-line bg-surface text-ink hover:bg-forest-mist hover:text-forest"
                onClick={() => setOpen((v) => !v)}
                aria-label={open ? "Cerrar menú" : "Abrir menú"}
                aria-expanded={open}
              >
                {open ? <X className="size-4.5" /> : <Menu className="size-4.5" />}
              </Button>
            </div>
          </div>
        </div>
      </header>

      <Suspense fallback={null}>
        {asistenteOpen ? (
          <GeminiAsistenteModal isOpen={asistenteOpen} onClose={() => setAsistenteOpen(false)} />
        ) : null}
      </Suspense>

      {/* Workspace Fluido con Menú Lateral Redimensionable por Arrastre */}
      <div className="mx-auto flex w-full max-w-[1920px] flex-1 px-3 sm:px-5 lg:px-6 py-4 sm:py-6 print:m-0 print:p-0 print:block print:max-w-none">
        {/* Sidebar Agrupado + Redimensionable */}
        <aside
          data-print-hide
          aria-label="Navegación principal"
          style={
            !open
              ? {
                  width: sidebarCollapsed ? 60 : sidebarWidth,
                }
              : undefined
          }
          className={cn(
            "z-30 flex-col print:hidden no-print",
            !isDraggingSidebar && "transition-[width] duration-150 ease-out",
            open
              ? "fixed inset-0 flex bg-bg p-5 pt-20 pb-24 overflow-y-auto"
              : "hidden lg:sticky lg:top-20 lg:self-start lg:flex lg:shrink-0 lg:bg-transparent lg:pr-2 lg:max-h-[calc(100vh-5.5rem)] lg:overflow-y-auto scrollbar-subtle",
          )}
        >
          {/* Tarjeta de Avance del Expediente + Resumen rápido en drawer móvil */}
          {open && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface p-3 lg:hidden">
              <div className="flex items-center gap-2">
                <span className={cn("size-2 rounded-full", balanceDotClass)} />
                <span className="text-xs font-semibold text-muted">{balanceLabel}:</span>
                <span className={cn("font-mono text-xs font-bold tabular-nums", balanceToneClass)}>
                  {formatCOP(balanceValue)}
                </span>
              </div>
              <span className="rounded-lg border border-forest/25 bg-forest-mist px-2 py-0.5 font-mono text-[11px] font-bold text-forest">
                AG {declaration.year} · {computed.regime.shortLabel}
              </span>
            </div>
          )}

          {!sidebarCollapsed && (
            <div className="mb-4 rounded-xl border border-line bg-surface p-3.5 shadow-(--shadow-raise)">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-ink">Avance AG {declaration.year}</span>
                <span className="font-mono font-bold text-forest">
                  {stepStatus.completed}/{stepStatus.total} pasos
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-bg-raised">
                <div
                  className="h-full rounded-full bg-forest transition-[width] duration-300"
                  style={{ width: `${Math.max(stepStatus.pct, 8)}%` }}
                />
              </div>
              <p className="mt-2 text-[11px] text-muted leading-snug">
                {stepStatus.completed === 0
                  ? "Empieza verificando topes o subiendo tu Exógena DIAN."
                  : stepStatus.completed < 6
                    ? "Sigue los pasos numerados en orden para dejar tu 210 listo."
                    : "Expediente completo y listo para revisión y descarga 210."}
              </p>
            </div>
          )}

          <nav className="flex flex-col gap-4">
            {NAV_GROUPS.map((group) => (
              <div key={group.title} className="space-y-1">
                {!sidebarCollapsed && (
                  <p className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-[0.15em] text-faint">
                    {group.title}
                  </p>
                )}
                <div className="flex flex-col gap-1">
                  {group.paths.map((path) => {
                    const item = navByPath.get(path);
                    if (!item) return null;
                    const active = item.to === "/" ? pathname === "/" : pathname.startsWith(item.to);
                    const Icon = NAV_ICONS[item.to] ?? BookOpen;
                    const isDone = Boolean(stepStatus.map[item.to]);

                    return (
                      <Link
                        key={item.to}
                        to={item.to}
                        onClick={() => setOpen(false)}
                        aria-current={active ? "page" : undefined}
                        title={sidebarCollapsed ? `${item.label} — ${item.hint}` : undefined}
                        className={cn(
                          "group rounded-lg transition-all duration-150 flex items-center gap-2.5",
                          sidebarCollapsed ? "p-2 justify-center" : "px-2.5 py-2",
                          active
                            ? "bg-forest text-primary-fg shadow-xs"
                            : "text-ink-soft hover:bg-surface hover:text-ink hover:shadow-(--shadow-raise)",
                        )}
                      >
                        <span
                          className={cn(
                            "flex size-7 shrink-0 items-center justify-center rounded-md transition-colors",
                            active
                              ? "bg-primary-fg/15 text-primary-fg"
                              : "bg-bg-raised text-forest group-hover:bg-forest-mist",
                          )}
                        >
                          <Icon className="size-4" strokeWidth={1.9} />
                        </span>
                        {!sidebarCollapsed ? (
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center justify-between gap-1.5">
                              <span className="block truncate text-[13px] font-semibold leading-tight">
                                {item.label}
                              </span>
                              {isDone ? (
                                <span
                                  className={cn(
                                    "size-2 shrink-0 rounded-full",
                                    active ? "bg-emerald-300" : "bg-ok",
                                  )}
                                  title="Paso con información registrada"
                                />
                              ) : null}
                            </span>
                            <span
                              className={cn(
                                "mt-0.5 block truncate text-[11px]",
                                active ? "text-primary-fg/80" : "text-faint",
                              )}
                            >
                              {item.hint}
                            </span>
                          </span>
                        ) : null}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          {!sidebarCollapsed ? (
            <p
              className="mt-6 rounded-lg border border-line/70 bg-bg-raised/70 p-3 text-[11px] leading-relaxed text-muted print:hidden no-print"
              data-print-hide
            >
              Orientación tributaria basada en el Estatuto Tributario y fuentes DIAN. No sustituye el SI de Diligenciamiento oficial.
            </p>
          ) : null}
        </aside>

        {/* Tirador Interactivo de Arrastre para Redimensionar el Menú Lateral */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Arrastrar para cambiar el ancho del menú lateral"
          aria-valuenow={sidebarCollapsed ? 60 : sidebarWidth}
          aria-valuemin={MIN_SIDEBAR_WIDTH}
          aria-valuemax={MAX_SIDEBAR_WIDTH}
          tabIndex={0}
          data-print-hide
          data-testid="sidebar-resize-handle"
          onPointerDown={handleSidebarPointerDown}
          onPointerMove={handleSidebarPointerMove}
          onPointerUp={handleSidebarPointerUp}
          onPointerCancel={handleSidebarPointerUp}
          onDoubleClick={() => {
            setSidebarCollapsed(false);
            setSidebarWidth(DEFAULT_SIDEBAR_WIDTH);
            persistSidebarWidth(DEFAULT_SIDEBAR_WIDTH);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") {
              e.preventDefault();
              setSidebarCollapsed(false);
              const next = Math.min(MAX_SIDEBAR_WIDTH, sidebarWidth + 16);
              setSidebarWidth(next);
              persistSidebarWidth(next);
            } else if (e.key === "ArrowLeft") {
              e.preventDefault();
              const next = Math.max(MIN_SIDEBAR_WIDTH, sidebarWidth - 16);
              setSidebarWidth(next);
              persistSidebarWidth(next);
            } else if (e.key === "Home") {
              e.preventDefault();
              setSidebarCollapsed(false);
              setSidebarWidth(DEFAULT_SIDEBAR_WIDTH);
              persistSidebarWidth(DEFAULT_SIDEBAR_WIDTH);
            }
          }}
          title="Arrastra para ajustar el ancho del menú lateral · Doble clic para restablecer"
          className={cn(
            "hidden lg:flex relative z-20 w-4 mx-1 shrink-0 cursor-col-resize items-start justify-center group select-none print:hidden no-print focus:outline-none",
          )}
        >
          <div
            className={cn(
              "sticky top-20 h-[calc(100vh-7rem)] w-[2px] rounded-full transition-colors duration-150",
              isDraggingSidebar
                ? "bg-forest"
                : "bg-line/70 group-hover:bg-forest/65 group-focus-visible:bg-forest",
            )}
          />
          <div
            className={cn(
              "sticky top-1/2 -translate-y-1/2 -ml-[11px] flex h-8 w-5 items-center justify-center rounded-md border transition-all duration-150",
              isDraggingSidebar
                ? "border-forest bg-forest text-primary-fg opacity-100 shadow-sm"
                : "border-line bg-surface text-muted opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 shadow-xs",
            )}
          >
            <GripVertical className="size-3.5" />
          </div>
        </div>

        {/* Contenido Principal Fluido */}
        <main
          id="main-content"
          tabIndex={-1}
          className="min-w-0 flex-1 pb-24 lg:pb-14 outline-none print:p-0 print:m-0 print:w-full print:max-w-none animate-page-enter"
        >
          {activeProfile?.status === "presentado" ? (
            <div className="mb-5 rounded-xl border border-forest/25 bg-forest-mist/70 px-4 py-3 text-xs text-ink flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex size-7 items-center justify-center rounded-lg bg-forest text-primary-fg shrink-0">
                  <Lock className="size-3.5" />
                </span>
                <span>
                  <strong>Declaración Radicada Oficialmente en la DIAN</strong> · Este expediente figura como presentado.
                </span>
              </div>
              <Link
                to="/clientes"
                className="inline-flex items-center gap-1.5 rounded-lg border border-forest/25 bg-surface px-2.5 py-1 text-xs font-semibold text-forest hover:bg-forest hover:text-primary-fg transition-colors shrink-0"
              >
                <Users className="size-3.5" />
                <span>Gestionar en Portafolio</span>
              </Link>
            </div>
          ) : null}
          {children}
        </main>
      </div>

      {/* Barra Rápida Inferior para Móvil y Tablet vertical (oculta en móvil horizontal de poca altura) */}
      <nav
        aria-label="Accesos rápidos móviles"
        data-print-hide
        className="lg:hidden [@media(max-height:460px)]:hidden fixed bottom-0 inset-x-0 z-30 border-t border-line surface-glass px-2 py-1.5 print:hidden no-print"
      >
        <div className="grid grid-cols-5 gap-1 max-w-xl mx-auto">
          {[
            { to: "/", label: "Inicio", icon: LayoutDashboard },
            { to: "/declaracion", label: "210", icon: ClipboardPen },
            { to: "/liquidacion", label: "Cálculo", icon: Calculator },
            { to: "/calendario", label: "Plazos", icon: CalendarDays },
          ].map((tab) => {
            const active = tab.to === "/" ? pathname === "/" : pathname.startsWith(tab.to);
            const Icon = tab.icon;
            return (
              <Link
                key={tab.to}
                to={tab.to}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 [@media(max-height:500px)]:py-1 text-[10px] font-semibold transition-colors",
                  active ? "bg-forest-mist text-forest" : "text-muted hover:text-ink",
                )}
              >
                <Icon className="size-4" />
                <span>{tab.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setAsistenteOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 [@media(max-height:500px)]:py-1 text-[10px] font-semibold text-forest hover:bg-forest-mist transition-colors"
          >
            <Sparkles className="size-4" />
            <span>IA</span>
          </button>
        </div>
      </nav>

      {saveToast ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl bg-forest px-4 py-3 text-xs font-semibold text-primary-fg shadow-(--shadow-emerald) animate-in fade-in slide-in-from-bottom-2"
        >
          <CheckCircle2 className="size-4 text-emerald-300 shrink-0" />
          <span>{saveToast}</span>
        </div>
      ) : null}
    </div>
  );
}
