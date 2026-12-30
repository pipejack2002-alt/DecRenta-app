import { Link } from "@tanstack/react-router";
import { CalendarClock, CalendarDays } from "lucide-react";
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
  variant = "default",
  filingYearOverride,
}: {
  compact?: boolean;
  variant?: "default" | "hero";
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

  if (variant === "hero") {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-white/12 text-emerald-200">
              <CalendarClock className="size-3.5" strokeWidth={2} />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.11em] text-emerald-200 whitespace-nowrap">
                Vencimiento DIAN {calInfo.filingYear}
              </p>
              <p className="text-[11px] text-emerald-100/70 truncate">
                AG {calInfo.gravableYear} · Últimos 2 dígitos del NIT
              </p>
            </div>
          </div>
          <Link
            to="/calendario"
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300/30 bg-amber-400/12 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-400/20 hover:border-amber-300/50 transition-colors shrink-0 whitespace-nowrap"
          >
            <CalendarDays className="size-3" />
            <span>Ver tabla</span>
          </Link>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="cedula-plazo-hero" className="sr-only">
            Cédula o NIT sin dígito de verificación
          </label>
          <Input
            id="cedula-plazo-hero"
            className="h-9 rounded-lg border-white/20 bg-white/10 px-3 text-xs font-mono text-white placeholder:text-emerald-100/55 focus-visible:border-emerald-300 focus-visible:ring-emerald-300/30"
            inputMode="numeric"
            autoComplete="off"
            placeholder="Digita tu cédula o NIT (ej. 72123456)"
            value={nit}
            onChange={(e) => patch((x) => (x.identity.nit = e.target.value.replace(/\D/g, "")))}
          />
        </div>

        {hit ? (
          <div className="rounded-xl border border-emerald-300/25 bg-white/10 px-3 py-2.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-200/85">
                Dígitos {hit.digits.join("–")} ·{" "}
                {hit.regime !== "general" ? "Plazo especial" : "Fecha límite"}
              </p>
              <p className="font-display text-[15px] sm:text-base font-extrabold text-white leading-tight">
                {hit.date}
              </p>
            </div>
            <span className="shrink-0 rounded-lg bg-emerald-400/20 border border-emerald-300/30 px-2 py-1 font-mono text-[11px] font-bold text-emerald-100 whitespace-nowrap">
              {days === null
                ? `NIT ${hit.lastTwo}`
                : days > 0
                  ? `En ${days} días`
                  : days === 0
                    ? "Hoy"
                    : `−${Math.abs(days)} d`}
            </span>
          </div>
        ) : (
          <p className="text-[11px] text-emerald-100/75 leading-snug">
            Vencimientos generales {calInfo.filingYear}: <strong className="text-white">{calInfo.rangeLabel}</strong>.
          </p>
        )}
      </div>
    );
  }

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
