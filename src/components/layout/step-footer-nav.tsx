import { Link } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface StepNavItem {
  to: string;
  step?: string;
  eyebrow: string;
  label: string;
  icon?: LucideIcon;
}

export function StepFooterNav({
  prev,
  next,
  className,
  printHide = false,
}: {
  prev: StepNavItem;
  next: StepNavItem;
  className?: string;
  printHide?: boolean;
}) {
  const PrevIcon = prev.icon;
  const NextIcon = next.icon;

  return (
    <nav
      aria-label="Navegación entre pasos"
      data-print-hide={printHide ? "" : undefined}
      className={cn(
        "grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-line pt-6 mt-8",
        printHide && "print:hidden no-print",
        className,
      )}
    >
      <Link
        to={prev.to}
        className="group flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-left transition-all hover:border-forest/40 hover:bg-forest-mist/35"
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-line bg-bg-raised font-mono text-xs font-bold text-muted group-hover:border-forest/30 group-hover:bg-forest-mist group-hover:text-forest transition-colors">
          {PrevIcon ? <PrevIcon className="size-4" /> : prev.step}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-muted">
            {prev.eyebrow}
          </span>
          <span className="block text-xs sm:text-sm font-semibold text-ink group-hover:text-forest-deep truncate">
            {prev.label}
          </span>
        </span>
      </Link>

      <Link
        to={next.to}
        className="group flex items-center justify-between gap-3 rounded-xl border border-forest bg-forest px-4 py-3 text-left text-primary-fg shadow-(--shadow-emerald) transition-all hover:bg-forest-deep hover:border-forest-deep"
      >
        <span className="min-w-0 flex-1 sm:text-right">
          <span className="block text-[10px] font-bold uppercase tracking-[0.14em] opacity-80">
            {next.eyebrow}
          </span>
          <span className="block text-xs sm:text-sm font-bold truncate">
            {next.label}
          </span>
        </span>
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-black/15 font-mono text-xs font-bold">
          {NextIcon ? <NextIcon className="size-4" /> : next.step}
        </span>
      </Link>
    </nav>
  );
}
