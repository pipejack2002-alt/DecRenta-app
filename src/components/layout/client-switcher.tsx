import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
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
  RotateCcw,
  Check,
  ChevronDown,
  Info,
  X,
  Calendar,
} from "lucide-react";
import { useAppStore, type ProfileStatus, type ClientProfile } from "@/lib/store";
import type { TaxYear } from "@/lib/tax/types";
import { getDefaultTaxYear, getSuggestedTaxYears } from "@/lib/tax/dian-registry";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { downloadFile } from "@/lib/tax/export-dian";
import { cn } from "@/lib/utils";

export function ClientSwitcher() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const profiles = useAppStore((s) => s.profiles);
  const activeProfileId = useAppStore((s) => s.activeProfileId);
  const declaration = useAppStore((s) => s.declaration);
  const reset = useAppStore((s) => s.reset);
  const switchProfile = useAppStore((s) => s.switchProfile);
  const createProfile = useAppStore((s) => s.createProfile);
  const duplicateProfile = useAppStore((s) => s.duplicateProfile);
  const rolloverProfileToNextYear = useAppStore((s) => s.rolloverProfileToNextYear);
  const deleteProfile = useAppStore((s) => s.deleteProfile);
  const updateProfileStatus = useAppStore((s) => s.updateProfileStatus);
  const updateProfileInfo = useAppStore((s) => s.updateProfileInfo);
  const exportAllProfilesJson = useAppStore((s) => s.exportAllProfilesJson);
  const importProfilesJson = useAppStore((s) => s.importProfilesJson);

  const [modalOpen, setModalOpen] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingProfile, setEditingProfile] = useState<ClientProfile | null>(null);

  const defaultYear = getDefaultTaxYear();
  const suggestedYears = Array.from(
    new Set([...getSuggestedTaxYears(declaration.year), ...profiles.map((p) => p.year).filter(Boolean)]),
  ).sort((a, b) => b - a);

  // Formulario Crear
  const [newClientName, setNewClientName] = useState("");
  const [newClientNit, setNewClientNit] = useState("");
  const [newClientYearStr, setNewClientYearStr] = useState(String(defaultYear));

  // Formulario Editar
  const [editName, setEditName] = useState("");
  const [editNit, setEditNit] = useState("");
  const [editYearStr, setEditYearStr] = useState(String(defaultYear));

  const [search, setSearch] = useState("");
  const [importError, setImportError] = useState<string | null>(null);

  // Nombre y NIT del perfil activo
  const currentName =
    [declaration.identity.primerNombre, declaration.identity.primerApellido].filter(Boolean).join(" ") ||
    "Cliente Principal";
  const currentNit = declaration.identity.nit || "Sin NIT";

  const activeProfile = profiles.find((p) => p.id === activeProfileId) || {
    id: activeProfileId || "default",
    name: currentName,
    nit: currentNit,
    year: declaration.year,
    status: "borrador" as ProfileStatus,
  };

  const filtered = profiles.filter((p) => {
    const term = search.toLowerCase().trim();
    if (!term) return true;
    return p.name.toLowerCase().includes(term) || p.nit.toLowerCase().includes(term);
  });

  function handleCreate() {
    if (!newClientName.trim()) return;
    const yearNum = Number(newClientYearStr) || defaultYear;
    const id = createProfile(newClientName.trim(), newClientNit.trim(), yearNum as TaxYear);
    setNewClientName("");
    setNewClientNit("");
    setNewClientYearStr(String(defaultYear));
    setShowCreateForm(false);
    switchProfile(id);
  }

  function handleStartEdit(p: ClientProfile) {
    setEditingProfile(p);
    setEditName(p.name);
    setEditNit(p.nit === "Sin NIT" ? "" : p.nit);
    setEditYearStr(String(p.year || defaultYear));
  }

  function handleSaveEdit() {
    if (!editingProfile || !editName.trim()) return;
    const yearNum = Number(editYearStr) || defaultYear;
    updateProfileInfo(editingProfile.id, editName.trim(), editNit.trim(), yearNum as TaxYear);
    setEditingProfile(null);
  }

  function handleDelete(p: ClientProfile) {
    if (confirm(`¿Está seguro de eliminar definitivamente la declaración de "${p.name}"?`)) {
      deleteProfile(p.id);
    }
  }

  function handleExportAll() {
    const json = exportAllProfilesJson();
    downloadFile(`declarapro-clientes-respaldo-${new Date().toISOString().slice(0, 10)}.json`, json, "application/json");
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
        alert(`¡Se importaron con éxito ${res.count} cliente(s) a su gestor!`);
        setModalOpen(false);
      }
    };
    reader.readAsText(file);
  }

  return (
    <>
      {/* Botón en el Navbar (altura uniforme h-9 alineada con toda la barra superior) */}
      <button
        type="button"
        onClick={() => setModalOpen(true)}
        className="flex h-9 items-center gap-2 rounded-xl border border-line bg-surface px-2.5 sm:px-3 text-left text-xs transition-all hover:border-forest/45 hover:bg-bg-raised/60 focus:outline-none min-w-[130px] max-w-[185px] sm:max-w-[225px] md:max-w-[260px]"
        title="Cambiar, editar o crear clientes y declaraciones (Gestor Multi-Cliente)"
      >
        <Users className="size-3.5 text-forest shrink-0" />
        <div className="min-w-0 flex-1 leading-none">
          <span className="block font-semibold text-[12px] text-ink truncate">
            {activeProfile.name || currentName}
          </span>
          <span className="mt-0.5 block font-mono text-[10px] text-muted truncate">
            {activeProfile.nit && activeProfile.nit !== "Sin NIT"
              ? `NIT ${activeProfile.nit}`
              : "Sin NIT"}
          </span>
        </div>
        <StatusPill status={activeProfile.status} className="hidden 2xl:inline-flex shrink-0" />
        <ChevronDown className="size-3.5 text-muted shrink-0" />
      </button>

      {/* Modal Principal Teletransportado al Body vía Portal */}
      {mounted && modalOpen &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 sm:p-6 backdrop-blur-sm animate-in fade-in overflow-y-auto">
            <div className="relative my-auto flex w-full max-w-3xl max-h-[90vh] flex-col rounded-2xl border border-line bg-surface shadow-2xl overflow-hidden">
              {/* Encabezado del Modal */}
              <div className="flex items-center justify-between border-b border-line bg-bg/60 px-6 py-4">
                <div className="flex items-center gap-3">
                  <div className="flex size-10 items-center justify-center rounded-xl bg-forest text-primary-fg shadow-sm">
                    <Users className="size-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-bold text-ink leading-tight">
                      Gestor de Clientes y Declaraciones
                    </h3>
                    <p className="text-xs text-muted">
                      Cree, edite, duplique o elimine declaraciones de renta independientes
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    onClick={() => setShowCreateForm((v) => !v)}
                    className="gap-1.5 bg-forest text-primary-fg hover:bg-forest-deep text-xs font-semibold shadow-sm"
                  >
                    <UserPlus className="size-3.5" />
                    <span>{showCreateForm ? "Ocultar Formulario" : "+ Nuevo Cliente"}</span>
                  </Button>
                  <button
                    onClick={() => setModalOpen(false)}
                    className="rounded-lg p-1.5 text-muted hover:bg-forest-mist hover:text-forest transition-colors"
                  >
                    <X className="size-5" />
                  </button>
                </div>
              </div>

              {/* Contenido Scrolleable */}
              <div className="flex-1 overflow-y-auto p-6 space-y-5">
                {/* Formulario de Creación de Nuevo Cliente */}
                {showCreateForm && (
                  <div className="rounded-xl border-2 border-forest/40 bg-forest-mist/30 p-4 space-y-3.5 animate-in slide-in-from-top-2">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-forest flex items-center gap-1.5">
                        <UserPlus className="size-4" /> Crear Nueva Declaración / Cliente
                      </h4>
                      <span className="text-[11px] text-muted">Se abrirá un borrador en blanco independiente</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-2">
                        <Label className="text-xs font-medium">Nombre Completo del Declarante *</Label>
                        <Input
                          placeholder="Ej: Laura Victoria Morales"
                          value={newClientName}
                          onChange={(e) => setNewClientName(e.target.value)}
                          className="mt-1 text-xs bg-surface"
                          autoFocus
                        />
                      </div>
                      <div>
                        <Label className="text-xs font-medium">Cédula / NIT (sin DV)</Label>
                        <Input
                          placeholder="Ej: 1020304050"
                          value={newClientNit}
                          onChange={(e) => setNewClientNit(e.target.value)}
                          className="mt-1 text-xs bg-surface"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-forest/20">
                      <div className="flex items-center gap-2">
                        <Label className="text-xs font-semibold text-forest">Año Gravable:</Label>
                        <select
                          value={suggestedYears.map(String).includes(newClientYearStr) ? newClientYearStr : "custom"}
                          onChange={(e) => {
                            if (e.target.value !== "custom") setNewClientYearStr(e.target.value);
                          }}
                          className="h-8 rounded-lg border border-line bg-surface px-2.5 text-xs font-semibold text-ink shadow-xs cursor-pointer focus:outline-none focus:ring-1 focus:ring-emerald-700"
                        >
                          {suggestedYears.map((yr) => (
                            <option key={yr} value={String(yr)}>
                              {yr} (Declara en {yr + 1})
                            </option>
                          ))}
                          {!suggestedYears.map(String).includes(newClientYearStr) && newClientYearStr && (
                            <option value="custom">AG {newClientYearStr}</option>
                          )}
                        </select>
                        <Input
                          type="text"
                          inputMode="numeric"
                          maxLength={4}
                          placeholder={String(defaultYear)}
                          value={newClientYearStr}
                          onChange={(e) => setNewClientYearStr(e.target.value.replace(/\D/g, "").slice(0, 4))}
                          className="w-18 h-8 text-xs font-mono font-bold text-center border-line bg-surface"
                          title="Escribe cualquier año gravable (ej. 2030, 2040)"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <Button size="sm" variant="ghost" onClick={() => setShowCreateForm(false)} className="text-xs">
                          Cancelar
                        </Button>
                        <Button
                          size="sm"
                          onClick={handleCreate}
                          disabled={!newClientName.trim()}
                          className="gap-1.5 bg-forest text-primary-fg font-semibold shadow-sm"
                        >
                          <Plus className="size-3.5" /> Crear y Activar Cliente
                        </Button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Barra de Búsqueda y Conteo */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">
                    Declaraciones Guardadas ({profiles.length || 1})
                  </h4>
                  <div className="relative max-w-xs w-full">
                    <Input
                      placeholder="Buscar por nombre o NIT..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="text-xs h-8 bg-surface"
                    />
                  </div>
                </div>

                {/* Lista de Clientes */}
                <div className="space-y-2.5">
                  {filtered.length === 0 ? (
                    <div className="rounded-xl border border-line bg-bg/30 p-8 text-center text-xs text-muted">
                      No se encontraron clientes con el criterio "{search}".
                    </div>
                  ) : (
                    filtered.map((p) => {
                      const isActive = p.id === activeProfileId;
                      return (
                        <div
                          key={p.id}
                          className={`group relative flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 rounded-xl border p-4 transition-all ${
                            isActive
                              ? "border-forest bg-forest-mist/30 shadow-sm ring-1 ring-forest/30"
                              : "border-line bg-surface hover:border-forest/40 hover:bg-bg/40"
                          }`}
                        >
                          {/* Info del Cliente y Click para Activar */}
                          <div
                            className="min-w-0 flex-1 cursor-pointer"
                            onClick={() => {
                              switchProfile(p.id);
                              setModalOpen(false);
                            }}
                            title="Haga clic para activar este cliente y editar su declaración"
                          >
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-sm text-ink truncate">{p.name}</span>
                              {isActive && <Badge tone="ok">Activo Ahora</Badge>}
                            </div>
                            <div className="flex flex-wrap items-center gap-2.5 mt-1 text-xs text-muted">
                              <span className="font-mono text-[11px] bg-bg/60 px-1.5 py-0.5 rounded border border-line">
                                NIT: {p.nit || "Sin NIT"}
                              </span>
                              <span>•</span>
                              <span className="font-medium text-ink-soft">AG {p.year || defaultYear}</span>
                            </div>
                          </div>

                          {/* Botones de Acción (Estado, Editar, Duplicar, Eliminar) */}
                          <div className="flex items-center gap-1.5 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-line w-full sm:w-auto justify-end">
                            {/* Selector de Estado */}
                            <select
                              value={p.status}
                              onChange={(e) => updateProfileStatus(p.id, e.target.value as ProfileStatus)}
                              className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-ink focus:outline-none focus:border-forest shadow-sm"
                              title="Cambiar estado de la declaración"
                            >
                              <option value="borrador">Borrador</option>
                              <option value="revision">En Revisión</option>
                              <option value="listo">Listo</option>
                              <option value="presentado">Presentado DIAN</option>
                            </select>

                            {/* Botón Pasar a Año Siguiente (Rollover) */}
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                const nextYr = ((p.year || defaultYear) + 1) as TaxYear;
                                const newId = rolloverProfileToNextYear(p.id, nextYr);
                                switchProfile(newId);
                                setModalOpen(false);
                              }}
                              title={`Crear declaración AG ${p.year + 1} traspasando automáticamente anticipo, saldos a favor y patrimonio líquido`}
                              className="gap-1 text-xs h-8 px-2.5 border-forest/30 text-forest bg-forest-mist/70 hover:bg-forest-mist font-semibold"
                            >
                              <Calendar className="size-3 text-forest" />
                              <span>Pasar a AG {p.year + 1}</span>
                            </Button>

                            {/* Botón Editar Información */}
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleStartEdit(p);
                              }}
                              title="Editar nombre, NIT o año gravable"
                              className="gap-1 text-xs h-8 px-2.5"
                            >
                              <Edit2 className="size-3.5 text-forest" />
                              <span>Editar</span>
                            </Button>

                            {/* Botón Duplicar */}
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                duplicateProfile(p.id);
                              }}
                              title="Duplicar como nueva declaración"
                              className="gap-1 text-xs h-8 px-2.5"
                            >
                              <Copy className="size-3.5 text-muted" />
                              <span className="hidden sm:inline">Duplicar</span>
                            </Button>

                            {/* Botón Eliminar / Reiniciar */}
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDelete(p);
                              }}
                              title={
                                profiles.length > 1
                                  ? "Eliminar este cliente definitivamente"
                                  : "Reiniciar datos a blanco"
                              }
                              className="gap-1 text-xs h-8 px-2.5 text-stamp hover:bg-stamp-mist hover:border-stamp/35"
                            >
                              <Trash2 className="size-3.5" />
                              <span className="hidden sm:inline">
                                {profiles.length > 1 ? "Eliminar" : "Reiniciar"}
                              </span>
                            </Button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Guía explicativa */}
                <div className="rounded-xl bg-bg/50 border border-line p-3.5 text-xs text-muted flex items-start gap-2.5">
                  <Info className="size-4 text-forest shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-ink">¿Cómo funciona el Gestor Multi-Cliente?</span>
                    <p className="mt-0.5 leading-relaxed">
                      Cada cliente mantiene su propio patrimonio, ingresos cedulares, deducciones, documentos y auditorías de forma 100 % aislada. Al hacer clic sobre cualquier cliente, el sistema carga automáticamente toda su información en el Formulario 210.
                    </p>
                  </div>
                </div>
              </div>

              {/* Pie del Modal con Respaldo Masivo JSON */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-bg/40 px-6 py-3.5">
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={handleExportAll} className="gap-1.5 text-xs">
                    <Download className="size-3.5 text-forest" /> Exportar Todo (JSON)
                  </Button>
                  <label className="cursor-pointer">
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-bg shadow-sm">
                      <Upload className="size-3.5 text-forest" /> Importar Respaldo
                    </span>
                    <input type="file" accept=".json" onChange={handleImportFile} className="hidden" />
                  </label>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setModalOpen(false)}>
                  Cerrar
                </Button>
              </div>

              {importError && (
                <div className="mx-6 mb-4 p-3 bg-stamp-mist text-stamp rounded-lg text-xs flex items-center gap-2 border border-stamp/30">
                  <AlertCircle className="size-4 shrink-0" />
                  <span>{importError}</span>
                </div>
              )}
            </div>
          </div>,
          document.body
        )}

      {/* Modal Secundario para Editar Nombre / NIT del Cliente */}
      {mounted && editingProfile &&
        createPortal(
          <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-in fade-in">
            <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <h4 className="font-display font-bold text-base text-ink flex items-center gap-2">
                  <Edit2 className="size-4 text-forest" /> Editar Datos del Cliente
                </h4>
                <button
                  onClick={() => setEditingProfile(null)}
                  className="text-muted hover:text-ink text-sm p-1 rounded-lg hover:bg-bg"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <Label className="text-xs font-medium">Nombre Completo del Declarante</Label>
                  <Input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="Ej: Carlos Eduardo Gómez"
                    className="mt-1 text-xs"
                  />
                </div>

                <div>
                  <Label className="text-xs font-medium">Cédula / NIT (sin DV)</Label>
                  <Input
                    value={editNit}
                    onChange={(e) => setEditNit(e.target.value)}
                    placeholder="Ej: 1018456789"
                    className="mt-1 text-xs"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-semibold text-forest">Año Gravable</Label>
                    <span className="font-mono text-xs font-bold text-forest">AG {editYearStr || String(defaultYear)}</span>
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <select
                      value={suggestedYears.map(String).includes(editYearStr) ? editYearStr : "custom"}
                      onChange={(e) => {
                        if (e.target.value !== "custom") setEditYearStr(e.target.value);
                      }}
                      className="flex-1 rounded-lg border border-line bg-surface p-2 text-xs font-semibold text-ink shadow-sm cursor-pointer"
                    >
                      {suggestedYears.map((yr) => (
                        <option key={yr} value={String(yr)}>
                          AG {yr} (Declarar en {yr + 1})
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
                      className="w-20 h-9 text-xs font-mono font-bold text-center border-line bg-surface"
                      title="Digita cualquier año gravable libremente"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-line">
                <Button size="sm" variant="ghost" onClick={() => setEditingProfile(null)} className="text-xs">
                  Cancelar
                </Button>
                <Button size="sm" onClick={handleSaveEdit} className="gap-1 bg-forest text-primary-fg text-xs font-semibold shadow-sm">
                  <Check className="size-3.5" /> Guardar Cambios
                </Button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

function StatusPill({ status, className = "" }: { status?: ProfileStatus; className?: string }) {
  const base = cn("inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[9px] font-semibold tracking-wide", className);
  switch (status) {
    case "presentado":
      return (
        <span className={`${base} border-forest/25 bg-forest-mist text-forest`}>
          ✓ Presentado
        </span>
      );
    case "listo":
      return (
        <span className={`${base} border-ok/25 bg-ok-mist text-ok`}>
          Listo
        </span>
      );
    case "revision":
      return (
        <span className={`${base} border-warn/25 bg-warn-mist text-warn`}>
          Revisión
        </span>
      );
    case "borrador":
    default:
      return (
        <span className={`${base} border-line bg-bg-raised text-muted`}>
          Borrador
        </span>
      );
  }
}
