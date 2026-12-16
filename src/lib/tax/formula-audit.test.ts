import assert from "node:assert/strict";
import { test } from "node:test";
import type { Workbook as ExcelWorkbook, Worksheet } from "exceljs";
import { calcularSancionExtemporaneidad } from "./auditoria-sanciones.ts";
import { calcularComparacionPatrimonial } from "./comparacion-patrimonial.ts";
import { compute } from "./engine.ts";
import {
  buildStyledFormulario210Workbook,
  CASILLAS_OFICIALES_210,
  STYLED_SHEET1_CASILLA_ADDR,
} from "./export-dian.ts";
import { CASILLA_NOMBRES_CLAROS, FORMULAS_EXPLICADAS_210 } from "./instructivo-dian.ts";
import { ART_241, ART_241_2016, discountArt254_1, taxArt241, taxArt241_2016 } from "./tarifas.ts";
import { emptyDeclaration, type Declaration } from "./types.ts";
import { pesosFromUvt } from "./uvt.ts";

/**
 * Evaluador determinista de fórmulas Excel generadas por el entregable oficial 210
 * (soporta referencias locales, referencias entre hojas 'Hoja'!A1, rangos SUM(A1:A5),
 * MAX, MIN, IF, AND, ROUND y aritmética básica).
 */
function evalExcelWorkbookFormulas(wb: ExcelWorkbook) {
  const cache = new Map<string, number | string>();

  function getCellRaw(sheet: Worksheet, addr: string): number | string {
    const key = `${sheet.name}!${addr}`;
    if (cache.has(key)) return cache.get(key)!;
    const cell = sheet.getCell(addr);
    const val = cell.value as any;
    if (val === null || val === undefined) return 0;
    if (typeof val === "number" || typeof val === "string") return val;
    if (typeof val === "object" && typeof val.formula === "string") {
      const computed = evaluateFormula(sheet, val.formula);
      cache.set(key, computed);
      return computed;
    }
    return 0;
  }

  function expandRange(sheet: Worksheet, rangeStr: string): number[] {
    const [a, b] = rangeStr.split(":");
    const mA = /^([A-Z]+)(\d+)$/.exec(a.trim());
    const mB = /^([A-Z]+)(\d+)$/.exec(b.trim());
    if (!mA || !mB) throw new Error(`Rango inválido: ${rangeStr}`);
    const colToNum = (c: string) =>
      c.split("").reduce((acc, ch) => acc * 26 + (ch.charCodeAt(0) - 64), 0);
    const numToCol = (n: number) => {
      let s = "";
      let k = n;
      while (k > 0) {
        const rem = (k - 1) % 26;
        s = String.fromCharCode(65 + rem) + s;
        k = Math.floor((k - 1) / 26);
      }
      return s;
    };
    const c1 = colToNum(mA[1]);
    const r1 = Number(mA[2]);
    const c2 = colToNum(mB[1]);
    const r2 = Number(mB[2]);
    const out: number[] = [];
    for (let r = r1; r <= r2; r++) {
      for (let c = c1; c <= c2; c++) {
        const v = getCellRaw(sheet, `${numToCol(c)}${r}`);
        out.push(typeof v === "number" ? v : Number(v) || 0);
      }
    }
    return out;
  }

  function evaluateFormula(sheet: Worksheet, expr: string): number | string {
    let s = expr.trim();

    // Reemplazar referencias entre hojas: 'Nombre Hoja'!A1
    s = s.replace(/'([^']+)'!([A-Z]+\d+)/g, (_m, shName: string, addr: string) => {
      const targetSheet = wb.getWorksheet(shName);
      if (!targetSheet) throw new Error(`Hoja no encontrada en fórmula: ${shName}`);
      const v = getCellRaw(targetSheet, addr);
      return typeof v === "string" ? JSON.stringify(v) : String(v);
    });

    // Reemplazar SUM(A1:B5)
    s = s.replace(/SUM\(([A-Z]+\d+:[A-Z]+\d+)\)/g, (_m, rng: string) => {
      const vals = expandRange(sheet, rng);
      return String(vals.reduce((acc, x) => acc + x, 0));
    });

    // Reemplazar referencias locales A1 (evitando strings entre comillas)
    const parts = s.split(/("[^"]*")/g);
    s = parts
      .map((part) => {
        if (part.startsWith('"')) return part;
        return part.replace(/\b([A-Z]{1,2}\d+)\b/g, (_m, addr: string) => {
          const v = getCellRaw(sheet, addr);
          return typeof v === "string" ? JSON.stringify(v) : String(v);
        });
      })
      .join("");

    const ROUND = (x: number, digits: number) => {
      const factor = Math.pow(10, digits);
      return Math.round(x * factor) / factor;
    };
    const MAX = (...args: number[]) => Math.max(...args);
    const MIN = (...args: number[]) => Math.min(...args);
    const AND = (...args: boolean[]) => args.every(Boolean);
    const IF = <T, U>(cond: boolean, a: T, b: U) => (cond ? a : b);

    // Convertir `=` de comparación Excel en `===` solo fuera de <=, >=, !=
    const jsExpr = s.replace(/(?<![<>!=])=(?!=)/g, "===");
    const fn = new Function("MAX", "MIN", "ROUND", "AND", "IF", `"use strict"; return (${jsExpr});`);
    return fn(MAX, MIN, ROUND, AND, IF) as number | string;
  }

  const discrepancies: string[] = [];
  let formulaCount = 0;

  for (const sheet of wb.worksheets) {
    sheet.eachRow((row) => {
      row.eachCell((cell) => {
        const val = cell.value as any;
        if (val && typeof val === "object" && typeof val.formula === "string") {
          formulaCount++;
          const evaluated = evaluateFormula(sheet, val.formula);
          // ExcelJS omite `result` en el getter cuando el valor cacheado es 0
          const cached = val.result === undefined ? 0 : val.result;
          if (typeof evaluated === "number" && typeof cached === "number") {
            if (!Number.isFinite(evaluated) || Math.abs(evaluated - cached) > 0.02) {
              discrepancies.push(
                `${sheet.name}!${cell.address} [${val.formula}]: evaluado=${evaluated} vs cacheado=${cached}`,
              );
            }
          } else if (evaluated !== cached) {
            discrepancies.push(
              `${sheet.name}!${cell.address} [${val.formula}]: evaluado=${JSON.stringify(evaluated)} vs cacheado=${JSON.stringify(cached)}`,
            );
          }
        }
      });
    });
  }

  return { formulaCount, discrepancies };
}

/** Construye 7 perfiles reales y extremos para auditar cada fórmula del Formulario 210. */
function buildAuditScenarios(): Array<{ name: string; d: Declaration }> {
  // 1. Asalariado con dependientes, vivienda, prepagada, AFC, 1 % FE y retenciones
  const s1 = emptyDeclaration(2025);
  s1.identity.nit = "1020304050";
  s1.identity.aniosDeclarando = 3;
  s1.patrimonio.efectivo = 25_000_000;
  s1.patrimonio.inmuebles = 380_000_000;
  s1.patrimonio.obligacionesFinancieras = 140_000_000;
  s1.trabajo.salarios = 160_000_000;
  s1.trabajo.cesantiasPagadas = 12_000_000;
  s1.trabajo.promedioMensual6m = 13_000_000;
  s1.trabajo.aportesSaludObligatorios = 6_400_000;
  s1.trabajo.aportesPensionObligatorios = 6_400_000;
  s1.trabajo.aportesAfcFvpAvc = 15_000_000;
  s1.trabajo.interesesVivienda = 18_000_000;
  s1.trabajo.medicinaPrepagada = 7_500_000;
  s1.trabajo.gmf = 1_200_000;
  s1.trabajo.dependientes = 2;
  s1.trabajo.comprasFacturaElectronica = 60_000_000;
  s1.extra.retenciones = 14_000_000;

  // 2. Independiente con honorarios + costos > 60 % (Casilla 140 = X) y pérdida en capital
  const s2 = emptyDeclaration(2026);
  s2.identity.aniosDeclarando = 2;
  s2.honorarios.usarCostos = true;
  s2.honorarios.ingresos = 240_000_000;
  s2.honorarios.aportesSalud = 12_000_000;
  s2.honorarios.aportesPension = 15_000_000;
  s2.honorarios.costos = 150_000_000; // 62.5 % > 60 % -> Casilla 140 = 1
  s2.honorarios.dependientes = 3;
  s2.capital.arrendamientos = 10_000_000;
  s2.capital.costos = 18_000_000; // Genera pérdida líquida en Casilla 71
  s2.noLaborales.ventas = 90_000_000;
  s2.noLaborales.devoluciones = 5_000_000;
  s2.noLaborales.costos = 45_000_000;
  s2.noLaborales.compensacionPerdidas = 8_000_000;

  // 3. Contribuyente de ingresos altos (Tramo 4: 4.100–8.670 UVT -> valida constante 788 UVT!)
  const s3 = emptyDeclaration(2025);
  s3.identity.aniosDeclarando = 3;
  s3.trabajo.salarios = 450_000_000;
  s3.trabajo.aportesSaludObligatorios = 14_000_000;
  s3.trabajo.aportesPensionObligatorios = 18_000_000;
  s3.capital.arrendamientos = 60_000_000;
  s3.capital.ecePasiva = 20_000_000;
  s3.dividendos.subcedula1 = 80_000_000; // Activa descuento 19 % Art. 254-1
  s3.dividendos.subcedula2 = 30_000_000; // 35 % Art. 240 en Casilla 118
  s3.dividendos.exterior = 25_000_000;
  s3.dividendos.exentasExterior = 5_000_000;
  s3.descuentos.donaciones = 12_000_000;
  s3.descuentos.impuestosExterior = 4_000_000;
  s3.extra.retenciones = 50_000_000;
  s3.extra.aporteVoluntario = 1_000_000;

  // 4. Pensionado + Ganancias ocasionales (venta vivienda + lotería + exceso impuesto exterior GO)
  const s4 = emptyDeclaration(2026);
  s4.pensiones.ingresos = 750_000_000; // Supera 12.000 UVT anuales -> genera base en 103
  s4.pensiones.incrngo = 90_000_000;
  s4.pensiones.meses = 12;
  s4.gananciasOcasionales.enajenacionActivos = 200_000_000;
  s4.gananciasOcasionales.costos = 120_000_000;
  s4.gananciasOcasionales.loterias = 20_000_000;
  s4.gananciasOcasionales.impuestoExterior = 99_000_000; // Debe toparse en Casilla 127 (Art. 254 E.T.)
  s4.extra.retenciones = 4_000_000;

  // 5. Renta presuntiva > Renta líquida ordinaria (activa Casilla 117 en lugar de 116)
  const s5 = emptyDeclaration(2025);
  s5.extra.rentaPresuntivaManual = 180_000_000;
  s5.extra.sanciones = 1_500_000;

  // 6. Saldo a favor con Aporte Voluntario Art. 244-1 (136 = 0, 137 > 0, 141 > 0 -> 980 = 141)
  const s6 = emptyDeclaration(2026);
  s6.trabajo.salarios = 95_000_000;
  s6.trabajo.aportesSaludObligatorios = 3_800_000;
  s6.trabajo.aportesPensionObligatorios = 3_800_000;
  s6.extra.retenciones = 9_000_000;
  s6.extra.aporteVoluntario = 250_000;

  // 7. Año futuro 2030 con dividendos 2016 y compensaciones 2018
  const s7 = emptyDeclaration(2030);
  s7.trabajo.salarios = 320_000_000;
  s7.dividendos.div2016 = 250_000_000;
  s7.dividendos.incrngo2016 = 10_000_000;
  s7.extra.compensacionPerdidas2018 = 15_000_000;
  s7.extra.compensacionExcesoPresuntiva = 5_000_000;
  s7.extra.rentasGravables = 12_000_000;
  s7.extra.anticipoAnterior = 4_000_000;
  s7.extra.saldoFavorAnterior = 3_000_000;

  return [
    { name: "1. Asalariado integral con beneficios", d: s1 },
    { name: "2. Independiente >60% costos + pérdida capital + no laborales", d: s2 },
    { name: "3. Ingresos altos (Tramo 4 - 788 UVT) + dividendos + descuentos", d: s3 },
    { name: "4. Pensionado + GO mixta (15%/20%) + tope crédito exterior GO", d: s4 },
    { name: "5. Renta presuntiva > ordinaria (Casilla 117) + sanciones", d: s5 },
    { name: "6. Saldo a favor + Aporte voluntario Art. 244-1 (Casilla 980)", d: s6 },
    { name: "7. Año futuro 2030 + dividendos 2016 + compensaciones 94/95/96", d: s7 },
  ];
}

test("Tabla Art. 241 E.T. y Art. 241-2016: continuidad exacta y constante 788 UVT (Ley 2277 / DIAN)", () => {
  const uvt = pesosFromUvt(1, 2025);
  assert.equal(ART_241[3].plusUvt, 788, "Tramo 4 Art. 241 debe sumar exactamente 788 UVT");
  assert.equal(ART_241_2016[3].plusUvt, 788, "Tramo 4 Art. 241-2016 debe sumar exactamente 788 UVT");

  // Verificar continuidad en todos los saltos de tramo (diferencia máxima de 1 UVT por redondeo de tabla legal)
  const boundaries = [1090, 1700, 4100, 8670, 18970, 31000];
  for (const b of boundaries) {
    const left = taxArt241(b * uvt, 2025);
    const right = taxArt241((b + 0.001) * uvt, 2025);
    assert.ok(
      Math.abs(right - left) <= uvt,
      `Discontinuidad en frontera ${b} UVT: izq=${left}, der=${right}`,
    );
  }

  // Verificar cálculo exacto en 5.000 UVT: (5000 - 4100) * 0.33 + 788 = 297 + 788 = 1085 UVT
  const tax5000 = taxArt241(5000 * uvt, 2025);
  assert.equal(tax5000, Math.round(1085 * uvt));
  assert.equal(taxArt241_2016(5000 * uvt, 2025), Math.round(1085 * uvt));

  // Verificar descuento Art. 254-1: 0 bajo 1.090 UVT, 19 % sobre exceso
  assert.equal(discountArt254_1(1090 * uvt, 2025), 0);
  assert.equal(discountArt254_1(2090 * uvt, 2025), Math.round(1000 * 0.19 * uvt));
});

test("Auditoría integral de todas las identidades matemáticas del Formulario 210 (7 perfiles)", () => {
  for (const { name, d } of buildAuditScenarios()) {
    const c = compute(d);
    const C = c.casillas;
    const g = (n: number) => C[n] ?? 0;

    // Patrimonio
    assert.equal(g(31), Math.max(0, g(29) - g(30)), `${name}: Cas. 31`);
    // Trabajo
    assert.equal(g(34), Math.max(0, g(32) - g(33)), `${name}: Cas. 34`);
    assert.equal(g(37), g(35) + g(36), `${name}: Cas. 37`);
    assert.equal(g(40), g(38) + g(39), `${name}: Cas. 40`);
    assert.equal(g(42), Math.max(0, g(34) - g(41)), `${name}: Cas. 42`);
    // Honorarios
    assert.equal(g(46), Math.max(0, g(43) - g(44) - g(45)), `${name}: Cas. 46`);
    assert.equal(g(49), g(47) + g(48), `${name}: Cas. 49`);
    assert.equal(g(52), g(50) + g(51), `${name}: Cas. 52`);
    assert.equal(g(54), Math.max(0, g(43) - g(44) - g(45) - g(53)), `${name}: Cas. 54`);
    assert.equal(g(55), Math.max(0, g(44) + g(45) - g(43)), `${name}: Cas. 55`);
    assert.equal(g(57), Math.max(0, g(54) - g(56)), `${name}: Cas. 57`);
    // Capital
    assert.equal(g(61), Math.max(0, g(58) - g(59) - g(60)), `${name}: Cas. 61`);
    assert.equal(g(65), g(63) + g(64), `${name}: Cas. 65`);
    assert.equal(g(68), g(66) + g(67), `${name}: Cas. 68`);
    assert.equal(g(70), Math.max(0, g(58) + g(62) - g(59) - g(60) - g(69)), `${name}: Cas. 70`);
    assert.equal(g(71), Math.max(0, g(59) + g(60) - g(58) - g(62)), `${name}: Cas. 71`);
    assert.equal(g(73), Math.max(0, g(70) - g(72)), `${name}: Cas. 73`);
    // No laborales
    assert.equal(g(78), Math.max(0, g(74) - g(75) - g(76) - g(77)), `${name}: Cas. 78`);
    assert.equal(g(82), g(80) + g(81), `${name}: Cas. 82`);
    assert.equal(g(85), g(83) + g(84), `${name}: Cas. 85`);
    assert.equal(g(87), Math.max(0, g(74) + g(79) - g(75) - g(76) - g(77) - g(86)), `${name}: Cas. 87`);
    assert.equal(g(88), Math.max(0, g(75) + g(76) + g(77) - g(74) - g(79)), `${name}: Cas. 88`);
    assert.equal(g(90), Math.max(0, g(87) - g(89)), `${name}: Cas. 90`);
    // Depuración cédula general
    assert.equal(g(91), g(41) + g(42) + g(53) + g(57) + g(69) + g(73) + g(86) + g(90), `${name}: Cas. 91`);
    assert.equal(g(92), g(28) + g(41) + g(53) + g(69) + g(86) + g(139), `${name}: Cas. 92`);
    assert.equal(g(93), Math.max(0, g(91) - g(92)), `${name}: Cas. 93`);
    assert.equal(g(97), Math.max(0, g(93) + g(96) - g(94) - g(95)), `${name}: Cas. 97`);
    // Pensiones
    assert.equal(g(101), Math.max(0, g(99) - g(100)), `${name}: Cas. 101`);
    assert.equal(g(103), Math.max(0, g(101) - g(102)), `${name}: Cas. 103`);
    // Dividendos & Base Art. 241
    assert.equal(g(106), Math.max(0, g(104) - g(105)), `${name}: Cas. 106`);
    assert.equal(g(111), Math.max(0, Math.max(g(97), g(98)) + g(103) + g(107) + g(108) - g(118)), `${name}: Cas. 111`);
    // Ganancias ocasionales
    assert.equal(g(115), Math.max(0, g(112) - g(113) - g(114)), `${name}: Cas. 115`);
    // Liquidación privada
    assert.equal(g(121), g(116) + g(117) + g(118) + g(119) + g(120), `${name}: Cas. 121`);
    assert.equal(g(125), Math.min(g(121), g(122) + g(123) + g(124)), `${name}: Cas. 125`);
    assert.equal(g(126), Math.max(0, g(121) - g(125)), `${name}: Cas. 126`);
    assert.ok(g(128) <= g(127), `${name}: Cas. 128 no puede exceder Cas. 127 (Art. 254 E.T.)`);
    assert.equal(g(129), Math.max(0, g(126) + g(127) - g(128)), `${name}: Cas. 129`);
    assert.equal(g(134), Math.max(0, g(129) + g(133) - g(130) - g(131) - g(132)), `${name}: Cas. 134`);
    assert.equal(g(136), Math.max(0, g(129) + g(133) + g(135) - g(130) - g(131) - g(132)), `${name}: Cas. 136`);
    assert.equal(g(137), Math.max(0, g(130) + g(131) + g(132) - g(129) - g(133) - g(135)), `${name}: Cas. 137`);
    assert.ok(!(g(136) > 0 && g(137) > 0), `${name}: 136 y 137 son mutuamente excluyentes`);
    assert.equal(g(980), g(136) + g(141), `${name}: Cas. 980 = 136 + 141`);
    // Topes absolutos
    assert.ok(g(28) <= pesosFromUvt(240, d.year) + 1, `${name}: Cas. 28 <= 240 UVT`);
    assert.ok(g(138) <= 4, `${name}: Cas. 138 <= 4 dependientes`);
    assert.ok(g(139) <= pesosFromUvt(288, d.year) + 1, `${name}: Cas. 139 <= 288 UVT`);
  }
});

test("Evaluación en vivo de TODAS las fórmulas Excel de las 5 hojas en los 7 escenarios (0 discrepancias)", async () => {
  for (const { name, d } of buildAuditScenarios()) {
    const c = compute(d);
    const wb = await buildStyledFormulario210Workbook(d, c);
    const { formulaCount, discrepancies } = evalExcelWorkbookFormulas(wb);

    assert.ok(formulaCount > 200, `${name}: debe evaluar más de 200 fórmulas en las 5 hojas (evaluó ${formulaCount})`);
    assert.deepEqual(discrepancies, [], `${name}: discrepancias en fórmulas Excel:\n${discrepancies.join("\n")}`);

    // Verificar que Hoja 1 Casilla 116+117 coincide con Hoja 4 Tramo Activo (tolerancia 1.000 COP por redondeo Art. 577)
    const ws1 = wb.getWorksheet("Formulario 210 DIAN")!;
    const ws4 = wb.getWorksheet("Tabla Progresiva Art. 241")!;
    const v116 = (ws1.getCell(STYLED_SHEET1_CASILLA_ADDR[116]).value as number) ?? 0;
    const v117 = (ws1.getCell(STYLED_SHEET1_CASILLA_ADDR[117]).value as number) ?? 0;
    let ws4TotalTax = 0;
    let activeRows = 0;
    for (let r = 10; r <= 16; r++) {
      const st = (ws4.getCell(r, 7).value as any)?.result;
      const tx = (ws4.getCell(r, 8).value as any)?.result ?? 0;
      if (st === "TRAMO ACTIVO") activeRows++;
      ws4TotalTax += tx;
    }
    assert.equal(activeRows, 1, `${name}: Hoja 4 debe activar exactamente 1 tramo`);
    assert.ok(
      Math.abs(ws4TotalTax - (v116 + v117)) <= 1000,
      `${name}: Hoja 4 (${ws4TotalTax}) debe coincidir con Casillas 116+117 (${v116 + v117})`,
    );
  }
});

test("Coherencia de instructivos, etiquetas oficiales y módulos auxiliares (Comparación Patrimonial y Sanciones Art. 641)", () => {
  // Casillas 44, 45, 91, 92, 93, 111, 980 sin errores heredados
  assert.match(CASILLA_NOMBRES_CLAROS[44], /no constitutivos/i);
  assert.match(CASILLA_NOMBRES_CLAROS[45], /costos/i);
  assert.deepEqual(FORMULAS_EXPLICADAS_210[111].casillasInvolucradas, [97, 98, 103, 107, 108, 118]);
  assert.deepEqual(FORMULAS_EXPLICADAS_210[980].casillasInvolucradas, [136, 141]);
  const meta111 = CASILLAS_OFICIALES_210.find((x) => x.num === 111);
  assert.ok(meta111?.formula?.includes("108") && meta111?.formula?.includes("118"));

  // Comparación patrimonial lee Casillas 76 (INCRNGO no lab), 114 (GO exenta) y 115 (GO gravable)
  const d = emptyDeclaration(2025);
  d.patrimonio.patrimonioLiquidoAnterior = 100_000_000;
  d.patrimonio.cuentas = 180_000_000;
  d.noLaborales.ventas = 50_000_000;
  d.noLaborales.incrngo = 8_000_000;
  d.gananciasOcasionales.enajenacionActivos = 100_000_000;
  d.gananciasOcasionales.costos = 30_000_000;
  d.gananciasOcasionales.goNoGravadas = 20_000_000;
  const c = compute(d);
  const comp = calcularComparacionPatrimonial(d, c);
  assert.equal(comp.incrngo, 8_000_000);
  assert.equal(comp.gananciaOcasionalNeta, 50_000_000); // Casilla 115
  assert.equal(comp.ingresosNoGravadosGO, 20_000_000); // Casilla 114

  // Extemporaneidad sin impuesto a cargo (Art. 641 inc. 3 E.T.): tope 5 % de ingresos o 2.500 UVT
  const sanc = calcularSancionExtemporaneidad({
    fechaVencimiento: "2026-08-15",
    fechaPresentacion: "2028-08-15", // 24 meses -> 12 % bruto, debe toparse al 5 % de ingresos
    impuestoCargo: 0,
    ingresosBrutos: 100_000_000,
    yearPresentacion: 2026,
  });
  assert.equal(sanc.sancionPlena, 5_000_000);
});
