/**
 * Motor permanente de vencimientos DIAN para Declaración de Renta Personas Naturales.
 *
 * Fundamento legal permanente (aplicable a 2024, 2025, 2026, 2027, 2030, 2040 y sucesivos):
 * - Decreto 2229 de 2023 (Art. 1.6.1.13.2.15 del DUR 1625 de 2016):
 *   • Dígitos 01 a 26 (13 pares): del 7.º al 19.º día hábil de agosto.
 *   • Dígitos 27 a 66 (20 pares): del 1.º al 20.º día hábil de septiembre.
 *   • Dígitos 67 a 00 (17 pares): del 1.º al 17.º día hábil de octubre.
 * - Excluye sábados, domingos y festivos oficiales de Colombia (Ley 51 de 1983).
 * - Se integra con `dian-registry.json` para cargar automáticamente decretos extraordinarios
 *   (como el Decreto 1226 en 2026) o calendarios oficiales actualizados por el Bot DIAN.
 */

import { formatIsoDateEs, getBusinessDaysOfMonth } from "./colombia-holidays.ts";
import { getDianRegistry, type SpecialRegime } from "./dian-registry.ts";

export type DeadlineRow = {
  digits: [string, string];
  date: string;
  iso: string;
};

export type DeadlineHit = DeadlineRow & {
  lastTwo: string;
  filingYear: number;
  regime: "general" | "decreto-1226" | string;
  regimeLabel?: string;
  source: string;
};

export type CalendarInfo = {
  filingYear: number;
  gravableYear: number;
  official: boolean;
  isPermanentRule: boolean;
  decree: string;
  sourceUrl: string;
  deadlines: DeadlineRow[];
  rangeLabel: string;
  specialRegimes: SpecialRegime[];
};

const ALL_DIGIT_PAIRS: [string, string][] = Array.from({ length: 50 }, (_, i) => {
  const a = String(i * 2 + 1).padStart(2, "0");
  const b = i === 49 ? "00" : String(i * 2 + 2).padStart(2, "0");
  return [a, b];
});

const generatedCalendarCache = new Map<number, DeadlineRow[]>();

/**
 * Genera los 50 pares de vencimientos oficiales de Personas Naturales para cualquier año de presentación
 * usando la regla permanente de días hábiles del Decreto 2229 de 2023 (Art. 1.6.1.13.2.15 DUR 1625/2016).
 */
export function generateDecreto2229Calendar(filingYear: number): DeadlineRow[] {
  const cached = generatedCalendarCache.get(filingYear);
  if (cached) return cached;

  const augBiz = getBusinessDaysOfMonth(filingYear, 8);
  const sepBiz = getBusinessDaysOfMonth(filingYear, 9);
  const octBiz = getBusinessDaysOfMonth(filingYear, 10);

  // Agosto: 7.º al 19.º día hábil (índices 6..18 = 13 días hábiles, dígitos 01–26)
  // Si un mes de agosto excepcionalmente tuviera solo 18 días hábiles, continúa con septiembre.
  const augSlice = augBiz.slice(6, 19);
  const overflowAug = 13 - augSlice.length;
  const sepSlice = sepBiz.slice(overflowAug, overflowAug + 20);
  const overflowSep = 20 - sepSlice.length;
  const octSlice = octBiz.slice(overflowSep, overflowSep + 17);

  const dates = [...augSlice, ...sepSlice, ...octSlice];

  const rows: DeadlineRow[] = ALL_DIGIT_PAIRS.map((digits, idx) => {
    const iso = dates[idx] ?? `${filingYear}-10-26`;
    return {
      digits,
      date: formatIsoDateEs(iso),
      iso,
    };
  });

  generatedCalendarCache.set(filingYear, rows);
  return rows;
}

/** Calendario 2026 (AG 2025) — mantenido como alias compatible. */
export const RENTA_DEADLINES_2026: DeadlineRow[] = generateDecreto2229Calendar(2026);

/** Calendario 2027 (AG 2026) — mantenido como alias compatible. */
export const RENTA_DEADLINES_2027: DeadlineRow[] = generateDecreto2229Calendar(2027);

/** Decreto 1226 del 18 de agosto de 2026 (extraído del registro central). */
export const RENTA_DEADLINES_DECRETO_1226: DeadlineRow[] =
  getDianRegistry().calendars["2026"]?.specialRegimes?.find((r) => r.id === "decreto-1226")
    ?.deadlines ?? [];

/** Casilla 12 del RUT (Res. DIAN 000065/2021) — seccionales cubiertas por el Decreto 1226 de 2026. */
export const SECCIONALES_DECRETO_1226 = new Set(
  getDianRegistry().calendars["2026"]?.specialRegimes?.find((r) => r.id === "decreto-1226")
    ?.seccionales ?? ["01", "05", "10", "15", "16", "17", "18", "21", "33", "35"],
);

export const SECCIONALES_DECRETO_1226_LABEL =
  getDianRegistry().calendars["2026"]?.specialRegimes?.find((r) => r.id === "decreto-1226")
    ?.seccionalesLabel ??
  "Cali, Palmira, Tuluá, Buenaventura, Pereira, Armenia, Manizales, Quibdó y Popayán";

/**
 * Obtiene el calendario completo y metadatos normativos para cualquier año de presentación (2024–2099).
 */
export function getCalendarInfo(filingYear: number): CalendarInfo {
  const safeYear = Math.max(2024, Math.min(2099, Math.round(filingYear)));
  const registry = getDianRegistry();
  const entry = registry.calendars[String(safeYear)];

  const deadlines =
    entry?.deadlines && entry.deadlines.length === 50
      ? entry.deadlines
      : generateDecreto2229Calendar(safeYear);

  const first = deadlines[0]?.date ?? `agosto de ${safeYear}`;
  const last = deadlines[deadlines.length - 1]?.date ?? `octubre de ${safeYear}`;

  return {
    filingYear: safeYear,
    gravableYear: entry?.gravableYear ?? safeYear - 1,
    official: Boolean(entry?.official),
    isPermanentRule: !entry?.deadlines,
    decree:
      entry?.decree ??
      `Decreto 2229 de 2023 (Art. 1.6.1.13.2.15 DUR 1625/2016) · Regla permanente de días hábiles ${safeYear}`,
    sourceUrl:
      entry?.sourceUrl ?? `https://www.dian.gov.co/Calendarios/Calendario_Tributario_${safeYear}.pdf`,
    deadlines,
    rangeLabel: `del ${first} al ${last}`,
    specialRegimes: entry?.specialRegimes ?? [],
  };
}

export function getDeadlinesForYear(filingYear: number): DeadlineRow[] {
  return getCalendarInfo(filingYear).deadlines;
}

export function lastTwoNitDigits(nit: string): string | null {
  const trimmed = nit.trim();
  const cut = /-\d$/.test(trimmed) ? trimmed.slice(0, trimmed.lastIndexOf("-")) : trimmed;
  const digits = cut.replace(/\D/g, "");
  if (digits.length < 2) return null;
  return digits.slice(-2);
}

function findRow(table: DeadlineRow[], last: string): DeadlineRow | null {
  return table.find((row) => row.digits.includes(last)) ?? null;
}

export function isZonaSismo1226(seccional?: string, manual?: boolean): boolean {
  if (manual) return true;
  if (!seccional) return false;
  return SECCIONALES_DECRETO_1226.has(seccional);
}

export function deadlineForNit(
  nit: string,
  opts?: { zonaSismo1226?: boolean; seccional?: string; filingYear?: number },
): DeadlineHit | null {
  const last = lastTwoNitDigits(nit);
  if (!last) return null;

  const filingYear = opts?.filingYear ?? 2026;
  const info = getCalendarInfo(filingYear);
  const general = findRow(info.deadlines, last);
  if (!general) return null;

  // Evaluar regímenes especiales registrados para ese año de presentación (ej. Decreto 1226 en 2026 o futuros decretos)
  for (const regime of info.specialRegimes) {
    const appliesBySeccional = Boolean(opts?.seccional && regime.seccionales.includes(opts.seccional));
    const appliesManually = regime.id === "decreto-1226" && Boolean(opts?.zonaSismo1226);
    if (appliesBySeccional || appliesManually) {
      const special = findRow(regime.deadlines, last);
      if (special) {
        return {
          ...special,
          lastTwo: last,
          filingYear: info.filingYear,
          regime: regime.id,
          regimeLabel: regime.label,
          source: regime.decree,
        };
      }
    }
  }

  return {
    ...general,
    lastTwo: last,
    filingYear: info.filingYear,
    regime: "general",
    regimeLabel: "Calendario general",
    source: info.decree,
  };
}

export function daysUntil(iso: string, from = new Date()): number {
  const target = new Date(`${iso}T23:59:59-05:00`);
  const ms = target.getTime() - from.getTime();
  return Math.ceil(ms / (1000 * 60 * 60 * 24));
}
