import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
  className,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: React.ComponentType<{ className?: string }>;
  tone?: "default" | "primary" | "hadir" | "izin" | "alpa" | "nodata";
  className?: string;
}) {
  const tones = {
    default: "text-foreground",
    primary: "text-primary",
    hadir: "text-status-hadir-text",
    izin: "text-status-sakit-text",
    alpa: "text-status-alpa-text",
    nodata: "text-status-nodata-text",
  };

  return (
    <div className={cn("rounded-xl border border-border bg-card p-4 soft-shadow", className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        {Icon && (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
            <Icon className="h-4 w-4" />
          </span>
        )}
      </div>
      <p className={cn("mt-2 text-2xl font-semibold tracking-tight tabular-nums", tones[tone])}>{value}</p>
      {hint && <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}
