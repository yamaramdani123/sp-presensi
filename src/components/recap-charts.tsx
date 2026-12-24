"use client";

import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

const STATUS_META = [
  { key: "HADIR", label: "Hadir", color: "#16a34a" },
  { key: "SAKIT", label: "Sakit", color: "#f59e0b" },
  { key: "IZIN", label: "Izin", color: "#eab308" },
  { key: "PERLU_VERIFIKASI", label: "Belum Ada Data", color: "#64748b" },
  { key: "ALPA", label: "Alpa", color: "#dc2626" },
] as const;

export type RecapTotals = {
  hadir: number;
  sakit: number;
  izin: number;
  alpa: number;
  perlu_verifikasi: number;
  total: number;
};

export type TrendPoint = {
  date: string;
  HADIR: number;
  SAKIT: number;
  IZIN: number;
  ALPA: number;
  PERLU_VERIFIKASI: number;
};

export function RecapCharts({
  totals,
  trend,
  title = "Visualisasi Kehadiran",
}: {
  totals: RecapTotals;
  trend: TrendPoint[];
  title?: string;
}) {
  const valueFor = (key: (typeof STATUS_META)[number]["key"]) => {
    switch (key) {
      case "HADIR": return totals.hadir;
      case "SAKIT": return totals.sakit;
      case "IZIN": return totals.izin;
      case "ALPA": return totals.alpa;
      case "PERLU_VERIFIKASI": return totals.perlu_verifikasi;
    }
  };

  const donut = STATUS_META.map((s) => ({
    name: s.label,
    value: valueFor(s.key),
    color: s.color,
  })).filter((d) => d.value > 0);

  const pct = totals.total > 0 ? Math.round((totals.hadir / totals.total) * 1000) / 10 : 0;

  const barData = trend.length > 31
    ? trend.map((t) => ({ ...t, label: t.date.slice(5) }))
    : trend.map((t) => ({ ...t, label: t.date.slice(8) }));

  return (
    <div className="grid gap-4 lg:grid-cols-5">
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          <CardDescription>Distribusi status presensi periode terpilih</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="relative h-56">
            {donut.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                Belum ada data
              </div>
            ) : (
              <>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={donut}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={62}
                      outerRadius={88}
                      paddingAngle={3}
                      stroke="none"
                    >
                      {donut.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-3xl font-semibold text-status-hadir-text">{pct}%</span>
                  <span className="text-xs text-muted-foreground">Tingkat Hadir</span>
                </div>
              </>
            )}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            {STATUS_META.map((s) => {
              const value = valueFor(s.key);
              return (
                <div key={s.key} className="flex items-center justify-between rounded-lg bg-muted/50 px-2.5 py-1.5">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                    {s.label}
                  </span>
                  <span className="font-semibold">{value}</span>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Card className="lg:col-span-3">
        <CardHeader>
          <CardTitle>Tren Kehadiran</CardTitle>
          <CardDescription>Jumlah catatan per hari pada periode terpilih</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-72">
            {barData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                Belum ada data
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="HADIR" stackId="a" fill="#16a34a" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="SAKIT" stackId="a" fill="#f59e0b" />
                  <Bar dataKey="IZIN" stackId="a" fill="#eab308" />
                  <Bar dataKey="PERLU_VERIFIKASI" stackId="a" fill="#64748b" />
                  <Bar dataKey="ALPA" stackId="a" fill="#dc2626" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
