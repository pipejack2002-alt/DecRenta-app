import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function PageHeader({
  eyebrow,
  badge,
  badgeTone = "forest",
  title,
  description,
  actions,
  inlineActions = false,
  className,
}: {
  eyebrow?: string;
  badge?: ReactNode;
  badgeTone?: "neutral" | "forest" | "ok" | "warn" | "stamp" | "gold";
  title: string;
  description?: string;
  actions?: ReactNode;
  inlineActions?: boolean;
  className?: string;
}) {
  return (
    <header
      className={cn(
        "flex flex-col gap-3.5 border-b border-line pb-5",
        inlineActions && "xl:flex-row xl:items-end xl:justify-between",
        className,
      )}
    >
      <div className="min-w-0 flex-1 space-y-1.5">
        {(eyebrow || badge) && (
          <div className="flex flex-wrap items-center gap-2">
            {eyebrow ? (
              <span className="text-[11px] font-bold uppercase tracking-[0.15em] text-forest">
                {eyebrow}
              </span>
            ) : null}
            {badge ? <Badge tone={badgeTone}>{badge}</Badge> : null}
          </div>
        )}
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
          {title}
        </h1>
        {description ? (
          <p className="max-w-3xl text-sm text-muted leading-relaxed">{description}</p>
        ) : null}
      </div>
      {actions ? (
        <div
          className={cn(
            "flex flex-wrap items-center gap-2",
            inlineActions ? "shrink-0 xl:justify-end" : "pt-0.5",
          )}
        >
          {actions}
        </div>
      ) : null}
    </header>
  );
}
