import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function MetricCard({
  label,
  value,
  hint,
  casilla,
  icon: Icon,
  tone = "default",
  className,
}: {
  label: string;
  value: string;
  hint?: string;
  casilla?: string;
  icon?: LucideIcon;
  tone?: "default" | "forest" | "ok" | "warn" | "stamp";
  className?: string;
}) {
  const toneStyles = {
    default: "bg-forest-mist text-forest",
    forest: "bg-forest text-primary-fg",
    ok: "bg-ok-mist text-ok",
    warn: "bg-warn-mist text-warn",
    stamp: "bg-stamp-mist text-stamp",
  };

  const valueStyles = {
    default: "text-ink",
    forest: "text-forest",
    ok: "text-ok",
    warn: "text-warn",
    stamp: "text-stamp",
  };

  return (
    <div
      className={cn(
        "rounded-2xl bg-surface p-4 sm:p-5 shadow-(--shadow-raise) hover-lift flex flex-col justify-between gap-3 min-w-0",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {Icon ? (
            <span
              className={cn(
                "flex size-7.5 shrink-0 items-center justify-center rounded-xl",
                toneStyles[tone],
              )}
            >
              <Icon className="size-4" />
            </span>
          ) : null}
          <p className="text-[10.5px] font-bold uppercase tracking-[0.08em] leading-tight text-muted">
            {label}
          </p>
        </div>
        {casilla ? (
          <span className="shrink-0 rounded-lg border border-line bg-bg-raised px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted whitespace-nowrap">
            {casilla}
          </span>
        ) : null}
      </div>

      <div>
        <p
          className={cn(
            "font-mono text-xl sm:text-2xl font-bold tabular-nums tracking-tight leading-none",
            valueStyles[tone],
          )}
        >
          {value}
        </p>
        {hint ? <p className="mt-2 text-xs text-muted leading-snug">{hint}</p> : null}
      </div>
    </div>
  );
}
