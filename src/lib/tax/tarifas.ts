import { pesosFromUvt, uvtFromPesos, uvtValue, pos, roundPesos, type UvtOverrides } from "./uvt.ts";

export type TaxBracket = {
  from: number;
  to: number | null;
  rate: number;
  baseUvt: number;
  plusUvt: number;
};

/** Art. 241 E.T. — personas naturales residentes (Ley 2277 de 2022 · AG ≤ 2026). */
export const ART_241: TaxBracket[] = [
  { from: 0, to: 1090, rate: 0, baseUvt: 0, plusUvt: 0 },
  { from: 1090, to: 1700, rate: 0.19, baseUvt: 1090, plusUvt: 0 },
  { from: 1700, to: 4100, rate: 0.28, baseUvt: 1700, plusUvt: 116 },
  { from: 4100, to: 8670, rate: 0.33, baseUvt: 4100, plusUvt: 788 },
  { from: 8670, to: 18970, rate: 0.35, baseUvt: 8670, plusUvt: 2296 },
  { from: 18970, to: 31000, rate: 0.37, baseUvt: 18970, plusUvt: 5901 },
  { from: 31000, to: null, rate: 0.39, baseUvt: 31000, plusUvt: 10352 },
];

/** Art. 241 E.T. — personas naturales residentes (Art. 48 Ley 2646 de 2026 · AG ≥ 2027). */
export const ART_241_2027: TaxBracket[] = [
  { from: 0, to: 720, rate: 0, baseUvt: 0, plusUvt: 0 },
  { from: 720, to: 1090, rate: 0.09, baseUvt: 720, plusUvt: 0 },
  { from: 1090, to: 1700, rate: 0.19, baseUvt: 1090, plusUvt: 33 },
  { from: 1700, to: 4100, rate: 0.28, baseUvt: 1700, plusUvt: 149 },
  { from: 4100, to: 8670, rate: 0.33, baseUvt: 4100, plusUvt: 821 },
  { from: 8670, to: 18970, rate: 0.35, baseUvt: 8670, plusUvt: 2329 },
  { from: 18970, to: 31000, rate: 0.37, baseUvt: 18970, plusUvt: 5934 },
  { from: 31000, to: null, rate: 0.39, baseUvt: 31000, plusUvt: 10385 },
];

/** Parágrafo Art. 241 E.T. — miembros de la Fuerza Pública (Art. 48 Ley 2646 de 2026 · AG ≥ 2027). */
export const ART_241_FUERZA_PUBLICA_2027: TaxBracket[] = ART_241;

/** Dividendos 2016 y anteriores gravados — tabla histórica art. 241 vigente 2016. */
export const ART_241_2016: TaxBracket[] = [
  { from: 0, to: 1090, rate: 0, baseUvt: 0, plusUvt: 0 },
  { from: 1090, to: 1700, rate: 0.19, baseUvt: 1090, plusUvt: 0 },
  { from: 1700, to: 4100, rate: 0.28, baseUvt: 1700, plusUvt: 116 },
  { from: 4100, to: null, rate: 0.33, baseUvt: 4100, plusUvt: 788 },
];

/** Art. 383 E.T. — Retención en la fuente mensual pagos laborales y pensiones (Art. 53 Ley 2646 · desde 01/01/2027). */
export const ART_383_2027: TaxBracket[] = [
  { from: 0, to: 65, rate: 0, baseUvt: 0, plusUvt: 0 },
  { from: 65, to: 95, rate: 0.09, baseUvt: 65, plusUvt: 0 },
  { from: 95, to: 150, rate: 0.19, baseUvt: 95, plusUvt: 3 },
  { from: 150, to: 360, rate: 0.28, baseUvt: 150, plusUvt: 13 },
  { from: 360, to: 640, rate: 0.33, baseUvt: 360, plusUvt: 72 },
  { from: 640, to: 945, rate: 0.35, baseUvt: 640, plusUvt: 164 },
  { from: 945, to: 2300, rate: 0.37, baseUvt: 945, plusUvt: 271 },
  { from: 2300, to: null, rate: 0.39, baseUvt: 2300, plusUvt: 772 },
];

/** Parágrafo 4 Art. 383 E.T. — Retención mensual Fuerzas Militares y Policía Nacional (Art. 53 Ley 2646). */
export const ART_383_FUERZA_PUBLICA_2027: TaxBracket[] = [
  { from: 0, to: 95, rate: 0, baseUvt: 0, plusUvt: 0 },
  { from: 95, to: 150, rate: 0.19, baseUvt: 95, plusUvt: 0 },
  { from: 150, to: 360, rate: 0.28, baseUvt: 150, plusUvt: 10 },
  { from: 360, to: 640, rate: 0.33, baseUvt: 360, plusUvt: 69 },
  { from: 640, to: 945, rate: 0.35, baseUvt: 640, plusUvt: 162 },
  { from: 945, to: 2300, rate: 0.37, baseUvt: 945, plusUvt: 268 },
  { from: 2300, to: null, rate: 0.39, baseUvt: 2300, plusUvt: 770 },
];

export type Tabla241Variante = "ley2277" | "ley2646_general" | "ley2646_fuerza_publica";

export function getArt241Table(variante: Tabla241Variante = "ley2277"): TaxBracket[] {
  if (variante === "ley2646_general") return ART_241_2027;
  if (variante === "ley2646_fuerza_publica") return ART_241_FUERZA_PUBLICA_2027;
  return ART_241;
}

export function taxFromTable(
  basePesos: number,
  year: number,
  table: TaxBracket[],
  overrides?: UvtOverrides | null,
): number {
  const uvt = uvtFromPesos(pos(basePesos), year, overrides);
  const row = table.find((b) => uvt > b.from && (b.to === null || uvt <= b.to)) ?? table[0];
  if (!row || row.rate === 0) return 0;
  const taxUvt = (uvt - row.baseUvt) * row.rate + row.plusUvt;
  return roundPesos(taxUvt * uvtValue(year, overrides));
}

export function taxArt241(
  basePesos: number,
  year: number,
  overrides?: UvtOverrides | null,
  variante?: Tabla241Variante,
): number {
  const effectiveVariante: Tabla241Variante =
    variante ?? (year >= 2027 ? "ley2646_general" : "ley2277");
  return taxFromTable(basePesos, year, getArt241Table(effectiveVariante), overrides);
}

export function taxArt241_2016(basePesos: number, year: number, overrides?: UvtOverrides | null): number {
  return taxFromTable(basePesos, year, ART_241_2016, overrides);
}

export function taxRetencionArt383_2027(
  baseMensualPesos: number,
  year = 2027,
  overrides?: UvtOverrides | null,
  fuerzaPublica = false,
): number {
  const table = fuerzaPublica ? ART_383_FUERZA_PUBLICA_2027 : ART_383_2027;
  return taxFromTable(baseMensualPesos, year, table, overrides);
}

export function findBracket(
  basePesos: number,
  year: number,
  table = ART_241,
  overrides?: UvtOverrides | null,
): TaxBracket {
  const uvt = uvtFromPesos(pos(basePesos), year, overrides);
  return table.find((b) => uvt > b.from && (b.to === null || uvt <= b.to)) ?? table[0];
}

/**
 * Descuento art. 254-1 E.T. (vigente AG 2023–2026 bajo Ley 2277; derogado para AG ≥ 2027 por Art. 166 num. 12 Ley 2646):
 * 19 % sobre exceso de 1.090 UVT de la renta líquida de dividendos.
 */
export function discountArt254_1(basePesos: number, year: number, overrides?: UvtOverrides | null): number {
  const uvt = uvtFromPesos(pos(basePesos), year, overrides);
  if (uvt <= 1090) return 0;
  return roundPesos((uvt - 1090) * 0.19 * uvtValue(year, overrides));
}

/**
 * Art. 242 E.T. modificado por Art. 49 Ley 2646 de 2026 (AG ≥ 2027):
 * - 1ª subcédula (utilidades INCRNGO num. 3 art. 49): 0 a 300 UVT = 0 %; > 300 UVT = 10 %.
 * - 2ª subcédula (utilidades gravadas par. 2 art. 49) y dividendos del exterior:
 *   primero tarifa Art. 240 (35 % o tarifa aplicable) y sobre el remanente disminuido ese impuesto,
 *   se aplica la tarifa del inciso 1 (10 % sobre el exceso del cupo único de 300 UVT de la cédula).
 */
export function taxDividendosArt242_2027(opts: {
  subcedula1: number;
  subcedula2: number;
  tarifaSub2?: number;
  exteriorNeto: number;
  year: number;
  overrides?: UvtOverrides | null;
}) {
  const rate240 = opts.tarifaSub2 && opts.tarifaSub2 > 0 ? opts.tarifaSub2 : 0.35;
  const exento300Pesos = pesosFromUvt(300, opts.year, opts.overrides);
  let cupoExento = exento300Pesos;

  const consumeCupo = (monto: number) => {
    const clean = roundPesos(pos(monto));
    const usado = Math.min(clean, cupoExento);
    cupoExento -= usado;
    return roundPesos(pos(clean - usado));
  };

  // 1ª Subcédula nacional (Casilla 107)
  const gravableSub1 = consumeCupo(opts.subcedula1);
  const imp10Sub1 = roundPesos(gravableSub1 * 0.1);

  // 2ª Subcédula nacional (Casilla 108)
  const sub2 = roundPesos(pos(opts.subcedula2));
  const imp240Sub2 = roundPesos(sub2 * rate240);
  const remanenteSub2 = roundPesos(pos(sub2 - imp240Sub2));
  const gravableSub2 = consumeCupo(remanenteSub2);
  const imp10Sub2 = roundPesos(gravableSub2 * 0.1);

  // Dividendos del exterior netos (Casilla 109 - Casilla 110)
  const extNeto = roundPesos(pos(opts.exteriorNeto));
  const imp240Ext = roundPesos(extNeto * rate240);
  const remanenteExt = roundPesos(pos(extNeto - imp240Ext));
  const gravableExt = consumeCupo(remanenteExt);
  const imp10Ext = roundPesos(gravableExt * 0.1);

  return {
    imp10Sub1,
    imp240Sub2,
    imp10Sub2,
    imp240Ext,
    imp10Ext,
    casilla118: roundPesos(imp10Sub1 + imp240Sub2 + imp10Sub2),
    casilla120: roundPesos(imp240Ext + imp10Ext),
  };
}
