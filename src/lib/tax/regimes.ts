/**
 * Motor Versionado de Regímenes Normativos Tributarios (Colombia — Personas Naturales Form. 210).
 *
 * Garantiza el principio constitucional de irretroactividad (Arts. 338 y 363 C.P.):
 * - AG ≤ 2026 (salvo fracción año gravable 2027 en Casilla 27): Ley 2277 de 2022.
 * - AG ≥ 2027 (o fracción año gravable 2027 en Casilla 27): Ley 2646 del 24 de diciembre de 2026.
 *
 * Permite además al contador alternar manualmente el régimen o ajustar topes individuales
 * para simular planeación fiscal y comparar el impacto exacto de la reforma.
 */

export type NormativeRegimeMode = "auto" | "ley2277" | "ley2646";
export type ResolvedRegimeId = "ley2277" | "ley2646";

export interface TaxRuleOverrides {
  /** Tope anual en UVT de la renta exenta laboral del 25 % (Art. 206 num. 10 E.T.: 790 vs 630). */
  topeExenta25Uvt?: number;
  /** Tope global en UVT del límite del 40 % de la Cédula General (Art. 336 num. 3 inc. 1: 1.340 vs 1.180). */
  topeGlobal40Uvt?: number;
  /** UVT adicionales por dependiente fuera del límite del 40 % (Art. 336 num. 3 inc. 2: 72 vs 40). */
  dependienteAdicionalUvt?: number;
  /** Tope de ingresos brutos en UVT para estar obligado a declarar (Art. 592 num. 1: 1.400 vs 1.040). */
  topeIngresosObligadoUvt?: number;
  /** Tope de renta líquida gravable Art. 241 en UVT para estar obligado a declarar (null vs 720). */
  topeRentaLiquidaObligadoUvt?: number | null;
  /** Permitir deducción universal del 50 % del GMF sin exigir relación de causalidad (Art. 115 E.T.). */
  gmfUniversalDeduccion50?: boolean;
}

export interface TaxRegimeProfile {
  id: ResolvedRegimeId;
  naturalId: ResolvedRegimeId;
  mode: NormativeRegimeMode;
  /** True cuando el contador forzó un régimen distinto al legal del año o aplicó overrides de topes. */
  isOverridden: boolean;
  hasCustomRules: boolean;
  label: string;
  shortLabel: string;
  lawCitation: string;

  // Límites Cédula General (Arts. 206 y 336 E.T.)
  topeExenta25Uvt: number;
  porcentajeGlobalCedula: number;
  topeGlobal40Uvt: number;
  dependienteAdicionalUvt: number;
  maxDependientes: number;
  topeFacturaElectronicaUvt: number;

  // Topes Obligados a Declarar (Arts. 592, 593 y 594-3 E.T.)
  topePatrimonioObligadoUvt: number;
  topeIngresosObligadoUvt: number;
  topeMovimientosObligadoUvt: number;
  topeRentaLiquidaObligadoUvt: number | null;

  // Tabla Art. 241 E.T.
  tabla241Variante: "ley2277" | "ley2646_general" | "ley2646_fuerza_publica";
  umbralExentoTabla241Uvt: number;
  usaTablaFuerzaPublica: boolean;

  // Cédula de Dividendos (Arts. 242, 243, 254-1 y 331 E.T.)
  dividendosModo: "unificado_241_con_254_1" | "separado_242_10pct_300uvt";
  dividendosUmbralExentoUvt: number;
  dividendosTarifaMarginal: number;
  aplicaDescuento254_1: boolean;

  // Art. 115 E.T. (GMF e ICA)
  gmfUniversalDeduccion50: boolean;
  aplicaDescuento50IcaGmfConCausalidad: boolean;

  // Auditoría, Criptoactivos y SIMPLE
  beneficioAuditoriaVigente: boolean;
  criptoRegimenArt21_2: boolean;
  simpleMaxUvt: number;
}

export function normalizeRegimeMode(raw: unknown): NormativeRegimeMode {
  if (raw === "ley2277" || raw === "ley2646" || raw === "auto") return raw;
  return "auto";
}

export function normalizeRuleOverrides(raw: unknown): TaxRuleOverrides {
  if (!raw || typeof raw !== "object") return {};
  const src = raw as Record<string, unknown>;
  const out: TaxRuleOverrides = {};

  const posInt = (v: unknown, max = 50_000): number | undefined => {
    const n = typeof v === "number" ? v : Number(v);
    if (Number.isFinite(n) && n >= 0 && n <= max) return Math.round(n);
    return undefined;
  };

  const e25 = posInt(src.topeExenta25Uvt);
  if (e25 !== undefined && e25 > 0) out.topeExenta25Uvt = e25;

  const g40 = posInt(src.topeGlobal40Uvt);
  if (g40 !== undefined && g40 > 0) out.topeGlobal40Uvt = g40;

  const dep = posInt(src.dependienteAdicionalUvt, 2_000);
  if (dep !== undefined) out.dependienteAdicionalUvt = dep;

  const ing = posInt(src.topeIngresosObligadoUvt, 100_000);
  if (ing !== undefined && ing > 0) out.topeIngresosObligadoUvt = ing;

  if (src.topeRentaLiquidaObligadoUvt === null) {
    out.topeRentaLiquidaObligadoUvt = null;
  } else {
    const rlg = posInt(src.topeRentaLiquidaObligadoUvt, 100_000);
    if (rlg !== undefined && rlg > 0) out.topeRentaLiquidaObligadoUvt = rlg;
  }

  if (typeof src.gmfUniversalDeduccion50 === "boolean") {
    out.gmfUniversalDeduccion50 = src.gmfUniversalDeduccion50;
  }

  return out;
}

/** Determina el régimen legal natural aplicable a un año gravable (considerando Casilla 27 fracción año siguiente). */
export function naturalRegimeIdForYear(year: number, fraccionAnioSiguiente?: boolean): ResolvedRegimeId {
  const effectiveYear = fraccionAnioSiguiente ? year + 1 : year;
  return effectiveYear >= 2027 ? "ley2646" : "ley2277";
}

export function resolveTaxRegime(opts: {
  year: number;
  fraccionAnioSiguiente?: boolean;
  miembroFuerzaPublica?: boolean;
  regimeMode?: NormativeRegimeMode | null;
  ruleOverrides?: TaxRuleOverrides | null;
}): TaxRegimeProfile {
  const mode = normalizeRegimeMode(opts.regimeMode);
  const naturalId = naturalRegimeIdForYear(opts.year, opts.fraccionAnioSiguiente);
  const id: ResolvedRegimeId = mode === "auto" ? naturalId : mode;
  const ov = normalizeRuleOverrides(opts.ruleOverrides);
  const hasCustomRules = Object.keys(ov).length > 0;

  const isLey2646 = id === "ley2646";
  const usaTablaFuerzaPublica = Boolean(isLey2646 && opts.miembroFuerzaPublica);

  const base: TaxRegimeProfile = isLey2646
    ? {
        id: "ley2646",
        naturalId,
        mode,
        isOverridden: id !== naturalId || hasCustomRules,
        hasCustomRules,
        label: "Ley 2646 de 2026 (Reforma Tributaria · AG 2027+)",
        shortLabel: "Ley 2646/2026",
        lawCitation: "Ley 2646 del 24 de diciembre de 2026 (Arts. 47–54, 69, 72–75, 91–92, 114, 145–150 y 166)",
        topeExenta25Uvt: 630,
        porcentajeGlobalCedula: 0.4,
        topeGlobal40Uvt: 1180,
        dependienteAdicionalUvt: 40,
        maxDependientes: 4,
        topeFacturaElectronicaUvt: 240,
        topePatrimonioObligadoUvt: 4500,
        topeIngresosObligadoUvt: 1040,
        topeMovimientosObligadoUvt: 1400,
        topeRentaLiquidaObligadoUvt: 720,
        tabla241Variante: usaTablaFuerzaPublica ? "ley2646_fuerza_publica" : "ley2646_general",
        umbralExentoTabla241Uvt: usaTablaFuerzaPublica ? 1090 : 720,
        usaTablaFuerzaPublica,
        dividendosModo: "separado_242_10pct_300uvt",
        dividendosUmbralExentoUvt: 300,
        dividendosTarifaMarginal: 0.1,
        aplicaDescuento254_1: false,
        gmfUniversalDeduccion50: false,
        aplicaDescuento50IcaGmfConCausalidad: true,
        beneficioAuditoriaVigente: opts.year >= 2022 && opts.year <= 2026,
        criptoRegimenArt21_2: true,
        simpleMaxUvt: 130_000,
      }
    : {
        id: "ley2277",
        naturalId,
        mode,
        isOverridden: id !== naturalId || hasCustomRules,
        hasCustomRules,
        label: "Ley 2277 de 2022 (Régimen AG 2023–2026)",
        shortLabel: "Ley 2277/2022",
        lawCitation: "Ley 2277 de 2022 (Arts. 206 num. 10, 241, 242, 254-1, 336 y 592 E.T.)",
        topeExenta25Uvt: 790,
        porcentajeGlobalCedula: 0.4,
        topeGlobal40Uvt: 1340,
        dependienteAdicionalUvt: 72,
        maxDependientes: 4,
        topeFacturaElectronicaUvt: 240,
        topePatrimonioObligadoUvt: 4500,
        topeIngresosObligadoUvt: 1400,
        topeMovimientosObligadoUvt: 1400,
        topeRentaLiquidaObligadoUvt: null,
        tabla241Variante: "ley2277",
        umbralExentoTabla241Uvt: 1090,
        usaTablaFuerzaPublica: false,
        dividendosModo: "unificado_241_con_254_1",
        dividendosUmbralExentoUvt: 1090,
        dividendosTarifaMarginal: 0,
        aplicaDescuento254_1: true,
        gmfUniversalDeduccion50: true,
        aplicaDescuento50IcaGmfConCausalidad: false,
        beneficioAuditoriaVigente: opts.year >= 2022 && opts.year <= 2026,
        criptoRegimenArt21_2: false,
        simpleMaxUvt: 100_000,
      };

  return {
    ...base,
    topeExenta25Uvt: ov.topeExenta25Uvt ?? base.topeExenta25Uvt,
    topeGlobal40Uvt: ov.topeGlobal40Uvt ?? base.topeGlobal40Uvt,
    dependienteAdicionalUvt: ov.dependienteAdicionalUvt ?? base.dependienteAdicionalUvt,
    topeIngresosObligadoUvt: ov.topeIngresosObligadoUvt ?? base.topeIngresosObligadoUvt,
    topeRentaLiquidaObligadoUvt:
      ov.topeRentaLiquidaObligadoUvt !== undefined
        ? ov.topeRentaLiquidaObligadoUvt
        : base.topeRentaLiquidaObligadoUvt,
    gmfUniversalDeduccion50: ov.gmfUniversalDeduccion50 ?? base.gmfUniversalDeduccion50,
  };
}
