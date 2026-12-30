/**
 * Construye el contexto fiscal completo del Formulario 210 para inyectar al Especialista IA.
 * Incluye régimen normativo activo (Ley 2277 vs Ley 2646), todas las cédulas, depuración,
 * margen disponible del tope 40 % (1.340 / 1.180 UVT), liquidación, alertas y vencimiento oficial.
 */

import { deadlineForNit, getCalendarInfo, isZonaSismo1226 } from "@/lib/tax/calendar";
import { getComponenteInflacionario } from "@/lib/tax/componente-inflacionario";
import { getFormulario210Meta } from "@/lib/tax/dian-registry";
import { formatCOP } from "@/lib/tax/format";
import type { ComputedDeclaration, Declaration } from "@/lib/tax/types";
import { uvtEntry } from "@/lib/tax/uvt";

export function buildDetailedTaxContext(d: Declaration, c: ComputedDeclaration): string {
  const C = c.casillas;
  const calInfo = getCalendarInfo(c.filingYear);
  const compInf = getComponenteInflacionario(d.year);
  const form210 = getFormulario210Meta(d.year);
  const uvtAgMeta = uvtEntry(d.year);
  const zona =
    calInfo.specialRegimes.some((r) => r.id === "decreto-1226") &&
    isZonaSismo1226(d.identity.dirSeccional, d.identity.zonaSismo1226);
  const dl = deadlineForNit(d.identity.nit, {
    zonaSismo1226: zona,
    seccional: d.identity.dirSeccional,
    filingYear: c.filingYear,
  });

  const ingresosTotales =
    (C[32] ?? 0) +
    (C[43] ?? 0) +
    (C[58] ?? 0) +
    (C[74] ?? 0) +
    (C[99] ?? 0) +
    (C[104] ?? 0) +
    (C[107] ?? 0) +
    (C[108] ?? 0) +
    (C[109] ?? 0) +
    (C[112] ?? 0);

  const tasaEfectiva =
    ingresosTotales > 0 ? ((c.impuestoNeto / ingresosTotales) * 100).toFixed(2) : "0.00";

  const reg = c.regime;
  const limite40Aplicado = c.depuracion.poolLimit;
  const usadoEnTope = c.depuracion.limitedUsed;
  const margenDisponibleTope = Math.max(0, limite40Aplicado - usadoEnTope);
  const tope40Str = reg.topeGlobal40Uvt.toLocaleString("es-CO");

  const lines: string[] = [
    `=== EXPEDIENTE FORMULARIO 210 — AG ${d.year} (PRESENTACIÓN ${c.filingYear}) ===`,
    `Régimen Normativo Aplicado: ${reg.label} — ${reg.lawCitation}${reg.isOverridden ? " [MODO SIMULACIÓN MANUAL]" : ""}`,
    `Declarante: ${[d.identity.primerNombre, d.identity.otrosNombres, d.identity.primerApellido, d.identity.segundoApellido].filter(Boolean).join(" ") || "Sin nombre"} | NIT: ${d.identity.nit || "Sin registrar"} | Residente fiscal: ${d.identity.residente ? "Sí (Formulario 210)" : "NO (debe usar Formulario 110)"}${d.identity.miembroFuerzaPublica ? " | Miembro Fuerza Pública: SÍ (Par. Art. 241)" : ""} | Años declarando: ${d.identity.primeraVez ? 1 : d.identity.aniosDeclarando || 3}`,
    `UVT AG ${d.year}: ${formatCOP(c.uvt)}${uvtAgMeta ? ` (${uvtAgMeta.resolucion})` : " (parametrizada)"} | UVT Presentación ${c.filingYear}: ${formatCOP(c.uvtFiling)} | Form 210: ${form210.resolucion}`,
    `Componente inflacionario AG ${d.year}: ${compInf.percentage} % (${compInf.decree})`,
    `Calendario DIAN ${c.filingYear}: ${dl ? `Vence el ${dl.date} (dígitos ${dl.digits.join(" y ")}, ${dl.source})` : `General ${calInfo.rangeLabel} (${calInfo.decree})`}`,
    `Obligado a declarar: ${c.obligado ? `SÍ (${c.razonesObligado.join("; ")})` : "NO supera topes registrados"}`,
    "",
    "1. PATRIMONIO (Arts. 261-287, 21-2 y 236 E.T.):",
    `- Casilla 29 Patrimonio bruto: ${formatCOP(C[29] ?? 0)} (Criptoactivos: ${formatCOP(d.patrimonio.cripto || 0)}) | Casilla 30 Deudas: ${formatCOP(C[30] ?? 0)} | Casilla 31 Patrimonio líquido: ${formatCOP(C[31] ?? 0)}`,
    `- Patrimonio líquido año anterior (AG ${d.year - 1}): ${formatCOP(d.patrimonio.patrimonioLiquidoAnterior || 0)} | Variación: ${formatCOP((C[31] ?? 0) - (d.patrimonio.patrimonioLiquidoAnterior || 0))}${(d.patrimonio.activosNormalizadosLey2646 || 0) > 0 ? ` | Activos normalizados Ley 2646: ${formatCOP(d.patrimonio.activosNormalizadosLey2646 || 0)}` : ""}`,
    "",
    `2. CÉDULA GENERAL (Art. 336 E.T. · ${reg.shortLabel}):`,
    `- Trabajo (c.32): Ingresos ${formatCOP(C[32] ?? 0)}, INCRNGO salud/pensión (c.33) ${formatCOP(C[33] ?? 0)}, Rentas exentas (c.35-36, tope 25% = ${reg.topeExenta25Uvt} UVT) ${formatCOP((C[35] ?? 0) + (C[36] ?? 0))}, Deducciones (c.38-39) ${formatCOP((C[38] ?? 0) + (C[39] ?? 0))}, Limitadas (c.41) ${formatCOP(C[41] ?? 0)}, Renta líquida (c.42) ${formatCOP(C[42] ?? 0)}`,
    `- Honorarios con costos (c.43): Ingresos ${formatCOP(C[43] ?? 0)}, INCRNGO (c.44) ${formatCOP(C[44] ?? 0)}, Costos y gastos (c.45) ${formatCOP(C[45] ?? 0)}, Renta líquida (c.57) ${formatCOP(C[57] ?? 0)}`,
    `- Capital (c.58): Ingresos ${formatCOP(C[58] ?? 0)}, INCRNGO / Comp. Inflacionario (c.59) ${formatCOP(C[59] ?? 0)}, Costos (c.60) ${formatCOP(C[60] ?? 0)}, Renta líquida (c.73) ${formatCOP(C[73] ?? 0)}`,
    `- No Laborales (c.74): Ingresos ${formatCOP(C[74] ?? 0)}, INCRNGO (c.76) ${formatCOP(C[76] ?? 0)}, Costos (c.77) ${formatCOP(C[77] ?? 0)}, Renta líquida (c.90) ${formatCOP(C[90] ?? 0)}`,
    `- Depuración global Cédula General: Renta líquida cedular (c.91) ${formatCOP(C[91] ?? 0)} | Límite 40 % o ${tope40Str} UVT (${formatCOP(limite40Aplicado)}) | Usado dentro del 40 %: ${formatCOP(usadoEnTope)} | Total c.92: ${formatCOP(C[92] ?? 0)} | Margen aún aprovechable dentro del 40 %: ${formatCOP(margenDisponibleTope)}`,
    `- Beneficios adicionales fuera del 40 % / ${tope40Str} UVT: Dependientes económicos registrados = ${d.trabajo.dependientes || d.honorarios.dependientes || 0} (${reg.dependienteAdicionalUvt} UVT c/u, máx. 4, c.139 = ${formatCOP(C[139] ?? 0)}) | 1 % compras con Factura Electrónica (c.28) = ${formatCOP(C[28] ?? 0)} (sobre compras de ${formatCOP(d.trabajo.comprasFacturaElectronica || 0)})`,
    `- Detalle deducciones/exentas ingresadas: Vivienda ${formatCOP(d.trabajo.interesesVivienda || 0)}, Prepagada ${formatCOP(d.trabajo.medicinaPrepagada || 0)}, GMF pagado ${formatCOP(d.trabajo.gmf || 0)} (${reg.gmfUniversalDeduccion50 ? "50 % deducible" : d.trabajo.gmfRelacionCausalidad ? "50 % descuento c.124 con causalidad" : "sin deducción universal en Ley 2646"}), ICA con causalidad ${formatCOP(d.descuentos.icaConCausalidad || 0)}, AFC/FVP ${formatCOP(d.trabajo.aportesAfcFvpAvc || 0)}, RAIS vol. ${formatCOP(d.trabajo.aportesVoluntariosRais || 0)}`,
    `- Casilla 97 Renta líquida gravable Cédula General: ${formatCOP(C[97] ?? 0)} (${(c.uvt > 0 ? (C[97] ?? 0) / c.uvt : 0).toFixed(1)} UVT) | Casilla 111 Base Tabla Art. 241 (exento ≤ ${reg.umbralExentoTabla241Uvt} UVT): ${formatCOP(C[111] ?? 0)}`,
    "",
    "3. PENSIONES, DIVIDENDOS Y GANANCIAS OCASIONALES:",
    `- Pensiones: Ingresos (c.99) ${formatCOP(C[99] ?? 0)} | Gravables (c.103) ${formatCOP(C[103] ?? 0)}`,
    `- Dividendos: 2016 y ant. (c.104) ${formatCOP(C[104] ?? 0)} | 1.ª subcédula 2017+ (c.107) ${formatCOP(C[107] ?? 0)} | 2.ª subcédula (c.108) ${formatCOP(C[108] ?? 0)} | Exterior (c.109) ${formatCOP(C[109] ?? 0)}`,
    `- Ganancias Ocasionales: Ingresos (c.112) ${formatCOP(C[112] ?? 0)} | Costos (c.113) ${formatCOP(C[113] ?? 0)} | Exentas (c.114) ${formatCOP(C[114] ?? 0)} | Gravables (c.115) ${formatCOP(C[115] ?? 0)}`,
    "",
    "4. LIQUIDACIÓN PRIVADA Y SALDOS:",
    `- Impuesto sobre renta líquida gravable (c.116-121): ${formatCOP(C[121] ?? 0)} | Descuentos tributarios (c.125): ${formatCOP(C[125] ?? 0)}`,
    `- Casilla 126 Impuesto neto de renta: ${formatCOP(c.impuestoNeto)} (Impuesto neto AG ${d.year - 1}: ${formatCOP(d.extra.impuestoNetoAnterior || 0)})`,
    `- Casilla 127 Impuesto ganancias ocasionales: ${formatCOP(C[127] ?? 0)} | Casilla 129 Total impuesto a cargo: ${formatCOP(c.impuestoCargo)}`,
    `- Casilla 130 Anticipo año anterior: ${formatCOP(C[130] ?? 0)} | Casilla 131 Saldo a favor anterior: ${formatCOP(C[131] ?? 0)} | Casilla 132 Retenciones: ${formatCOP(C[132] ?? 0)} | Casilla 133 Anticipo AG ${d.year + 1}: ${formatCOP(C[133] ?? 0)}`,
    `- Resultado final: ${c.saldoPagar > 0 ? `SALDO A PAGAR (c.136): ${formatCOP(c.saldoPagar)}` : c.saldoFavor > 0 ? `SALDO A FAVOR (c.137): ${formatCOP(c.saldoFavor)}` : "SALDO EN CEROS ($ 0)"} | Tasa efectiva real: ${tasaEfectiva} %`,
  ];

  if (c.alerts.length > 0) {
    lines.push("", "5. ALERTAS Y HALLAZGOS AUTOMÁTICOS DEL MOTOR:");
    for (const a of c.alerts.slice(0, 8)) {
      lines.push(`- [${a.level.toUpperCase()}] ${a.title}: ${a.detail} (${a.source})`);
    }
  }

  return lines.join("\n");
}
