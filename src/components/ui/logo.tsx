import { useId } from "react";
import { cn } from "@/lib/utils";

interface LogoProps {
  className?: string;
  size?: "sm" | "md" | "lg" | "xl";
  showText?: boolean;
  hideTextOnMobile?: boolean;
  variant?: "light" | "dark" | "colored";
}

export function Logo({
  className,
  size = "md",
  showText = true,
  hideTextOnMobile = false,
  variant = "colored",
}: LogoProps) {
  const uid = useId().replace(/:/g, "");

  const iconSizes = {
    sm: "size-8",
    md: "size-9",
    lg: "size-11",
    xl: "size-14",
  };

  const textSizes = {
    sm: "text-[15px]",
    md: "text-[17px]",
    lg: "text-2xl",
    xl: "text-3xl",
  };

  const subtextSizes = {
    sm: "text-[8.5px]",
    md: "text-[9.5px]",
    lg: "text-[11px]",
    xl: "text-xs",
  };

  return (
    <div className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      {/* Isotipo Institucional DeclaraPro 210 — Geometría Suiza Fintech */}
      <div className={cn("relative shrink-0 flex items-center justify-center", iconSizes[size])}>
        <svg
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="size-full transition-transform duration-200 hover:scale-[1.03]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`dp-bg-${uid}`} x1="4" y1="2" x2="44" y2="46" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#0f5c4e" />
              <stop offset="55%" stopColor="#093c33" />
              <stop offset="100%" stopColor="#05221d" />
            </linearGradient>
            <linearGradient id={`dp-gold-${uid}`} x1="20" y1="11" x2="37" y2="35" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#f6d586" />
              <stop offset="55%" stopColor="#d99a2b" />
              <stop offset="100%" stopColor="#b97b18" />
            </linearGradient>
            <linearGradient id={`dp-ring-${uid}`} x1="2" y1="2" x2="46" y2="46" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#5eead4" stopOpacity="0.45" />
              <stop offset="50%" stopColor="#d99a2b" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#0f766e" stopOpacity="0.2" />
            </linearGradient>
          </defs>

          {/* Base arquitectónica con bisel sutil */}
          <rect x="2" y="2" width="44" height="44" rx="11" fill={`url(#dp-bg-${uid})`} />
          <rect
            x="2.75"
            y="2.75"
            width="42.5"
            height="42.5"
            rx="10.25"
            stroke={`url(#dp-ring-${uid})`}
            strokeWidth="1.25"
          />

          {/* Retícula minimalista de libro fiscal */}
          <path
            d="M11 35.5H37"
            stroke="#ffffff"
            strokeOpacity="0.1"
            strokeWidth="1"
          />

          {/* Pilar vertical geométrico de la D (Estabilidad patrimonial) */}
          <rect x="13" y="12" width="4.5" height="24" rx="2" fill="#f8fafc" />

          {/* Arco principal de la D */}
          <path
            d="M17.5 14H24.5C30.4 14 34.8 18.2 34.8 24C34.8 29.8 30.4 34 24.5 34H17.5"
            stroke="#f8fafc"
            strokeWidth="3.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Keystone superior en Oro Fiscal (Precisión tributaria) */}
          <path
            d="M24.5 14C29.4 14 33.4 17 34.5 21.4"
            stroke={`url(#dp-gold-${uid})`}
            strokeWidth="3.6"
            strokeLinecap="round"
          />

          {/* Barras de balance / casillas internas */}
          <rect x="21" y="20.5" width="7.5" height="2.4" rx="1.2" fill="#34d399" />
          <rect x="21" y="25.2" width="5" height="2.4" rx="1.2" fill={`url(#dp-gold-${uid})`} />
        </svg>
      </div>

      {/* Logotipo tipográfico */}
      {showText && (
        <div className={cn("flex-col justify-center", hideTextOnMobile ? "hidden sm:flex" : "flex")}>
          <div className="flex items-center gap-1.5 leading-none">
            <span
              className={cn(
                "font-display font-extrabold tracking-tight",
                textSizes[size],
                variant === "light" ? "text-white" : "text-ink",
              )}
            >
              Declara<span className={variant === "light" ? "text-emerald-300" : "text-forest"}>Pro</span>
            </span>
            <span
              className={cn(
                "rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider border",
                variant === "light"
                  ? "bg-white/10 text-amber-200 border-white/20"
                  : "bg-forest-mist text-forest border-forest/20",
              )}
            >
              210
            </span>
          </div>
          <span
            className={cn(
              "mt-0.5 hidden lg:block font-semibold uppercase tracking-[0.14em]",
              subtextSizes[size],
              variant === "light" ? "text-emerald-200/80" : "text-muted",
            )}
          >
            Renta Persona Natural · DIAN
          </span>
        </div>
      )}
    </div>
  );
}
