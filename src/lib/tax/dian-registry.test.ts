import assert from "node:assert/strict";
import test from "node:test";
import {
  BUNDLED_DIAN_REGISTRY,
  DianRegistrySchema,
  getDefaultTaxYear,
  getDianRegistry,
  getFormulario210Meta,
  getSuggestedTaxYears,
  mergeRuntimeRegistry,
} from "./dian-registry.ts";
import {
  applyBotFindingsToRegistry,
  isReasonableUvtValue,
  isValidFormulario210PdfText,
  parseCalendarPdfText,
  parseComponenteInflacionarioFromText,
  parseFormulario210FromText,
  parseUvtFromText,
} from "./dian-bot-parsers.ts";
import { getComponenteInflacionario } from "./componente-inflacionario.ts";
import { generateDecreto2229Calendar } from "./calendar.ts";
import { uvtValue } from "./uvt.ts";

test("registro DIAN empaquetado valida contra DianRegistrySchema", () => {
  const parsed = DianRegistrySchema.safeParse(BUNDLED_DIAN_REGISTRY);
  assert.equal(parsed.success, true);
  assert.ok(BUNDLED_DIAN_REGISTRY.years["2025"]?.uvt?.value === 49799);
  assert.ok(BUNDLED_DIAN_REGISTRY.years["2026"]?.uvt?.value === 52374);
  assert.equal(BUNDLED_DIAN_REGISTRY.years["2027"]?.uvt?.value, 55673);
  assert.equal(BUNDLED_DIAN_REGISTRY.years["2027"]?.uvt?.provisional, false);
  assert.match(BUNDLED_DIAN_REGISTRY.years["2027"]?.uvt?.resolucion ?? "", /000045/);
});

test("getDefaultTaxYear y getSuggestedTaxYears funcionan en 2026, 2030 y 2040", () => {
  assert.equal(getDefaultTaxYear(new Date("2026-08-15T12:00:00Z")), 2025);
  assert.equal(getDefaultTaxYear(new Date("2030-05-01T12:00:00Z")), 2029);
  assert.equal(getDefaultTaxYear(new Date("2041-09-10T12:00:00Z")), 2040);

  const suggested2040 = getSuggestedTaxYears(2040, new Date("2041-09-10T12:00:00Z"));
  assert.ok(suggested2040.includes(2040));
  assert.ok(suggested2040.includes(2041));
});

test("años futuros (2030 y 2040) heredan normativa vigente y soportan overrides en vivo", () => {
  const meta2030 = getFormulario210Meta(2030);
  assert.match(meta2030.resolucion, /210|Resoluci/i);
  assert.match(meta2030.prescritoPara ?? "", /2030/);

  const comp2040 = getComponenteInflacionario(2040);
  assert.equal(comp2040.isOfficial, false);
  assert.ok(comp2040.percentage > 0 && comp2040.percentage <= 100);

  // Aplicar normativa personalizada para 2030 en tiempo de ejecución
  mergeRuntimeRegistry({
    years: {
      "2030": {
        uvt: {
          value: 68500,
          resolucion: "Resolución 000310 de 2029",
          fuente: "https://www.dian.gov.co",
          provisional: false,
        },
        componenteInflacionario: {
          rate: 0.4812,
          percentage: 48.12,
          decree: "Decreto 1120 de 2031",
          isOfficial: true,
          notes: "Oficial 2030",
        },
      },
    },
  });

  assert.equal(uvtValue(2030), 68500);
  assert.equal(getComponenteInflacionario(2030).percentage, 48.12);
  assert.equal(getComponenteInflacionario(2030).isOfficial, true);

  // Restaurar registro base para no contaminar otras pruebas
  mergeRuntimeRegistry(null);
  assert.equal(getDianRegistry().years["2030"], undefined);
});

test("parseUvtFromText detecta resoluciones oficiales, proyectos y rechaza valores atípicos", () => {
  const officialText =
    "RESOLUCIÓN NÚMERO 000245 DEL 10 DE DICIEMBRE DE 2027. Por la cual se fija el valor de la Unidad de Valor Tributario (UVT) aplicable para el año 2028 en $58.912 pesos.";
  const found = parseUvtFromText(officialText, 2028, "https://www.dian.gov.co/res245.pdf", 55673);
  assert.ok(found);
  assert.equal(found.value, 58912);
  assert.equal(found.provisional, false);
  assert.match(found.resolucion, /000245/);

  const draftText =
    "Proyecto de Resolución DIAN para comentarios: Fíjase en $58.912 la UVT para el año 2028.";
  const draft = parseUvtFromText(draftText, 2028, "https://www.dian.gov.co/proyecto.pdf", 55673);
  assert.ok(draft);
  assert.equal(draft.provisional, true);

  // Rechaza saltos ilógicos (+500 %)
  assert.equal(isReasonableUvtValue(350000, 55673), false);
  const bogus = parseUvtFromText("UVT 2028: $350.000", 2028, "https://www.dian.gov.co", 55673);
  assert.equal(bogus, null);
});

test("parseCalendarPdfText confirma calendarios oficiales 2030 y 2040 frente a Decreto 2229", () => {
  const rows2030 = generateDecreto2229Calendar(2030);
  const samplePdfText = [
    "CALENDARIO TRIBUTARIO 2030 — DIAN",
    "Decreto 2229 de 2023 · Declaración de Renta Personas Naturales",
    "AGOSTO · SEPTIEMBRE · OCTUBRE 2030",
    ...rows2030.map((r) => `${r.digits[0]} y ${r.digits[1]} — ${r.date}`),
  ].join("\n");

  const parsed = parseCalendarPdfText(
    samplePdfText,
    2030,
    "https://www.dian.gov.co/Calendarios/Calendario_Tributario_2030.pdf",
  );
  assert.ok(parsed);
  assert.equal(parsed.official, true);
  assert.equal(parsed.filingYear, 2030);
  assert.equal(parsed.gravableYear, 2029);
  assert.equal(parsed.deadlines, undefined); // Coincide 100 % con Decreto 2229, sin duplicar 50 filas
  assert.equal(parsed.matchedAnchors, 50);
});

test("parseComponenteInflacionarioFromText y parseFormulario210FromText extraen decretos y resoluciones", () => {
  const decText =
    "DECRETO 0915 del 20 de julio de 2030. Por el cual se reglamenta el componente inflacionario para el año gravable 2029: no constituye renta ni ganancia ocasional el 49,25 % de los rendimientos financieros. Los costos y gastos financieros no deducibles serán del 24,10 %. El interés presunto anual será del 8,75 %.";
  const comp = parseComponenteInflacionarioFromText(decText, 2029);
  assert.ok(comp);
  assert.equal(comp.percentage, 49.25);
  assert.equal(comp.costosNoDeduciblesPct, 24.1);
  assert.equal(comp.interesPresuntoSiguientePct, 8.75);
  assert.match(comp.decree, /0915/);

  const formText =
    "Resolución 000088 de 2030 por la cual se prescribe el Formulario 210 — Declaración de Renta y Complementario Personas Naturales y Asimiladas de Residentes y Sucesiones Ilíquidas de Causantes Residentes para el año gravable 2029 y siguientes. Casilla 29 Patrimonio bruto, Casilla 31 Patrimonio líquido, Cédula general, Rentas de trabajo, Rentas de capital, Impuesto neto de renta, Saldo a pagar.";
  assert.equal(isValidFormulario210PdfText(formText), true);
  const f210 = parseFormulario210FromText(formText, 2029, "https://www.dian.gov.co/210.pdf");
  assert.ok(f210);
  assert.match(f210.resolucion, /000088/);
});

test("applyBotFindingsToRegistry actualiza sin degradar UVT oficial confirmada", () => {
  const { updated, changes } = applyBotFindingsToRegistry(
    BUNDLED_DIAN_REGISTRY,
    {
      uvt: [
        // Intenta sobrescribir 2026 (oficial) con provisional -> debe ser ignorado
        {
          year: 2026,
          value: 52000,
          resolucion: "Proyecto borrador 2026",
          fuente: "https://www.dian.gov.co",
          provisional: true,
        },
        // Intenta sobrescribir 2027 (oficial) con provisional -> debe ser ignorado
        {
          year: 2027,
          value: 55000,
          resolucion: "Proyecto borrador 2027",
          fuente: "https://www.dian.gov.co",
          provisional: true,
        },
        // Agrega 2028 oficial -> debe aplicarse
        {
          year: 2028,
          value: 58912,
          resolucion: "Resolución 000260 de 2027",
          fuente: "https://www.dian.gov.co",
          provisional: false,
        },
      ],
      calendars: [],
      componentes: [],
      formularios210: [],
    },
    "2027-12-20T12:00:00.000Z",
  );

  assert.equal(updated.years["2026"]?.uvt?.value, 52374);
  assert.equal(updated.years["2026"]?.uvt?.provisional, false);
  assert.equal(updated.years["2027"]?.uvt?.value, 55673);
  assert.equal(updated.years["2027"]?.uvt?.provisional, false);
  assert.equal(updated.years["2028"]?.uvt?.value, 58912);
  assert.equal(updated.years["2028"]?.uvt?.provisional, false);
  assert.equal(updated.years["2028"]?.uvt?.resolucion, "Resolución 000260 de 2027");
  assert.equal(changes.length, 1);
});
