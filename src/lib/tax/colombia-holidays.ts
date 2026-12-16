/**
 * Calendario de festivos oficiales de Colombia (Ley 51 de 1983 — Ley Emiliani)
 * y cálculo de días hábiles para cualquier año (2000–2099+).
 */

function toIsoDate(y: number, m: number, d: number): string {
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function addDaysUtc(y: number, m: number, d: number, delta: number): Date {
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + delta);
  return dt;
}

function nextMondayUtc(y: number, m: number, d: number): string {
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dow = dt.getUTCDay(); // 0=Dom, 1=Lun, ... 6=Sáb
  if (dow !== 1) {
    const diff = (8 - dow) % 7;
    dt.setUTCDate(dt.getUTCDate() + (diff === 0 ? 7 : diff));
  }
  return toIsoDate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

/** Algoritmo gregoriano anónimo de Meeus/Jones/Butcher para Domingo de Pascua. */
export function easterSundayUtc(year: number): { month: number; day: number } {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return { month, day };
}

const holidaysCache = new Map<number, Set<string>>();

/**
 * Devuelve el conjunto de fechas ISO (`YYYY-MM-DD`) festivas oficiales en Colombia para `year`.
 */
export function getColombianHolidays(year: number): Set<string> {
  const cached = holidaysCache.get(year);
  if (cached) return cached;

  const set = new Set<string>();

  // 1. Festivos fijos (inamovibles)
  set.add(toIsoDate(year, 1, 1)); // Año Nuevo
  set.add(toIsoDate(year, 5, 1)); // Día del Trabajo
  set.add(toIsoDate(year, 7, 20)); // Independencia de Colombia
  set.add(toIsoDate(year, 8, 7)); // Batalla de Boyacá
  set.add(toIsoDate(year, 12, 8)); // Inmaculada Concepción
  set.add(toIsoDate(year, 12, 25)); // Navidad

  // 2. Festivos Ley Emiliani (se trasladan al lunes siguiente si no caen lunes)
  set.add(nextMondayUtc(year, 1, 6)); // Reyes Magos
  set.add(nextMondayUtc(year, 3, 19)); // San José
  set.add(nextMondayUtc(year, 6, 29)); // San Pedro y San Pablo
  set.add(nextMondayUtc(year, 8, 15)); // La Asunción de la Virgen
  set.add(nextMondayUtc(year, 10, 12)); // Día de la Raza
  set.add(nextMondayUtc(year, 11, 1)); // Todos los Santos
  set.add(nextMondayUtc(year, 11, 11)); // Independencia de Cartagena

  // 3. Festivos dependientes de Pascua
  const easter = easterSundayUtc(year);
  for (const offset of [-3, -2, 43, 64, 71]) {
    const dt = addDaysUtc(year, easter.month, easter.day, offset);
    set.add(toIsoDate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate()));
  }

  holidaysCache.set(year, set);
  return set;
}

/**
 * Devuelve todos los días hábiles de un mes en Colombia (excluyendo fines de semana y festivos).
 * `month` es 1-indexado (1=enero ... 12=diciembre).
 */
export function getBusinessDaysOfMonth(year: number, month: number): string[] {
  const holidays = getColombianHolidays(year);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const out: string[] = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const dow = new Date(Date.UTC(year, month - 1, d)).getUTCDay();
    if (dow === 0 || dow === 6) continue;
    const iso = toIsoDate(year, month, d);
    if (holidays.has(iso)) continue;
    out.push(iso);
  }
  return out;
}

const MONTHS_ES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

export function formatIsoDateEs(iso: string): string {
  const [yStr, mStr, dStr] = iso.split("-");
  const day = parseInt(dStr, 10);
  const monthIdx = parseInt(mStr, 10) - 1;
  return `${day} de ${MONTHS_ES[monthIdx] ?? mStr} de ${yStr}`;
}
