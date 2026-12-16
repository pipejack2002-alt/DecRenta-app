import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Badge({
  className,
  tone = "neutral",
  children,
  ...props
}: HTMLAttributes<HTMLSpanElement> & {
  className?: string;
  tone?: "neutral" | "forest" | "ok" | "warn" | "stamp" | "gold";
  children: ReactNode;
}) {
  const tones = {
    neutral: "bg-bg-raised text-muted border-line",
    forest: "bg-forest-mist text-forest border-forest/20",
    ok: "bg-ok-mist text-ok border-ok/25",
    warn: "bg-warn-mist text-warn border-warn/25",
    stamp: "bg-stamp-mist text-stamp border-stamp/25",
    gold: "bg-gold-mist text-gold border-gold/30",
  };
  return (
    <span
      {...props}
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-tight",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
