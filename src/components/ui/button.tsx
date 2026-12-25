import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-[13px] font-medium tracking-tight transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/30 focus-visible:ring-offset-0 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary-hover shadow-[0_8px_20px_-10px_rgba(59,130,246,0.7),inset_0_1px_0_rgba(255,255,255,0.18)]",
        secondary: "bg-white/[0.05] text-foreground hover:bg-white/[0.08] border border-white/[0.08]",
        outline: "border border-white/[0.10] bg-white/[0.02] text-secondary-foreground hover:bg-white/[0.06] hover:text-foreground backdrop-blur-sm",
        ghost: "text-secondary-foreground hover:bg-white/[0.05] hover:text-foreground",
        destructive: "border border-status-alpa-border bg-status-alpa-soft text-status-alpa-text hover:bg-status-alpa/20",
        emerald: "border border-emerald-400/25 bg-emerald-500/12 text-emerald-300 hover:bg-emerald-500/18 shadow-[0_0_0_1px_rgba(16,185,129,0.05)]",
        amber: "border border-amber-400/25 bg-amber-500/12 text-amber-300 hover:bg-amber-500/18",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-lg px-3 text-xs",
        lg: "h-10 rounded-lg px-5",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
