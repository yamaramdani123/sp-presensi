"use client";
import { MapPin, RefreshCw, ShieldCheck, AlertTriangle, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { GpsState } from "@/lib/use-gps";

export function GpsIndicator({
  gps,
  radiusMeters,
  onRefresh,
}: {
  gps: GpsState;
  radiusMeters: number;
  onRefresh: () => void;
}) {
  const within = gps.isWithinRadius;
  return (
    <div className="rounded-xl border border-white/[0.08] bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset ${
              within === true
                ? "bg-emerald-500/10 text-emerald-400 ring-emerald-500/20"
                : within === false
                  ? "bg-rose-500/10 text-rose-400 ring-rose-500/20"
                  : "bg-white/[0.04] text-[#94A3B8] ring-white/[0.08]"
            }`}
          >
            <MapPin className="h-4 w-4" />
          </div>
          <div>
            <p className="text-[13px] font-medium tracking-tight text-foreground">Lokasi presensi GPS</p>
            <p className="text-[12px] text-muted-foreground">
              Radius sekolah <span className="tabular-nums">{radiusMeters} m</span> · Validasi di server
            </p>
          </div>
        </div>
        <Button size="sm" variant="outline" onClick={onRefresh} disabled={gps.loading}>
          <RefreshCw className={`h-3.5 w-3.5 ${gps.loading ? "animate-spin" : ""}`} />
          Perbarui
        </Button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {gps.loading ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[11px] font-medium text-slate-300"><Loader2 className="h-3 w-3 animate-spin" /> Mendeteksi lokasi...</span>
        ) : within === true ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300"><ShieldCheck className="h-3 w-3" /> Dalam radius sekolah</span>
        ) : within === false ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/25 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-300"><AlertTriangle className="h-3 w-3" /> Di luar radius sekolah</span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[11px] font-medium text-slate-400"><AlertTriangle className="h-3 w-3" /> Lokasi belum tersedia</span>
        )}
        {gps.distanceMeters != null && (
          <span className="text-[12px] tabular-nums text-muted-foreground">
            Jarak: <span className="font-medium text-foreground">{Math.round(gps.distanceMeters)} m</span>
          </span>
        )}
      </div>

      {gps.error && (
        <p className="mt-2.5 rounded-lg bg-status-alpa-soft/60 px-3 py-2 text-xs text-status-alpa-text">{gps.error}</p>
      )}
    </div>
  );
}
