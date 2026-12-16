import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-[opacity,transform,background-color,color,box-shadow,border-color] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-1 focus-visible:ring-offset-bg disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-4 [&_svg]:shrink-0 active:scale-[0.98]",
  {
    variants: {
      variant: {
        default:
          "bg-forest text-primary-fg shadow-xs hover:bg-forest-deep hover:shadow-(--shadow-emerald)",
        secondary:
          "bg-surface text-ink shadow-(--shadow-raise) hover:bg-bg-raised hover:shadow-(--shadow-raise-hover)",
        ghost: "text-ink-soft hover:bg-forest-mist hover:text-forest-deep",
        outline:
          "border border-line bg-surface/60 text-ink hover:bg-forest-mist hover:border-forest/35 hover:text-forest-deep",
        gold:
          "bg-gold text-white shadow-xs hover:opacity-95 hover:shadow-(--shadow-gold)",
        danger: "bg-stamp text-white hover:opacity-90",
        link: "text-forest underline-offset-4 hover:underline px-0 font-semibold",
      },
      size: {
        default: "h-11 px-4",
        sm: "h-9 px-3.5 text-xs",
        lg: "h-12 px-6 text-sm",
        icon: "size-10",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp className={cn(buttonVariants({ variant, size }), className)} ref={ref} {...props} />
    );
  },
);
Button.displayName = "Button";
