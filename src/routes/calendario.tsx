import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { DeadlineLookup } from "@/components/layout/deadline-lookup";
import { DianBotPanel } from "@/components/layout/dian-bot-panel";
import { ToggleField } from "@/components/layout/money-field";
import { Badge } from "@/components/ui/badge";
import { Card, CardHint, CardTitle } from "@/components/ui/card";
import { GuideBox } from "@/components/ui/guide-box";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { useAppStore } from "@/lib/store";
import {
  deadlineForNit,
  getCalendarInfo,
  isZonaSismo1226,
  SECCIONALES_DECRETO_1226,
} from "@/lib/tax/calendar";
import { formatCOP } from "@/lib/tax/format";
import { filingYearOf, uvtValue } from "@/lib/tax/uvt";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/calendario")({
  head: () => ({ meta: [{ name: "robots", content: "noindex, nofollow" }] }),
  component: CalendarioPage,
});

function CalendarioPage() {
  const declYear = useAppStore((s) => s.declaration.year);
  const overrides = useAppStore((s) => s.declaration.uvtOverrides);
  const defaultFilingYear = filingYearOf(declYear);
  const [selectedFilingYear, setSelectedFilingYear] = useState<number | null>(null);
  const activeFilingYear = selectedFilingYear ?? defaultFilingYear;
  const [customYearInput, setCustomYearInput] = useState(String(activeFilingYear));

  useEffect(() => {
    setCustomYearInput(String(activeFilingYear));
  }, [activeFilingYear]);

  const nit = useAppStore((s) => s.declaration.identity.nit);
  const seccional = useAppStore((s) => s.declaration.identity.dirSeccional);
  const seccionales = useAppStore((s) => s.customSeccionales);
  const zonaManual = useAppStore((s) => s.declaration.identity.zonaSismo1226);
  const patch = useAppStore((s) => s.patch);

  const info = getCalendarInfo(activeFilingYear);
  const decreto1226 = info.specialRegimes.find((r) => r.id === "decreto-1226");
  const zona = Boolean(decreto1226) && isZonaSismo1226(seccional, zonaManual);
  const mine = deadlineForNit(nit, { zonaSismo1226: zona, seccional, filingYear: activeFilingYear });
  const rows = info.deadlines;
  const today = new Date().toISOString().slice(0, 10);
  const autoZona = Boolean(decreto1226) && SECCIONALES_DECRETO_1226.has(seccional);
  const sancionMinima = 10 * uvtValue(activeFilingYear, overrides);

  const quickFilingYears = Array.from(
    new Set([defaultFilingYear - 1, defaultFilingYear, defaultFilingYear + 1, activeFilingYear]),
  )
    .filter((fy) => fy >= 2024 && fy <= 2099)
    .sort((a, b) => a - b);

  function handleCustomYear(val: string) {
    const clean = val.replace(/\D/g, "").slice(0, 4);
    setCustomYearInput(clean);
    const num = Number(clean);
    if (num >= 2024 && num <= 2099) {
      setSelectedFilingYear(num);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Calendario Tributario DIAN · Presentación ${activeFilingYear} (AG ${info.gravableYear})`}
        badge={info.official ? "Calendario oficial verificado" : "Regla permanente Decreto 2229"}
        badgeTone={info.official ? "ok" : "forest"}
        title="Vencimientos Declaración de Renta"
        description={`Plazos de presentación y pago del Formulario 210 (Personas Naturales, AG ${info.gravableYear}) según los dos últimos dígitos del NIT sin dígito de verificación (${info.rangeLabel}). Base: ${info.decree}.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-line bg-surface p-1 shadow-2xs">
              {quickFilingYears.map((fy) => (
                <button
                  key={fy}
                  type="button"
                  onClick={() => setSelectedFilingYear(fy)}
                  className={cn(
                    "rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors",
                    activeFilingYear === fy
                      ? "bg-forest text-primary-fg shadow-2xs"
                      : "text-muted hover:text-ink",
                  )}
                >
                  {fy} (AG {fy - 1})
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5 rounded-xl border border-line bg-surface px-2.5 py-1 shadow-2xs">
              <span className="text-[11px] font-medium text-muted">Otro año:</span>
              <Input
                type="text"
                inputMode="numeric"
                maxLength={4}
                placeholder="Ej: 2031"
                value={customYearInput}
                onChange={(e) => handleCustomYear(e.target.value)}
                onBlur={() => {
                  const num = Number(customYearInput);
                  if (num >= 2024 && num <= 2099) setSelectedFilingYear(num);
                  else setCustomYearInput(String(activeFilingYear));
                }}
                className="h-7 w-18 border-0 bg-transparent px-1 text-center font-mono text-xs font-bold focus-visible:ring-0"
                aria-label="Año de presentación personalizado"
              />
            </div>
          </div>
        }
      />

      <GuideBox
        title="¿Cómo se determina tu fecha límite ante la DIAN?"
        summary="Usa los dos últimos dígitos de tu cédula/NIT sin el dígito de verificación (DV). Funciona incluso para años futuros."
        citation="Decreto 2229 de 2023 (Art. 1.6.1.13.2.15 del DUR 1625 de 2016) y Ley 51 de 1983"
        points={[
          {
            label: "Sin dígito de verificación (DV)",
            detail: "Si tu NIT es 72.123.456-8, tus dos últimos dígitos son 56 (nunca cuentes el número después del guion).",
          },
          {
            label: "Regla permanente de días hábiles",
            detail: "El Decreto 2229 fijó fechas permanentes en días hábiles de agosto a octubre; por eso puedes consultar 2030 o 2040 con exactitud.",
          },
          {
            label: "Puedes presentar antes",
            detail: "La fecha indicada es el plazo máximo para presentar y pagar sin sanción de extemporaneidad (mínimo 10 UVT).",
          },
        ]}
      />

      <DeadlineLookup filingYearOverride={activeFilingYear} />

      {decreto1226 ? (
        <Card className="space-y-4">
          <CardTitle className="text-lg">{decreto1226.label}</CardTitle>
          <CardHint>
            {decreto1226.decree}. Si su domicilio fiscal (casilla 12 del RUT) estaba en {decreto1226.seccionalesLabel} y su NIT termina entre 01 y 26, aplica plazo especial. No aplica a grandes contribuyentes.
          </CardHint>
          <div className="space-y-1.5">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted">Dirección seccional del RUT</p>
            <select
              className="h-11 w-full max-w-md rounded-md border border-line bg-surface px-3 text-sm"
              value={seccional}
              onChange={(e) => patch((x) => (x.identity.dirSeccional = e.target.value))}
            >
              {seccionales.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.code} · {s.name} {s.isCustom ? "(Personalizada)" : ""}
                </option>
              ))}
            </select>
            {autoZona ? (
              <p className="text-xs text-ok">Esta seccional está cubierta por el régimen especial. El plazo diferido aplica solo si los dígitos son 01 a 26.</p>
            ) : null}
          </div>
          <ToggleField
            label="Domicilio en Palmira, Tuluá, Buenaventura o Quibdó"
            hint={`Márquelo si su seccional no aparece en la lista pero el RUT estaba en uno de esos municipios${decreto1226.cutoffDate ? ` al ${decreto1226.cutoffDate}` : ""}.`}
            checked={zonaManual}
            onChange={(v) => patch((x) => (x.identity.zonaSismo1226 = v))}
          />
        </Card>
      ) : null}

      <div className="overflow-hidden rounded-xl bg-surface shadow-(--shadow-raise)">
        <table className="w-full text-sm">
          <thead className="text-left text-[11px] uppercase tracking-[0.12em] text-muted">
            <tr className="border-b border-line">
              <th className="px-4 py-3">Dígitos</th>
              <th>Fecha límite ({activeFilingYear})</th>
              <th className="hidden sm:table-cell">Régimen</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const special = decreto1226
                ? decreto1226.deadlines.find((s) => s.digits[0] === row.digits[0])
                : undefined;
              const shown = zona && special ? special : row;
              const isMine = mine?.iso === shown.iso && mine.digits[0] === shown.digits[0];
              const past = shown.iso < today;
              return (
                <tr
                  key={row.digits.join()}
                  className={cn(
                    "border-t border-line",
                    isMine && "bg-forest-mist",
                    past && !isMine && "text-faint",
                  )}
                >
                  <td className="px-4 py-2 tabular-nums">
                    {row.digits[0]} y {row.digits[1]}
                  </td>
                  <td className="py-2">{shown.date}</td>
                  <td className="hidden py-2 pr-4 text-xs text-muted sm:table-cell">
                    {zona && special ? decreto1226?.label ?? "Régimen especial" : "General"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <DianBotPanel compact />

      <Card>
        <CardTitle className="text-lg">Si se pasa del plazo</CardTitle>
        <CardHint>
          Sanción por extemporaneidad: 5 % del impuesto a cargo por mes o fracción (art. 641 E.T.), sin bajar de 10 UVT del año de presentación ({activeFilingYear}: {formatCOP(sancionMinima)}, art. 639 E.T.). Tras emplazamiento, el 10 % mensual (art. 642). Pague con el formulario 490. DeclaraPro no presenta ni recauda.
        </CardHint>
      </Card>
    </div>
  );
}
