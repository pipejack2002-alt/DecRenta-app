import { ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { TaxAlert } from "@/lib/tax/types";
import { cn } from "@/lib/utils";

export function AlertList({ alerts, compact }: { alerts: TaxAlert[]; compact?: boolean }) {
  if (!alerts.length) {
    return (
      <div className="flex items-center gap-2.5 rounded-2xl border border-ok/25 bg-ok-mist/60 px-4 py-3 text-sm text-ink-soft">
        <ShieldCheck className="size-4.5 text-ok shrink-0" />
        <span>
          Sin alertas por ahora. A medida que diligencies tus casillas, DeclaraPro te indicará qué topes y beneficios aplican.
        </span>
      </div>
    );
  }
  return (
    <ul className="space-y-2">
      {alerts.map((a) => (
        <li
          key={a.id}
          className={cn(
            "rounded-xl border px-4 py-3.5",
            a.level === "ok" && "border-ok/20 bg-ok-mist",
            a.level === "warn" && "border-warn/20 bg-warn-mist",
            a.level === "block" && "border-stamp/25 bg-stamp-mist",
            a.level === "info" && "border-line bg-bg-raised",
          )}
        >
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              tone={
                a.level === "ok"
                  ? "ok"
                  : a.level === "warn"
                    ? "warn"
                    : a.level === "block"
                      ? "stamp"
                      : "forest"
              }
            >
              {a.level === "ok" ? "Procede" : a.level === "warn" ? "Tope / requisito" : a.level === "block" ? "No procede" : "Nota"}
            </Badge>
            <p className="font-medium text-sm">{a.title}</p>
          </div>
          {compact ? null : <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{a.detail}</p>}
          <p className="mt-1 text-[11px] text-faint">{a.source}</p>
        </li>
      ))}
    </ul>
  );
}
