#!/usr/bin/env node
/**
 * Bot Autónomo de Sincronización Normativa DIAN (DeclaraPro 210)
 *
 * Uso:
 *   npm run dian:sync              -> Consulta DIAN, valida con Zod y actualiza el registro si hay novedades
 *   npm run dian:sync:check        -> Modo --dry-run (reporta sin modificar archivos)
 *   node --experimental-strip-types scripts/dian-sync-bot.mjs --year=2028 --json
 *
 * Variables de entorno opcionales:
 *   GEMINI_API_KEY                 -> Activa verificación complementaria con Google Search Grounding
 */

import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PDFDocument } from "pdf-lib";
import { DianRegistrySchema } from "../src/lib/tax/dian-registry.ts";
import { runDianSync } from "../src/lib/tax/dian-bot-engine.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SRC_REGISTRY_PATH = path.join(ROOT, "src", "data", "dian-registry.json");
const PUBLIC_REGISTRY_PATH = path.join(ROOT, "public", "dian-registry.json");
const TEMPLATE_PDF_PATH = path.join(ROOT, "public", "templates", "formulario-210-template.pdf");

async function extractSinglePageTemplate(pdfBytes) {
  try {
    const srcDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
    const pages = srcDoc.getPages();
    if (!pages.length) return null;
    const { width, height } = pages[0].getSize();
    // Verificar proporción Letter compatible con las coordenadas del exportador (612×792 ± 15pt)
    if (Math.abs(width - 612) > 15 || Math.abs(height - 792) > 15) return null;

    let outBytes;
    if (pages.length === 1) {
      outBytes = pdfBytes;
    } else {
      const outDoc = await PDFDocument.create();
      const [firstPage] = await outDoc.copyPages(srcDoc, [0]);
      outDoc.addPage(firstPage);
      outBytes = await outDoc.save();
    }
    // Prueba de round-trip con pdf-lib para garantizar 100% compatibilidad en navegador
    const verifyDoc = await PDFDocument.load(outBytes);
    if (verifyDoc.getPageCount() !== 1) return null;
    return outBytes;
  } catch {
    return null;
  }
}

async function writeAtomic(targetPath, content) {
  await mkdir(path.dirname(targetPath), { recursive: true });
  const tmpPath = `${targetPath}.${process.pid}.tmp`;
  await writeFile(tmpPath, content);
  await rename(tmpPath, targetPath);
}

function parseCliArgs(argv) {
  const args = {
    dryRun: false,
    json: false,
    touch: false,
    targetYears: [],
  };
  for (const arg of argv) {
    if (arg === "--dry-run") args.dryRun = true;
    else if (arg === "--json") args.json = true;
    else if (arg === "--touch") args.touch = true;
    else if (arg.startsWith("--year=")) {
      const yr = Number(arg.slice("--year=".length));
      if (Number.isInteger(yr) && yr >= 2024 && yr <= 2099) {
        args.targetYears.push(yr);
      }
    }
  }
  return args;
}

async function main() {
  const args = parseCliArgs(process.argv.slice(2));

  const rawText = await readFile(SRC_REGISTRY_PATH, "utf8");
  const currentRegistry = DianRegistrySchema.parse(JSON.parse(rawText));

  const nowYear = new Date().getFullYear();
  const targetYears =
    args.targetYears.length > 0
      ? args.targetYears
      : [nowYear - 1, nowYear, nowYear + 1, nowYear + 2];

  if (!args.json) {
    console.log(`\n🤖 Bot Normativo DIAN — DeclaraPro 210`);
    console.log(`   Años auditados: ${targetYears.join(", ")}`);
    console.log(`   Modo: ${args.dryRun ? "DRY-RUN (solo lectura)" : "ESCRITURA AUTOMÁTICA"}`);
    console.log(`   Gemini Grounding: ${process.env.GEMINI_API_KEY ? "ACTIVO" : "desactivado (solo consulta directa DIAN)"}\n`);
  }

  const result = await runDianSync({
    registry: currentRegistry,
    targetYears,
    geminiApiKey: process.env.GEMINI_API_KEY,
    onLog: (entry) => {
      if (args.json) return;
      const icon =
        entry.status === "updated"
          ? "🆕"
          : entry.status === "ok"
            ? "✅"
            : entry.status === "unchanged"
              ? "➖"
              : "⚠️";
      console.log(`  ${icon} [${entry.source}] ${entry.message}`);
    },
  });

  if (!args.dryRun && (result.changed || args.touch)) {
    const serialized = `${JSON.stringify(result.updatedRegistry, null, 2)}\n`;
    await writeAtomic(SRC_REGISTRY_PATH, serialized);
    await writeAtomic(PUBLIC_REGISTRY_PATH, serialized);

    if (result.newTemplatePdf) {
      const singlePageBytes = await extractSinglePageTemplate(result.newTemplatePdf.bytes);
      if (singlePageBytes) {
        await writeAtomic(TEMPLATE_PDF_PATH, singlePageBytes);
        if (!args.json) {
          console.log(`\n📄 Plantilla oficial Formulario 210 (página 1 compatible pdf-lib) actualizada en public/templates/formulario-210-template.pdf`);
        }
      } else if (!args.json) {
        console.log(`\nℹ️ PDF oficial DIAN ${result.newTemplatePdf.gravableYear} registrado (SHA-256 + URL oficial); se conserva plantilla vectorial local compatible con pdf-lib.`);
      }
    }
  }

  if (args.json) {
    console.log(
      JSON.stringify(
        {
          ok: result.ok,
          checkedAt: result.checkedAt,
          dryRun: args.dryRun,
          changed: result.changed,
          changes: result.changes,
          logs: result.logs,
          updatedTemplatePdf: Boolean(result.newTemplatePdf),
        },
        null,
        2,
      ),
    );
  } else {
    console.log("");
    if (result.changed) {
      console.log(`✨ Novedades detectadas (${result.changes.length}):`);
      for (const c of result.changes) console.log(`   • ${c}`);
      console.log(args.dryRun ? `\nℹ️ Dry-run: ningún archivo fue modificado.` : `\n✅ Registro sincronizado y validado con Zod.`);
    } else {
      console.log(`✅ Sin cambios normativos nuevos. La aplicación ya está al día.`);
    }
  }
}

main().catch((err) => {
  console.error("❌ Error fatal en Bot Normativo DIAN:", err);
  process.exit(1);
});
