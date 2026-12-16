import { z } from "zod";
import rawRegistry from "../../data/dian-registry.json" with { type: "json" };

export const DeadlineEntrySchema = z.object({
  digits: z.tuple([z.string().length(2), z.string().length(2)]),
  date: z.string().min(4),
  iso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const SpecialRegimeSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  decree: z.string().min(1),
  cutoffDate: z.string().optional(),
  seccionales: z.array(z.string()),
  seccionalesLabel: z.string(),
  deadlines: z.array(DeadlineEntrySchema).min(1),
});

export const CalendarOverrideSchema = z.object({
  filingYear: z.number().int().min(2020).max(2100),
  gravableYear: z.number().int().min(2019).max(2099),
  official: z.boolean().default(true),
  decree: z.string().min(1),
  sourceUrl: z.string().optional(),
  /** Si se omite, el motor genera automáticamente los 50 pares según Decreto 2229 de 2023. */
  deadlines: z.array(DeadlineEntrySchema).length(50).optional(),
  specialRegimes: z.array(SpecialRegimeSchema).optional(),
});

export const UvtEntrySchema = z.object({
  value: z.number().int().min(10000).max(5_000_000),
  resolucion: z.string().min(1),
  fuente: z.string().default("https://www.dian.gov.co"),
  provisional: z.boolean().optional(),
});

export const ComponenteInflacionarioEntrySchema = z.object({
  rate: z.number().min(0).max(1),
  percentage: z.number().min(0).max(100),
  decree: z.string().min(1),
  isOfficial: z.boolean(),
  notes: z.string(),
  costosNoDeduciblesPct: z.number().min(0).max(100).optional(),
  interesPresuntoSiguientePct: z.number().min(0).max(100).optional(),
});

export const Formulario210EntrySchema = z.object({
  resolucion: z.string().min(1),
  fuente: z.string().default("https://www.dian.gov.co"),
  templatePath: z.string().default("/templates/formulario-210-template.pdf"),
  prescritoPara: z.string().optional(),
  sha256: z.string().optional(),
});

export const YearNormativeSchema = z.object({
  uvt: UvtEntrySchema.optional(),
  componenteInflacionario: ComponenteInflacionarioEntrySchema.optional(),
  formulario210: Formulario210EntrySchema.optional(),
});

export const DianRegistrySchema = z.object({
  schemaVersion: z.number().int().min(1),
  botVersion: z.string().default("1.0.0"),
  lastCheckedAt: z.string(),
  lastUpdatedAt: z.string(),
  source: z.string(),
  years: z.record(z.string(), YearNormativeSchema),
  calendars: z.record(z.string(), CalendarOverrideSchema).default({}),
  changelog: z
    .array(
      z.object({
        date: z.string(),
        summary: z.string(),
      }),
    )
    .default([]),
});

export type DianRegistry = z.infer<typeof DianRegistrySchema>;
export type YearNormative = z.infer<typeof YearNormativeSchema>;
export type CalendarOverride = z.infer<typeof CalendarOverrideSchema>;
export type SpecialRegime = z.infer<typeof SpecialRegimeSchema>;

/** Registro base empaquetado con la aplicación (actualizado automáticamente por el Bot DIAN). */
export const BUNDLED_DIAN_REGISTRY: DianRegistry = DianRegistrySchema.parse(rawRegistry);

/** Registro dinámico en memoria (se sincroniza en vivo con overrides locales/bot sin recargar). */
let runtimeRegistry: DianRegistry = BUNDLED_DIAN_REGISTRY;

export function getDianRegistry(): DianRegistry {
  return runtimeRegistry;
}

export function mergeRuntimeRegistry(patch: Partial<DianRegistry> | null | undefined): DianRegistry {
  if (!patch) {
    runtimeRegistry = BUNDLED_DIAN_REGISTRY;
    return runtimeRegistry;
  }

  const mergedYears: Record<string, YearNormative> = { ...BUNDLED_DIAN_REGISTRY.years };
  if (patch.years) {
    for (const [yr, entry] of Object.entries(patch.years)) {
      mergedYears[yr] = {
        ...mergedYears[yr],
        ...entry,
      };
    }
  }

  const mergedCalendars: Record<string, CalendarOverride> = {
    ...BUNDLED_DIAN_REGISTRY.calendars,
    ...(patch.calendars ?? {}),
  };

  const candidate: DianRegistry = {
    schemaVersion: patch.schemaVersion ?? BUNDLED_DIAN_REGISTRY.schemaVersion,
    botVersion: patch.botVersion ?? BUNDLED_DIAN_REGISTRY.botVersion,
    lastCheckedAt: patch.lastCheckedAt ?? BUNDLED_DIAN_REGISTRY.lastCheckedAt,
    lastUpdatedAt: patch.lastUpdatedAt ?? BUNDLED_DIAN_REGISTRY.lastUpdatedAt,
    source: patch.source ?? BUNDLED_DIAN_REGISTRY.source,
    years: mergedYears,
    calendars: mergedCalendars,
    changelog: patch.changelog?.length ? patch.changelog : BUNDLED_DIAN_REGISTRY.changelog,
  };

  const parsed = DianRegistrySchema.safeParse(candidate);
  if (parsed.success) {
    runtimeRegistry = parsed.data;
  }
  return runtimeRegistry;
}

/**
 * Año gravable por defecto calculado dinámicamente a partir de la fecha del sistema.
 * En Colombia, durante el año N se declara la renta del año gravable N − 1.
 * Funciona indefinidamente en 2026, 2030, 2040 o cualquier año futuro.
 */
export function getDefaultTaxYear(now = new Date()): number {
  const y = now.getFullYear() - 1;
  return y >= 2023 && y <= 2099 ? y : 2025;
}

/**
 * Lista dinámica de años sugeridos centrada en el año gravable actual y el año activo del expediente.
 */
export function getSuggestedTaxYears(activeYear?: number, now = new Date()): number[] {
  const base = getDefaultTaxYear(now);
  const set = new Set<number>([base + 1, base, base - 1, base - 2, base - 3]);
  for (const k of Object.keys(runtimeRegistry.years)) {
    const y = Number(k);
    if (Number.isInteger(y) && y <= base + 1) set.add(y);
  }
  if (activeYear && activeYear >= 1990 && activeYear <= 2099) {
    set.add(activeYear);
  }
  return Array.from(set).sort((a, b) => b - a);
}

/**
 * Devuelve la resolución vigente del Formulario 210 aplicable a un año gravable dado.
 * Si el año es futuro (ej. 2030 o 2040) y la DIAN aún no ha prescrito uno distinto,
 * hereda automáticamente la última prescripción vigente ("año gravable X y siguientes").
 */
export function getFormulario210Meta(gravableYear: number) {
  const years = runtimeRegistry.years;
  const direct = years[String(gravableYear)]?.formulario210;
  if (direct) return direct;

  const available = Object.keys(years)
    .map(Number)
    .filter((y) => Number.isInteger(y) && y <= gravableYear && years[String(y)]?.formulario210)
    .sort((a, b) => b - a);

  if (available.length > 0) {
    const latest = years[String(available[0])]!.formulario210!;
    return {
      ...latest,
      prescritoPara: `Vigente para AG ${gravableYear} (prescripción continuada hasta nueva resolución DIAN)`,
    };
  }

  return {
    resolucion: "Formulario 210 DIAN (prescripción vigente)",
    fuente: "https://www.dian.gov.co/atencionciudadano/formulariosinstructivos/Paginas/default.aspx",
    templatePath: "/templates/formulario-210-template.pdf",
    prescritoPara: `Año gravable ${gravableYear}`,
  };
}
