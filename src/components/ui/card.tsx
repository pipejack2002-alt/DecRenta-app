import { cn } from "@/lib/utils";

export function Card({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "rounded-2xl bg-surface p-5 sm:p-6 text-ink shadow-(--shadow-raise) transition-[box-shadow,border-color] duration-150",
        className,
      )}
      {...props}
    />
  );
}

export function CardTitle({ className, ...props }: React.ComponentProps<"h2">) {
  return (
    <h2
      className={cn("font-display text-lg sm:text-xl font-bold tracking-tight text-ink", className)}
      {...props}
    />
  );
}

export function CardHint({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p className={cn("mt-1.5 text-xs sm:text-sm text-muted leading-relaxed", className)} {...props} />
  );
}
