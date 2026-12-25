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
    primary: "text-foreground",
    hadir: "text-foreground",
    izin: "text-foreground",
    alpa: "text-foreground",
    nodata: "text-foreground",
  };

  const iconTones = {
    default: "bg-white/[0.04] text-[#94A3B8] ring-white/[0.06] shadow-[0_0_0_1px_rgba(255,255,255,0.02)]",
    primary: "bg-cyan-500/10 text-cyan-300 ring-cyan-400/20 shadow-[0_0_18px_rgba(6,182,212,0.18)]",
    hadir: "bg-emerald-500/10 text-emerald-300 ring-emerald-400/20 shadow-[0_0_18px_rgba(16,185,129,0.18)]",
    izin: "bg-amber-500/10 text-amber-300 ring-amber-400/20 shadow-[0_0_18px_rgba(245,158,11,0.16)]",
    alpa: "bg-rose-500/10 text-rose-300 ring-rose-400/20 shadow-[0_0_18px_rgba(244,63,94,0.16)]",
    nodata: "bg-slate-500/10 text-slate-300 ring-slate-400/20 shadow-[0_0_18px_rgba(100,116,139,0.12)]",
  };

  const dotTones = {
    default: "bg-slate-500",
    primary: "bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.9)]",
    hadir: "bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.9)]",
    izin: "bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.9)]",
    alpa: "bg-rose-400 shadow-[0_0_10px_rgba(251,113,133,0.9)]",
    nodata: "bg-slate-400",
  };

  return (
    <div className={cn("card-3d rounded-2xl border border-white/[0.08] border-t-white/[0.15] bg-white/[0.03] p-4 backdrop-blur-xl shadow-[0_8px_30px_-16px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(255,255,255,0.05)]", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className={cn("h-1.5 w-1.5 rounded-full", dotTones[tone])} aria-hidden="true" />
          <p className="text-[12px] font-medium text-muted-foreground">{label}</p>
        </div>
        {Icon && (
          <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset", iconTones[tone])}>
            <Icon className="h-4 w-4" />
          </span>
        )}
      </div>
      <p className={cn("mt-4 text-[30px] font-semibold leading-none tracking-tight tabular-nums", tones[tone])}>{value}</p>
      {hint && <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">{hint}</p>}
    </div>
  );
}
