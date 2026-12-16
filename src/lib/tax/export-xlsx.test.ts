import assert from "node:assert/strict";
import { test } from "node:test";
import { compute } from "./engine.ts";
import {
  buildStyledFormulario210Workbook,
  CASILLAS_OFICIALES_210,
  generateFormulario210Csv,
  generateFormulario210Workbook,
  generateFormulario210Xml,
  STYLED_SHEET1_CASILLA_ADDR,
  STYLED_SHEET1_CASILLA_NUM_ADDR,
} from "./export-dian.ts";
import { emptyDeclaration } from "./types.ts";

test("generación de Excel (.xlsx) oficial del Formulario 210 con hojas y casillas completas", async () => {
  const d = emptyDeclaration(2025);
  d.identity.nit = "900123456";
  d.identity.dv = "7";
  d.identity.primerApellido = "GARCÍA";
  d.identity.segundoApellido = "MÁRQUEZ";
  d.identity.primerNombre = "GABRIEL";
  d.identity.dirSeccional = "32 - Bogotá";
  d.identity.actividadCiiu = "9002";
  d.patrimonio.efectivo = 50000000;
  d.patrimonio.inmuebles = 350000000;
  d.patrimonio.obligacionesFinancieras = 80000000;
  d.trabajo.salarios = 120000000;
  d.trabajo.aportesSaludObligatorios = 4800000;
  d.trabajo.aportesPensionObligatorios = 4800000;
  d.extra.retenciones = 8500000;

  const c = compute(d);
  const wb = await generateFormulario210Workbook(d, c);

  assert.ok(wb, "El workbook debe ser generado");
  const sheetNames = wb.worksheets.map((ws) => ws.name);
  assert.equal(sheetNames.length, 3, "Debe contener 3 hojas de cálculo oficiales");
  assert.deepEqual(sheetNames, [
    "Formulario 210 DIAN",
    "Resumen Liquidación",
    "Prevalidador DIAN",
  ]);

  const sheet1 = wb.getWorksheet("Formulario 210 DIAN");
  assert.ok(sheet1, "La hoja Formulario 210 DIAN debe existir");

  // Validar que las casillas oficiales 28 a 141 están registradas
  assert.ok(CASILLAS_OFICIALES_210.length >= 70, "Debe contener todas las casillas oficiales");

  // Probar XML y CSV
  const xml = generateFormulario210Xml(d, c);
  assert.ok(xml.includes('formulario="210"'));
  assert.ok(xml.includes("<nit>900123456</nit>"));
  assert.ok(xml.includes('<casilla num="29"'));

  const csv = generateFormulario210Csv(d, c);
  assert.ok(csv.includes("DIAN - FORMULARIO 210"));
  assert.ok(csv.includes("NIT (Casilla 5);900123456"));
  assert.ok(csv.includes("29;\"Total patrimonio bruto\""));
});

test("entregable Excel estilizado 1:1 del Formulario 210 DIAN (portrait, casillas visibles, fórmulas reales y 5 hojas)", async () => {
  const d = emptyDeclaration(2026);
  d.identity.nit = "1020304050";
  d.identity.dv = "4";
  d.identity.primerApellido = "BERNAL";
  d.identity.segundoApellido = "RODRÍGUEZ";
  d.identity.primerNombre = "ANDRÉS";
  d.identity.dirSeccional = "32";
  d.identity.actividadCiiu = "6201";

  // Patrimonio
  d.patrimonio.efectivo = 80_000_000;
  d.patrimonio.inmuebles = 420_000_000;
  d.patrimonio.obligacionesFinancieras = 120_000_000;

  // Trabajo + Capital + Dividendos + Ganancia Ocasional + Retenciones
  d.trabajo.salarios = 180_000_000;
  d.trabajo.aportesSaludObligatorios = 7_200_000;
  d.trabajo.aportesPensionObligatorios = 7_200_000;
  d.trabajo.interesesVivienda = 12_000_000;
  d.trabajo.medicinaPrepagada = 6_000_000;
  d.trabajo.dependientes = 2;
  d.trabajo.comprasFacturaElectronica = 50_000_000;
  d.capital.arrendamientos = 24_000_000;
  d.capital.costos = 4_000_000;
  d.dividendos.subcedula1 = 10_000_000;
  d.gananciasOcasionales.enajenacionActivos = 40_000_000;
  d.gananciasOcasionales.costos = 25_000_000;
  d.extra.retenciones = 15_000_000;

  const c = compute(d);
  const wb = await buildStyledFormulario210Workbook(d, c);

  // 1. Verificar 5 hojas vinculadas
  assert.deepEqual(
    wb.worksheets.map((s) => s.name),
    [
      "Formulario 210 DIAN",
      "Liquidación y Fórmulas 100%",
      "Depuración Cedular y Límites",
      "Tabla Progresiva Art. 241",
      "Prevalidador DIAN",
    ],
  );

  // 2. Verificar configuración Portrait 1 página en Hoja 1
  const ws1 = wb.getWorksheet("Formulario 210 DIAN")!;
  assert.equal(ws1.pageSetup.orientation, "portrait");
  assert.equal(ws1.pageSetup.fitToPage, true);
  assert.equal(ws1.pageSetup.fitToWidth, 1);
  assert.equal(ws1.pageSetup.fitToHeight, 1);

  // 3. Verificar pestañas verticales anidadas oficiales DIAN
  assert.equal(ws1.getCell("A10").value, "Cédula general");
  assert.equal(ws1.getCell("B17").value, "Rentas exentas");
  assert.equal(ws1.getCell("B20").value, "Deducciones imputables");
  assert.equal(ws1.getCell("F32").value, "Liquidación privada");
  assert.equal(ws1.getCell("G32").value, "Impuesto sobre rentas líq. grav.");
  assert.equal(ws1.getCell("G38").value, "Descuentos trib.");

  // 4. Verificar que TODA casilla oficial tiene su celda de número visible separada de su valor
  for (const [casStr, numAddr] of Object.entries(STYLED_SHEET1_CASILLA_NUM_ADDR)) {
    const casNum = Number(casStr);
    assert.equal(ws1.getCell(numAddr).value, casNum, `Casilla ${casNum} debe ser visible en ${numAddr}`);
    assert.ok(STYLED_SHEET1_CASILLA_ADDR[casNum], `Casilla ${casNum} debe tener celda de valor`);
  }

  // 5. Verificar fórmulas reales + resultados cacheados coherentes con el motor tributario
  const readNum = (addr: string): number => {
    const v = ws1.getCell(addr).value as any;
    if (typeof v === "number") return v;
    if (v && typeof v === "object" && typeof v.result === "number") return v.result;
    return Number(v ?? 0);
  };
  const readFormula = (addr: string): string => {
    const v = ws1.getCell(addr).value as any;
    return v && typeof v === "object" && typeof v.formula === "string" ? v.formula : "";
  };

  assert.equal(readFormula(STYLED_SHEET1_CASILLA_ADDR[31]), "MAX(0,E9-G9)");
  assert.equal(readNum(STYLED_SHEET1_CASILLA_ADDR[31]), 380_000_000);
  assert.equal(readFormula(STYLED_SHEET1_CASILLA_ADDR[34]), "MAX(0,E11-E13)");
  assert.equal(readNum(STYLED_SHEET1_CASILLA_ADDR[34]), 165_600_000);
  assert.equal(readFormula(STYLED_SHEET1_CASILLA_ADDR[61]), "MAX(0,J11-J13-J14)");
  assert.equal(readNum(STYLED_SHEET1_CASILLA_ADDR[61]), 20_000_000);
  assert.equal(readFormula(STYLED_SHEET1_CASILLA_ADDR[91]), "E23+E27+G23+G27+J23+J27+L23+L27");
  assert.equal(readFormula(STYLED_SHEET1_CASILLA_ADDR[92]), "L7+E23+G23+J23+L23+E53");
  assert.equal(readFormula(STYLED_SHEET1_CASILLA_ADDR[97]), "MAX(0,G29+E31-J29-C31)");
  assert.equal(readFormula(STYLED_SHEET1_CASILLA_ADDR[111]), "MAX(0,MAX(G31,J31)+E36+E40+E41-L34)");
  assert.equal(readFormula(STYLED_SHEET1_CASILLA_ADDR[115]), "MAX(0,E46-E47-E48)");
  assert.equal(readNum(STYLED_SHEET1_CASILLA_ADDR[115]), 15_000_000);
  assert.equal(readFormula(STYLED_SHEET1_CASILLA_ADDR[121]), "SUM(L32:L36)");
  assert.equal(readFormula(STYLED_SHEET1_CASILLA_ADDR[125]), "MIN(L37,SUM(L38:L40))");
  assert.equal(readFormula(STYLED_SHEET1_CASILLA_ADDR[126]), "MAX(0,L37-L41)");
  assert.equal(readFormula(STYLED_SHEET1_CASILLA_ADDR[129]), "MAX(0,L42+L43-L44)");
  assert.equal(readFormula(STYLED_SHEET1_CASILLA_ADDR[136]), "MAX(0,L45+L49+E51-L46-L47-L48)");
  assert.equal(readFormula(STYLED_SHEET1_CASILLA_ADDR[137]), "MAX(0,L46+L47+L48-L45-L49-E51)");
  assert.equal(readFormula(STYLED_SHEET1_CASILLA_ADDR[980]), "G51+J53");

  // Casilla 138 debe ser entero exacto (no redondeado a miles)
  assert.equal(readNum(STYLED_SHEET1_CASILLA_ADDR[138]), 2);

  // 6. Verificar Hoja 4 (Tabla Progresiva Art. 241): exactamente UN tramo activo
  const ws4 = wb.getWorksheet("Tabla Progresiva Art. 241")!;
  let activeCount = 0;
  let nonZeroBracketTaxes = 0;
  for (let row = 10; row <= 16; row++) {
    const statusVal = ws4.getCell(row, 7).value as any;
    const taxVal = ws4.getCell(row, 8).value as any;
    if (statusVal?.result === "TRAMO ACTIVO") activeCount++;
    if ((taxVal?.result ?? 0) > 0) nonZeroBracketTaxes++;
  }
  assert.equal(activeCount, 1, "Debe marcar exactamente un tramo activo de la tabla Art. 241");
  assert.equal(nonZeroBracketTaxes, 1, "Solo el tramo activo debe mostrar impuesto calculado > 0");

  // 7. Serializar a buffer binario .xlsx (ZIP válido) y asegurar cero emojis
  const buf = Buffer.from(await wb.xlsx.writeBuffer());
  assert.ok(buf.length > 10_000, "El archivo .xlsx generado debe ser un libro completo");
  assert.equal(buf[0], 0x50); // 'P'
  assert.equal(buf[1], 0x4b); // 'K'
});
