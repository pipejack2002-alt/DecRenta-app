import assert from "node:assert/strict";
import { test } from "node:test";
import {
  deadlineForNit,
  generateDecreto2229Calendar,
  getCalendarInfo,
  lastTwoNitDigits,
  RENTA_DEADLINES_2026,
  RENTA_DEADLINES_2027,
  RENTA_DEADLINES_DECRETO_1226,
} from "./calendar.ts";
import { getColombianHolidays } from "./colombia-holidays.ts";

test("cédula colombiana: últimos dos dígitos sin DV", () => {
  assert.equal(lastTwoNitDigits("72123456"), "56");
  assert.equal(lastTwoNitDigits("72.123.456-8"), "56");
  assert.equal(lastTwoNitDigits("01"), "01");
  assert.equal(lastTwoNitDigits("5"), null);
});

test("calendario general 2026 (Decreto 2229) coincide 100 % con Comunicado DIAN 090", () => {
  const hit = deadlineForNit("10000001", { filingYear: 2026 });
  assert.equal(hit?.iso, "2026-08-12");
  assert.equal(hit?.regime, "general");
  assert.equal(deadlineForNit("10000007", { filingYear: 2026 })?.iso, "2026-08-18");
  assert.equal(deadlineForNit("10000014", { filingYear: 2026 })?.iso, "2026-08-21");
  assert.equal(deadlineForNit("10000016", { filingYear: 2026 })?.iso, "2026-08-24");
  assert.equal(deadlineForNit("10000026", { filingYear: 2026 })?.iso, "2026-08-31");
  assert.equal(deadlineForNit("10000027", { filingYear: 2026 })?.iso, "2026-09-01");
  assert.equal(deadlineForNit("10000066", { filingYear: 2026 })?.iso, "2026-09-28");
  assert.equal(deadlineForNit("10000067", { filingYear: 2026 })?.iso, "2026-10-01");
  assert.equal(deadlineForNit("10000082", { filingYear: 2026 })?.iso, "2026-10-13");
  assert.equal(deadlineForNit("10000000", { filingYear: 2026 })?.iso, "2026-10-26");
  assert.equal(RENTA_DEADLINES_2026.length, 50);
});

test("Decreto 1226 corre 01–26 en 2026 y no toca 27–00", () => {
  const a = deadlineForNit("10000002", { zonaSismo1226: true, filingYear: 2026 });
  assert.equal(a?.iso, "2026-10-27");
  assert.equal(a?.regime, "decreto-1226");
  const b = deadlineForNit("10000026", { seccional: "05", filingYear: 2026 });
  assert.equal(b?.iso, "2026-11-13");
  const c = deadlineForNit("10000028", { zonaSismo1226: true, filingYear: 2026 });
  assert.equal(c?.iso, "2026-09-01");
  assert.equal(c?.regime, "general");
  assert.equal(RENTA_DEADLINES_DECRETO_1226.length, 13);
});

test("seccional Cali (05) y Armenia (01) activan plazo especial 2026; Barranquilla (02) y Bogotá (32) no", () => {
  assert.equal(deadlineForNit("10000001", { seccional: "05", filingYear: 2026 })?.regime, "decreto-1226");
  assert.equal(deadlineForNit("10000001", { seccional: "01", filingYear: 2026 })?.regime, "decreto-1226");
  assert.equal(deadlineForNit("10000001", { seccional: "02", filingYear: 2026 })?.regime, "general");
  assert.equal(deadlineForNit("10000001", { seccional: "32", filingYear: 2026 })?.regime, "general");
});

test("calendario 2027 (AG 2026): cubre 50 pares de dígitos del 10 de agosto al 26 de octubre de 2027", () => {
  assert.equal(RENTA_DEADLINES_2027.length, 50);
  const first = deadlineForNit("10000001", { filingYear: 2027 });
  assert.equal(first?.iso, "2027-08-10");
  assert.equal(first?.filingYear, 2027);
  assert.equal(first?.regime, "general");
  assert.equal(deadlineForNit("10000009", { filingYear: 2027 })?.iso, "2027-08-17");
  assert.equal(deadlineForNit("10000026", { filingYear: 2027 })?.iso, "2027-08-27");
  assert.equal(deadlineForNit("10000027", { filingYear: 2027 })?.iso, "2027-09-01");
  assert.equal(deadlineForNit("10000089", { filingYear: 2027 })?.iso, "2027-10-19");
  assert.equal(deadlineForNit("10000000", { filingYear: 2027 })?.iso, "2027-10-26");
  // Decreto 1226 de 2026 no altera los plazos del calendario 2027
  assert.equal(
    deadlineForNit("10000001", { filingYear: 2027, seccional: "05", zonaSismo1226: true })?.iso,
    "2027-08-10",
  );
});

test("calendario permanente Decreto 2229 funciona en años futuros (2030 y 2040) sin fines de semana ni festivos", () => {
  for (const year of [2028, 2030, 2035, 2040]) {
    const info = getCalendarInfo(year);
    const holidays = getColombianHolidays(year);
    assert.equal(info.filingYear, year);
    assert.equal(info.gravableYear, year - 1);
    assert.equal(info.deadlines.length, 50);
    assert.equal(generateDecreto2229Calendar(year).length, 50);

    let prevIso = "";
    for (const row of info.deadlines) {
      assert.ok(row.iso > prevIso, `fechas estrictamente crecientes en ${year}: ${row.iso} > ${prevIso}`);
      prevIso = row.iso;
      assert.ok(!holidays.has(row.iso), `${row.iso} no debe caer en festivo colombiano`);
      const dow = new Date(`${row.iso}T12:00:00Z`).getUTCDay();
      assert.ok(dow >= 1 && dow <= 5, `${row.iso} debe ser día hábil lunes-viernes`);
    }
  }
});
