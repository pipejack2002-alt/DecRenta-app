import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  Users,
  UserPlus,
  Copy,
  Trash2,
  Edit2,
  CheckCircle2,
  Clock,
  AlertCircle,
  Download,
  Upload,
  Plus,
  ArrowRight,
  Sparkles,
  FileSpreadsheet,
  FileText,
  Search,
  Filter,
  Check,
  Calendar,
  Building2,
  Coins,
  ShieldCheck,
  RotateCcw,
  BarChart3,
  Lightbulb,
  Printer,
} from "lucide-react";
import { lazy, Suspense, useState, useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHint, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { useAppStore, getComputedDeclaration, type ClientProfile, type ProfileStatus } from "@/lib/store";
import { formatCOP } from "@/lib/tax/format";
import { downloadFile } from "@/lib/tax/export-dian";
import { getDefaultTaxYear, getSuggestedTaxYears } from "@/lib/tax/dian-registry";
import type { TaxYear } from "@/lib/tax/types";

const InformeClienteModal = lazy(() =>
  import("@/components/tax/informe-cliente-modal").then((m) => ({ default: m.InformeClienteModal })),
);
const ComparativoMultianualModal = lazy(() =>
  import("@/components/tax/comparativo-multianual-modal").then((m) => ({
    default: m.ComparativoMultianualModal,
  })),
);

export const Route = createFileRoute("/clientes")({
  head: () => ({ meta: [{ name: "robots", content: "noindex, nofollow" }] }),
  component: ClientesRoute,
});

function ClientesRoute() {
  const navigate = useNavigate();

  const profiles = useAppStore((s) => s.profiles);
  const activeProfileId = useAppStore((s) => s.activeProfileId);
  const declaration = useAppStore((s) => s.declaration);
  const switchProfile = useAppStore((s) => s.switchProfile);
  const createProfile = useAppStore((s) => s.createProfile);
  const duplicateProfile = useAppStore((s) => s.duplicateProfile);
  const rolloverProfileToNextYear = useAppStore((s) => s.rolloverProfileToNextYear);
  const deleteProfile = useAppStore((s) => s.deleteProfile);
  const updateProfileStatus = useAppStore((s) => s.updateProfileStatus);
  const updateProfileInfo = useAppStore((s) => s.updateProfileInfo);
  const exportAllProfilesJson = useAppStore((s) => s.exportAllProfilesJson);
  const importProfilesJson = useAppStore((s) => s.importProfilesJson);
  const reset = useAppStore((s) => s.reset);

  // Estados locales
  const [search, setSearch] = useState("");
  const [filterYear, setFilterYear] = useState<string>("todos");
  const [filterStatus, setFilterStatus] = useState<string>("todos");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showComparativoModal, setShowComparativoModal] = useState(false);
  const [selectedForInforme, setSelectedForInforme] = useState<{ profile: ClientProfile; computed: any; decl: any } | null>(null);
  const [editingProfile, setEditingProfile] = useState<ClientProfile | null>(null);
  const [deletingProfile, setDeletingProfile] = useState<ClientProfile | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const defaultYear = getDefaultTaxYear();
  const suggestedYears = useMemo(() => {
    const base = new Set(getSuggestedTaxYears(declaration.year));
    for (const p of profiles) {
      if (p.year) base.add(p.year);
    }
    return Array.from(base).sort((a, b) => b - a);
  }, [profiles, declaration.year]);

  // Formulario Crear
  const [newName, setNewName] = useState("");
  const [newNit, setNewNit] = useState("");
  const [newYearStr, setNewYearStr] = useState<string>(String(defaultYear));

  // Formulario Editar
  const [editName, setEditName] = useState("");
  const [editNit, setEditNit] = useState("");
  const [editYearStr, setEditYearStr] = useState<string>(String(defaultYear));
  const [editStatus, setEditStatus] = useState<ProfileStatus>("borrador");

  // Lista de perfiles enriquecidos con su liquidación computada
  const enrichedProfiles = useMemo(() => {
    return profiles.map((p) => {
      const decl = p.id === activeProfileId ? declaration : p.declaration;
      const c = getComputedDeclaration(decl);
      return {
        ...p,
        declaration: decl,
        computed: c,
      };
    });
  }, [profiles, activeProfileId, declaration]);

  // Filtros de búsqueda
  const filteredProfiles = useMemo(() => {
    return enrichedProfiles.filter((p) => {
      const term = search.toLowerCase().trim();
      const matchesSearch =
        !term ||
        p.name.toLowerCase().includes(term) ||
        p.nit.toLowerCase().includes(term) ||
        (p.declaration.identity.dirSeccional || "").toLowerCase().includes(term);

      const matchesYear = filterYear === "todos" || String(p.year) === filterYear;
      const matchesStatus = filterStatus === "todos" || p.status === filterStatus;

      return matchesSearch && matchesYear && matchesStatus;
    });
  }, [enrichedProfiles, search, filterYear, filterStatus]);

  // Métricas globales
  const stats = useMemo(() => {
    let totalPagar = 0;
    let totalFavor = 0;
    let listos = 0;
    let borradores = 0;

    for (const p of enrichedProfiles) {
      if (p.computed.saldoPagar > 0) totalPagar += p.computed.saldoPagar;
      if (p.computed.saldoFavor > 0) totalFavor += p.computed.saldoFavor;
      if (p.status === "listo" || p.status === "presentado") listos++;
      else borradores++;
    }

    return {
      total: enrichedProfiles.length,
      totalPagar,
      totalFavor,
      listos,
      borradores,
    };
  }, [enrichedProfiles]);

  // Handlers
  function handleCreate() {
    if (!newName.trim()) return;
    const yearNum = Number(newYearStr) || defaultYear;
    const id = createProfile(newName.trim(), newNit.trim(), yearNum as TaxYear);
    setNewName("");
    setNewNit("");
    setNewYearStr(String(defaultYear));
    setShowCreateModal(false);
    switchProfile(id);
    navigate({ to: "/declaracion" });
  }

  function handleStartEdit(p: ClientProfile) {
    setEditingProfile(p);
    setEditName(p.name);
    setEditNit(p.nit === "Sin NIT" ? "" : p.nit);
    setEditYearStr(String(p.year || defaultYear));
    setEditStatus(p.status || "borrador");
  }

  function handleSaveEdit() {
    if (!editingProfile || !editName.trim()) return;
    const yearNum = Number(editYearStr) || defaultYear;
    updateProfileInfo(editingProfile.id, editName.trim(), editNit.trim(), yearNum as TaxYear);
    updateProfileStatus(editingProfile.id, editStatus);
    setEditingProfile(null);
  }

  function handleConfirmDelete() {
    if (!deletingProfile) return;
    deleteProfile(deletingProfile.id);
    setDeletingProfile(null);
  }

  function handleDuplicate(p: ClientProfile) {
    const newId = duplicateProfile(p.id);
    switchProfile(newId);
  }

  function handleRollover(p: ClientProfile) {
    const nextYr = ((p.year || defaultYear) + 1) as TaxYear;
    const newId = rolloverProfileToNextYear(p.id, nextYr);
    switchProfile(newId);
    navigate({ to: "/declaracion" });
  }

  function handleExportAll() {
    const json = exportAllProfilesJson();
    downloadFile(`declarapro-respaldo-declaraciones-${new Date().toISOString().slice(0, 10)}.json`, json, "application/json");
  }

  function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    const reader = new FileReader();
    reader.onload = (evt) => {
      const content = evt.target?.result as string;
      const res = importProfilesJson(content);
      if (!res.ok) {
        setImportError(res.error);
      } else {
        alert(`¡Se importaron con éxito ${res.count} declaración(es) a su gestor!`);
      }
    };
    reader.readAsText(file);
  }

  return (
    <div className="space-y-8 animate-in fade-in pb-12">
      <PageHeader
        eyebrow="Portafolio Multianual · Expedientes Locales"
        badge={`${stats.total} expediente(s)`}
        title="Gestor de Declaraciones y Clientes"
        description="Administra múltiples contribuyentes y años gravables (2023–2099), traspasa datos al año siguiente con Rollover y exporta copias de seguridad JSON."
        actions={
          <>
            <Button size="sm" onClick={() => setShowCreateModal(true)}>
              <UserPlus className="size-4" />
              Nueva Declaración
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowComparativoModal(true)}
              title="Comparar evolución multianual entre años gravables del contribuyente"
            >
              <BarChart3 className="size-3.5 text-forest" />
              Comparativo
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportAll}
              title="Descargar copia de seguridad JSON con todos los clientes y declaraciones"
            >
              <Download className="size-3.5 text-forest" />
              Respaldo JSON
            </Button>
            <label
              htmlFor="import-profiles-input"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-ink cursor-pointer hover:bg-forest-mist hover:text-forest transition-colors"
              title="Restaurar o importar clientes desde archivo JSON"
            >
              <Upload className="size-3.5 text-forest" />
              Importar
              <input
                id="import-profiles-input"
                type="file"
                accept=".json"
                className="hidden"
                onChange={handleImportFile}
              />
            </label>
          </>
        }
      />

      {/* Banner de Seguridad y Persistencia Multi-Año */}
      <div className="rounded-2xl border border-forest/20 bg-forest-mist/50 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-forest text-primary-fg shadow-xs shrink-0">
              <ShieldCheck className="size-5" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-ink flex flex-wrap items-center gap-2">
                Base de Datos Local Permanente (IndexedDB)
                <Badge tone="ok">Doble Respaldo Activo</Badge>
              </h2>
              <p className="text-xs text-muted mt-0.5 leading-relaxed">
                Tus expedientes quedan guardados de forma privada en tu navegador. Usa{" "}
                <strong className="text-ink">Pasar al Año Siguiente (Rollover)</strong> para arrastrar automáticamente patrimonios, anticipos y saldos a favor a 2027, 2030 o cualquier año futuro.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleExportAll}
              title="Descargar archivo .JSON para respaldar en Google Drive, USB o tu computador"
            >
              <Download className="size-3.5 text-forest" />
              Descargar Respaldo Total
            </Button>
          </div>
        </div>
      </div>

      {importError && (
        <div className="rounded-xl border border-stamp/30 bg-stamp-mist p-4 text-xs text-stamp flex items-start gap-2">
          <AlertCircle className="size-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Error al importar respaldo JSON</p>
            <p className="mt-0.5">{importError}</p>
          </div>
        </div>
      )}

      {/* Métricas / Resumen Ejecutivo del Portafolio */}
      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="border-line bg-surface p-4 space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
            <Users className="size-3.5 text-forest" />
            Total Declaraciones
          </span>
          <p className="text-2xl font-bold font-display text-ink">{stats.total}</p>
          <span className="text-[11px] text-muted block">Expedientes en memoria local</span>
        </Card>

        <Card className="border-line bg-surface p-4 space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-ok flex items-center gap-1.5">
            <CheckCircle2 className="size-3.5 text-ok" />
            Listas / Presentadas
          </span>
          <p className="text-2xl font-bold font-display text-ok">{stats.listos}</p>
          <span className="text-[11px] text-muted block">Listas para firma o radicadas</span>
        </Card>

        <Card className="border-line bg-surface p-4 space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-warn flex items-center gap-1.5">
            <Clock className="size-3.5 text-warn" />
            En Proceso / Borrador
          </span>
          <p className="text-2xl font-bold font-display text-warn">{stats.borradores}</p>
          <span className="text-[11px] text-muted block">En captura de datos o depuración</span>
        </Card>

        <Card className="border-line bg-surface p-4 space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-forest flex items-center gap-1.5">
            <Coins className="size-3.5 text-forest" />
            Saldo a Pagar Consolidado
          </span>
          <p className="text-2xl font-bold font-mono text-forest-deep">{formatCOP(stats.totalPagar)}</p>
          <span className="text-[11px] text-muted block">Saldo a favor: {formatCOP(stats.totalFavor)}</span>
        </Card>
      </div>

      {/* Barra de Filtros y Búsqueda */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between bg-surface border border-line rounded-2xl p-3.5 sm:p-4 shadow-xs">
        <div className="relative flex-1 md:max-w-md">
          <Search className="absolute left-3 top-2.5 size-4 text-muted" />
          <Input
            type="text"
            placeholder="Buscar por nombre, NIT, cédula o seccional..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 text-xs h-9 bg-bg/50"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2.5 top-2.5 text-muted hover:text-ink text-xs"
            >
              ✕
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-semibold text-muted">Año:</span>
            <select
              value={filterYear}
              onChange={(e) => setFilterYear(e.target.value)}
              className="h-9 rounded-xl border border-line bg-bg px-2.5 text-xs text-ink focus:outline-none focus:ring-1 focus:ring-forest"
            >
              <option value="todos">Todos los Años</option>
              {suggestedYears.map((yr) => (
                <option key={yr} value={String(yr)}>
                  AG {yr}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-semibold text-muted">Estado:</span>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="h-9 rounded-xl border border-line bg-bg px-2.5 text-xs text-ink focus:outline-none focus:ring-1 focus:ring-forest"
            >
              <option value="todos">Todos los Estados</option>
              <option value="borrador">Borrador</option>
              <option value="revision">En Revisión</option>
              <option value="listo">Lista para Presentar</option>
              <option value="presentado">Presentada DIAN</option>
            </select>
          </div>
        </div>
      </div>

      {/* Listado de Tarjetas de Declaraciones (Diseño estructurado 100 % responsivo) */}
      <div className="space-y-4">
        {filteredProfiles.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-line bg-surface/50 p-10 text-center space-y-3">
            <Users className="size-10 text-muted mx-auto" />
            <h3 className="text-sm font-bold text-ink">No se encontraron declaraciones</h3>
            <p className="text-xs text-muted max-w-sm mx-auto">
              {search || filterYear !== "todos" || filterStatus !== "todos"
                ? "No hay declaraciones que coincidan con los filtros aplicados. Intenta restablecer la búsqueda."
                : "Aún no tienes clientes registrados. Crea una nueva declaración para comenzar."}
            </p>
            <Button
              size="sm"
              onClick={() => setShowCreateModal(true)}
              className="bg-forest text-primary-fg hover:bg-forest-deep text-xs font-semibold"
            >
              <Plus className="mr-1 size-3.5" />
              Crear Primera Declaración
            </Button>
          </div>
        ) : (
          filteredProfiles.map((p) => {
            const isActive = p.id === activeProfileId;
            const iden = p.declaration.identity;
            const fullName =
              [iden.primerNombre, iden.otrosNombres, iden.primerApellido, iden.segundoApellido]
                .filter(Boolean)
                .join(" ") || p.name;

            const c = p.computed;
            const initials = fullName
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((w) => w[0]?.toUpperCase() ?? "")
              .join("") || "CL";

            return (
              <div
                key={p.id}
                className={`group relative rounded-2xl border transition-all duration-200 bg-surface p-4 sm:p-5 shadow-xs hover:shadow-md space-y-4 ${
                  isActive
                    ? "border-forest ring-1 ring-forest/30 bg-forest-mist/20"
                    : "border-line hover:border-forest/45"
                }`}
              >
                {/* Nivel 1: Identidad completa + Insignias en una sola línea + Selector de estado */}
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div
                      className={`flex size-10 shrink-0 items-center justify-center rounded-xl font-display text-xs font-extrabold ${
                        isActive
                          ? "bg-forest text-primary-fg shadow-xs"
                          : "bg-bg-raised text-forest border border-line"
                      }`}
                    >
                      {initials}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {isActive && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-forest px-2.5 py-0.5 text-[10.5px] font-bold tracking-wide text-primary-fg whitespace-nowrap shrink-0">
                            <Check className="size-3 shrink-0" />
                            Activa en pantalla
                          </span>
                        )}

                        <Badge tone={p.year === defaultYear ? "forest" : "neutral"} className="font-mono text-[11px] whitespace-nowrap shrink-0">
                          AG {p.year}
                        </Badge>

                        <Badge tone="neutral" className="text-[10.5px] whitespace-nowrap shrink-0">
                          {c.regime.shortLabel}
                        </Badge>

                        <span className="text-[11px] text-muted whitespace-nowrap">
                          Modificado:{" "}
                          {new Date(p.updatedAt).toLocaleDateString("es-CO", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>

                      <h3 className="text-base sm:text-lg font-bold font-display text-ink leading-snug break-words group-hover:text-forest transition-colors">
                        {fullName}
                      </h3>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                        <span className="font-mono font-semibold text-ink-soft">
                          NIT: {p.nit || iden.nit || "Sin NIT"}
                          {iden.dv ? `-${iden.dv}` : ""}
                        </span>
                        {iden.dirSeccional && (
                          <span className="inline-flex items-center gap-1">
                            <span className="text-line-strong">·</span> Seccional {iden.dirSeccional}
                          </span>
                        )}
                        {iden.actividadCiiu && (
                          <span className="inline-flex items-center gap-1">
                            <span className="text-line-strong">·</span> CIIU {iden.actividadCiiu}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <span className="text-line-strong">·</span> Docs: {p.docs.length}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Dropdown de Estado */}
                  <div className="shrink-0 sm:pt-0.5">
                    <select
                      aria-label={`Estado de declaración de ${fullName}`}
                      value={p.status || "borrador"}
                      onChange={(e) => updateProfileStatus(p.id, e.target.value as ProfileStatus)}
                      className={`h-8 w-full sm:w-auto text-xs font-semibold px-3 rounded-lg border cursor-pointer focus:outline-none focus:ring-1 focus:ring-forest ${
                        p.status === "presentado"
                          ? "bg-forest-mist text-forest border-forest/30"
                          : p.status === "listo"
                            ? "bg-ok-mist text-ok border-ok/30"
                            : p.status === "revision"
                              ? "bg-warn-mist text-warn border-warn/30"
                              : "bg-bg-raised text-ink-soft border-line"
                      }`}
                    >
                      <option value="borrador">Borrador</option>
                      <option value="revision">En Revisión</option>
                      <option value="listo">Lista para Presentar</option>
                      <option value="presentado">Presentada DIAN</option>
                    </select>
                  </div>
                </div>

                {/* Nivel 2: Franja Financiera Limpia y Uniforme */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 rounded-xl border border-line/80 bg-bg-raised/60 px-3.5 py-2.5">
                  <div className="flex sm:flex-col items-baseline sm:items-start justify-between gap-1">
                    <span className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">
                      Patrimonio Bruto
                    </span>
                    <span className="font-mono text-sm font-bold tabular-nums text-ink">
                      {formatCOP(c.casillas[29] || 0)}
                    </span>
                  </div>

                  <div className="flex sm:flex-col items-baseline sm:items-start justify-between gap-1 sm:border-l sm:border-line sm:pl-3.5">
                    <span className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">
                      Deudas / Pasivos
                    </span>
                    <span className="font-mono text-sm font-bold tabular-nums text-stamp">
                      {formatCOP(c.casillas[30] || 0)}
                    </span>
                  </div>

                  <div className="flex sm:flex-col items-baseline sm:items-start justify-between gap-1 sm:border-l sm:border-line sm:pl-3.5">
                    <span className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">
                      {c.saldoPagar > 0
                        ? "Saldo a Pagar"
                        : c.saldoFavor > 0
                          ? "Saldo a Favor"
                          : "Total a Pagar"}
                    </span>
                    <span
                      className={`font-mono text-sm font-bold tabular-nums ${
                        c.saldoPagar > 0
                          ? "text-stamp"
                          : c.saldoFavor > 0
                            ? "text-ok"
                            : "text-forest-deep"
                      }`}
                    >
                      {formatCOP(c.saldoPagar || c.saldoFavor || 0)}
                    </span>
                  </div>
                </div>

                {/* Nivel 3: Barra de Acciones (sin comprimir ni cortar botones) */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-line/70">
                  <div className="flex flex-wrap items-center gap-2">
                    {!isActive ? (
                      <Button
                        size="sm"
                        onClick={() => {
                          switchProfile(p.id);
                          navigate({ to: "/formulario" });
                        }}
                        className="h-8 bg-forest text-primary-fg hover:bg-forest-deep text-xs font-semibold gap-1.5"
                        title="Abrir y cargar esta declaración en el espacio de trabajo"
                      >
                        <ArrowRight className="size-3.5" />
                        Abrir Declaración
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => navigate({ to: "/formulario" })}
                        className="h-8 text-xs font-semibold gap-1.5 text-forest-deep bg-forest-mist border border-forest/25 hover:bg-forest-mist/80 shadow-none"
                        title="Ir a ver el Formulario 210 de este cliente"
                      >
                        <FileText className="size-3.5 text-forest" />
                        Ver Formulario 210
                      </Button>
                    )}

                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs font-semibold border-forest/35 text-forest bg-forest-mist/40 hover:bg-forest-mist hover:text-forest-deep gap-1.5"
                      onClick={() => handleRollover(p)}
                      title={`Crear declaración AG ${p.year + 1} traspasando automáticamente anticipos, saldos a favor y patrimonio líquido`}
                    >
                      <Calendar className="size-3.5 text-forest" />
                      <span>Pasar a AG {p.year + 1}</span>
                    </Button>
                  </div>

                  <div className="flex items-center gap-1 ml-auto">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 text-muted hover:text-forest"
                      onClick={() =>
                        setSelectedForInforme({
                          profile: p,
                          computed: p.computed,
                          decl: p.declaration,
                        })
                      }
                      title="Generar e imprimir informe ejecutivo para este cliente"
                    >
                      <FileText className="size-3.5" />
                    </Button>

                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 text-muted hover:text-forest"
                      onClick={() => handleDuplicate(p)}
                      title="Duplicar o crear nuevo año gravable para este cliente"
                    >
                      <Copy className="size-3.5" />
                    </Button>

                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 text-muted hover:text-ink"
                      onClick={() => handleStartEdit(p)}
                      title="Editar nombre, NIT o año gravable"
                    >
                      <Edit2 className="size-3.5" />
                    </Button>

                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 text-muted hover:text-stamp hover:bg-stamp-mist"
                      onClick={() => setDeletingProfile(p)}
                      title="Eliminar declaración"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* =========================================================================
          MODAL: CREAR NUEVA DECLARACIÓN / CLIENTE
          ========================================================================= */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-2xl border border-line bg-surface p-6 shadow-2xl animate-in zoom-in-95 space-y-5">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div className="flex items-center gap-2">
                <span className="flex size-8 items-center justify-center rounded-lg bg-forest-mist text-forest">
                  <UserPlus className="size-4" />
                </span>
                <h3 className="text-base font-bold text-ink">Nueva Declaración / Cliente</h3>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="rounded-lg p-1 text-muted hover:bg-forest-mist hover:text-ink cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="space-y-1.5">
                <Label htmlFor="new-name" className="text-xs font-semibold text-ink">
                  Nombres y Apellidos del Contribuyente *
                </Label>
                <Input
                  id="new-name"
                  type="text"
                  placeholder="Ej: MARÍA FERNANDA PÉREZ GÓMEZ"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="h-10 text-xs bg-bg"
                  autoFocus
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="new-nit" className="text-xs font-semibold text-ink">
                    NIT / Cédula (Sin DV)
                  </Label>
                  <Input
                    id="new-nit"
                    type="text"
                    placeholder="Ej: 1044608716"
                    value={newNit}
                    onChange={(e) => setNewNit(e.target.value)}
                    className="h-10 font-mono text-xs bg-bg"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="new-year" className="text-xs font-semibold text-ink">
                    Año Gravable
                  </Label>
                  <div className="flex items-center gap-1.5">
                    <select
                      id="new-year"
                      value={suggestedYears.map(String).includes(newYearStr) ? newYearStr : "custom"}
                      onChange={(e) => {
                        if (e.target.value !== "custom") setNewYearStr(e.target.value);
                      }}
                      className="flex-1 h-10 rounded-lg border border-line bg-bg px-2.5 text-xs text-ink focus:outline-none focus:ring-1 focus:ring-emerald-700 font-semibold cursor-pointer shadow-2xs"
                    >
                      {suggestedYears.map((yr) => (
                        <option key={yr} value={String(yr)}>
                          {yr} (Declara en {yr + 1})
                        </option>
                      ))}
                      {!suggestedYears.map(String).includes(newYearStr) && newYearStr && (
                        <option value="custom">AG {newYearStr}</option>
                      )}
                    </select>
                    <Input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      placeholder={String(defaultYear)}
                      value={newYearStr}
                      onChange={(e) => setNewYearStr(e.target.value.replace(/\D/g, "").slice(0, 4))}
                      className="w-18 h-10 text-xs font-mono font-bold text-center border-line bg-bg"
                      title="Escribe cualquier año gravable (ej. 2030, 2040)"
                    />
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-muted leading-relaxed flex items-start gap-2">
                <Lightbulb className="size-3.5 text-gold shrink-0 mt-0.5" />
                <span>
                  Se creará una declaración limpia en ceros para este cliente, manteniendo guardadas tus declaraciones anteriores.
                </span>
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-line pt-4">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowCreateModal(false)}
                className="text-xs"
              >
                Cancelar
              </Button>
              <Button
                size="sm"
                onClick={handleCreate}
                disabled={!newName.trim()}
                className="bg-forest text-primary-fg hover:bg-forest-deep text-xs font-bold shadow-xs"
              >
                Crear y Abrir Declaración
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL: EDITAR DATOS DEL CLIENTE / DECLARACIÓN
          ========================================================================= */}
      {editingProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-2xl animate-in zoom-in-95 space-y-5">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div className="flex items-center gap-2">
                <span className="flex size-8 items-center justify-center rounded-lg bg-forest-mist text-forest">
                  <Edit2 className="size-4" />
                </span>
                <h3 className="text-base font-bold text-ink">Editar Datos del Expediente</h3>
              </div>
              <button
                onClick={() => setEditingProfile(null)}
                className="rounded-lg p-1 text-muted hover:bg-forest-mist hover:text-ink"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="space-y-1.5">
                <Label htmlFor="edit-name" className="text-xs font-semibold text-ink">
                  Nombres y Apellidos
                </Label>
                <Input
                  id="edit-name"
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="edit-nit" className="text-xs font-semibold text-ink">
                    NIT / Cédula
                  </Label>
                  <Input
                    id="edit-nit"
                    type="text"
                    value={editNit}
                    onChange={(e) => setEditNit(e.target.value)}
                    className="font-mono text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="edit-year" className="text-xs font-semibold text-ink">
                    Año Gravable
                  </Label>
                  <div className="flex items-center gap-1.5">
                    <select
                      id="edit-year"
                      value={suggestedYears.map(String).includes(editYearStr) ? editYearStr : "custom"}
                      onChange={(e) => {
                        if (e.target.value !== "custom") setEditYearStr(e.target.value);
                      }}
                      className="flex-1 h-9 rounded-lg border border-line bg-bg px-2 text-xs text-ink focus:outline-none focus:ring-1 focus:ring-forest font-semibold cursor-pointer"
                    >
                      {suggestedYears.map((yr) => (
                        <option key={yr} value={String(yr)}>
                          AG {yr} (Declara en {yr + 1})
                        </option>
                      ))}
                      {!suggestedYears.map(String).includes(editYearStr) && editYearStr && (
                        <option value="custom">AG {editYearStr}</option>
                      )}
                    </select>
                    <Input
                      type="text"
                      maxLength={4}
                      placeholder={String(defaultYear)}
                      value={editYearStr}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, "").slice(0, 4);
                        setEditYearStr(val);
                      }}
                      className="w-18 h-9 text-xs font-mono font-bold text-center border-line bg-bg"
                      title="Digita cualquier año gravable libremente"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-status" className="text-xs font-semibold text-ink">
                  Estado de la Declaración
                </Label>
                <select
                  id="edit-status"
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as ProfileStatus)}
                  className="w-full h-9 rounded-lg border border-line bg-bg px-3 text-xs text-ink focus:outline-none focus:ring-1 focus:ring-forest"
                >
                  <option value="borrador">Borrador (En captura)</option>
                  <option value="revision">En Revisión / Auditoría</option>
                  <option value="listo">Lista para Presentar en DIAN</option>
                  <option value="presentado">Presentada / Radicada DIAN</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-line pt-4">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEditingProfile(null)}
                className="text-xs"
              >
                Cancelar
              </Button>
              <Button
                size="sm"
                onClick={handleSaveEdit}
                disabled={!editName.trim()}
                className="bg-forest text-primary-fg hover:bg-forest-deep text-xs font-semibold"
              >
                Guardar Cambios
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL: CONFIRMAR ELIMINACIÓN
          ========================================================================= */}
      {deletingProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl border border-stamp/35 bg-surface p-6 shadow-2xl animate-in zoom-in-95 space-y-4">
            <div className="flex items-center gap-3 text-stamp">
              <span className="flex size-10 items-center justify-center rounded-full bg-stamp-mist">
                <Trash2 className="size-5" />
              </span>
              <div>
                <h3 className="text-base font-bold text-ink">¿Eliminar declaración?</h3>
                <p className="text-xs text-muted">Esta acción no se puede deshacer.</p>
              </div>
            </div>

            <p className="text-xs text-ink-soft leading-relaxed">
              Está a punto de eliminar definitivamente el expediente y los cálculos de:{" "}
              <strong className="text-ink font-bold block mt-1">
                {deletingProfile.name} (AG {deletingProfile.year})
              </strong>
            </p>

            <div className="flex items-center justify-end gap-2 border-t border-line pt-4">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDeletingProfile(null)}
                className="text-xs"
              >
                Cancelar
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={handleConfirmDelete}
                className="text-xs font-semibold"
              >
                Sí, Eliminar
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modales bajo demanda */}
      <Suspense fallback={null}>
        {selectedForInforme ? (
          <InformeClienteModal
            isOpen={!!selectedForInforme}
            onClose={() => setSelectedForInforme(null)}
            computed={selectedForInforme.computed}
            declaration={selectedForInforme.decl}
          />
        ) : null}

        {showComparativoModal ? (
          <ComparativoMultianualModal
            isOpen={showComparativoModal}
            onClose={() => setShowComparativoModal(false)}
          />
        ) : null}
      </Suspense>
    </div>
  );
}
