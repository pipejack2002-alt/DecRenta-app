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
import { lazy, Suspense, type ReactNode, useEffect, useMemo, useState } from "react";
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
  const [saveToast, setSaveToast] = useState<string | null>(null);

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
  const balanceValue = dianRoundThousands(
    computed.saldoPagar || computed.saldoFavor || computed.impuestoCargo,
  );
  const balanceToneClass =
    computed.saldoPagar > 0
      ? "text-stamp"
      : computed.saldoFavor > 0
        ? "text-ok"
        : "text-ink";

  const navByPath = useMemo(() => new Map<string, (typeof NAV)[number]>(NAV.map((item) => [item.to, item])), []);

  return (
    <div className="min-h-screen bg-bg text-ink transition-colors duration-200">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-forest focus:px-4 py-2 text-primary-fg font-semibold"
      >
        Saltar al contenido principal
      </a>

      {/* Barra Superior Moderna (Frosted Glass) */}
      <header
        className="sticky top-0 z-40 border-b border-line surface-glass print:hidden no-print"
        data-print-hide
      >
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-2 sm:gap-3 px-3 sm:px-5 h-16">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Link
              to="/"
              className="flex shrink-0 items-center gap-2 hover:opacity-95 transition-opacity"
            >
              <Logo size="md" hideTextOnMobile />
            </Link>
            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              className="hidden lg:flex items-center justify-center size-9 rounded-xl border border-line bg-surface hover:bg-forest-mist hover:text-forest text-muted transition-colors"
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
            <ClientSwitcher />
            <Link
              to="/topes"
              title={`Año gravable activo ${declaration.year} (presentación ${computed.filingYear}). Clic para cambiar año o UVT.`}
              className="hidden xl:inline-flex items-center gap-1.5 rounded-xl border border-forest/20 bg-forest-mist/70 px-2.5 py-1.5 font-mono text-[11px] font-bold text-forest hover:bg-forest-mist transition-colors shrink-0"
            >
              <span>AG {declaration.year}</span>
              <span className="text-forest/45">→</span>
              <span>{computed.filingYear}</span>
            </Link>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* Indicador Financiero en Vivo */}
            <Link
              to="/liquidacion"
              className="hidden md:flex flex-col items-end rounded-xl border border-line bg-surface px-3 py-1.5 hover:border-forest/35 transition-colors"
              title="Ver detalle de liquidación privada"
            >
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted leading-none">
                {balanceLabel}
              </span>
              <span
                className={cn(
                  "mt-0.5 font-mono text-sm font-bold tabular-nums leading-none",
                  balanceToneClass,
                )}
              >
                {formatCOP(balanceValue)}
              </span>
            </Link>

            {/* Botón Especialista IA */}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setAsistenteOpen(true)}
              className="hidden sm:inline-flex h-9 gap-1.5 border-forest/30 bg-forest-mist/60 text-forest hover:bg-forest hover:text-primary-fg px-3"
              title="Abrir Especialista Tributario IA (Ctrl + K)"
            >
              <Sparkles className="size-3.5" />
              <span className="font-semibold">Especialista IA</span>
              <kbd className="hidden xl:inline-flex items-center rounded border border-current/25 px-1 font-mono text-[10px] opacity-75">
                ⌘K
              </kbd>
            </Button>

            {/* Selector Modo Claro / Oscuro */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
              title={theme === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
              className="flex size-9 items-center justify-center rounded-xl border border-line bg-surface text-muted hover:bg-forest-mist hover:text-forest transition-colors"
            >
              {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </button>

            {/* Menú Móvil */}
            <div className="lg:hidden">
              <Button
                variant="ghost"
                size="icon"
                className="size-9 rounded-xl border border-line bg-surface"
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

      <div
        className={cn(
          "mx-auto flex gap-6 px-3 sm:px-5 py-5 sm:py-6 print:m-0 print:p-0 print:block print:max-w-none transition-all duration-200",
          pathname.startsWith("/declaracion")
            ? "max-w-[98vw] 2xl:max-w-[1800px]"
            : "max-w-[1440px]",
        )}
      >
        {/* Sidebar Agrupado */}
        <aside
          data-print-hide
          aria-label="Navegación principal"
          className={cn(
            "z-30 flex-col print:hidden no-print transition-all duration-200",
            open
              ? "fixed inset-0 flex bg-bg p-5 pt-20 pb-24 overflow-y-auto"
              : sidebarCollapsed
                ? "hidden lg:sticky lg:top-22 lg:self-start lg:flex lg:w-15 lg:shrink-0 lg:bg-transparent lg:p-0"
                : "hidden lg:sticky lg:top-22 lg:self-start lg:flex lg:w-64 lg:shrink-0 lg:bg-transparent lg:p-0 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto",
          )}
        >
          {/* Tarjeta de Avance del Expediente */}
          {!sidebarCollapsed && (
            <div className="mb-4 rounded-2xl border border-line bg-surface p-3.5 shadow-(--shadow-raise)">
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
                  <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-faint">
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
                          "group rounded-xl transition-all duration-150 flex items-center gap-2.5",
                          sidebarCollapsed
                            ? "p-2.5 justify-center"
                            : "px-3 py-2",
                          active
                            ? "bg-forest text-primary-fg shadow-xs"
                            : "text-ink-soft hover:bg-surface hover:text-ink hover:shadow-(--shadow-raise)",
                        )}
                      >
                        <span
                          className={cn(
                            "flex size-7 shrink-0 items-center justify-center rounded-lg transition-colors",
                            active
                              ? "bg-white/15 text-primary-fg"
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
              className="mt-6 rounded-xl border border-line/70 bg-bg-raised/70 p-3 text-[11px] leading-relaxed text-muted print:hidden no-print"
              data-print-hide
            >
              Orientación tributaria basada en el Estatuto Tributario y fuentes DIAN. No sustituye el SI de Diligenciamiento oficial.
            </p>
          ) : null}
        </aside>

        {/* Contenido Principal */}
        <main
          id="main-content"
          tabIndex={-1}
          className="min-w-0 flex-1 pb-24 lg:pb-16 outline-none print:p-0 print:m-0 print:w-full print:max-w-none animate-page-enter"
        >
          {activeProfile?.status === "presentado" ? (
            <div className="mb-5 rounded-2xl border border-forest/25 bg-forest-mist/70 px-4 py-3 text-xs text-ink flex flex-wrap items-center justify-between gap-3">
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
                className="text-forest font-bold underline-offset-2 hover:underline text-xs shrink-0"
              >
                Gestionar en Portafolio →
              </Link>
            </div>
          ) : null}
          {children}
        </main>
      </div>

      {/* Barra Rápida Inferior para Móvil */}
      <nav
        aria-label="Accesos rápidos móviles"
        data-print-hide
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-line surface-glass px-2 py-1.5 print:hidden no-print"
      >
        <div className="grid grid-cols-5 gap-1">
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
                  "flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-semibold transition-colors",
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
            className="flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-semibold text-forest hover:bg-forest-mist transition-colors"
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
          className="fixed bottom-20 lg:bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-2xl bg-forest px-4 py-3 text-xs font-semibold text-primary-fg shadow-(--shadow-emerald) animate-in fade-in slide-in-from-bottom-2"
        >
          <CheckCircle2 className="size-4 text-emerald-300 shrink-0" />
          <span>{saveToast}</span>
        </div>
      ) : null}
    </div>
  );
}
