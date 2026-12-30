import type { Workbook as ExcelWorkbook, Worksheet } from "exceljs";
import { CASILLA_LABELS } from "./engine.ts";
import { CASILLA_NOMBRES_CLAROS, FORMULAS_EXPLICADAS_210 } from "./instructivo-dian.ts";
import { getArt241Table } from "./tarifas.ts";
import type { ComputedDeclaration, Declaration } from "./types.ts";

/**
 * Mapa exacto de celdas de valor en la Hoja 1 ("Formulario 210 DIAN") por número de casilla.
 * Garantiza referencia 100 % determinista entre Hoja 1 y Hojas 2–5, y facilita pruebas unitarias.
 */
export const STYLED_SHEET1_CASILLA_ADDR: Record<number, string> = {
  28: "L7",
  29: "E9",
  30: "G9",
  31: "J9",
  // Cédula general — Trabajo
  32: "E11",
  33: "E13",
  34: "E15",
  35: "E17",
  36: "E18",
  37: "E19",
  38: "E20",
  39: "E21",
  40: "E22",
  41: "E23",
  42: "E27",
  // Cédula general — Honorarios con costos
  43: "G11",
  44: "G13",
  45: "G14",
  46: "G15",
  47: "G17",
  48: "G18",
  49: "G19",
  50: "G20",
  51: "G21",
  52: "G22",
  53: "G23",
  54: "G24",
  55: "G25",
  56: "G26",
  57: "G27",
  // Cédula general — Rentas de capital
  58: "J11",
  59: "J13",
  60: "J14",
  61: "J15",
  62: "J16",
  63: "J17",
  64: "J18",
  65: "J19",
  66: "J20",
  67: "J21",
  68: "J22",
  69: "J23",
  70: "J24",
  71: "J25",
  72: "J26",
  73: "J27",
  // Cédula general — Rentas no laborales
  74: "L11",
  75: "L12",
  76: "L13",
  77: "L14",
  78: "L15",
  79: "L16",
  80: "L17",
  81: "L18",
  82: "L19",
  83: "L20",
  84: "L21",
  85: "L22",
  86: "L23",
  87: "L24",
  88: "L25",
  89: "L26",
  90: "L27",
  // Depuración cédula general
  91: "C29",
  92: "E29",
  93: "G29",
  94: "J29",
  95: "C31",
  96: "E31",
  97: "G31",
  98: "J31",
  // Cédula de pensiones
  99: "E32",
  100: "E33",
  101: "E34",
  102: "E35",
  103: "E36",
  // Cédula de dividendos y participaciones
  104: "E37",
  105: "E38",
  106: "E39",
  107: "E40",
  108: "E41",
  109: "E42",
  110: "E43",
  111: "E44",
  // Ganancias ocasionales
  112: "E46",
  113: "E47",
  114: "E48",
  115: "E49",
  // Liquidación privada — Impuesto sobre rentas líquidas gravables
  116: "L32",
  117: "L33",
  118: "L34",
  119: "L35",
  120: "L36",
  121: "L37",
  // Liquidación privada — Descuentos tributarios
  122: "L38",
  123: "L39",
  124: "L40",
  125: "L41",
  // Liquidación privada — Impuesto neto, anticipos y retenciones
  126: "L42",
  127: "L43",
  128: "L44",
  129: "L45",
  130: "L46",
  131: "L47",
  132: "L48",
  133: "L49",
  // Saldos y datos informativos
  134: "C51",
  135: "E51",
  136: "G51",
  137: "J51",
  138: "C53",
  139: "E53",
  140: "G53",
  141: "J53",
  // Recaudo
  980: "L57",
};

/**
 * Mapa de celdas que muestran visiblemente el número de casilla en Hoja 1.
 */
export const STYLED_SHEET1_CASILLA_NUM_ADDR: Record<number, string> = {
  28: "K7",
  29: "D9",
  30: "F9",
  31: "I9",
  32: "D11",
  33: "D13",
  34: "D15",
  35: "D17",
  36: "D18",
  37: "D19",
  38: "D20",
  39: "D21",
  40: "D22",
  41: "D23",
  42: "D27",
  43: "F11",
  44: "F13",
  45: "F14",
  46: "F15",
  47: "F17",
  48: "F18",
  49: "F19",
  50: "F20",
  51: "F21",
  52: "F22",
  53: "F23",
  54: "F24",
  55: "F25",
  56: "F26",
  57: "F27",
  58: "I11",
  59: "I13",
  60: "I14",
  61: "I15",
  62: "I16",
  63: "I17",
  64: "I18",
  65: "I19",
  66: "I20",
  67: "I21",
  68: "I22",
  69: "I23",
  70: "I24",
  71: "I25",
  72: "I26",
  73: "I27",
  74: "K11",
  75: "K12",
  76: "K13",
  77: "K14",
  78: "K15",
  79: "K16",
  80: "K17",
  81: "K18",
  82: "K19",
  83: "K20",
  84: "K21",
  85: "K22",
  86: "K23",
  87: "K24",
  88: "K25",
  89: "K26",
  90: "K27",
  91: "A29",
  92: "D29",
  93: "F29",
  94: "I29",
  95: "A31",
  96: "D31",
  97: "F31",
  98: "I31",
  99: "D32",
  100: "D33",
  101: "D34",
  102: "D35",
  103: "D36",
  104: "D37",
  105: "D38",
  106: "D39",
  107: "D40",
  108: "D41",
  109: "D42",
  110: "D43",
  111: "D44",
  112: "D46",
  113: "D47",
  114: "D48",
  115: "D49",
  116: "K32",
  117: "K33",
  118: "K34",
  119: "K35",
  120: "K36",
  121: "K37",
  122: "K38",
  123: "K39",
  124: "K40",
  125: "K41",
  126: "K42",
  127: "K43",
  128: "K44",
  129: "K45",
  130: "K46",
  131: "K47",
  132: "K48",
  133: "K49",
  134: "A51",
  135: "D51",
  136: "F51",
  137: "I51",
  138: "A53",
  139: "D53",
  140: "F53",
  141: "I53",
  980: "K57",
};

const SHEET1_NAME = "Formulario 210 DIAN";

const CLR = {
  blue210: "FF2B5D82",
  blueDark: "FF1E3A52",
  blueHdr: "FFDBE7F0",
  blueSoft: "FFEAF1F7",
  blueSub: "FFEEF4F8",
  blueAlt: "FFF9FBFD",
  blueNumBg: "FFF2F6FA",
  tabOuter: "FFE2E8F0",
  tabInner: "FFEDF3F8",
  disabled: "FFC8D5E0",
  borderSoft: "FF9FB2C2",
  borderDark: "FF000000",
  redPayBg: "FFFBEAE8",
  redPayTxt: "FF7F1D1D",
  greenFavBg: "FFE6F4EC",
  greenFavTxt: "FF064E3B",
  emeraldHdr: "FF065F46",
  emeraldSoft: "FFD1FAE5",
  amberSoft: "FFFEF3C7",
  white: "FFFFFFFF",
  black: "FF000000",
  muted: "FF475569",
};

const bdr = (style: "thin" | "medium" | "thick" | "hair", argb = CLR.borderDark) => ({
  style,
  color: { argb },
});

const T = bdr("thin", CLR.borderDark);
const S = bdr("thin", CLR.borderSoft);
const M = bdr("medium", CLR.borderDark);

const BOX_BLACK = { top: T, left: T, bottom: T, right: T };
const BOX_MED = { top: M, left: M, bottom: M, right: M };

const fill = (argb: string) => ({
  type: "pattern" as const,
  pattern: "solid" as const,
  fgColor: { argb },
});

const font = (
  size: number,
  bold = false,
  argb = CLR.black,
  name = "Arial",
  italic = false,
) => ({
  name,
  size,
  bold,
  italic,
  color: { argb },
});

const aln = (
  horizontal: "left" | "center" | "right" = "left",
  vertical: "top" | "middle" | "bottom" = "middle",
  wrapText = true,
  textRotation?: number,
) => ({
  horizontal,
  vertical,
  wrapText,
  ...(textRotation !== undefined ? { textRotation } : {}),
});

/**
 * Construye el libro Excel (.xlsx) oficial del Formulario 210 DIAN con 5 hojas enlazadas:
 * 1. Formulario 210 DIAN (Réplica 1:1 vertical 1 página con casillas visibles y fórmulas reales)
 * 2. Liquidación y Fórmulas 100% (Auditoría completa enlazada a Hoja 1)
 * 3. Depuración Cedular y Límites (Matriz 4 subcédulas + control 40 % / 1.340 UVT)
 * 4. Tabla Progresiva Art. 241 (Cálculo marginal en UVT con tramo activo resaltado)
 * 5. Prevalidador DIAN (Tabla plana lista para transcripción a MUISCA)
 */
export async function buildStyledFormulario210Workbook(
  d: Declaration,
  c: ComputedDeclaration,
): Promise<ExcelWorkbook> {
  const ExcelJSModule = await import("exceljs");
  const ExcelJS = (ExcelJSModule.default ?? ExcelJSModule) as typeof import("exceljs");

  const wb = new ExcelJS.Workbook();
  wb.creator = "DeclaraPro 210 — Formulario 210 DIAN";
  wb.created = new Date();
  wb.calcProperties.fullCalcOnLoad = true;

  const id = d.identity;
  const fullName =
    [id.primerApellido, id.segundoApellido, id.primerNombre, id.otrosNombres]
      .filter(Boolean)
      .join(" ")
      .trim() || "CONTRIBUYENTE PERSONA NATURAL";

  const numFormulario =
    id.numeroFormulario || `210${d.year}000${id.nit ? id.nit.slice(-5) : "41029"}`;

  /** Valor DIAN redondeado al múltiplo de 1.000 (Art. 577 E.T.), excepto casillas 138 y 140. */
  const dianVal = (num: number): number => {
    const raw = c.casillas[num];
    if (typeof raw !== "number" || !Number.isFinite(raw)) return 0;
    if (num === 138 || num === 140) return Math.round(raw);
    return Math.round(raw / 1000) * 1000;
  };

  /**
   * Precalcula los resultados exactos de todas las fórmulas de Hoja 1 sobre los valores DIAN
   * redondeados, garantizando coincidencia al peso entre resultado cacheado y recálculo Excel.
   */
  const r28 = dianVal(28);
  const r29 = dianVal(29);
  const r30 = dianVal(30);
  const r31 = Math.max(0, r29 - r30);

  const r32 = dianVal(32);
  const r33 = dianVal(33);
  const r34 = Math.max(0, r32 - r33);
  const r35 = dianVal(35);
  const r36 = dianVal(36);
  const r37 = r35 + r36;
  const r38 = dianVal(38);
  const r39 = dianVal(39);
  const r40 = r38 + r39;
  const r41 = dianVal(41);
  const r42 = Math.max(0, r34 - r41);

  const r43 = dianVal(43);
  const r44 = dianVal(44);
  const r45 = dianVal(45);
  const r46 = Math.max(0, r43 - r44 - r45);
  const r47 = dianVal(47);
  const r48 = dianVal(48);
  const r49 = r47 + r48;
  const r50 = dianVal(50);
  const r51 = dianVal(51);
  const r52 = r50 + r51;
  const r53 = dianVal(53);
  const r54 = Math.max(0, r43 - r44 - r45 - r53);
  const r55 = Math.max(0, r44 + r45 - r43);
  const r56 = dianVal(56);
  const r57 = Math.max(0, r54 - r56);

  const r58 = dianVal(58);
  const r59 = dianVal(59);
  const r60 = dianVal(60);
  const r61 = Math.max(0, r58 - r59 - r60);
  const r62 = dianVal(62);
  const r63 = dianVal(63);
  const r64 = dianVal(64);
  const r65 = r63 + r64;
  const r66 = dianVal(66);
  const r67 = dianVal(67);
  const r68 = r66 + r67;
  const r69 = dianVal(69);
  const r70 = Math.max(0, r58 + r62 - r59 - r60 - r69);
  const r71 = Math.max(0, r59 + r60 - r58 - r62);
  const r72 = dianVal(72);
  const r73 = Math.max(0, r70 - r72);

  const r74 = dianVal(74);
  const r75 = dianVal(75);
  const r76 = dianVal(76);
  const r77 = dianVal(77);
  const r78 = Math.max(0, r74 - r75 - r76 - r77);
  const r79 = dianVal(79);
  const r80 = dianVal(80);
  const r81 = dianVal(81);
  const r82 = r80 + r81;
  const r83 = dianVal(83);
  const r84 = dianVal(84);
  const r85 = r83 + r84;
  const r86 = dianVal(86);
  const r87 = Math.max(0, r74 + r79 - r75 - r76 - r77 - r86);
  const r88 = Math.max(0, r75 + r76 + r77 - r74 - r79);
  const r89 = dianVal(89);
  const r90 = Math.max(0, r87 - r89);

  const r138 = dianVal(138);
  const r139 = dianVal(139);
  const r91 = r41 + r42 + r53 + r57 + r69 + r73 + r86 + r90;
  const r92 = r28 + r41 + r53 + r69 + r86 + r139;
  const r93 = Math.max(0, r91 - r92);
  const r94 = dianVal(94);
  const r95 = dianVal(95);
  const r96 = dianVal(96);
  const r97 = Math.max(0, r93 + r96 - r94 - r95);
  const r98 = dianVal(98);

  const r99 = dianVal(99);
  const r100 = dianVal(100);
  const r101 = Math.max(0, r99 - r100);
  const r102 = dianVal(102);
  const r103 = Math.max(0, r101 - r102);

  const r104 = dianVal(104);
  const r105 = dianVal(105);
  const r106 = Math.max(0, r104 - r105);
  const r107 = dianVal(107);
  const r108 = dianVal(108);
  const r109 = dianVal(109);
  const r110 = dianVal(110);

  const r116 = dianVal(116);
  const r117 = dianVal(117);
  const r118 = dianVal(118);
  const r119 = dianVal(119);
  const r120 = dianVal(120);
  const r121 = r116 + r117 + r118 + r119 + r120;

  const isDivSeparado2646 = c.regime.dividendosModo === "separado_242_10pct_300uvt";
  const r111 = isDivSeparado2646
    ? Math.max(0, Math.max(r97, r98) + r103)
    : Math.max(0, Math.max(r97, r98) + r103 + r107 + r108 - r118);

  const r112 = dianVal(112);
  const r113 = dianVal(113);
  const r114 = dianVal(114);
  const r115 = Math.max(0, r112 - r113 - r114);

  const r122 = dianVal(122);
  const r123 = dianVal(123);
  const r124 = dianVal(124);
  const r125 = Math.min(r121, r122 + r123 + r124);
  const r126 = Math.max(0, r121 - r125);
  const r127 = dianVal(127);
  const r128 = dianVal(128);
  const r129 = Math.max(0, r126 + r127 - r128);
  const r130 = dianVal(130);
  const r131 = dianVal(131);
  const r132 = dianVal(132);
  const r133 = dianVal(133);
  const r134 = Math.max(0, r129 + r133 - r130 - r131 - r132);
  const r135 = dianVal(135);
  const r136 = Math.max(0, r129 + r133 + r135 - r130 - r131 - r132);
  const r137 = Math.max(0, r130 + r131 + r132 - r129 - r133 - r135);
  const r141 = dianVal(141);
  const r980 = r136 + r141;

  const evalMap: Record<number, number> = {
    28: r28, 29: r29, 30: r30, 31: r31,
    32: r32, 33: r33, 34: r34, 35: r35, 36: r36, 37: r37, 38: r38, 39: r39, 40: r40, 41: r41, 42: r42,
    43: r43, 44: r44, 45: r45, 46: r46, 47: r47, 48: r48, 49: r49, 50: r50, 51: r51, 52: r52, 53: r53, 54: r54, 55: r55, 56: r56, 57: r57,
    58: r58, 59: r59, 60: r60, 61: r61, 62: r62, 63: r63, 64: r64, 65: r65, 66: r66, 67: r67, 68: r68, 69: r69, 70: r70, 71: r71, 72: r72, 73: r73,
    74: r74, 75: r75, 76: r76, 77: r77, 78: r78, 79: r79, 80: r80, 81: r81, 82: r82, 83: r83, 84: r84, 85: r85, 86: r86, 87: r87, 88: r88, 89: r89, 90: r90,
    91: r91, 92: r92, 93: r93, 94: r94, 95: r95, 96: r96, 97: r97, 98: r98,
    99: r99, 100: r100, 101: r101, 102: r102, 103: r103,
    104: r104, 105: r105, 106: r106, 107: r107, 108: r108, 109: r109, 110: r110, 111: r111,
    112: r112, 113: r113, 114: r114, 115: r115,
    116: r116, 117: r117, 118: r118, 119: r119, 120: r120, 121: r121,
    122: r122, 123: r123, 124: r124, 125: r125,
    126: r126, 127: r127, 128: r128, 129: r129, 130: r130, 131: r131, 132: r132, 133: r133,
    134: r134, 135: r135, 136: r136, 137: r137, 138: r138, 139: r139, 140: dianVal(140), 141: r141, 980: r980,
  };

  // =========================================================================
  // HOJA 1: FORMULARIO 210 DIAN (RÉPLICA 1:1 PORTRAIT 1 PÁGINA)
  // =========================================================================
  const ws = wb.addWorksheet(SHEET1_NAME, {
    views: [{ showGridLines: false }],
    properties: { defaultRowHeight: 15 },
    pageSetup: {
      paperSize: 9,
      orientation: "portrait",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 1,
      margins: { left: 0.2, right: 0.2, top: 0.25, bottom: 0.25, header: 0, footer: 0 },
    },
  });

  // 12 columnas A–L (ancho total ~106.4 → proporción exacta hoja vertical DIAN 210)
  ws.columns = [
    { key: "A", width: 3.3 },  // Pestaña vertical principal izquierda
    { key: "B", width: 3.0 },  // Sub-pestaña vertical anidada (Rentas exentas / Deducciones)
    { key: "C", width: 25.0 }, // Conceptos Cédula general y columna izquierda
    { key: "D", width: 4.2 },  // Casilla # Trabajo / Columna izquierda
    { key: "E", width: 14.5 }, // Valor Trabajo / Columna izquierda
    { key: "F", width: 3.8 },  // Casilla # Honorarios / Pestaña Liquidación privada
    { key: "G", width: 3.2 },  // Valor Honorarios (G:H) / Sub-pestaña Impuesto y Descuentos
    { key: "H", width: 11.4 }, // Valor Honorarios (G:H) / Etiquetas Liquidación privada
    { key: "I", width: 4.2 },  // Casilla # Capital / Etiquetas Liquidación privada
    { key: "J", width: 14.5 }, // Valor Capital / Etiquetas Liquidación privada
    { key: "K", width: 4.2 },  // Casilla # No laborales / Casilla # Liquidación privada
    { key: "L", width: 14.5 }, // Valor No laborales / Valor Liquidación privada
  ];

  /** Aplica borde y fondo uniforme a un rectángulo de celdas (incluyendo celdas combinadas). */
  function styleRange(
    sheet: Worksheet,
    r1: number,
    c1: number,
    r2: number,
    c2: number,
    opts: {
      bg?: string;
      border?: any;
      outerBorder?: "thin" | "medium";
    } = {},
  ) {
    for (let r = r1; r <= r2; r++) {
      for (let col = c1; col <= c2; col++) {
        const cell = sheet.getCell(r, col);
        if (opts.bg) cell.fill = fill(opts.bg);
        if (opts.border) cell.border = { ...opts.border };
        if (opts.outerBorder) {
          const edge = bdr(opts.outerBorder, CLR.borderDark);
          const cur = cell.border ?? {};
          cell.border = {
            ...cur,
            ...(r === r1 ? { top: edge } : {}),
            ...(r === r2 ? { bottom: edge } : {}),
            ...(col === c1 ? { left: edge } : {}),
            ...(col === c2 ? { right: edge } : {}),
          };
        }
      }
    }
  }

  /** Pinta un par oficial [Casilla # | Valor o Fórmula] con número visible y nota explicativa. */
  function paintCasillaPair(
    numRange: string,
    valRange: string,
    casNum: number,
    opts: {
      formula?: string;
      value?: number | string;
      bg?: string;
      bold?: boolean;
      textColor?: string;
      numFmt?: string;
      alignVal?: "right" | "center";
      borderBottom?: any;
      borderTop?: any;
      noteExtra?: string;
    } = {},
  ) {
    const numStart = numRange.split(":")[0];
    const valStart = valRange.split(":")[0];
    if (numRange.includes(":")) ws.mergeCells(numRange);
    if (valRange.includes(":")) ws.mergeCells(valRange);

    const cNum = ws.getCell(numStart);
    cNum.value = casNum;
    cNum.font = font(7.5, true, CLR.blueDark);
    cNum.alignment = aln("center", "middle", false);
    const [nsAddr, neAddr] = numRange.includes(":") ? numRange.split(":") : [numRange, numRange];
    const nsCell = ws.getCell(nsAddr);
    const neCell = ws.getCell(neAddr);
    for (let r = Number(nsCell.row); r <= Number(neCell.row); r++) {
      for (let col = Number(nsCell.col); col <= Number(neCell.col); col++) {
        const cell = ws.getCell(r, col);
        cell.fill = fill(CLR.blueNumBg);
        cell.border = {
          top: r === Number(nsCell.row) ? (opts.borderTop ?? S) : undefined,
          bottom: r === Number(neCell.row) ? (opts.borderBottom ?? S) : undefined,
          left: col === Number(nsCell.col) ? T : undefined,
          right: col === Number(neCell.col) ? S : undefined,
        };
      }
    }

    const cVal = ws.getCell(valStart);
    const valBg = opts.bg ?? CLR.white;
    const resolvedVal = opts.value !== undefined ? opts.value : (evalMap[casNum] ?? 0);

    if (opts.formula) {
      cVal.value = {
        formula: opts.formula,
        result: typeof resolvedVal === "number" ? resolvedVal : 0,
      };
      cVal.numFmt = opts.numFmt ?? "#,##0";
    } else if (typeof resolvedVal === "number") {
      cVal.value = resolvedVal;
      cVal.numFmt = opts.numFmt ?? "#,##0";
    } else {
      cVal.value = String(resolvedVal);
    }

    const isNonZero = typeof resolvedVal === "number" ? resolvedVal !== 0 : resolvedVal !== "";
    cVal.font = font(
      8.5,
      Boolean(opts.bold || isNonZero),
      opts.textColor ?? (isNonZero || opts.bold ? CLR.black : CLR.muted),
    );
    cVal.fill = fill(valBg);
    cVal.alignment = aln(opts.alignVal ?? "right", "middle", false);

    // Aplicar borde a todas las celdas si valRange está combinado
    const [sAddr, eAddr] = valRange.includes(":") ? valRange.split(":") : [valRange, valRange];
    const sCell = ws.getCell(sAddr);
    const eCell = ws.getCell(eAddr);
    for (let r = Number(sCell.row); r <= Number(eCell.row); r++) {
      for (let col = Number(sCell.col); col <= Number(eCell.col); col++) {
        const cell = ws.getCell(r, col);
        cell.fill = fill(valBg);
        cell.border = {
          top: opts.borderTop ?? S,
          bottom: opts.borderBottom ?? S,
          left: col === Number(sCell.col) ? S : undefined,
          right: col === Number(eCell.col) ? T : undefined,
        };
      }
    }

    const label = CASILLA_LABELS[casNum] ?? CASILLA_NOMBRES_CLAROS[casNum] ?? `Casilla ${casNum}`;
    const expl = FORMULAS_EXPLICADAS_210[casNum];
    const noteParts = [`Casilla ${casNum}: ${label}`];
    if (expl?.formula) noteParts.push(`Regla: ${expl.formula}`);
    if (opts.noteExtra) noteParts.push(opts.noteExtra);
    cVal.note = noteParts.join("\n");
  }

  function paintDisabled(range: string, borderBottom: any = S) {
    if (range.includes(":")) ws.mergeCells(range);
    const [sAddr, eAddr] = range.includes(":") ? range.split(":") : [range, range];
    const sCell = ws.getCell(sAddr);
    const eCell = ws.getCell(eAddr);
    for (let r = Number(sCell.row); r <= Number(eCell.row); r++) {
      for (let col = Number(sCell.col); col <= Number(eCell.col); col++) {
        const cell = ws.getCell(r, col);
        cell.fill = fill(CLR.disabled);
        cell.border = {
          top: r === Number(sCell.row) ? S : undefined,
          bottom: r === Number(eCell.row) ? borderBottom : undefined,
          left: col === Number(sCell.col) ? T : undefined,
          right: col === Number(eCell.col) ? T : undefined,
        };
      }
    }
  }

  function paintVerticalTab(range: string, text: string, bg: string, sz = 7.5) {
    ws.mergeCells(range);
    const [sAddr, eAddr] = range.split(":");
    const sCell = ws.getCell(sAddr);
    const eCell = ws.getCell(eAddr);
    sCell.value = text;
    sCell.font = font(sz, true, CLR.black);
    sCell.alignment = aln("center", "middle", true, 90);
    styleRange(ws, Number(sCell.row), Number(sCell.col), Number(eCell.row), Number(eCell.col), {
      bg,
      border: BOX_BLACK,
    });
  }

  // ——— 1. ENCABEZADO OFICIAL DIAN (Filas 1–3) ———
  ws.getRow(1).height = 20;
  ws.getRow(2).height = 18;
  ws.getRow(3).height = 18;

  // Bloque Izquierdo: DIAN + 1. Año + Espacio reservado
  ws.mergeCells("A1:C1");
  ws.getCell("A1").value = "DIAN";
  ws.getCell("A1").font = font(18, true, CLR.black);
  ws.getCell("A1").alignment = aln("left", "middle", false);

  ws.mergeCells("A2:C2");
  ws.getCell("A2").value = `1. Año:   ${d.year}`;
  ws.getCell("A2").font = font(9.5, true, CLR.black);
  ws.getCell("A2").alignment = aln("left", "middle", false);

  ws.mergeCells("A3:C3");
  ws.getCell("A3").value = "Espacio reservado para la DIAN";
  ws.getCell("A3").font = font(7, false, CLR.muted, "Arial", true);
  ws.getCell("A3").alignment = aln("left", "middle", false);
  styleRange(ws, 1, 1, 3, 3, { bg: CLR.white, outerBorder: "medium" });

  // Bloque Central: Título oficial + Casilla 4
  ws.mergeCells("D1:J2");
  ws.getCell("D1").value =
    "DECLARACIÓN DE RENTA Y COMPLEMENTARIO PERSONAS NATURALES Y ASIMILADAS RESIDENTES Y SUCESIONES ILÍQUIDAS DE CAUSANTES RESIDENTES";
  ws.getCell("D1").font = font(9.5, true, CLR.black);
  ws.getCell("D1").alignment = aln("center", "middle", true);
  styleRange(ws, 1, 4, 2, 10, { bg: CLR.white, outerBorder: "thin" });

  ws.mergeCells("D3:F3");
  ws.getCell("D3").value = "4. Número de formulario";
  ws.getCell("D3").font = font(8, true, CLR.black);
  ws.getCell("D3").alignment = aln("right", "middle", false);

  ws.mergeCells("G3:J3");
  ws.getCell("G3").value = numFormulario;
  ws.getCell("G3").font = font(9.5, true, CLR.black, "Consolas");
  ws.getCell("G3").alignment = aln("center", "middle", false);
  styleRange(ws, 3, 4, 3, 10, { bg: CLR.blueAlt, outerBorder: "thin" });

  // Bloque Derecho: Caja Azul Oficial 210
  ws.mergeCells("K1:L3");
  ws.getCell("K1").value = "210";
  ws.getCell("K1").font = font(28, true, CLR.white);
  ws.getCell("K1").alignment = aln("center", "middle", false);
  styleRange(ws, 1, 11, 3, 12, { bg: CLR.blue210, outerBorder: "medium" });

  // ——— 2. DATOS DEL DECLARANTE (Filas 4–7) ———
  ws.getRow(4).height = 12;
  ws.getRow(5).height = 16;
  ws.getRow(6).height = 12;
  ws.getRow(7).height = 16;

  paintVerticalTab("A4:A7", "Datos del declarante", CLR.tabOuter, 6.8);

  const paintHeaderField = (
    lblRange: string,
    valRange: string,
    label: string,
    value: string,
    centerVal = false,
  ) => {
    if (lblRange.includes(":")) ws.mergeCells(lblRange);
    if (valRange.includes(":")) ws.mergeCells(valRange);
    const lStart = lblRange.split(":")[0];
    const vStart = valRange.split(":")[0];
    const cL = ws.getCell(lStart);
    cL.value = label;
    cL.font = font(6.8, false, CLR.muted);
    cL.alignment = aln("left", "middle", true);
    const cV = ws.getCell(vStart);
    cV.value = value || "—";
    cV.font = font(8.5, true, CLR.black);
    cV.alignment = aln(centerVal ? "center" : "left", "middle", false);

    const [ls, le] = lblRange.includes(":") ? lblRange.split(":") : [lblRange, lblRange];
    const [vs, ve] = valRange.includes(":") ? valRange.split(":") : [valRange, valRange];
    styleRange(
      ws,
      Number(ws.getCell(ls).row),
      Number(ws.getCell(ls).col),
      Number(ws.getCell(ve).row),
      Number(ws.getCell(le).col),
      { bg: CLR.white, outerBorder: "thin" },
    );
    // Quitar línea divisoria entre etiqueta y valor
    for (let col = Number(ws.getCell(ls).col); col <= Number(ws.getCell(le).col); col++) {
      const topC = ws.getCell(Number(ws.getCell(ls).row), col);
      const botC = ws.getCell(Number(ws.getCell(vs).row), col);
      topC.border = { ...topC.border, bottom: undefined };
      botC.border = { ...botC.border, top: undefined };
    }
  };

  // Fila 4–5: Casillas 5, 6, 7, 8, 9, 10
  paintHeaderField("B4:C4", "B5:C5", "5. Número de Identificación Tributaria (NIT)", id.nit || "—");
  paintHeaderField("D4", "D5", "6. DV", id.dv || "0", true);
  paintHeaderField("E4", "E5", "7. Primer apellido", (id.primerApellido || "—").toUpperCase());
  paintHeaderField("F4:H4", "F5:H5", "8. Segundo apellido", (id.segundoApellido || "").toUpperCase());
  paintHeaderField("I4:J4", "I5:J5", "9. Primer nombre", (id.primerNombre || "—").toUpperCase());
  paintHeaderField("K4:L4", "K5:L5", "10. Otros nombres", (id.otrosNombres || "").toUpperCase());

  // Fila 6–7: Casillas 24, 12, 25–26, 27, 28
  paintHeaderField("B6:C6", "B7:C7", "24. Actividad económica principal (CIIU)", id.actividadCiiu || "0010");
  paintHeaderField("D6", "D7", "12. Secc.", id.dirSeccional || "02", true);
  paintHeaderField(
    "E6",
    "E7",
    "25. Cód. / 26. Form. ant.",
    id.esCorreccion ? `${id.codCorreccion || "1"} · ${id.formAnterior || "—"}` : "—",
  );
  paintHeaderField(
    "F6:H6",
    "F7:H7",
    "27. Fracción año gravable siguiente",
    id.fraccionAnioSiguiente ? "SÍ [ X ]" : "NO [   ]",
    true,
  );

  // Casilla 28 con par oficial [K7=28 | L7=valor]
  ws.mergeCells("I6:L6");
  ws.getCell("I6").value = "28. Uno por ciento (1 %) de compras con factura electrónica (Art. 336 num. 5 E.T.)";
  ws.getCell("I6").font = font(6.6, false, CLR.muted);
  ws.getCell("I6").alignment = aln("left", "middle", true);
  styleRange(ws, 6, 9, 6, 12, { bg: CLR.blueAlt, outerBorder: "thin" });

  ws.mergeCells("I7:J7");
  ws.getCell("I7").value = "Deducción 1 % fact. electrónica";
  ws.getCell("I7").font = font(7.5, false, CLR.black);
  ws.getCell("I7").alignment = aln("left", "middle", false);
  styleRange(ws, 7, 9, 7, 10, { bg: CLR.white, outerBorder: "thin" });
  paintCasillaPair("K7", "L7", 28, { value: r28, borderTop: T, borderBottom: T });

  // ——— 3. PATRIMONIO (Filas 8–9, barra horizontal oficial) ———
  ws.getRow(8).height = 13;
  ws.getRow(9).height = 17;

  ws.mergeCells("A8:B9");
  ws.getCell("A8").value = "Patrimonio";
  ws.getCell("A8").font = font(7.5, true, CLR.black);
  ws.getCell("A8").alignment = aln("center", "middle", true, 90);
  styleRange(ws, 8, 1, 9, 2, { bg: CLR.tabOuter, outerBorder: "thin" });

  ws.mergeCells("C8:E8");
  ws.getCell("C8").value = "Total patrimonio bruto";
  ws.getCell("C8").font = font(8, true, CLR.black);
  ws.getCell("C8").alignment = aln("left", "middle", false);
  styleRange(ws, 8, 3, 8, 5, { bg: CLR.blueSub, outerBorder: "thin" });

  ws.getCell("C9").value = "Bienes y derechos (Arts. 261–281 E.T.)";
  ws.getCell("C9").font = font(7, false, CLR.muted);
  ws.getCell("C9").alignment = aln("left", "middle", false);
  ws.getCell("C9").border = BOX_BLACK;
  paintCasillaPair("D9", "E9", 29, { value: r29, borderTop: T, borderBottom: T });

  ws.mergeCells("F8:H8");
  ws.getCell("F8").value = "Deudas";
  ws.getCell("F8").font = font(8, true, CLR.black);
  ws.getCell("F8").alignment = aln("left", "middle", false);
  styleRange(ws, 8, 6, 8, 8, { bg: CLR.blueSub, outerBorder: "thin" });
  paintCasillaPair("F9", "G9:H9", 30, { value: r30, borderTop: T, borderBottom: T });

  ws.mergeCells("I8:L8");
  ws.getCell("I8").value = "Total patrimonio líquido";
  ws.getCell("I8").font = font(8, true, CLR.black);
  ws.getCell("I8").alignment = aln("left", "middle", false);
  styleRange(ws, 8, 9, 8, 12, { bg: CLR.blueHdr, outerBorder: "thin" });
  paintCasillaPair("I9", "J9:L9", 31, {
    formula: "MAX(0,E9-G9)",
    value: r31,
    bg: CLR.blueSoft,
    bold: true,
    borderTop: T,
    borderBottom: T,
  });

  // ——— 4. CÉDULA GENERAL (Filas 10–27) ———
  paintVerticalTab("A10:A27", "Cédula general", CLR.tabOuter, 8.5);

  // Fila 10: Cabecera de subcédulas
  ws.getRow(10).height = 28;
  const cedHeaders: Array<[string, string, number]> = [
    ["B10:C10", "Conceptos / rentas", 8.5],
    ["D10:E10", "Rentas de trabajo", 8],
    ["F10:H10", "Rentas de trabajo que no provengan de una relación laboral o legal y reglamentaria", 6.8],
    ["I10:J10", "Rentas de capital", 8],
    ["K10:L10", "Rentas no laborales", 8],
  ];
  for (const [rng, txt, sz] of cedHeaders) {
    ws.mergeCells(rng);
    const [sAddr, eAddr] = rng.split(":");
    const c0 = ws.getCell(sAddr);
    c0.value = txt;
    c0.font = font(sz, true, CLR.black);
    c0.alignment = aln(rng.startsWith("B") ? "left" : "center", "middle", true);
    styleRange(
      ws,
      Number(c0.row),
      Number(c0.col),
      Number(ws.getCell(eAddr).row),
      Number(ws.getCell(eAddr).col),
      { bg: CLR.blueHdr, outerBorder: "thin" },
    );
  }

  // Helper para etiqueta de fila de Cédula General
  const paintCedLabel = (
    row: number,
    text: string,
    opts: { nested?: boolean; bg?: string; bold?: boolean; borderBottom?: any } = {},
  ) => {
    ws.getRow(row).height = 15.5;
    const range = opts.nested ? `C${row}` : `B${row}:C${row}`;
    if (range.includes(":")) ws.mergeCells(range);
    const cL = ws.getCell(opts.nested ? `C${row}` : `B${row}`);
    cL.value = text;
    cL.font = font(7.8, Boolean(opts.bold), CLR.black);
    cL.alignment = aln("left", "middle", true);
    const startCol = opts.nested ? 3 : 2;
    for (let col = startCol; col <= 3; col++) {
      const cell = ws.getCell(row, col);
      cell.fill = fill(opts.bg ?? CLR.blueAlt);
      cell.border = {
        top: S,
        bottom: opts.borderBottom ?? S,
        left: col === startCol ? T : undefined,
        right: col === 3 ? T : undefined,
      };
    }
  };

  // Sub-pestañas verticales anidadas dentro de Cédula General
  paintVerticalTab("B17:B19", "Rentas exentas", CLR.tabInner, 6.2);
  paintVerticalTab("B20:B22", "Deducciones imputables", CLR.tabInner, 6.0);

  // Fila 11: Ingresos brutos
  paintCedLabel(11, "Ingresos brutos");
  paintCasillaPair("D11", "E11", 32);
  paintCasillaPair("F11", "G11:H11", 43);
  paintCasillaPair("I11", "J11", 58);
  paintCasillaPair("K11", "L11", 74);

  // Fila 12: Devoluciones, rebajas y descuentos
  paintCedLabel(12, "Devoluciones, rebajas y descuentos");
  paintDisabled("D12:J12");
  paintCasillaPair("K12", "L12", 75);

  // Fila 13: Ingresos no constitutivos de renta
  paintCedLabel(13, "Ingresos no constitutivos de renta");
  paintCasillaPair("D13", "E13", 33);
  paintCasillaPair("F13", "G13:H13", 44);
  paintCasillaPair("I13", "J13", 59);
  paintCasillaPair("K13", "L13", 76);

  // Fila 14: Costos y deducciones procedentes
  paintCedLabel(14, "Costos y deducciones procedentes");
  paintDisabled("D14:E14");
  paintCasillaPair("F14", "G14:H14", 45);
  paintCasillaPair("I14", "J14", 60);
  paintCasillaPair("K14", "L14", 77);

  // Fila 15: Renta líquida
  paintCedLabel(15, "Renta líquida", { bg: CLR.blueSoft, bold: true });
  paintCasillaPair("D15", "E15", 34, { formula: "MAX(0,E11-E13)", bg: CLR.blueSoft, bold: true });
  paintCasillaPair("F15", "G15:H15", 46, { formula: "MAX(0,G11-G13-G14)", bg: CLR.blueSoft, bold: true });
  paintCasillaPair("I15", "J15", 61, { formula: "MAX(0,J11-J13-J14)", bg: CLR.blueSoft, bold: true });
  paintCasillaPair("K15", "L15", 78, { formula: "MAX(0,L11-L12-L13-L14)", bg: CLR.blueSoft, bold: true });

  // Fila 16: Rentas líquidas pasivas - ECE
  paintCedLabel(16, "Rentas líquidas pasivas - ECE");
  paintDisabled("D16:H16");
  paintCasillaPair("I16", "J16", 62);
  paintCasillaPair("K16", "L16", 79);

  // Filas 17–19: Rentas exentas (con sub-pestaña vertical en B17:B19)
  paintCedLabel(17, "Aportes voluntarios AFC, FVP y/o AVC", { nested: true });
  paintCasillaPair("D17", "E17", 35);
  paintCasillaPair("F17", "G17:H17", 47);
  paintCasillaPair("I17", "J17", 63);
  paintCasillaPair("K17", "L17", 80);

  paintCedLabel(18, "Otras rentas exentas", { nested: true });
  paintCasillaPair("D18", "E18", 36);
  paintCasillaPair("F18", "G18:H18", 48);
  paintCasillaPair("I18", "J18", 64);
  paintCasillaPair("K18", "L18", 81);

  paintCedLabel(19, "Total rentas exentas", { nested: true, bg: CLR.blueSub, bold: true, borderBottom: T });
  paintCasillaPair("D19", "E19", 37, { formula: "E17+E18", bg: CLR.blueSub, bold: true, borderBottom: T });
  paintCasillaPair("F19", "G19:H19", 49, { formula: "G17+G18", bg: CLR.blueSub, bold: true, borderBottom: T });
  paintCasillaPair("I19", "J19", 65, { formula: "J17+J18", bg: CLR.blueSub, bold: true, borderBottom: T });
  paintCasillaPair("K19", "L19", 82, { formula: "L17+L18", bg: CLR.blueSub, bold: true, borderBottom: T });

  // Filas 20–22: Deducciones imputables (con sub-pestaña vertical en B20:B22)
  paintCedLabel(20, "Intereses de vivienda", { nested: true });
  paintCasillaPair("D20", "E20", 38);
  paintCasillaPair("F20", "G20:H20", 50);
  paintCasillaPair("I20", "J20", 66);
  paintCasillaPair("K20", "L20", 83);

  paintCedLabel(21, "Otras deducciones imputables", { nested: true });
  paintCasillaPair("D21", "E21", 39);
  paintCasillaPair("F21", "G21:H21", 51);
  paintCasillaPair("I21", "J21", 67);
  paintCasillaPair("K21", "L21", 84);

  paintCedLabel(22, "Total deducciones imputables", { nested: true, bg: CLR.blueSub, bold: true, borderBottom: T });
  paintCasillaPair("D22", "E22", 40, { formula: "E20+E21", bg: CLR.blueSub, bold: true, borderBottom: T });
  paintCasillaPair("F22", "G22:H22", 52, { formula: "G20+G21", bg: CLR.blueSub, bold: true, borderBottom: T });
  paintCasillaPair("I22", "J22", 68, { formula: "J20+J21", bg: CLR.blueSub, bold: true, borderBottom: T });
  paintCasillaPair("K22", "L22", 85, { formula: "L20+L21", bg: CLR.blueSub, bold: true, borderBottom: T });

  // Fila 23: Limitadas (valor verificado por motor tributario respetando tope conjunto 40 % / 1.340 UVT)
  paintCedLabel(23, "Rentas exentas y/o deduc. imputables (Limitadas)", { bg: CLR.blueSoft, bold: true });
  const limNote = "Calculado con límite conjunto Art. 336 E.T. (40 % o 1.340 UVT + exentas ilimitadas).";
  paintCasillaPair("D23", "E23", 41, { value: r41, bg: CLR.blueSoft, bold: true, noteExtra: limNote });
  paintCasillaPair("F23", "G23:H23", 53, { value: r53, bg: CLR.blueSoft, bold: true, noteExtra: limNote });
  paintCasillaPair("I23", "J23", 69, { value: r69, bg: CLR.blueSoft, bold: true, noteExtra: limNote });
  paintCasillaPair("K23", "L23", 86, { value: r86, bg: CLR.blueSoft, bold: true, noteExtra: limNote });

  // Filas 24–26: Renta ord. ejercicio / Pérdida / Compensaciones (Trabajo bloqueado continuo)
  paintCedLabel(24, "Renta líquida ordinaria del ejercicio");
  paintCedLabel(25, "Pérdida líquida del ejercicio");
  paintCedLabel(26, "Compensaciones por pérdidas");
  paintDisabled("D24:E26", T);

  paintCasillaPair("F24", "G24:H24", 54, { formula: "MAX(0,G11-G13-G14-G23)" });
  paintCasillaPair("I24", "J24", 70, { formula: "MAX(0,J11+J16-J13-J14-J23)" });
  paintCasillaPair("K24", "L24", 87, { formula: "MAX(0,L11+L16-L12-L13-L14-L23)" });

  paintCasillaPair("F25", "G25:H25", 55, { formula: "MAX(0,G13+G14-G11)" });
  paintCasillaPair("I25", "J25", 71, { formula: "MAX(0,J13+J14-J11-J16)" });
  paintCasillaPair("K25", "L25", 88, { formula: "MAX(0,L12+L13+L14-L11-L16)" });

  paintCasillaPair("F26", "G26:H26", 56, { value: r56 });
  paintCasillaPair("I26", "J26", 72, { value: r72 });
  paintCasillaPair("K26", "L26", 89, { value: r89 });

  // Fila 27: Renta líquida ordinaria (final de subcédulas)
  paintCedLabel(27, "Renta líquida ordinaria", { bg: CLR.blueHdr, bold: true, borderBottom: M });
  paintCasillaPair("D27", "E27", 42, { formula: "MAX(0,E15-E23)", bg: CLR.blueHdr, bold: true, borderBottom: M });
  paintCasillaPair("F27", "G27:H27", 57, { formula: "MAX(0,G24-G26)", bg: CLR.blueHdr, bold: true, borderBottom: M });
  paintCasillaPair("I27", "J27", 73, { formula: "MAX(0,J24-J26)", bg: CLR.blueHdr, bold: true, borderBottom: M });
  paintCasillaPair("K27", "L27", 90, { formula: "MAX(0,L24-L26)", bg: CLR.blueHdr, bold: true, borderBottom: M });

  // ——— 5. DEPURACIÓN CÉDULA GENERAL (Filas 28–31, matriz 2×4 ancho completo) ———
  const paintQuadStrip = (
    lblRow: number,
    valRow: number,
    items: Array<{
      lblRange: string;
      numRange: string;
      valRange: string;
      label: string;
      cas: number;
      formula?: string;
      value?: number | string;
      lblBg?: string;
      valBg?: string;
      bold?: boolean;
      textColor?: string;
      numFmt?: string;
      alignVal?: "right" | "center";
    }>,
  ) => {
    ws.getRow(lblRow).height = 14;
    ws.getRow(valRow).height = 16.5;
    for (const it of items) {
      ws.mergeCells(it.lblRange);
      const [sA, eA] = it.lblRange.split(":");
      const cL = ws.getCell(sA);
      cL.value = it.label;
      cL.font = font(7.2, Boolean(it.bold), it.textColor ?? CLR.black);
      cL.alignment = aln("left", "middle", true);
      styleRange(
        ws,
        Number(cL.row),
        Number(cL.col),
        Number(ws.getCell(eA).row),
        Number(ws.getCell(eA).col),
        { bg: it.lblBg ?? CLR.blueSub, outerBorder: "thin" },
      );
      paintCasillaPair(it.numRange, it.valRange, it.cas, {
        formula: it.formula,
        value: it.value,
        bg: it.valBg ?? CLR.white,
        bold: it.bold,
        textColor: it.textColor,
        numFmt: it.numFmt,
        alignVal: it.alignVal,
        borderTop: S,
        borderBottom: T,
      });
    }
  };

  paintQuadStrip(28, 29, [
    {
      lblRange: "A28:C28",
      numRange: "A29:B29",
      valRange: "C29",
      label: "Renta líquida cédula general",
      cas: 91,
      formula: "E23+E27+G23+G27+J23+J27+L23+L27",
      bold: true,
    },
    {
      lblRange: "D28:E28",
      numRange: "D29",
      valRange: "E29",
      label: "Rentas exentas y deduc. limitadas",
      cas: 92,
      formula: "L7+E23+G23+J23+L23+E53",
      bold: true,
    },
    {
      lblRange: "F28:H28",
      numRange: "F29",
      valRange: "G29:H29",
      label: "Renta líquida ordinaria céd. general",
      cas: 93,
      formula: "MAX(0,C29-E29)",
      lblBg: CLR.blueSoft,
      valBg: CLR.blueSoft,
      bold: true,
    },
    {
      lblRange: "I28:L28",
      numRange: "I29",
      valRange: "J29:L29",
      label: "Compensaciones por pérdidas año 2018 y ant.",
      cas: 94,
    },
  ]);

  paintQuadStrip(30, 31, [
    {
      lblRange: "A30:C30",
      numRange: "A31:B31",
      valRange: "C31",
      label: "Compensaciones por exceso de renta presuntiva",
      cas: 95,
    },
    {
      lblRange: "D30:E30",
      numRange: "D31",
      valRange: "E31",
      label: "Rentas gravables",
      cas: 96,
    },
    {
      lblRange: "F30:H30",
      numRange: "F31",
      valRange: "G31:H31",
      label: "Renta líquida gravable cédula general",
      cas: 97,
      formula: "MAX(0,G29+E31-J29-C31)",
      lblBg: CLR.blueHdr,
      valBg: CLR.blueHdr,
      bold: true,
    },
    {
      lblRange: "I30:L30",
      numRange: "I31",
      valRange: "J31:L31",
      label: "Renta presuntiva",
      cas: 98,
    },
  ]);

  // ——— 6. MITAD INFERIOR (Filas 32–49: 18 filas exactas a izquierda y derecha) ———
  for (let r = 32; r <= 49; r++) {
    ws.getRow(r).height = 15.5;
  }

  // ---- COLUMNA IZQUIERDA (A32:E49): Pensiones, Dividendos, 111, Ganancias Ocasionales ----
  const paintLeftRow = (
    row: number,
    label: string,
    cas: number,
    opts: { formula?: string; bg?: string; bold?: boolean; borderBottom?: any } = {},
  ) => {
    ws.mergeCells(`B${row}:C${row}`);
    const cL = ws.getCell(`B${row}`);
    cL.value = label;
    cL.font = font(7.5, Boolean(opts.bold), CLR.black);
    cL.alignment = aln("left", "middle", true);
    for (let col = 2; col <= 3; col++) {
      const cell = ws.getCell(row, col);
      cell.fill = fill(opts.bg ?? CLR.white);
      cell.border = {
        top: S,
        bottom: opts.borderBottom ?? S,
        left: col === 2 ? T : undefined,
        right: col === 3 ? T : undefined,
      };
    }
    paintCasillaPair(`D${row}`, `E${row}`, cas, {
      formula: opts.formula,
      bg: opts.bg ?? CLR.white,
      bold: opts.bold,
      borderBottom: opts.borderBottom ?? S,
    });
  };

  // Cédula de pensiones (Filas 32–36)
  paintVerticalTab("A32:A36", "Cédula de pensiones", CLR.tabOuter, 6.8);
  paintLeftRow(32, "Ingresos brutos por rentas de pensiones del país y del exterior", 99);
  paintLeftRow(33, "Ingresos no constitutivos de renta", 100);
  paintLeftRow(34, "Renta líquida", 101, { formula: "MAX(0,E32-E33)", bg: CLR.blueSub, bold: true });
  paintLeftRow(35, "Rentas exentas de pensiones", 102);
  paintLeftRow(36, "Renta líquida gravable cédula de pensiones", 103, {
    formula: "MAX(0,E34-E35)",
    bg: CLR.blueHdr,
    bold: true,
    borderBottom: T,
  });

  // Cédula de dividendos y participaciones (Filas 37–43)
  paintVerticalTab("A37:A43", "Cédula de dividendos y/o participaciones", CLR.tabOuter, 6.2);
  paintLeftRow(37, "Dividendos y participaciones año 2016 y anteriores, y otros", 104);
  paintLeftRow(38, "Ingresos no constitutivos de renta", 105);
  paintLeftRow(39, "Renta líquida ordinaria año 2016 y anteriores", 106, {
    formula: "MAX(0,E37-E38)",
    bg: CLR.blueSub,
    bold: true,
  });
  paintLeftRow(40, "1a. Subcédula años 2017 y sig. num. 3 art. 49 E.T.", 107);
  paintLeftRow(41, "2a. Subcédula años 2017 y sig. par. 2 art. 49 E.T.", 108);
  paintLeftRow(42, "Dividendos y participaciones recibidas del exterior", 109);
  paintLeftRow(43, "Rentas exentas de la casilla 109", 110, { borderBottom: T });

  // Casilla 111 a ancho completo de la mitad izquierda (Filas 44–45 combinadas)
  ws.mergeCells("A44:C45");
  ws.getCell("A44").value = isDivSeparado2646
    ? "Renta líquida gravable (Cédula general o Renta presuntiva y de pensiones — Arts. 331 y 241 E.T. Ley 2646)"
    : "Renta líquida gravable (Cédula general o Renta presuntiva, de pensiones y de dividendos y participaciones art. 241 E.T.)";
  ws.getCell("A44").font = font(7.3, true, CLR.black);
  ws.getCell("A44").alignment = aln("left", "middle", true);
  styleRange(ws, 44, 1, 45, 3, { bg: CLR.blueHdr, outerBorder: "thin" });
  paintCasillaPair("D44:D45", "E44:E45", 111, {
    formula: isDivSeparado2646
      ? "MAX(0,MAX(G31,J31)+E36)"
      : "MAX(0,MAX(G31,J31)+E36+E40+E41-L34)",
    bg: CLR.blueHdr,
    bold: true,
    borderTop: T,
    borderBottom: T,
  });

  // Ganancias ocasionales (Filas 46–49)
  paintVerticalTab("A46:A49", "Ganancias ocasionales", CLR.tabOuter, 6.5);
  paintLeftRow(46, "Ingresos por ganancias ocasionales del país y del exterior", 112);
  paintLeftRow(47, "Costos por ganancias ocasionales", 113);
  paintLeftRow(48, "Ganancias ocasionales no gravadas y exentas", 114);
  paintLeftRow(49, "Ganancias ocasionales gravables", 115, {
    formula: "MAX(0,E46-E47-E48)",
    bg: CLR.blueHdr,
    bold: true,
    borderBottom: M,
  });

  // ---- COLUMNA DERECHA (F32:L49): Liquidación privada con 2 sub-pestañas anidadas ----
  paintVerticalTab("F32:F49", "Liquidación privada", CLR.tabOuter, 8.2);
  paintVerticalTab("G32:G37", "Impuesto sobre rentas líq. grav.", CLR.tabInner, 5.8);
  paintVerticalTab("G38:G41", "Descuentos trib.", CLR.tabInner, 5.8);

  const paintRightRow = (
    row: number,
    label: string,
    cas: number,
    opts: { nested?: boolean; formula?: string; bg?: string; bold?: boolean; borderBottom?: any } = {},
  ) => {
    const startCol = opts.nested ? 8 : 7;
    const range = opts.nested ? `H${row}:J${row}` : `G${row}:J${row}`;
    ws.mergeCells(range);
    const cL = ws.getCell(row, startCol);
    cL.value = label;
    cL.font = font(7.4, Boolean(opts.bold), CLR.black);
    cL.alignment = aln("left", "middle", true);
    for (let col = startCol; col <= 10; col++) {
      const cell = ws.getCell(row, col);
      cell.fill = fill(opts.bg ?? CLR.white);
      cell.border = {
        top: S,
        bottom: opts.borderBottom ?? S,
        left: col === startCol ? T : undefined,
        right: col === 10 ? T : undefined,
      };
    }
    paintCasillaPair(`K${row}`, `L${row}`, cas, {
      formula: opts.formula,
      bg: opts.bg ?? CLR.white,
      bold: opts.bold,
      borderBottom: opts.borderBottom ?? S,
    });
  };

  // Sub-bloque Impuesto sobre las rentas líquidas gravables (116–121)
  paintRightRow(32, "Cédula general, de pensiones y de dividendos y participaciones", 116, { nested: true });
  paintRightRow(33, "Renta presuntiva, de pensiones y de dividendos y participaciones", 117, { nested: true });
  paintRightRow(34, "Por dividendos y participaciones año 2017 y sig., 2a subcédula (Art. 240)", 118, { nested: true });
  paintRightRow(35, "Por dividendos y participaciones año 2016 y anteriores", 119, { nested: true });
  paintRightRow(36, "Por dividendos y participaciones recibidas del exterior", 120, { nested: true });
  paintRightRow(37, "Total impuesto sobre las rentas líquidas gravables", 121, {
    nested: true,
    formula: "SUM(L32:L36)",
    bg: CLR.blueSub,
    bold: true,
    borderBottom: T,
  });

  // Sub-bloque Descuentos tributarios (122–125)
  paintRightRow(38, "Impuestos pagados en el exterior", 122, { nested: true });
  paintRightRow(39, "Donaciones", 123, { nested: true });
  paintRightRow(40, "Dividendos, participaciones y otros", 124, { nested: true });
  paintRightRow(41, "Total descuentos tributarios", 125, {
    nested: true,
    formula: "MIN(L37,SUM(L38:L40))",
    bg: CLR.blueSub,
    bold: true,
    borderBottom: T,
  });

  // Liquidación final (126–133)
  paintRightRow(42, "Impuesto neto de renta", 126, {
    formula: "MAX(0,L37-L41)",
    bg: CLR.blueSoft,
    bold: true,
  });
  paintRightRow(43, "Impuesto de ganancias ocasionales", 127);
  paintRightRow(44, "Descuento por impuestos pagados en el exterior por ganancias ocasionales", 128);
  paintRightRow(45, "Total impuesto a cargo", 129, {
    formula: "MAX(0,L42+L43-L44)",
    bg: CLR.blueHdr,
    bold: true,
    borderBottom: T,
  });
  paintRightRow(46, "Anticipo renta liquidado año gravable anterior", 130);
  paintRightRow(47, "Saldo a favor año gravable anterior sin solicitud de devolución/compensación", 131);
  paintRightRow(48, "Retenciones año gravable a declarar", 132);
  paintRightRow(49, "Anticipo renta para el año gravable siguiente", 133, { borderBottom: M });

  // ——— 7. SALDOS Y DATOS INFORMATIVOS (Filas 50–53) ———
  paintQuadStrip(50, 51, [
    {
      lblRange: "A50:C50",
      numRange: "A51:B51",
      valRange: "C51",
      label: "Saldo a pagar por impuesto",
      cas: 134,
      formula: "MAX(0,L45+L49-L46-L47-L48)",
      bold: true,
    },
    {
      lblRange: "D50:E50",
      numRange: "D51",
      valRange: "E51",
      label: "Sanciones",
      cas: 135,
    },
    {
      lblRange: "F50:H50",
      numRange: "F51",
      valRange: "G51:H51",
      label: "Total saldo a pagar",
      cas: 136,
      formula: "MAX(0,L45+L49+E51-L46-L47-L48)",
      lblBg: CLR.redPayBg,
      valBg: CLR.redPayBg,
      textColor: CLR.redPayTxt,
      bold: true,
    },
    {
      lblRange: "I50:L50",
      numRange: "I51",
      valRange: "J51:L51",
      label: "Total saldo a favor",
      cas: 137,
      formula: "MAX(0,L46+L47+L48-L45-L49-E51)",
      lblBg: CLR.greenFavBg,
      valBg: CLR.greenFavBg,
      textColor: CLR.greenFavTxt,
      bold: true,
    },
  ]);

  paintQuadStrip(52, 53, [
    {
      lblRange: "A52:C52",
      numRange: "A53:B53",
      valRange: "C53",
      label: "Número de dependientes económicos",
      cas: 138,
      value: r138,
      numFmt: "#,##0",
      alignVal: "center",
      bold: true,
    },
    {
      lblRange: "D52:E52",
      numRange: "D53",
      valRange: "E53",
      label: "Adición dependientes a casilla 92",
      cas: 139,
    },
    {
      lblRange: "F52:H52",
      numRange: "F53",
      valRange: "G53:H53",
      label: "Superó tope indicativo art. 336-1 E.T. (X)",
      cas: 140,
      value: c.casillas[140] ? "X" : "",
      alignVal: "center",
      bold: true,
    },
    {
      lblRange: "I52:L52",
      numRange: "I53",
      valRange: "J53:L53",
      label: "Aporte voluntario",
      cas: 141,
    },
  ]);

  // ——— 8. FIRMAS Y RECAUDO OFICIAL (Filas 54–58) ———
  ws.getRow(54).height = 14;
  ws.getRow(55).height = 24;
  ws.getRow(56).height = 14;
  ws.getRow(57).height = 22;
  ws.getRow(58).height = 15;

  const requiereContador = r29 >= c.uvt * 100000 || id.llevaLibros;

  ws.mergeCells("A54:E54");
  ws.getCell("A54").value = "981. Cód. Representación:  [ 0 ]";
  ws.getCell("A54").font = font(7.2, false, CLR.black);
  ws.getCell("A54").alignment = aln("left", "middle", false);
  styleRange(ws, 54, 1, 54, 5, { bg: CLR.white, outerBorder: "thin" });

  ws.mergeCells("A55:E55");
  ws.getCell("A55").value = `Firma del declarante o de quien lo representa: ${fullName}`;
  ws.getCell("A55").font = font(7.5, false, CLR.muted, "Arial", true);
  ws.getCell("A55").alignment = aln("center", "bottom", true);
  styleRange(ws, 55, 1, 55, 5, { bg: CLR.blueAlt, outerBorder: "thin" });

  ws.mergeCells("A56:E56");
  ws.getCell("A56").value = `982. Cód. Contador: [ ${requiereContador ? "1" : "0"} ]     994. Con salvedades: [   ]`;
  ws.getCell("A56").font = font(7.2, false, CLR.black);
  ws.getCell("A56").alignment = aln("left", "middle", false);
  styleRange(ws, 56, 1, 56, 5, { bg: CLR.white, outerBorder: "thin" });

  ws.mergeCells("A57:E57");
  ws.getCell("A57").value = requiereContador
    ? "Firma de Contador Público obligatoria (Art. 596 E.T.)"
    : "Firma de contador no requerida por topes legales";
  ws.getCell("A57").font = font(7.2, false, CLR.muted, "Arial", true);
  ws.getCell("A57").alignment = aln("center", "bottom", true);
  styleRange(ws, 57, 1, 57, 5, { bg: CLR.blueAlt, outerBorder: "thin" });

  ws.mergeCells("A58:E58");
  ws.getCell("A58").value = "983. No. Tarjeta profesional:  __________________-T";
  ws.getCell("A58").font = font(7.2, false, CLR.black);
  ws.getCell("A58").alignment = aln("left", "middle", false);
  styleRange(ws, 58, 1, 58, 5, { bg: CLR.white, outerBorder: "thin" });

  // Sello recaudadora + Pago total (980) + Adhesivo (996)
  ws.mergeCells("F54:L56");
  ws.getCell("F54").value =
    "997. Espacio exclusivo para el sello de la entidad recaudadora\n(Fecha de presentación y sello oficial / Certificación electrónica MUISCA)";
  ws.getCell("F54").font = font(7.8, true, CLR.muted);
  ws.getCell("F54").alignment = aln("center", "middle", true);
  styleRange(ws, 54, 6, 56, 12, { bg: CLR.blueAlt, outerBorder: "thin" });

  ws.mergeCells("F57:J57");
  ws.getCell("F57").value = "980. Pago total $";
  ws.getCell("F57").font = font(9.5, true, CLR.black);
  ws.getCell("F57").alignment = aln("right", "middle", false);
  styleRange(ws, 57, 6, 57, 10, { bg: CLR.blueSoft, outerBorder: "thin" });
  paintCasillaPair("K57", "L57", 980, {
    formula: "G51+J53",
    value: r980,
    bg: CLR.white,
    bold: true,
    numFmt: "$#,##0",
    borderTop: T,
    borderBottom: T,
  });

  ws.mergeCells("F58:L58");
  ws.getCell("F58").value = "996. Espacio para el número interno de la DIAN / Adhesivo";
  ws.getCell("F58").font = font(7.2, false, CLR.muted);
  ws.getCell("F58").alignment = aln("center", "middle", false);
  styleRange(ws, 58, 6, 58, 12, { bg: CLR.white, outerBorder: "thin" });

  // Borde exterior grueso alrededor de todo el Formulario 210
  styleRange(ws, 1, 1, 58, 12, { outerBorder: "medium" });

  // =========================================================================
  // HOJA 2: LIQUIDACIÓN Y FÓRMULAS 100% (AUDITORÍA ENLAZADA A HOJA 1)
  // =========================================================================
  const ws2 = wb.addWorksheet("Liquidación y Fórmulas 100%", {
    views: [{ state: "frozen", ySplit: 7 }],
    pageSetup: {
      paperSize: 9,
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  });

  ws2.columns = [
    { width: 10 }, // Casilla
    { width: 30 }, // Sección
    { width: 42 }, // Concepto claro
    { width: 24 }, // Fundamento legal
    { width: 34 }, // Regla / Fórmula DIAN
    { width: 20 }, // Valor DIAN ($)
  ];

  ws2.mergeCells("A1:F1");
  ws2.getCell("A1").value = `LIQUIDACIÓN INTEGRAL Y AUDITORÍA DE FÓRMULAS · FORMULARIO 210 DIAN · AG ${d.year}`;
  ws2.getCell("A1").font = font(12, true, CLR.white);
  ws2.getCell("A1").alignment = aln("left", "middle", false);
  ws2.getRow(1).height = 26;
  styleRange(ws2, 1, 1, 1, 6, { bg: CLR.blue210 });

  ws2.mergeCells("A2:F2");
  ws2.getCell("A2").value =
    `Declarante: ${fullName}   |   NIT: ${id.nit || "—"}-${id.dv || "0"}   |   UVT AG ${d.year}: $${c.uvt.toLocaleString("es-CO")}   |   Todas las cifras están vinculadas en tiempo real a Hoja 1.`;
  ws2.getCell("A2").font = font(8.5, false, CLR.blueDark);
  ws2.getCell("A2").alignment = aln("left", "middle", false);
  ws2.getRow(2).height = 18;
  styleRange(ws2, 2, 1, 2, 6, { bg: CLR.blueSoft });

  // KPI Cards dinámicos enlazados a Hoja 1 (Filas 4–5)
  ws2.getRow(3).height = 8;
  ws2.getRow(4).height = 16;
  ws2.getRow(5).height = 24;
  const kpis: Array<{
    range: [string, string];
    label: string;
    cas: number;
    bg: string;
    txt: string;
  }> = [
    { range: ["A4:B4", "A5:B5"], label: "PATRIMONIO LÍQUIDO (CAS. 31)", cas: 31, bg: CLR.blueSoft, txt: CLR.blueDark },
    { range: ["C4", "C5"], label: "RENTA LÍQ. GRAVABLE GENERAL (CAS. 97)", cas: 97, bg: CLR.blueSoft, txt: CLR.blueDark },
    { range: ["D4:E4", "D5:E5"], label: "TOTAL IMPUESTO A CARGO (CAS. 129)", cas: 129, bg: CLR.amberSoft, txt: CLR.black },
    {
      range: ["F4", "F5"],
      label: r136 > 0 ? "TOTAL SALDO A PAGAR (CAS. 136)" : "TOTAL SALDO A FAVOR (CAS. 137)",
      cas: r136 > 0 ? 136 : 137,
      bg: r136 > 0 ? CLR.redPayBg : CLR.greenFavBg,
      txt: r136 > 0 ? CLR.redPayTxt : CLR.greenFavTxt,
    },
  ];
  for (const k of kpis) {
    if (k.range[0].includes(":")) ws2.mergeCells(k.range[0]);
    if (k.range[1].includes(":")) ws2.mergeCells(k.range[1]);
    const cL = ws2.getCell(k.range[0].split(":")[0]);
    cL.value = k.label;
    cL.font = font(7.5, true, k.txt);
    cL.alignment = aln("center", "middle", false);
    const cV = ws2.getCell(k.range[1].split(":")[0]);
    cV.value = {
      formula: `'${SHEET1_NAME}'!${STYLED_SHEET1_CASILLA_ADDR[k.cas]}`,
      result: evalMap[k.cas] ?? 0,
    };
    cV.numFmt = "$#,##0";
    cV.font = font(12, true, k.txt);
    cV.alignment = aln("center", "middle", false);
    const [ls, le] = k.range[0].includes(":") ? k.range[0].split(":") : [k.range[0], k.range[0]];
    const [vs] = k.range[1].includes(":") ? k.range[1].split(":") : [k.range[1]];
    styleRange(
      ws2,
      Number(ws2.getCell(ls).row),
      Number(ws2.getCell(ls).col),
      Number(ws2.getCell(vs).row),
      Number(ws2.getCell(le).col),
      { bg: k.bg, border: BOX_BLACK },
    );
  }

  ws2.getRow(6).height = 8;
  ws2.getRow(7).height = 20;
  const h2 = ["Casilla", "Sección del Formulario", "Concepto Oficial DIAN", "Fundamento Legal", "Fórmula / Regla DIAN", "Valor DIAN ($)"];
  h2.forEach((title, idx) => {
    const cell = ws2.getCell(7, idx + 1);
    cell.value = title;
    cell.font = font(8.5, true, CLR.white);
    cell.fill = fill(CLR.blueDark);
    cell.alignment = aln(idx === 0 || idx === 5 ? "center" : "left", "middle", true);
    cell.border = BOX_BLACK;
  });

  const auditOrder: Array<{ cas: number; sec: string; legal: string; rule: string }> = [
    { cas: 28, sec: "Identificación / Beneficios", legal: "Art. 336 num. 5 E.T.", rule: "1 % compras fact. electrónica (máx. 240 UVT)" },
    { cas: 29, sec: "Patrimonio", legal: "Arts. 261–281 E.T.", rule: "Suma activos y bienes a dic. 31" },
    { cas: 30, sec: "Patrimonio", legal: "Arts. 283–287 E.T.", rule: "Deudas con documento de fecha cierta" },
    { cas: 31, sec: "Patrimonio", legal: "Art. 282 E.T.", rule: "MAX(0, Cas. 29 - Cas. 30)" },
    { cas: 32, sec: "Cédula General - Trabajo", legal: "Art. 103 E.T.", rule: "Ingresos brutos laborales" },
    { cas: 33, sec: "Cédula General - Trabajo", legal: "Arts. 55 y 56 E.T.", rule: "Salud, pensión obligatoria y RAIS" },
    { cas: 34, sec: "Cédula General - Trabajo", legal: "Art. 336 num. 1 E.T.", rule: "MAX(0, Cas. 32 - Cas. 33)" },
    { cas: 35, sec: "Cédula General - Trabajo", legal: "Arts. 126-1 y 126-4 E.T.", rule: "Aportes voluntarios AFC / FVP / AVC" },
    { cas: 36, sec: "Cédula General - Trabajo", legal: "Art. 206 E.T.", rule: "Otras rentas exentas (incl. 25 % num. 10)" },
    { cas: 37, sec: "Cédula General - Trabajo", legal: "Art. 206 E.T.", rule: "Cas. 35 + Cas. 36" },
    { cas: 38, sec: "Cédula General - Trabajo", legal: "Art. 119 E.T.", rule: "Intereses de vivienda (máx. 1.200 UVT)" },
    { cas: 39, sec: "Cédula General - Trabajo", legal: "Arts. 115 y 387 E.T.", rule: "Dependientes, medicina prepagada, GMF 50 %" },
    { cas: 40, sec: "Cédula General - Trabajo", legal: "Art. 387 E.T.", rule: "Cas. 38 + Cas. 39" },
    { cas: 41, sec: "Cédula General - Trabajo", legal: "Art. 336 num. 3 E.T.", rule: "Limitadas al 40 % / 1.340 UVT + ilimitadas" },
    { cas: 42, sec: "Cédula General - Trabajo", legal: "Art. 336 E.T.", rule: "MAX(0, Cas. 34 - Cas. 41)" },
    { cas: 43, sec: "Cédula General - Honorarios", legal: "Art. 335 E.T.", rule: "Ingresos honorarios con costos" },
    { cas: 44, sec: "Cédula General - Honorarios", legal: "Arts. 55 y 56 E.T.", rule: "INCRNGO honorarios" },
    { cas: 45, sec: "Cédula General - Honorarios", legal: "Art. 336-1 E.T.", rule: "Costos y gastos procedentes" },
    { cas: 46, sec: "Cédula General - Honorarios", legal: "Art. 336 E.T.", rule: "MAX(0, Cas. 43 - Cas. 44 - Cas. 45)" },
    { cas: 47, sec: "Cédula General - Honorarios", legal: "Arts. 126-1 y 126-4 E.T.", rule: "AFC / FVP / AVC" },
    { cas: 48, sec: "Cédula General - Honorarios", legal: "Art. 206 E.T.", rule: "Otras rentas exentas" },
    { cas: 49, sec: "Cédula General - Honorarios", legal: "Art. 206 E.T.", rule: "Cas. 47 + Cas. 48" },
    { cas: 50, sec: "Cédula General - Honorarios", legal: "Art. 119 E.T.", rule: "Intereses de vivienda" },
    { cas: 51, sec: "Cédula General - Honorarios", legal: "Arts. 115 y 387 E.T.", rule: "Otras deducciones imputables" },
    { cas: 52, sec: "Cédula General - Honorarios", legal: "Art. 387 E.T.", rule: "Cas. 50 + Cas. 51" },
    { cas: 53, sec: "Cédula General - Honorarios", legal: "Art. 336 num. 3 E.T.", rule: "Limitadas al 40 % / 1.340 UVT" },
    { cas: 54, sec: "Cédula General - Honorarios", legal: "Art. 336 E.T.", rule: "MAX(0, Cas. 43 - 44 - 45 - 53)" },
    { cas: 55, sec: "Cédula General - Honorarios", legal: "Art. 330 E.T.", rule: "MAX(0, Cas. 44 + 45 - 43)" },
    { cas: 56, sec: "Cédula General - Honorarios", legal: "Art. 147 E.T.", rule: "Compensaciones por pérdidas" },
    { cas: 57, sec: "Cédula General - Honorarios", legal: "Art. 336 E.T.", rule: "MAX(0, Cas. 54 - Cas. 56)" },
    { cas: 58, sec: "Cédula General - Capital", legal: "Art. 335 E.T.", rule: "Intereses, arrendamientos, regalías" },
    { cas: 59, sec: "Cédula General - Capital", legal: "Arts. 38–44 E.T.", rule: "INCRNGO y componente inflacionario" },
    { cas: 60, sec: "Cédula General - Capital", legal: "Arts. 107 y 336 E.T.", rule: "Costos y gastos procedentes" },
    { cas: 61, sec: "Cédula General - Capital", legal: "Art. 336 E.T.", rule: "MAX(0, Cas. 58 - 59 - 60)" },
    { cas: 62, sec: "Cédula General - Capital", legal: "Art. 890 E.T.", rule: "Rentas líquidas pasivas ECE" },
    { cas: 63, sec: "Cédula General - Capital", legal: "Arts. 126-1 y 126-4 E.T.", rule: "AFC / FVP / AVC" },
    { cas: 64, sec: "Cédula General - Capital", legal: "Art. 235-2 E.T.", rule: "Otras rentas exentas" },
    { cas: 65, sec: "Cédula General - Capital", legal: "Art. 235-2 E.T.", rule: "Cas. 63 + Cas. 64" },
    { cas: 66, sec: "Cédula General - Capital", legal: "Art. 119 E.T.", rule: "Intereses de vivienda" },
    { cas: 67, sec: "Cédula General - Capital", legal: "Arts. 115 y 387 E.T.", rule: "Otras deducciones imputables" },
    { cas: 68, sec: "Cédula General - Capital", legal: "Art. 387 E.T.", rule: "Cas. 66 + Cas. 67" },
    { cas: 69, sec: "Cédula General - Capital", legal: "Art. 336 num. 3 E.T.", rule: "Limitadas al 40 % / 1.340 UVT" },
    { cas: 70, sec: "Cédula General - Capital", legal: "Art. 336 E.T.", rule: "MAX(0, Cas. 58 + 62 - 59 - 60 - 69)" },
    { cas: 71, sec: "Cédula General - Capital", legal: "Art. 330 E.T.", rule: "MAX(0, Cas. 59 + 60 - 58 - 62)" },
    { cas: 72, sec: "Cédula General - Capital", legal: "Art. 147 E.T.", rule: "Compensaciones por pérdidas" },
    { cas: 73, sec: "Cédula General - Capital", legal: "Art. 336 E.T.", rule: "MAX(0, Cas. 70 - Cas. 72)" },
    { cas: 74, sec: "Cédula General - No Laborales", legal: "Art. 335 E.T.", rule: "Ingresos comerciales y demás" },
    { cas: 75, sec: "Cédula General - No Laborales", legal: "Art. 335 E.T.", rule: "Devoluciones, rebajas y descuentos" },
    { cas: 76, sec: "Cédula General - No Laborales", legal: "Arts. 36–57 E.T.", rule: "INCRNGO no laborales" },
    { cas: 77, sec: "Cédula General - No Laborales", legal: "Arts. 107 y 336 E.T.", rule: "Costos y gastos procedentes" },
    { cas: 78, sec: "Cédula General - No Laborales", legal: "Art. 336 E.T.", rule: "MAX(0, Cas. 74 - 75 - 76 - 77)" },
    { cas: 79, sec: "Cédula General - No Laborales", legal: "Art. 890 E.T.", rule: "Rentas líquidas pasivas ECE" },
    { cas: 80, sec: "Cédula General - No Laborales", legal: "Arts. 126-1 y 126-4 E.T.", rule: "AFC / FVP / AVC" },
    { cas: 81, sec: "Cédula General - No Laborales", legal: "Art. 235-2 E.T.", rule: "Otras rentas exentas" },
    { cas: 82, sec: "Cédula General - No Laborales", legal: "Art. 235-2 E.T.", rule: "Cas. 80 + Cas. 81" },
    { cas: 83, sec: "Cédula General - No Laborales", legal: "Art. 119 E.T.", rule: "Intereses de vivienda" },
    { cas: 84, sec: "Cédula General - No Laborales", legal: "Arts. 115 y 387 E.T.", rule: "Otras deducciones imputables" },
    { cas: 85, sec: "Cédula General - No Laborales", legal: "Art. 387 E.T.", rule: "Cas. 83 + Cas. 84" },
    { cas: 86, sec: "Cédula General - No Laborales", legal: "Art. 336 num. 3 E.T.", rule: "Limitadas al 40 % / 1.340 UVT" },
    { cas: 87, sec: "Cédula General - No Laborales", legal: "Art. 336 E.T.", rule: "MAX(0, Cas. 74 + 79 - 75 - 76 - 77 - 86)" },
    { cas: 88, sec: "Cédula General - No Laborales", legal: "Art. 330 E.T.", rule: "MAX(0, Cas. 75 + 76 + 77 - 74 - 79)" },
    { cas: 89, sec: "Cédula General - No Laborales", legal: "Art. 147 E.T.", rule: "Compensaciones por pérdidas" },
    { cas: 90, sec: "Cédula General - No Laborales", legal: "Art. 336 E.T.", rule: "MAX(0, Cas. 87 - Cas. 89)" },
    { cas: 91, sec: "Depuración Cédula General", legal: "Art. 336 num. 1 E.T.", rule: "41 + 42 + 53 + 57 + 69 + 73 + 86 + 90" },
    { cas: 92, sec: "Depuración Cédula General", legal: "Art. 336 num. 3 E.T.", rule: "28 + 41 + 53 + 69 + 86 + 139" },
    { cas: 93, sec: "Depuración Cédula General", legal: "Art. 336 num. 5 E.T.", rule: "MAX(0, Cas. 91 - Cas. 92)" },
    { cas: 94, sec: "Depuración Cédula General", legal: "Art. 147 E.T.", rule: "Compensaciones 2018 y anteriores" },
    { cas: 95, sec: "Depuración Cédula General", legal: "Art. 189 par. E.T.", rule: "Compensaciones exceso renta presuntiva" },
    { cas: 96, sec: "Depuración Cédula General", legal: "Art. 336 num. 4 E.T.", rule: "Rentas gravables (activos omitidos / pasivos)" },
    { cas: 97, sec: "Depuración Cédula General", legal: "Art. 336 num. 5 E.T.", rule: "MAX(0, Cas. 93 + 96 - 94 - 95)" },
    { cas: 98, sec: "Depuración Cédula General", legal: "Arts. 188 y 189 E.T.", rule: "Renta presuntiva (tarifa 0 %)" },
    { cas: 99, sec: "Cédula de Pensiones", legal: "Art. 206 num. 5 E.T.", rule: "Ingresos brutos pensiones" },
    { cas: 100, sec: "Cédula de Pensiones", legal: "Arts. 55 y 56 E.T.", rule: "INCRNGO pensiones (salud)" },
    { cas: 101, sec: "Cédula de Pensiones", legal: "Art. 337 E.T.", rule: "MAX(0, Cas. 99 - Cas. 100)" },
    { cas: 102, sec: "Cédula de Pensiones", legal: "Art. 206 num. 5 E.T.", rule: "Exención hasta 1.000 UVT mensuales" },
    { cas: 103, sec: "Cédula de Pensiones", legal: "Art. 337 E.T.", rule: "MAX(0, Cas. 101 - Cas. 102)" },
    { cas: 104, sec: "Cédula de Dividendos", legal: "Art. 242 par. 3 E.T.", rule: "Dividendos 2016 y anteriores" },
    { cas: 105, sec: "Cédula de Dividendos", legal: "Arts. 48 y 49 E.T.", rule: "INCRNGO dividendos 2016" },
    { cas: 106, sec: "Cédula de Dividendos", legal: "Art. 242 par. 3 E.T.", rule: "MAX(0, Cas. 104 - Cas. 105)" },
    { cas: 107, sec: "Cédula de Dividendos", legal: "Art. 242 inc. 1 E.T.", rule: "1a subcédula 2017+ (num. 3 art. 49)" },
    { cas: 108, sec: "Cédula de Dividendos", legal: "Art. 242 inc. 2 E.T.", rule: "2a subcédula 2017+ (par. 2 art. 49)" },
    { cas: 109, sec: "Cédula de Dividendos", legal: "Art. 242 par. 1 E.T.", rule: "Dividendos recibidos del exterior" },
    { cas: 110, sec: "Cédula de Dividendos", legal: "Dec. 578 CAN / CDI", rule: "Rentas exentas de casilla 109" },
    { cas: 111, sec: "Cédula de Dividendos", legal: "Art. 241 E.T.", rule: "MAX(0, MAX(97,98) + 103 + 107 + 108 - 118)" },
    { cas: 112, sec: "Ganancias Ocasionales", legal: "Arts. 299–306 E.T.", rule: "Ingresos por ganancias ocasionales" },
    { cas: 113, sec: "Ganancias Ocasionales", legal: "Arts. 307–310 E.T.", rule: "Costos por ganancias ocasionales" },
    { cas: 114, sec: "Ganancias Ocasionales", legal: "Arts. 307 y 311 E.T.", rule: "Ganancias ocasionales no gravadas y exentas" },
    { cas: 115, sec: "Ganancias Ocasionales", legal: "Art. 313 E.T.", rule: "MAX(0, Cas. 112 - 113 - 114)" },
    { cas: 116, sec: "Liquidación Privada", legal: "Art. 241 E.T.", rule: "Tabla progresiva Art. 241 sobre Cas. 111" },
    { cas: 117, sec: "Liquidación Privada", legal: "Arts. 188 y 241 E.T.", rule: "Tabla Art. 241 si prima Renta Presuntiva" },
    { cas: 118, sec: "Liquidación Privada", legal: "Art. 240 y 242 E.T.", rule: "35 % sobre Cas. 108" },
    { cas: 119, sec: "Liquidación Privada", legal: "Art. 242 par. 3 E.T.", rule: "Tabla 2016 sobre Cas. 106" },
    { cas: 120, sec: "Liquidación Privada", legal: "Art. 242 par. 1 E.T.", rule: "35 % sobre (Cas. 109 - Cas. 110)" },
    { cas: 121, sec: "Liquidación Privada", legal: "Art. 241 E.T.", rule: "SUM(Cas. 116:120)" },
    { cas: 122, sec: "Descuentos Tributarios", legal: "Art. 254 E.T.", rule: "Impuestos pagados en el exterior" },
    { cas: 123, sec: "Descuentos Tributarios", legal: "Arts. 257 y 257-1 E.T.", rule: "25 % donaciones ESAL (máx. 30 % imp.)" },
    { cas: 124, sec: "Descuentos Tributarios", legal: "Art. 254-1 E.T.", rule: "Descuento dividendos 19 % y otros" },
    { cas: 125, sec: "Descuentos Tributarios", legal: "Art. 259 E.T.", rule: "MIN(Cas. 121, SUM(Cas. 122:124))" },
    { cas: 126, sec: "Liquidación Privada", legal: "Art. 259 E.T.", rule: "MAX(0, Cas. 121 - Cas. 125)" },
    { cas: 127, sec: "Liquidación Privada", legal: "Arts. 313–317 E.T.", rule: "15 % GO ordinaria / 20 % loterías" },
    { cas: 128, sec: "Liquidación Privada", legal: "Art. 254 E.T.", rule: "Descuento exterior por GO" },
    { cas: 129, sec: "Liquidación Privada", legal: "Art. 259 E.T.", rule: "MAX(0, Cas. 126 + 127 - 128)" },
    { cas: 130, sec: "Saldos y Anticipos", legal: "Art. 807 E.T.", rule: "Anticipo liquidado año anterior" },
    { cas: 131, sec: "Saldos y Anticipos", legal: "Art. 815 E.T.", rule: "Saldo a favor año anterior sin devolución" },
    { cas: 132, sec: "Saldos y Anticipos", legal: "Arts. 365–404 E.T.", rule: "Retenciones en la fuente practicadas" },
    { cas: 133, sec: "Saldos y Anticipos", legal: "Art. 807 E.T.", rule: "Anticipo año siguiente (25 % / 50 % / 75 %)" },
    { cas: 134, sec: "Saldos y Anticipos", legal: "Art. 807 E.T.", rule: "MAX(0, 129 + 133 - 130 - 131 - 132)" },
    { cas: 135, sec: "Saldos y Anticipos", legal: "Arts. 639–650 E.T.", rule: "Sanciones (mínima 10 UVT)" },
    { cas: 136, sec: "Saldos y Anticipos", legal: "Art. 807 E.T.", rule: "MAX(0, 129 + 133 + 135 - 130 - 131 - 132)" },
    { cas: 137, sec: "Saldos y Anticipos", legal: "Art. 815 E.T.", rule: "MAX(0, 130 + 131 + 132 - 129 - 133 - 135)" },
    { cas: 138, sec: "Datos Informativos", legal: "Art. 336 E.T.", rule: "Número de dependientes económicos (0–4)" },
    { cas: 139, sec: "Datos Informativos", legal: "Art. 336 inc. 2 E.T.", rule: "72 UVT por dependiente (máx. 288 UVT)" },
    { cas: 141, sec: "Datos Informativos", legal: "Art. 244-1 E.T.", rule: "Aporte voluntario solidario" },
    { cas: 980, sec: "Control de Recaudo", legal: "Art. 800 E.T.", rule: "Cas. 136 + Cas. 141" },
  ];

  const highlightCas = new Set([31, 34, 42, 46, 57, 61, 73, 78, 90, 91, 92, 93, 97, 103, 111, 115, 121, 125, 126, 129, 134, 136, 137, 980]);
  let row2 = 8;
  for (const item of auditOrder) {
    const isTotal = highlightCas.has(item.cas);
    const bg =
      item.cas === 136
        ? CLR.redPayBg
        : item.cas === 137
          ? CLR.greenFavBg
          : isTotal
            ? CLR.blueSoft
            : row2 % 2 === 0
              ? CLR.white
              : CLR.blueAlt;
    ws2.getRow(row2).height = 16;

    const c1 = ws2.getCell(row2, 1);
    c1.value = item.cas;
    c1.font = font(8.5, true, CLR.blueDark);
    c1.alignment = aln("center", "middle", false);

    const c2 = ws2.getCell(row2, 2);
    c2.value = item.sec;
    c2.font = font(8, false, CLR.muted);
    c2.alignment = aln("left", "middle", false);

    const c3 = ws2.getCell(row2, 3);
    c3.value = CASILLA_NOMBRES_CLAROS[item.cas] ?? CASILLA_LABELS[item.cas] ?? `Casilla ${item.cas}`;
    c3.font = font(8.5, isTotal, CLR.black);
    c3.alignment = aln("left", "middle", true);

    const c4 = ws2.getCell(row2, 4);
    c4.value = item.legal;
    c4.font = font(8, false, CLR.muted);
    c4.alignment = aln("left", "middle", false);

    const c5 = ws2.getCell(row2, 5);
    c5.value = item.rule;
    c5.font = font(8, false, CLR.blueDark);
    c5.alignment = aln("left", "middle", true);

    const c6 = ws2.getCell(row2, 6);
    c6.value = {
      formula: `'${SHEET1_NAME}'!${STYLED_SHEET1_CASILLA_ADDR[item.cas]}`,
      result: evalMap[item.cas] ?? 0,
    };
    c6.numFmt = item.cas === 138 ? "#,##0" : "$#,##0";
    c6.font = font(
      8.5,
      isTotal || (evalMap[item.cas] ?? 0) !== 0,
      item.cas === 136 ? CLR.redPayTxt : item.cas === 137 ? CLR.greenFavTxt : CLR.black,
    );
    c6.alignment = aln("right", "middle", false);

    styleRange(ws2, row2, 1, row2, 6, { bg, border: BOX_BLACK });
    row2++;
  }

  // =========================================================================
  // HOJA 3: DEPURACIÓN CEDULAR Y LÍMITES (4 SUBCÉDULAS + CONTROL ART. 336)
  // =========================================================================
  const ws3 = wb.addWorksheet("Depuración Cedular y Límites", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 1 },
  });

  ws3.columns = [
    { width: 38 },
    { width: 20 },
    { width: 20 },
    { width: 20 },
    { width: 20 },
    { width: 22 },
  ];

  ws3.mergeCells("A1:F1");
  ws3.getCell("A1").value = `DEPURACIÓN CEDULAR COMPARATIVA Y CONTROL DE TOPES ART. 336 E.T. · AG ${d.year}`;
  ws3.getCell("A1").font = font(12, true, CLR.white);
  ws3.getCell("A1").alignment = aln("left", "middle", false);
  ws3.getRow(1).height = 26;
  styleRange(ws3, 1, 1, 1, 6, { bg: CLR.emeraldHdr });

  ws3.getRow(3).height = 22;
  const h3 = [
    "Concepto de Depuración",
    "Rentas de Trabajo",
    "Honorarios con Costos",
    "Rentas de Capital",
    "Rentas No Laborales",
    "Total Cédula General",
  ];
  h3.forEach((txt, idx) => {
    const cell = ws3.getCell(3, idx + 1);
    cell.value = txt;
    cell.font = font(8.5, true, CLR.white);
    cell.fill = fill(CLR.blueDark);
    cell.alignment = aln(idx === 0 ? "left" : "center", "middle", true);
    cell.border = BOX_BLACK;
  });

  const cedRows: Array<{
    label: string;
    cas: [number | null, number | null, number | null, number | null];
    bold?: boolean;
    bg?: string;
  }> = [
    { label: "Ingresos Brutos", cas: [32, 43, 58, 74] },
    { label: "Devoluciones, Rebajas y Descuentos", cas: [null, null, null, 75] },
    { label: "Ingresos No Constitutivos de Renta (INCRNGO)", cas: [33, 44, 59, 76] },
    { label: "Costos y Deducciones Procedentes", cas: [null, 45, 60, 77] },
    { label: "Renta Líquida", cas: [34, 46, 61, 78], bold: true, bg: CLR.blueSoft },
    { label: "Rentas Líquidas Pasivas - ECE", cas: [null, null, 62, 79] },
    { label: "Total Rentas Exentas Solicitadas", cas: [37, 49, 65, 82] },
    { label: "Total Deducciones Imputables Solicitadas", cas: [40, 52, 68, 85] },
    { label: "Rentas Exentas y Deducciones Limitadas", cas: [41, 53, 69, 86], bold: true, bg: CLR.amberSoft },
    { label: "Compensaciones por Pérdidas", cas: [null, 56, 72, 89] },
    { label: "Renta Líquida Ordinaria Final", cas: [42, 57, 73, 90], bold: true, bg: CLR.blueHdr },
  ];

  let r3 = 4;
  for (const rowDef of cedRows) {
    ws3.getRow(r3).height = 18;
    const cLabel = ws3.getCell(r3, 1);
    cLabel.value = rowDef.label;
    cLabel.font = font(8.5, Boolean(rowDef.bold), CLR.black);
    cLabel.alignment = aln("left", "middle", false);

    let sumResult = 0;
    rowDef.cas.forEach((casNum, i) => {
      const cell = ws3.getCell(r3, i + 2);
      if (casNum !== null) {
        const val = evalMap[casNum] ?? 0;
        sumResult += val;
        cell.value = {
          formula: `'${SHEET1_NAME}'!${STYLED_SHEET1_CASILLA_ADDR[casNum]}`,
          result: val,
        };
      } else {
        cell.value = 0;
      }
      cell.numFmt = "$#,##0";
      cell.font = font(8.5, Boolean(rowDef.bold), casNum === null ? CLR.muted : CLR.black);
      cell.alignment = aln("right", "middle", false);
    });

    const cTot = ws3.getCell(r3, 6);
    cTot.value = { formula: `SUM(B${r3}:E${r3})`, result: sumResult };
    cTot.numFmt = "$#,##0";
    cTot.font = font(8.5, true, CLR.blueDark);
    cTot.alignment = aln("right", "middle", false);

    styleRange(ws3, r3, 1, r3, 6, {
      bg: rowDef.bg ?? (r3 % 2 === 0 ? CLR.white : CLR.blueAlt),
      border: BOX_BLACK,
    });
    r3++;
  }

  // Control Unificado del Tope 40 % / 1.340 UVT (Art. 336 num. 3 E.T.)
  r3 += 1;
  ws3.mergeCells(`A${r3}:F${r3}`);
  ws3.getCell(`A${r3}`).value = `CONTROL UNIFICADO DEL TOPE LEGAL ART. 336 E.T. (UVT AG ${d.year} = $${c.uvt.toLocaleString("es-CO")})`;
  ws3.getCell(`A${r3}`).font = font(9.5, true, CLR.white);
  ws3.getCell(`A${r3}`).alignment = aln("left", "middle", false);
  ws3.getRow(r3).height = 20;
  styleRange(ws3, r3, 1, r3, 6, { bg: CLR.blue210 });
  r3++;

  const base40Val = Math.round(c.depuracion.subtotal / 1000) * 1000;
  const pct40Val = Math.round(c.depuracion.cuarentaPct / 1000) * 1000;
  const tope1340Val = Math.round(c.depuracion.tope1340 / 1000) * 1000;
  const limAplicable = Math.min(pct40Val, tope1340Val);
  const limitedUsed = Math.round(c.depuracion.limitedUsed / 1000) * 1000;
  const ilimitadas = Math.round(c.depuracion.ilimitadas / 1000) * 1000;

  const baseRow = r3;
  const topeGlobalUvtFmt = c.regime.topeGlobal40Uvt.toLocaleString("es-CO");
  const depUnitUvt = c.regime.dependienteAdicionalUvt;
  const ctrlRows: Array<{ label: string; formula?: string; value: number; note: string; bold?: boolean; bg?: string }> = [
    {
      label: "Base de ingresos netos cédula general (Ingresos + ECE - INCRNGO)",
      formula: "F4+F9-F6",
      value: base40Val,
      note: "Art. 336 num. 3 E.T.",
    },
    {
      label: "40 % de los ingresos netos de la cédula general",
      formula: `ROUND(B${baseRow}*0.4,-3)`,
      value: pct40Val,
      note: "Primer tope legal (40 %)",
    },
    {
      label: `Tope absoluto en UVT (${topeGlobalUvtFmt} UVT anuales · ${c.regime.shortLabel})`,
      value: tope1340Val,
      note: `${topeGlobalUvtFmt} x $${c.uvt.toLocaleString("es-CO")}`,
    },
    {
      label: "Límite máximo aplicable a beneficios sometidos al tope",
      formula: `MIN(B${baseRow + 1},B${baseRow + 2})`,
      value: limAplicable,
      note: `Menor entre 40 % y ${topeGlobalUvtFmt} UVT`,
      bold: true,
      bg: CLR.amberSoft,
    },
    {
      label: "Beneficios sometidos al tope efectivamente utilizados",
      value: limitedUsed,
      note: `Incluye 25 % laboral (máx. ${c.regime.topeExenta25Uvt} UVT), vivienda, prepagada, dependientes 10 %, AFC`,
    },
    {
      label: "Rentas exentas no sometidas al 40 % (CAN / Art. 206 nums. 1-3, 6-8)",
      value: ilimitadas,
      note: "Se suman por fuera del límite del 40 %",
    },
    {
      label: "Deducción 1 % compras con factura electrónica (Casilla 28)",
      formula: `'${SHEET1_NAME}'!${STYLED_SHEET1_CASILLA_ADDR[28]}`,
      value: r28,
      note: `No sujeta al límite del 40 % (máx. ${c.regime.topeFacturaElectronicaUvt} UVT)`,
    },
    {
      label: `Adición dependientes económicos ${depUnitUvt} UVT c/u (Casilla 139)`,
      formula: `'${SHEET1_NAME}'!${STYLED_SHEET1_CASILLA_ADDR[139]}`,
      value: r139,
      note: `No sujeta al límite del 40 % (hasta 4 dependientes = ${depUnitUvt * 4} UVT)`,
    },
    {
      label: "TOTAL RENTAS EXENTAS Y DEDUCCIONES IMPUTABLES (CASILLA 92)",
      formula: `'${SHEET1_NAME}'!${STYLED_SHEET1_CASILLA_ADDR[92]}`,
      value: r92,
      note: "Consolidado oficial en Formulario 210",
      bold: true,
      bg: CLR.emeraldSoft,
    },
  ];

  for (const cr of ctrlRows) {
    ws3.getRow(r3).height = 18;
    ws3.getCell(r3, 1).value = cr.label;
    ws3.getCell(r3, 1).font = font(8.5, Boolean(cr.bold), CLR.black);
    ws3.getCell(r3, 1).alignment = aln("left", "middle", true);

    const cV = ws3.getCell(r3, 2);
    cV.value = cr.formula ? { formula: cr.formula, result: cr.value } : cr.value;
    cV.numFmt = "$#,##0";
    cV.font = font(8.5, Boolean(cr.bold), CLR.blueDark);
    cV.alignment = aln("right", "middle", false);

    ws3.mergeCells(`C${r3}:F${r3}`);
    ws3.getCell(r3, 3).value = cr.note;
    ws3.getCell(r3, 3).font = font(8, false, CLR.muted);
    ws3.getCell(r3, 3).alignment = aln("left", "middle", true);

    styleRange(ws3, r3, 1, r3, 6, { bg: cr.bg ?? CLR.white, border: BOX_BLACK });
    r3++;
  }

  // =========================================================================
  // HOJA 4: TABLA PROGRESIVA ART. 241 E.T. (SOLO TRAMO ACTIVO RESALTADO)
  // =========================================================================
  const ws4 = wb.addWorksheet("Tabla Progresiva Art. 241", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 1 },
  });

  ws4.columns = [
    { width: 12 }, // Rango
    { width: 16 }, // Desde UVT
    { width: 16 }, // Hasta UVT
    { width: 14 }, // Tarifa Marginal
    { width: 16 }, // Impuesto Base UVT
    { width: 34 }, // Fórmula Legal Art. 241
    { width: 18 }, // Estado
    { width: 22 }, // Impuesto Calculado (COP)
  ];

  ws4.mergeCells("A1:H1");
  ws4.getCell("A1").value = `LIQUIDACIÓN TARIFA PROGRESIVA ART. 241 E.T. (${c.regime.shortLabel.toUpperCase()}) · AÑO GRAVABLE ${d.year}`;
  ws4.getCell("A1").font = font(12, true, CLR.white);
  ws4.getCell("A1").alignment = aln("left", "middle", false);
  ws4.getRow(1).height = 26;
  styleRange(ws4, 1, 1, 1, 8, { bg: CLR.blue210 });

  const uvt = c.uvt > 0 ? c.uvt : 49799;
  const baseUvt = r111 / uvt;
  const imp241 = r116 + r117;
  const tasaEf = r111 > 0 ? imp241 / r111 : 0;

  const summary4: Array<[string, number | { formula: string; result: number }, string]> = [
    [`Valor UVT oficial Año Gravable ${d.year}`, uvt, "$#,##0"],
    ["Base Gravable Art. 241 (Casilla 111)", { formula: `'${SHEET1_NAME}'!${STYLED_SHEET1_CASILLA_ADDR[111]}`, result: r111 }, "$#,##0"],
    ["Base Gravable expresada en UVT", { formula: "C4/C3", result: Number(baseUvt.toFixed(2)) }, "#,##0.00"],
    ["Impuesto Art. 241 Liquidado (Casillas 116 + 117)", { formula: `'${SHEET1_NAME}'!L32+'${SHEET1_NAME}'!L33`, result: imp241 }, "$#,##0"],
    ["Tarifa Efectiva de Tributación (Impuesto / Base)", { formula: "IF(C4>0,C6/C4,0)", result: tasaEf }, "0.00%"],
  ];

  let r4 = 3;
  for (const [lbl, val, numFmt] of summary4) {
    ws4.getRow(r4).height = 18;
    ws4.mergeCells(`A${r4}:B${r4}`);
    ws4.getCell(r4, 1).value = lbl;
    ws4.getCell(r4, 1).font = font(8.5, true, CLR.black);
    ws4.getCell(r4, 1).alignment = aln("left", "middle", false);
    const cV = ws4.getCell(r4, 3);
    cV.value = val;
    cV.numFmt = numFmt;
    cV.font = font(9, true, CLR.blueDark);
    cV.alignment = aln("right", "middle", false);
    styleRange(ws4, r4, 1, r4, 3, { bg: r4 === 6 ? CLR.emeraldSoft : CLR.blueSoft, border: BOX_BLACK });
    r4++;
  }

  r4 += 1;
  ws4.getRow(r4).height = 22;
  const h4 = [
    "Tramo",
    "Desde (UVT)",
    "Hasta (UVT)",
    "Tarifa Marginal",
    "Base (UVT)",
    "Fórmula Legal Art. 241 E.T.",
    "Aplicación",
    "Impuesto del Tramo (COP)",
  ];
  h4.forEach((txt, idx) => {
    const cell = ws4.getCell(r4, idx + 1);
    cell.value = txt;
    cell.font = font(8.5, true, CLR.white);
    cell.fill = fill(CLR.blueDark);
    cell.alignment = aln("center", "middle", true);
    cell.border = BOX_BLACK;
  });
  r4++;

  const activeTable = getArt241Table(c.regime.tabla241Variante);
  const brackets = activeTable.map((row, idx) => {
    const minFmt = row.from.toLocaleString("es-CO");
    const maxVal = row.to === null ? Infinity : row.to;
    const pctFmt = `${Math.round(row.rate * 100)} %`;
    const desc =
      row.rate === 0
        ? `0 % (Exento hasta ${(row.to ?? 0).toLocaleString("es-CO")} UVT)`
        : row.plusUvt > 0
          ? `(Base UVT - ${minFmt}) × ${pctFmt} + ${row.plusUvt.toLocaleString("es-CO")} UVT`
          : `(Base UVT - ${minFmt}) × ${pctFmt}`;
    return {
      id: `Tramo ${idx + 1}`,
      min: row.from,
      max: maxVal,
      rate: row.rate,
      base: row.plusUvt,
      desc,
    };
  });

  for (const b of brackets) {
    ws4.getRow(r4).height = 20;
    const isHit =
      b.min === 0
        ? baseUvt <= b.max
        : b.max === Infinity
          ? baseUvt > b.min
          : baseUvt > b.min && baseUvt <= b.max;

    const bracketTax = isHit
      ? Math.round((((Math.max(0, baseUvt - b.min) * b.rate) + b.base) * uvt) / 1000) * 1000
      : 0;

    const condFormula =
      b.min === 0
        ? `C5<=${b.max}`
        : b.max === Infinity
          ? `C5>${b.min}`
          : `AND(C5>${b.min},C5<=${b.max})`;

    const taxFormula = `IF(${condFormula},ROUND(((MAX(0,C5-${b.min})*${b.rate})+${b.base})*C3,-3),0)`;

    ws4.getCell(r4, 1).value = b.id;
    ws4.getCell(r4, 1).font = font(8.5, isHit, CLR.black);
    ws4.getCell(r4, 1).alignment = aln("center", "middle", false);

    ws4.getCell(r4, 2).value = b.min;
    ws4.getCell(r4, 2).numFmt = "#,##0";
    ws4.getCell(r4, 2).font = font(8.5, false, CLR.black);
    ws4.getCell(r4, 2).alignment = aln("right", "middle", false);

    ws4.getCell(r4, 3).value = b.max === Infinity ? "En adelante" : b.max;
    if (b.max !== Infinity) ws4.getCell(r4, 3).numFmt = "#,##0";
    ws4.getCell(r4, 3).font = font(8.5, false, CLR.black);
    ws4.getCell(r4, 3).alignment = aln(b.max === Infinity ? "center" : "right", "middle", false);

    ws4.getCell(r4, 4).value = b.rate;
    ws4.getCell(r4, 4).numFmt = "0%";
    ws4.getCell(r4, 4).font = font(8.5, true, CLR.emeraldHdr);
    ws4.getCell(r4, 4).alignment = aln("center", "middle", false);

    ws4.getCell(r4, 5).value = b.base;
    ws4.getCell(r4, 5).numFmt = "#,##0";
    ws4.getCell(r4, 5).font = font(8.5, false, CLR.black);
    ws4.getCell(r4, 5).alignment = aln("right", "middle", false);

    ws4.getCell(r4, 6).value = b.desc;
    ws4.getCell(r4, 6).font = font(8, false, CLR.muted);
    ws4.getCell(r4, 6).alignment = aln("left", "middle", true);

    ws4.getCell(r4, 7).value = {
      formula: `IF(${condFormula},"TRAMO ACTIVO","—")`,
      result: isHit ? "TRAMO ACTIVO" : "—",
    };
    ws4.getCell(r4, 7).font = font(8, isHit, isHit ? CLR.emeraldHdr : CLR.muted);
    ws4.getCell(r4, 7).alignment = aln("center", "middle", false);

    ws4.getCell(r4, 8).value = { formula: taxFormula, result: bracketTax };
    ws4.getCell(r4, 8).numFmt = "$#,##0";
    ws4.getCell(r4, 8).font = font(8.5, isHit, isHit ? CLR.blueDark : CLR.muted);
    ws4.getCell(r4, 8).alignment = aln("right", "middle", false);

    styleRange(ws4, r4, 1, r4, 8, { bg: isHit ? CLR.emeraldSoft : CLR.white, border: BOX_BLACK });
    r4++;
  }

  // =========================================================================
  // HOJA 5: PREVALIDADOR DIAN (TABLA PLANA LISTA PARA MUISCA)
  // =========================================================================
  const ws5 = wb.addWorksheet("Prevalidador DIAN", {
    views: [{ state: "frozen", ySplit: 3 }],
    pageSetup: { paperSize: 9, orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });

  ws5.columns = [
    { width: 12 },
    { width: 28 },
    { width: 46 },
    { width: 20 },
  ];

  ws5.mergeCells("A1:D1");
  ws5.getCell("A1").value = `PREVALIDADOR MUISCA · FORMULARIO 210 AG ${d.year} · ${fullName} (NIT ${id.nit || "—"}-${id.dv || "0"})`;
  ws5.getCell("A1").font = font(10.5, true, CLR.white);
  ws5.getCell("A1").alignment = aln("left", "middle", false);
  ws5.getRow(1).height = 22;
  styleRange(ws5, 1, 1, 1, 4, { bg: CLR.blueDark });

  ws5.getRow(3).height = 20;
  ["Casilla", "Sección", "Etiqueta Oficial DIAN", "Valor MUISCA"].forEach((txt, idx) => {
    const cell = ws5.getCell(3, idx + 1);
    cell.value = txt;
    cell.font = font(8.5, true, CLR.white);
    cell.fill = fill(CLR.blue210);
    cell.alignment = aln(idx === 0 || idx === 3 ? "center" : "left", "middle", false);
    cell.border = BOX_BLACK;
  });

  let r5 = 4;
  for (const item of auditOrder) {
    ws5.getRow(r5).height = 16;
    ws5.getCell(r5, 1).value = item.cas;
    ws5.getCell(r5, 1).font = font(8.5, true, CLR.blueDark);
    ws5.getCell(r5, 1).alignment = aln("center", "middle", false);

    ws5.getCell(r5, 2).value = item.sec;
    ws5.getCell(r5, 2).font = font(8, false, CLR.muted);
    ws5.getCell(r5, 2).alignment = aln("left", "middle", false);

    ws5.getCell(r5, 3).value = CASILLA_LABELS[item.cas] ?? `Casilla ${item.cas}`;
    ws5.getCell(r5, 3).font = font(8.5, false, CLR.black);
    ws5.getCell(r5, 3).alignment = aln("left", "middle", false);

    const cV = ws5.getCell(r5, 4);
    cV.value = {
      formula: `'${SHEET1_NAME}'!${STYLED_SHEET1_CASILLA_ADDR[item.cas]}`,
      result: evalMap[item.cas] ?? 0,
    };
    cV.numFmt = "#,##0";
    cV.font = font(8.5, (evalMap[item.cas] ?? 0) !== 0, CLR.black);
    cV.alignment = aln("right", "middle", false);

    styleRange(ws5, r5, 1, r5, 4, { bg: r5 % 2 === 0 ? CLR.white : CLR.blueAlt, border: BOX_BLACK });
    r5++;
  }

  return wb;
}
