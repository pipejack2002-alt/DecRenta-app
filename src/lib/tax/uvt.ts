import {
  BUNDLED_DIAN_REGISTRY,
  getDefaultTaxYear,
  getDianRegistry,
} from "./dian-registry.ts";

export interface UvtYearInfo {
  value: number;
  resolucion: string;
  fuente: string;
  provisional?: boolean;
}

/** Construye la tabla de UVT vigente a partir del registro central (empaquetado + sincronizado). */
export function getUvtTable(): Record<number, UvtYearInfo> {
  const reg = getDianRegistry();
  const out: Record<number, UvtYearInfo> = {};
  for (const [k, entry] of Object.entries(reg.years)) {
    const y = Number(k);
    if (Number.isInteger(y) && entry.uvt) {
      out[y] = entry.uvt;
    }
  }
  return out;
}

/** Alias reactivo para compatibilidad con código existente (lee dinámicamente el registro activo). */
export const UVT_BY_YEAR: Record<number, UvtYearInfo> = new Proxy(
  {} as Record<number, UvtYearInfo>,
  {
    get(_target, prop) {
      if (typeof prop !== "string") return undefined;
      const y = Number(prop);
      if (!Number.isInteger(y)) return undefined;
      return getDianRegistry().years[String(y)]?.uvt;
    },
    ownKeys() {
      const reg = getDianRegistry();
      return Object.keys(reg.years).filter((k) => Boolean(reg.years[k]?.uvt));
    },
    getOwnPropertyDescriptor(_target, prop) {
      if (typeof prop !== "string") return undefined;
      const val = getDianRegistry().years[prop]?.uvt;
      if (!val) return undefined;
      return { configurable: true, enumerable: true, value: val };
    },
    has(_target, prop) {
      if (typeof prop !== "string") return false;
      return Boolean(getDianRegistry().years[prop]?.uvt);
    },
  },
);

/** Año gravable por defecto calculado dinámicamente (año actual − 1). */
export const DEFAULT_AG = getDefaultTaxYear();
/** @deprecated Use filingYearOf(year). Kept so older imports do not break. */
export const FILING_YEAR = DEFAULT_AG + 1;

export type UvtOverrides = Record<number, number>;

export function officialYears(): number[] {
  const reg = getDianRegistry();
  return Object.keys(reg.years)
    .filter((k) => Boolean(reg.years[k]?.uvt))
    .map(Number)
    .sort((a, b) => a - b);
}

export function officialUvt(year: number): number | undefined {
  return getDianRegistry().years[String(year)]?.uvt?.value;
}

export function uvtEntry(year: number): UvtYearInfo | undefined {
  return getDianRegistry().years[String(year)]?.uvt;
}

export function latestOfficialYear(): number {
  const years = officialYears();
  return years[years.length - 1] ?? getDefaultTaxYear();
}

export function filingYearOf(gravableYear: number): number {
  return gravableYear + 1;
}

export function normalizeOverrides(raw: unknown): UvtOverrides {
  if (!raw || typeof raw !== "object") return {};
  const out: UvtOverrides = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const y = Number(k);
    const n = typeof v === "number" ? v : Number(v);
    if (Number.isInteger(y) && y >= 1990 && y <= 2100 && Number.isFinite(n) && n > 0) {
      out[y] = Math.round(n);
    }
  }
  return out;
}

export function uvtValue(year: number, overrides?: UvtOverrides | null): number {
  const ov = overrides?.[year];
  if (typeof ov === "number" && ov > 0) return Math.round(ov);
  const direct = getDianRegistry().years[String(year)]?.uvt?.value;
  if (direct) return direct;
  const latest = latestOfficialYear();
  return (
    getDianRegistry().years[String(latest)]?.uvt?.value ??
    BUNDLED_DIAN_REGISTRY.years["2025"]?.uvt?.value ??
    49799
  );
}

export function uvtIsOfficial(year: number, overrides?: UvtOverrides | null): boolean {
  const ov = overrides?.[year];
  if (typeof ov === "number" && ov > 0) return false;
  const entry = getDianRegistry().years[String(year)]?.uvt;
  return Boolean(entry && !entry.provisional);
}

export function pesosFromUvt(
  uvt: number,
  year = getDefaultTaxYear(),
  overrides?: UvtOverrides | null,
): number {
  return Math.round(uvt * uvtValue(year, overrides));
}

/** La DIAN publica los topes de obligación redondeados al millar. */
export function dianRoundThousands(n: number): number {
  return Math.round(n / 1000) * 1000;
}

export function uvtFromPesos(
  pesos: number,
  year = getDefaultTaxYear(),
  overrides?: UvtOverrides | null,
): number {
  const v = uvtValue(year, overrides);
  if (!v) return 0;
  return pesos / v;
}

export function roundPesos(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.round(n);
}

export function pos(n: number): number {
  return n > 0 ? n : 0;
}
