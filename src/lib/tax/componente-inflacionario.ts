/**
 * Módulo de Decretos y Porcentajes Oficiales del Componente Inflacionario
 *
 * Fundamento legal:
 * - Art. 38 del E.T.: Rendimientos financieros no constitutivos de renta ni ganancia ocasional (INCRNGO).
 * - Art. 40-1 del E.T.: Fórmula legal de cálculo (Tasa de inflación DANE / Tasa de captación Superfinanciera).
 * - Art. 41 del E.T.: Aplicable a personas naturales y sucesiones ilíquidas no obligadas a llevar libros de contabilidad.
 * - Decretos reglamentarios anuales expedidos por el Ministerio de Hacienda y Crédito Público
 *   (sincronizados automáticamente en `src/data/dian-registry.json`).
 */

import { getDianRegistry } from "./dian-registry.ts";

export interface ComponenteInflacionarioData {
  year: number;
  rate: number;
  percentage: number;
  decree: string;
  isOfficial: boolean;
  notes: string;
  /** Porcentaje de intereses y gastos financieros que no constituye costo ni deducción (Art. 40-1 / 81-1 E.T.). */
  costosNoDeduciblesPct?: number;
  /** Tasa de interés presunto aplicable al año gravable siguiente (Art. 35 E.T.). */
  interesPresuntoSiguientePct?: number;
}

const HISTORICAL_FALLBACK: Record<number, ComponenteInflacionarioData> = {
  2021: {
    year: 2021,
    rate: 1.0,
    percentage: 100.0,
    decree: "Decreto 1848 de 2021",
    isOfficial: true,
    notes: "100,00 % no constitutivo de renta ni ganancia ocasional.",
  },
  2022: {
    year: 2022,
    rate: 1.0,
    percentage: 100.0,
    decree: "Decreto 0728 de 2023",
    isOfficial: true,
    notes: "100,00 % no gravado para personas naturales no obligadas a llevar contabilidad.",
  },
};

/**
 * Obtiene los datos del componente inflacionario para un año gravable específico,
 * leyendo primero el registro DIAN actualizado (empaquetado + bot en vivo).
 */
export function getComponenteInflacionario(year: number): ComponenteInflacionarioData {
  const reg = getDianRegistry();
  const entry = reg.years[String(year)]?.componenteInflacionario;
  if (entry) {
    return { year, ...entry };
  }
  if (HISTORICAL_FALLBACK[year]) {
    return HISTORICAL_FALLBACK[year];
  }

  // Para años futuros sin decreto aún expedido, hereda el último porcentaje oficial como referencia
  const officialYears = Object.keys(reg.years)
    .map(Number)
    .filter((y) => Number.isInteger(y) && reg.years[String(y)]?.componenteInflacionario?.isOfficial)
    .sort((a, b) => b - a);
  const latestRef = officialYears.length
    ? reg.years[String(officialYears[0])]?.componenteInflacionario
    : undefined;

  return {
    year,
    rate: latestRef?.rate ?? 0.5543,
    percentage: latestRef?.percentage ?? 55.43,
    decree: `Pendiente decreto reglamentario MinHacienda AG ${year} (Art. 40-1 E.T.)`,
    isOfficial: false,
    notes: `Referencia estimada con el último decreto oficial (${officialYears[0] ?? "vigente"}). Actualizable automáticamente cuando MinHacienda expida el decreto del año ${year}.`,
  };
}

/**
 * Calcula el monto no gravado del componente inflacionario en pesos para un total de rendimientos financieros.
 */
export function calculateComponenteInflacionario(
  totalIntereses: number,
  year: number,
  customPercentage?: number,
): {
  base: number;
  percentage: number;
  monto: number;
  decree: string;
  isOfficial: boolean;
} {
  const info = getComponenteInflacionario(year);
  const pct = customPercentage !== undefined && customPercentage >= 0 ? customPercentage : info.percentage;
  const rate = pct / 100;
  const monto = Math.round(totalIntereses * rate);

  return {
    base: totalIntereses,
    percentage: pct,
    monto,
    decree: info.decree,
    isOfficial: info.isOfficial,
  };
}
