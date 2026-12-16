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
  className,
}: {
  eyebrow?: string;
  badge?: ReactNode;
  badgeTone?: "neutral" | "forest" | "ok" | "warn" | "stamp" | "gold";
  title: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn(
        "flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-line pb-5",
        className,
      )}
    >
      <div className="min-w-0 space-y-1.5">
        {(eyebrow || badge) && (
          <div className="flex flex-wrap items-center gap-2">
            {eyebrow ? (
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-forest">
                {eyebrow}
              </span>
            ) : null}
            {badge ? <Badge tone={badgeTone}>{badge}</Badge> : null}
          </div>
        )}
        <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-ink">
          {title}
        </h1>
        {description ? (
          <p className="max-w-2xl text-sm text-muted leading-relaxed">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div> : null}
    </header>
  );
}
