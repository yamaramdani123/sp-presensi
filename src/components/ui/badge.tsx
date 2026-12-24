import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-5 whitespace-nowrap",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground",
        secondary: "bg-muted text-secondary-foreground",
        outline: "border border-border bg-card text-secondary-foreground",
        hadir: "bg-status-hadir-soft text-status-hadir-text",
        izin: "bg-status-izin-soft text-status-izin-text",
        sakit: "bg-status-sakit-soft text-status-sakit-text",
        alpa: "bg-status-alpa-soft text-status-alpa-text",
        verifikasi: "bg-status-nodata-soft text-status-nodata-text",
        libur: "bg-status-nodata-soft text-status-nodata-text",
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
