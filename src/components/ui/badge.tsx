import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium leading-5 whitespace-nowrap",
  {
    variants: {
      variant: {
        default: "border-primary/30 bg-primary-soft text-primary-foreground",
        secondary: "border-white/[0.08] bg-muted text-secondary-foreground",
        outline: "border-white/[0.08] bg-transparent text-secondary-foreground",
        hadir: "border-status-hadir-border bg-status-hadir-soft text-status-hadir-text",
        izin: "border-status-izin-border bg-status-izin-soft text-status-izin-text",
        sakit: "border-status-sakit-border bg-status-sakit-soft text-status-sakit-text",
        alpa: "border-status-alpa-border bg-status-alpa-soft text-status-alpa-text",
        verifikasi: "border-status-nodata-border bg-status-nodata-soft text-status-nodata-text",
        libur: "border-status-nodata-border bg-status-nodata-soft text-status-nodata-text",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export function statusBadgeVariant(status: string) {
  switch (status) {
    case "HADIR":
      return "hadir" as const;
    case "IZIN":
      return "izin" as const;
    case "SAKIT":
      return "sakit" as const;
    case "ALPA":
      return "alpa" as const;
    case "PERLU_VERIFIKASI":
      return "verifikasi" as const;
    case "ONLINE_ATAU_LIBUR":
      return "libur" as const;
    default:
      return "secondary" as const;
  }
}

export function statusLabel(status: string) {
  switch (status) {
    case "HADIR":
      return "Hadir";
    case "IZIN":
      return "Izin";
    case "SAKIT":
      return "Sakit";
    case "ALPA":
      return "Alpa";
    case "PERLU_VERIFIKASI":
      return "Belum Ada Data";
    case "TATAP_MUKA":
      return "Tatap Muka";
    case "ONLINE_ATAU_LIBUR":
      return "Online / Libur";
    default:
      return status;
  }
}

export { Badge, badgeVariants };
