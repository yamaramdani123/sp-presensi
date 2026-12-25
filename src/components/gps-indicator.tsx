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
    <div className="rounded-xl border border-border bg-card p-4 soft-shadow">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
              within === true
                ? "bg-status-hadir-soft text-status-hadir-text"
                : within === false
                  ? "bg-status-alpa-soft text-status-alpa-text"
                  : "bg-primary-soft text-primary"
            }`}
          >
            <MapPin className="h-4 w-4" />
          </div>
          <div>
            <p className="text-[13px] font-semibold text-foreground">Lokasi Presensi GPS</p>
            <p className="text-xs text-muted-foreground">
              Radius sekolah {radiusMeters} meter · Validasi di server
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
          <Badge variant="secondary"><Loader2 className="h-3 w-3 animate-spin" /> Mendeteksi lokasi...</Badge>
        ) : within === true ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300"><ShieldCheck className="h-3 w-3" /> Dalam radius sekolah</span>
        ) : within === false ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-300"><AlertTriangle className="h-3 w-3" /> Di luar radius sekolah</span>
        ) : (
          <Badge variant="secondary"><AlertTriangle className="h-3 w-3" /> Lokasi belum tersedia</Badge>
        )}
        {gps.distanceMeters != null && (
          <span className="text-xs tabular-nums text-muted-foreground">
            Jarak: <strong className="text-foreground">{Math.round(gps.distanceMeters)} m</strong>
          </span>
        )}
      </div>

      {gps.error && (
        <p className="mt-2.5 rounded-lg bg-status-alpa-soft/60 px-3 py-2 text-xs text-status-alpa-text">{gps.error}</p>
      )}
    </div>
  );
}
