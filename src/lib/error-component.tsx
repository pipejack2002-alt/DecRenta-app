import type { ErrorComponentProps } from "@tanstack/react-router";
import { Home, RefreshCw, TriangleAlert } from "lucide-react";

export function AppErrorComponent({ error, reset }: ErrorComponentProps) {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "Ocurrió un error inesperado. Recargue la página.";

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-bg px-6 text-center text-ink">
      <span
        className="flex size-14 items-center justify-center rounded-2xl bg-stamp-mist text-stamp shadow-xs"
        aria-hidden="true"
      >
        <TriangleAlert className="size-8" strokeWidth={2} />
      </span>
      <div className="space-y-1.5">
        <h1 className="font-display text-2xl font-bold">Algo salió mal</h1>
        <p className="max-w-md text-sm wrap-break-word text-muted">{message}</p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
        <button
          type="button"
          onClick={() => {
            if (typeof reset === "function") reset();
            else window.location.reload();
          }}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-forest px-4 text-xs font-semibold text-primary-fg hover:bg-forest-deep transition-colors"
        >
          <RefreshCw className="size-3.5" />
          Reintentar
        </button>
        <a
          href="/"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-4 text-xs font-semibold text-ink hover:bg-forest-mist transition-colors"
        >
          <Home className="size-3.5" />
          Volver al inicio
        </a>
      </div>
    </main>
  );
}
