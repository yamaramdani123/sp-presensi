"use client";

import * as React from "react";
import { toast } from "sonner";
import { Download, Printer, ClipboardCheck, CheckCircle2, AlertTriangle, Percent, Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatCard } from "@/components/stat-card";
import { DataTable, type TableColumn } from "@/components/data-table";
import { ErrorState } from "@/components/ui-state";
import { StatusBadge } from "@/components/status-badge";
import { RecapCharts, type RecapTotals, type TrendPoint } from "@/components/recap-charts";
import { toISODateLocal } from "@/lib/utils";
import type { ClassRow } from "@/lib/types";

export type RecapApiResponse = {
  period: string;
  date: string;
  totals: RecapTotals;
  hadir_pct: number;
  rows: Array<{
    period_start: string;
    class_id: string;
    class_name: string;
    student_id: string;
    student_name: string;
    hadir: number;
    sakit: number;
    izin: number;
    alpa: number;
    perlu_verifikasi: number;
    total: number;
    hadir_pct: number;
  }>;
  trend: TrendPoint[];
};

type RecapRow = RecapApiResponse["rows"][number];

const COLUMNS: TableColumn<RecapRow>[] = [
  { key: "class_name", header: "Kelas", render: (r) => r.class_name },
  { key: "student_name", header: "Nama Siswa", render: (r) => <span className="font-medium text-foreground">{r.student_name}</span> },
  { key: "hadir", header: "H", className: "text-center tabular-nums", render: (r) => <span className="font-medium text-status-hadir-text">{r.hadir}</span> },
  { key: "sakit", header: "S", className: "text-center tabular-nums", render: (r) => <span className="text-status-sakit-text">{r.sakit}</span> },
  { key: "izin", header: "I", className: "text-center tabular-nums", render: (r) => <span className="text-status-izin-text">{r.izin}</span> },
  { key: "alpa", header: "A", className: "text-center tabular-nums", render: (r) => <span className="text-status-alpa-text">{r.alpa}</span> },
  { key: "perlu_verifikasi", header: "Belum Ada Data", className: "text-center tabular-nums", render: (r) => <span className="text-status-nodata-text">{r.perlu_verifikasi}</span> },
  { key: "total", header: "Total", className: "text-center tabular-nums", render: (r) => r.total },
  {
    key: "hadir_pct",
    header: "% Hadir",
    className: "text-right",
    render: (r) => (
      <div className="flex items-center justify-end gap-2">
        <StatusBadge status={r.hadir_pct >= 75 ? "HADIR" : r.hadir_pct >= 50 ? "PERLU_VERIFIKASI" : "ALPA"} />
        <span className="font-semibold tabular-nums text-foreground">{r.hadir_pct}%</span>
      </div>
    ),
  },
];

export function RecapClient({
  classes,
  initialClassId,
  canExport = true,
  title = "Rekap Presensi",
}: {
  classes: ClassRow[];
  initialClassId?: string;
  canExport?: boolean;
  title?: string;
}) {
  const [period, setPeriod] = React.useState<"daily" | "weekly" | "monthly" | "yearly">("monthly");
  // Initialize empty to avoid SSR/client date mismatch; set on mount (client local time).
  const [date, setDate] = React.useState("");
  const [classId, setClassId] = React.useState(initialClassId ?? "");
  const [data, setData] = React.useState<RecapApiResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [reload, setReload] = React.useState(0);

  React.useEffect(() => {
    queueMicrotask(() => setDate((prev) => prev || toISODateLocal()));
  }, []);

  React.useEffect(() => {
    if (!date) return;
    let active = true;
    const params = new URLSearchParams({ period, date });
    if (classId) params.set("class_id", classId);
    queueMicrotask(() => active && setLoading(true));
    fetch(`/api/attendance/recap?${params.toString()}`)
      .then((r) => r.json())
      .then((json) => {
        if (active) {
          setData(json.ok ? json : null);
          setError(json.ok ? null : json.error ?? "Gagal memuat rekap");
        }
        if (!json.ok) toast.error(json.error ?? "Gagal memuat rekap");
      })
      .catch(() => {
        if (active) {
          setData(null);
          setError("Gagal terhubung ke server. Silakan coba lagi.");
        }
      })
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [period, date, classId, reload]);

  function exportCsv() {
    if (!data) return;
    const headers = ["Kelas", "Nama Siswa", "Hadir", "Sakit", "Izin", "Alpa", "Perlu Verifikasi", "Total", "% Hadir"];
    const lines = data.rows.map((r) =>
      [r.class_name, `"${r.student_name.replace(/"/g, '""')}"`, r.hadir, r.sakit, r.izin, r.alpa, r.perlu_verifikasi, r.total, r.hadir_pct].join(",")
    );
    const csv = "\uFEFF" + [headers.join(","), ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rekap-presensi-${period}-${date}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("CSV berhasil diunduh");
  }

  return (
    <div className="space-y-5">
      <Card>
        <CardContent className="pt-5">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
            <div className="grid flex-1 gap-3 sm:grid-cols-2 xl:grid-cols-[160px_180px_minmax(220px,1fr)]">
              <div>
                <Label className="mb-1.5 block">Periode</Label>
                <select
                  value={period}
                  onChange={(e) => setPeriod(e.target.value as typeof period)}
                  className="field-select"
                >
                  <option value="daily">Harian</option>
                  <option value="weekly">Mingguan</option>
                  <option value="monthly">Bulanan</option>
                  <option value="yearly">Tahunan</option>
                </select>
              </div>
              <div>
                <Label className="mb-1.5 block" htmlFor="recap-date">Tanggal acuan</Label>
                <Input id="recap-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full tabular-nums" />
              </div>
              <div className="sm:col-span-2 xl:col-span-1">
                <Label className="mb-1.5 block" htmlFor="recap-class">Kelas</Label>
                <select
                  id="recap-class"
                  value={classId}
                  onChange={(e) => setClassId(e.target.value)}
                  className="field-select"
                >
                  <option value="">Semua kelas (yang berhak)</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>Kelas {c.name}</option>
                  ))}
                </select>
              </div>
            </div>
            {canExport && (
              <div className="flex flex-wrap gap-2 xl:justify-end">
                <Button variant="outline" onClick={exportCsv} disabled={!data}>
                  <Download className="h-4 w-4" /> Ekspor CSV
                </Button>
                <Button variant="outline" onClick={() => window.print()}>
                  <Printer className="h-4 w-4" /> Cetak
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard label="Total catatan" value={data?.totals.total ?? 0} icon={ClipboardCheck} tone="primary" hint="Periode terpilih" />
        <StatCard label="Hadir" value={data?.totals.hadir ?? 0} icon={CheckCircle2} tone="hadir" hint="Tercatat hadir" />
        <StatCard label="Belum ada data" value={data?.totals.perlu_verifikasi ?? 0} icon={AlertTriangle} tone="nodata" hint="Perlu verifikasi" />
        <StatCard label="Tingkat kehadiran" value={`${data?.hadir_pct ?? 0}%`} icon={Percent} tone="primary" hint="Dari total catatan" />
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-border bg-card py-12 text-sm text-muted-foreground soft-shadow">
          <Loader2 className="h-4 w-4 animate-spin text-primary" /> Memuat rekap presensi...
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={() => setReload((n) => n + 1)} />
      ) : (
        <>
          <RecapCharts totals={data?.totals ?? { hadir: 0, sakit: 0, izin: 0, alpa: 0, perlu_verifikasi: 0, total: 0 }} trend={data?.trend ?? []} title={title} />

          <DataTable
            rows={data?.rows ?? []}
            columns={COLUMNS}
            rowKey={(r) => r.student_id}
            searchKeys={["student_name", "class_name"]}
            searchPlaceholder="Cari nama siswa atau kelas..."
            emptyTitle="Belum ada rekap presensi"
            emptyDescription="Ubah periode atau tanggal acuan untuk melihat data kehadiran."
          />
        </>
      )}
    </div>
  );
}
