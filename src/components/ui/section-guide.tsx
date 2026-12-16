import { useState, type ReactNode } from "react";
import { Ban, BookOpen, CheckCircle2, ChevronDown, ChevronUp, FileSearch, HelpCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SectionGuideProps {
  title: string;
  summary: string;
  includes: string[];
  excludes?: string[];
  whereToFind: string;
  defaultOpen?: boolean;
}

/**
 * Guía práctica en lenguaje claro para trabajadores, jefes de RRHH e independientes.
 * Se auto-adapta a cualquier ancho de panel (incluso 25 % en vista dividida o móvil)
 * sin desbordamientos horizontales.
 */
export function SectionGuide({
  title,
  summary,
  includes,
  excludes,
  whereToFind,
  defaultOpen = true,
}: SectionGuideProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="min-w-0 rounded-xl border border-forest/20 bg-forest-mist/30 p-3.5 text-xs space-y-2.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-[160px] flex-1 items-start gap-2">
          <BookOpen className="size-4 text-forest shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-ink leading-snug break-words">{title}</p>
            <p className="text-[11.5px] text-ink-soft leading-relaxed mt-0.5 break-words">{summary}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-forest/25 bg-surface px-2.5 py-1 text-[11px] font-semibold text-forest hover:bg-forest-mist transition-colors whitespace-nowrap"
          aria-expanded={open}
        >
          {open ? (
            <>
              Ocultar guía
              <ChevronUp className="size-3.5" />
            </>
          ) : (
            <>
              Ver guía
              <ChevronDown className="size-3.5" />
            </>
          )}
        </button>
      </div>

      {open && (
        <div className="space-y-2 pt-2 border-t border-forest/15">
          <div className="rounded-lg bg-surface/90 border border-line/80 p-2.5 space-y-1 min-w-0">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-forest">
              <CheckCircle2 className="size-3.5 shrink-0" />
              Qué SÍ va aquí
            </p>
            <ul className="list-disc pl-4 space-y-0.5 text-[11.5px] text-ink-soft leading-relaxed break-words">
              {includes.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>

          {excludes && excludes.length > 0 && (
            <div className="rounded-lg bg-surface/90 border border-warn/25 p-2.5 space-y-1 min-w-0">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-warn">
                <Ban className="size-3.5 shrink-0" />
                Qué NO va aquí (no lo confundas)
              </p>
              <ul className="list-disc pl-4 space-y-0.5 text-[11.5px] text-ink-soft leading-relaxed break-words">
                {excludes.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex items-start gap-2 rounded-lg bg-bg-raised/70 border border-line/70 px-2.5 py-2 text-[11.5px] text-ink-soft leading-relaxed min-w-0">
            <FileSearch className="size-3.5 text-forest shrink-0 mt-0.5" />
            <span className="min-w-0 flex-1 break-words">
              <strong className="text-ink">Dónde encontrar el dato:</strong> {whereToFind}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Nota breve en español cotidiano para aclarar conceptos técnicos que suelen confundir
 * (p. ej. Compensación de pérdidas fiscales, Rentas pasivas ECE, etc.).
 */
export function ConceptNote({
  title,
  children,
  tone = "info",
}: {
  title: string;
  children: ReactNode;
  tone?: "info" | "warn";
}) {
  return (
    <div
      className={cn(
        "min-w-0 rounded-xl border px-3.5 py-2.5 text-[11.5px] leading-relaxed flex items-start gap-2.5",
        tone === "warn"
          ? "border-warn/25 bg-warn-mist/50 text-ink-soft"
          : "border-line bg-bg-raised/70 text-ink-soft",
      )}
    >
      <HelpCircle
        className={cn(
          "size-4 shrink-0 mt-0.5",
          tone === "warn" ? "text-warn" : "text-forest",
        )}
      />
      <div className="min-w-0 flex-1 break-words">
        <strong className="text-ink">{title}: </strong>
        {children}
      </div>
    </div>
  );
}
