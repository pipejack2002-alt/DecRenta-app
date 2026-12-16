import { useState, type ReactNode } from "react";
import { ChevronDown, ChevronUp, HelpCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export function GuideBox({
  title,
  summary,
  points,
  citation,
  defaultOpen = false,
  className,
  children,
}: {
  title: string;
  summary: string;
  points?: { label: string; detail: string }[];
  citation?: string;
  defaultOpen?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div
      className={cn(
        "rounded-2xl border border-forest/20 bg-forest-mist/45 overflow-hidden transition-colors",
        className,
      )}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-forest-mist/70 transition-colors"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-forest/15 text-forest">
            <HelpCircle className="size-4" />
          </span>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold text-ink truncate">{title}</p>
            <p className="text-[11px] sm:text-xs text-muted truncate">{summary}</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-lg bg-surface px-2.5 py-1 text-[11px] font-semibold text-forest border border-line shrink-0">
          {open ? "Ocultar guía" : "Ver explicación"}
          {open ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
        </span>
      </button>

      {open ? (
        <div className="border-t border-forest/15 bg-surface/80 px-4 py-3.5 text-xs text-ink-soft space-y-3">
          {points && points.length > 0 ? (
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {points.map((pt) => (
                <div
                  key={pt.label}
                  className="rounded-xl border border-line bg-bg/60 p-3 space-y-1"
                >
                  <p className="font-bold text-ink">{pt.label}</p>
                  <p className="text-[11px] leading-relaxed text-muted">{pt.detail}</p>
                </div>
              ))}
            </div>
          ) : null}
          {children}
          {citation ? (
            <p className="text-[11px] font-medium text-faint">Base legal: {citation}</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
