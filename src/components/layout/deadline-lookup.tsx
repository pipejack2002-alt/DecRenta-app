import { Link } from "@tanstack/react-router";
import { CalendarClock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardHint, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useAppStore } from "@/lib/store";
import {
  deadlineForNit,
  daysUntil,
  getCalendarInfo,
  isZonaSismo1226,
} from "@/lib/tax/calendar";
import { filingYearOf } from "@/lib/tax/uvt";
import { cn } from "@/lib/utils";

export function DeadlineLookup({
  compact = false,
  filingYearOverride,
}: {
  compact?: boolean;
  filingYearOverride?: number;
}) {
  const declYear = useAppStore((s) => s.declaration.year);
  const nit = useAppStore((s) => s.declaration.identity.nit);
  const seccional = useAppStore((s) => s.declaration.identity.dirSeccional);
  const zonaManual = useAppStore((s) => s.declaration.identity.zonaSismo1226);
  const patch = useAppStore((s) => s.patch);
  const filingYear = filingYearOverride ?? filingYearOf(declYear);
  const calInfo = getCalendarInfo(filingYear);
  const hasDecreto1226 = calInfo.specialRegimes.some((r) => r.id === "decreto-1226");
  const zona = hasDecreto1226 && isZonaSismo1226(seccional, zonaManual);
  const hit = deadlineForNit(nit, { zonaSismo1226: zona, seccional, filingYear });
  const days = hit ? daysUntil(hit.iso) : null;
  const activeSpecial = hit && hit.regime !== "general"
    ? calInfo.specialRegimes.find((r) => r.id === hit.regime)
    : undefined;

  return (
    <Card className={cn(compact ? "p-4" : "p-5 sm:p-6")}>
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-md bg-forest text-primary-fg">
          <CalendarClock className="size-4" strokeWidth={1.75} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] uppercase tracking-[0.16em] text-muted">
            Calendario DIAN {calInfo.filingYear} (AG {calInfo.gravableYear})
          </p>
          <CardTitle className="text-lg sm:text-xl">¿Cuándo se le vence?</CardTitle>
          <CardHint>
            Escriba la cédula o el NIT del RUT, sin dígito de verificación. El plazo sale de los dos últimos dígitos.
          </CardHint>
        </div>
      </div>

      <div className="mt-4 max-w-sm">
        <Label htmlFor="cedula-plazo">Cédula / NIT</Label>
        <Input
          id="cedula-plazo"
          className="mt-1.5"
          inputMode="numeric"
          autoComplete="off"
          placeholder="Ej. 72.123.456"
          value={nit}
          onChange={(e) => patch((x) => (x.identity.nit = e.target.value.replace(/\D/g, "")))}
        />
      </div>

      {hit ? (
        <div
          className={cn(
            "mt-4 rounded-xl px-4 py-3.5 border",
            hit.regime !== "general"
              ? "bg-warn-mist border-warn/25"
              : "bg-forest-mist border-forest/20",
          )}
        >
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={hit.regime !== "general" ? "warn" : "forest"}>
              {hit.regimeLabel ?? (hit.regime !== "general" ? "Plazo especial" : "Calendario general")}
            </Badge>
            <span className="text-xs text-muted">
              Dígitos <strong className="font-mono text-ink">{hit.digits.join(" y ")}</strong> · NIT termina en{" "}
              <strong className="font-mono text-ink">{hit.lastTwo}</strong>
            </span>
          </div>
          <p className="mt-2 font-display text-2xl sm:text-3xl font-extrabold leading-none tracking-tight text-ink">
            {hit.date}
          </p>
          <p className="mt-2 text-sm text-ink-soft">
            {days === null
              ? null
              : days > 0
                ? `Faltan ${days} días para declarar y pagar en una sola cuota.`
                : days === 0
                  ? "Vence hoy, en horario hábil de la DIAN."
                  : `Venció hace ${Math.abs(days)} días. La extemporaneidad es el 5 % mensual (art. 641), con mínima de 10 UVT (art. 639).`}
          </p>
          {activeSpecial ? (
            <p className="mt-2 text-xs leading-relaxed text-muted">
              {activeSpecial.decree} — aplica para seccionales de {activeSpecial.seccionalesLabel}. El resto del país sigue el calendario general.
            </p>
          ) : (
            <p className="mt-1.5 text-[11px] text-muted">{hit.source}</p>
          )}
        </div>
      ) : (
        <p className="mt-4 text-sm text-muted">
          Con dos dígitos ya aparece la fecha. Los vencimientos generales {calInfo.filingYear} corren {calInfo.rangeLabel}.
        </p>
      )}

      <div className="mt-4">
        <Button asChild variant="link" className="h-auto px-0">
          <Link to="/calendario">Ver tabla completa de dígitos</Link>
        </Button>
      </div>
    </Card>
  );
}
