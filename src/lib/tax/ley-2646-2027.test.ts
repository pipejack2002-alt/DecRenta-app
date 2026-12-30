import assert from "node:assert/strict";
import { test } from "node:test";
import type { Workbook as ExcelWorkbook, Worksheet } from "exceljs";
import {
  calcularBeneficioAuditoria,
  calcularSancionExtemporaneidad,
} from "./auditoria-sanciones.ts";
import { calcularComparacionPatrimonial } from "./comparacion-patrimonial.ts";
import { compute } from "./engine.ts";
import {
  buildStyledFormulario210Workbook,
  STYLED_SHEET1_CASILLA_ADDR,
} from "./export-dian.ts";
import { resolveTaxRegime } from "./regimes.ts";
import {
  ART_241_2027,
  taxArt241,
  taxDividendosArt242_2027,
  taxRetencionArt383_2027,
} from "./tarifas.ts";
import { emptyDeclaration } from "./types.ts";
import { officialUvt, pesosFromUvt } from "./uvt.ts";

function evalWorkbookFormulas(wb: ExcelWorkbook) {
  const cache = new Map<string, number | string>();

  function getCellRaw(sheet: Worksheet, addr: string): number | string {
    const key = `${sheet.name}!${addr}`;
    if (cache.has(key)) return cache.get(key)!;
    const cell = sheet.getCell(addr);
    const val = cell.value as unknown as { formula?: string } | number | string | null;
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
    s = s.replace(/'([^']+)'!([A-Z]+\d+)/g, (_m, shName: string, addr: string) => {
      const targetSheet = wb.getWorksheet(shName);
      if (!targetSheet) throw new Error(`Hoja no encontrada: ${shName}`);
      const v = getCellRaw(targetSheet, addr);
      return typeof v === "string" ? JSON.stringify(v) : String(v);
    });
    s = s.replace(/SUM\(([A-Z]+\d+:[A-Z]+\d+)\)/g, (_m, rng: string) => {
      const vals = expandRange(sheet, rng);
      return String(vals.reduce((acc, x) => acc + x, 0));
    });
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

    const jsExpr = s.replace(/(?<![<>!=])=(?!=)/g, "===");
    const fn = new Function("MAX", "MIN", "ROUND", "AND", "IF", `"use strict"; return (${jsExpr});`);
    return fn(MAX, MIN, ROUND, AND, IF) as number | string;
  }

  const discrepancies: string[] = [];
  let formulaCount = 0;

  for (const sheet of wb.worksheets) {
    sheet.eachRow((row) => {
      row.eachCell((cell) => {
        const val = cell.value as unknown as { formula?: string; result?: number | string } | null;
        if (val && typeof val === "object" && typeof val.formula === "string") {
          formulaCount++;
          const evaluated = evaluateFormula(sheet, val.formula);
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

test("UVT 2027 oficial ($55.673, Res. DIAN 000045/2026) e irretroactividad AG 2026 vs AG 2027", () => {
  assert.equal(officialUvt(2026), 52_374);
  assert.equal(officialUvt(2027), 55_673);

  // AG 2026 presentado en 2027: aplica Ley 2277 con UVT 2026 ($52.374) y sanciones con UVT 2027 ($55.673)
  const d2026 = emptyDeclaration(2026);
  const c2026 = compute(d2026);
  assert.equal(c2026.regime.id, "ley2277");
  assert.equal(c2026.uvt, 52_374);
  assert.equal(c2026.uvtFiling, 55_673);
  assert.equal(c2026.regime.topeGlobal40Uvt, 1340);
  assert.equal(c2026.regime.topeExenta25Uvt, 790);
  assert.equal(c2026.regime.dependienteAdicionalUvt, 72);

  // AG 2026 con Casilla 27 (fracción año gravable siguiente = 2027): activa Ley 2646 automáticamente
  d2026.identity.fraccionAnioSiguiente = true;
  const cFrac = compute(d2026);
  assert.equal(cFrac.regime.id, "ley2646");

  // AG 2027: aplica Ley 2646 con UVT 2027 ($55.673)
  const d2027 = emptyDeclaration(2027);
  const c2027 = compute(d2027);
  assert.equal(c2027.regime.id, "ley2646");
  assert.equal(c2027.uvt, 55_673);
  assert.equal(c2027.regime.topeGlobal40Uvt, 1180);
  assert.equal(c2027.regime.topeExenta25Uvt, 630);
  assert.equal(c2027.regime.dependienteAdicionalUvt, 40);
  assert.equal(c2027.regime.topeIngresosObligadoUvt, 1040);
  assert.equal(c2027.regime.topeRentaLiquidaObligadoUvt, 720);
  assert.equal(c2027.regime.umbralExentoTabla241Uvt, 720);

  // Selector manual + overrides finos de parámetros UVT
  const customReg = resolveTaxRegime({
    year: 2026,
    regimeMode: "ley2646",
    ruleOverrides: { topeGlobal40Uvt: 1100, dependienteAdicionalUvt: 50 },
  });
  assert.equal(customReg.id, "ley2646");
  assert.equal(customReg.isOverridden, true);
  assert.equal(customReg.hasCustomRules, true);
  assert.equal(customReg.topeGlobal40Uvt, 1100);
  assert.equal(customReg.dependienteAdicionalUvt, 50);
});

test("Tabla Art. 241 (8 tramos Ley 2646 + Parágrafo Fuerza Pública) y Retención Art. 383 (>65 UVT)", () => {
  const uvt = 55_673;
  assert.equal(ART_241_2027.length, 8);
  assert.deepEqual(
    ART_241_2027.map((b) => b.plusUvt),
    [0, 0, 33, 149, 821, 2329, 5934, 10385],
  );

  // Continuidad en fronteras de los 8 tramos (tolerancia <= 1 UVT por redondeo legal en tabla)
  for (const b of [720, 1090, 1700, 4100, 8670, 18970, 31000]) {
    const left = taxArt241(b * uvt, 2027, null, "ley2646_general");
    const right = taxArt241((b + 0.001) * uvt, 2027, null, "ley2646_general");
    assert.ok(Math.abs(right - left) <= uvt, `Discontinuidad en ${b} UVT: ${left} vs ${right}`);
  }

  // En 1.000 UVT: general paga (1000 - 720) * 9% = 25.2 UVT; Fuerza Pública paga $0
  assert.equal(
    taxArt241(1000 * uvt, 2027, null, "ley2646_general"),
    Math.round(25.2 * uvt),
  );
  assert.equal(taxArt241(1000 * uvt, 2027, null, "ley2646_fuerza_publica"), 0);

  // Art. 383 mensual 2027: en 80 UVT general retiene (80 - 65) * 9% = 1.35 UVT; Fuerza Pública $0
  assert.equal(taxRetencionArt383_2027(80 * uvt, 2027, null, false), Math.round(1.35 * uvt));
  assert.equal(taxRetencionArt383_2027(80 * uvt, 2027, null, true), 0);
});

test("Recorte cedular Ley 2646 (Arts. 47, 51, 52 y 54): 630 UVT exenta 25%, 1.180 UVT global 40%, 40 UVT dependientes y tope 1.040 UVT", () => {
  const uvt = 55_673;

  // 1. Tope de obligación de declarar por ingresos brutos: 1.100 UVT obliga en 2027 (>=1.040) pero no en 2026 (<1.400)
  const dTopes27 = emptyDeclaration(2027);
  dTopes27.trabajo.salarios = 1100 * uvt;
  assert.equal(compute(dTopes27).obligado, true);

  const dTopes26 = emptyDeclaration(2026);
  dTopes26.trabajo.salarios = 1100 * 52_374;
  assert.equal(compute(dTopes26).obligado, false);

  // 2. Asalariado de ingresos altos en AG 2027: verifica topes exactos de 630 UVT, 1.180 UVT y 4 x 40 = 160 UVT
  const d = emptyDeclaration(2027);
  d.trabajo.salarios = 400_000_000;
  d.trabajo.aportesSaludObligatorios = 16_000_000;
  d.trabajo.aportesPensionObligatorios = 16_000_000;
  d.trabajo.aportesAfcFvpAvc = 60_000_000;
  d.trabajo.dependientes = 4;
  d.trabajo.comprasFacturaElectronica = 200_000_000; // 1% = 2M < 240 UVT

  const c = compute(d);
  assert.equal(c.casillas[36], pesosFromUvt(630, 2027), "Exenta 25% debe toparse en 630 UVT");
  assert.equal(c.casillas[41], pesosFromUvt(1180, 2027), "Límite 40% debe toparse en 1.180 UVT");
  assert.equal(c.casillas[139], pesosFromUvt(160, 2027), "4 dependientes x 40 UVT = 160 UVT");
  assert.equal(c.casillas[28], 2_000_000, "1% FE intacto");
  assert.equal(
    c.casillas[92],
    pesosFromUvt(1180, 2027) + pesosFromUvt(160, 2027) + 2_000_000,
  );
});

test("Desacople de dividendos (Arts. 49, 50 y 166 Ley 2646) y nuevo descuento 50% ICA/GMF con causalidad (Art. 69 -> Art. 115 E.T.)", () => {
  const uvt = 55_673;

  // Cálculo directo Art. 242 2027: 500 UVT en subcédula 1 -> 300 UVT al 0%, 200 UVT al 10% = 20 UVT
  const divOnly = taxDividendosArt242_2027({
    subcedula1: 500 * uvt,
    subcedula2: 100 * uvt, // 35% Art. 240 = 35 UVT; remanente 65 UVT al 10% = 6.5 UVT (cupo 300 ya agotado)
    exteriorNeto: 0,
    year: 2027,
  });
  assert.equal(divOnly.imp10Sub1, Math.round(20 * uvt));
  assert.equal(divOnly.imp240Sub2, Math.round(35 * uvt));
  assert.equal(divOnly.imp10Sub2, Math.round(6.5 * uvt));
  assert.equal(divOnly.casilla118, Math.round(61.5 * uvt));

  // Integración en compute(d): Casilla 111 NO incluye dividendos, Art. 254-1 es $0, e ICA/GMF con causalidad descuenta 50% en Casilla 124
  const d = emptyDeclaration(2027);
  d.trabajo.salarios = 150_000_000;
  d.trabajo.gmf = 2_000_000; // Sin causalidad -> $0 deducción en Casilla 39 y $0 descuento
  d.dividendos.subcedula1 = 100_000_000; // > 1.090 UVT: en Ley 2277 daría descuento 254-1; en Ley 2646 da $0 descuento
  d.descuentos.icaConCausalidad = 4_000_000;
  d.descuentos.gmfConCausalidad = 2_000_000;

  const c = compute(d);
  assert.equal(c.casillas[39], 0, "GMF sin causalidad no se deduce en Casilla 39 bajo Ley 2646");
  assert.equal(c.casillas[111], c.casillas[97], "Casilla 111 excluye dividendos 2017+ en Ley 2646");
  assert.equal(c.casillas[124], 3_000_000, "50% de (4M ICA + 2M GMF) = 3M de descuento en Casilla 124");
});

test("Alivio transitorio sanciones/mora 5% (Arts. 146-147), expiración auditoría Art. 689-3, normalización y cripto Art. 21-2", () => {
  // 1. Alivio Ley 2646: obligación vencida antes del 30/09/2026 pagada antes del 30/06/2027
  const sinAlivio = calcularSancionExtemporaneidad({
    fechaVencimiento: "2026-08-20",
    fechaPresentacion: "2027-03-20",
    impuestoCargo: 40_000_000,
    aplicaAlivioLey2646: false,
    yearPresentacion: 2027,
  });
  const conAlivio = calcularSancionExtemporaneidad({
    fechaVencimiento: "2026-08-20",
    fechaPresentacion: "2027-03-20",
    impuestoCargo: 40_000_000,
    aplicaAlivioLey2646: true,
    yearPresentacion: 2027,
  });
  assert.equal(conAlivio.elegibleAlivioLey2646, true);
  assert.equal(conAlivio.aplicaAlivioLey2646, true);
  assert.equal(conAlivio.tasaEfectivaAnualUsura, 5);
  assert.ok(conAlivio.sancionFinal < sinAlivio.sancionFinal);
  assert.ok(conAlivio.interesesMoratorios < sinAlivio.interesesMoratorios);
  assert.ok(conAlivio.ahorroAlivioLey2646 > 10_000_000);
  assert.ok(conAlivio.sancionFinal >= 556_730, "Respeta sanción mínima 2027 (10 UVT = $556.730)");

  // 2. Expiración del Beneficio de Auditoría Art. 689-3 en AG 2027
  const ba2026 = calcularBeneficioAuditoria({
    impuestoNetoAnterior: 10_000_000,
    impuestoNetoActual: 15_000_000,
    year: 2026,
  });
  const ba2027 = calcularBeneficioAuditoria({
    impuestoNetoAnterior: 10_000_000,
    impuestoNetoActual: 15_000_000,
    year: 2027,
  });
  assert.equal(ba2026.vigenteEnAnio, true);
  assert.equal(ba2026.aplicaFirmeza6Meses, true);
  assert.equal(ba2027.vigenteEnAnio, false);
  assert.equal(ba2027.estado, "no_aplica");

  // 3. Normalización Ley 2646 (Arts. 91-92) justifica incremento patrimonial + Alerta Cripto Art. 21-2
  const d = emptyDeclaration(2027);
  d.patrimonio.patrimonioLiquidoAnterior = 100_000_000;
  d.patrimonio.cripto = 250_000_000; // > 2.000 UVT -> alerta Formulario 160
  d.patrimonio.activosNormalizadosLey2646 = 150_000_000;
  const c = compute(d);
  const comp = calcularComparacionPatrimonial(d, c);
  assert.equal(comp.esRentaPorComparacion, false, "Activos normalizados cubren la diferencia patrimonial");
  assert.equal(comp.activosNormalizadosLey2646, 150_000_000);
  assert.ok(c.alerts.some((a) => a.id === "cripto-21-2"), "Genera alerta Art. 21-2 criptoactivos / Form. 160");
});

test("Exportación Excel 5 hojas en AG 2027 (Ley 2646 general y Fuerza Pública): 0 discrepancias en fórmulas", async () => {
  for (const fuerzaPublica of [false, true]) {
    const d = emptyDeclaration(2027);
    d.identity.nit = "1020304055";
    d.identity.miembroFuerzaPublica = fuerzaPublica;
    d.patrimonio.cuentas = 180_000_000;
    d.patrimonio.obligacionesFinancieras = 40_000_000;
    d.trabajo.salarios = 140_000_000;
    d.trabajo.aportesSaludObligatorios = 5_600_000;
    d.trabajo.aportesPensionObligatorios = 5_600_000;
    d.trabajo.dependientes = 3;
    d.trabajo.comprasFacturaElectronica = 50_000_000;
    d.dividendos.subcedula1 = 40_000_000;
    d.dividendos.subcedula2 = 20_000_000;
    d.descuentos.icaConCausalidad = 3_000_000;
    d.extra.retenciones = 8_000_000;

    const c = compute(d);
    const wb = await buildStyledFormulario210Workbook(d, c);
    const { formulaCount, discrepancies } = evalWorkbookFormulas(wb);

    assert.ok(formulaCount > 200);
    assert.deepEqual(
      discrepancies,
      [],
      `Discrepancias Excel AG 2027 (FP=${fuerzaPublica}):\n${discrepancies.join("\n")}`,
    );

    const ws1 = wb.getWorksheet("Formulario 210 DIAN")!;
    const ws4 = wb.getWorksheet("Tabla Progresiva Art. 241")!;
    const v116 = (ws1.getCell(STYLED_SHEET1_CASILLA_ADDR[116]).value as number) ?? 0;
    const maxRow = fuerzaPublica ? 16 : 17;
    let ws4Tax = 0;
    let activeCount = 0;
    for (let r = 10; r <= maxRow; r++) {
      const st = (ws4.getCell(r, 7).value as unknown as { result?: string })?.result;
      const tx = (ws4.getCell(r, 8).value as unknown as { result?: number })?.result ?? 0;
      if (st === "TRAMO ACTIVO") activeCount++;
      ws4Tax += tx;
    }
    assert.equal(activeCount, 1);
    assert.ok(Math.abs(ws4Tax - v116) <= 1000);
  }
});
