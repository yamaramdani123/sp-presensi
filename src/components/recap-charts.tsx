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
  { key: "HADIR", label: "Hadir", color: "#10B981" },
  { key: "IZIN", label: "Izin", color: "#F59E0B" },
  { key: "SAKIT", label: "Sakit", color: "#F43F5E" },
  { key: "PERLU_VERIFIKASI", label: "Belum Ada Data", color: "#64748B" },
  { key: "ALPA", label: "Alfa", color: "#8B5CF6" },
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
    <div className="grid gap-4 xl:grid-cols-5">
      <Card className="xl:col-span-2">
        <CardHeader className="pb-2">
          <CardTitle>{title}</CardTitle>
          <CardDescription>Distribusi status periode terpilih</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="relative h-[240px] min-h-[240px]">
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
                      innerRadius={64}
                      outerRadius={90}
                      paddingAngle={3}
                      stroke="rgba(255,255,255,0.04)"
                      strokeWidth={1}
                    >
                      {donut.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ background: "rgba(11,16,32,0.92)", border: "1px solid rgba(255,255,255,0.10)", borderRadius: 10, color: "#F8FAFC", backdropFilter: "blur(12px)" }}
                      itemStyle={{ color: "#E2E8F0", fontSize: 12 }}
                      labelStyle={{ color: "#94A3B8", fontSize: 12 }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-3xl font-semibold tracking-tight text-foreground tabular-nums">{pct}%</span>
                  <span className="mt-1 text-[11px] text-muted-foreground">Tingkat hadir</span>
                </div>
              </>
            )}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
            {STATUS_META.map((s) => {
              const value = valueFor(s.key);
              return (
                <div key={s.key} className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-2">
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} />
                    {s.label}
                  </span>
                  <span className="font-medium tabular-nums text-foreground">{value}</span>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Card className="xl:col-span-3">
        <CardHeader className="pb-2">
          <CardTitle>Tren kehadiran</CardTitle>
          <CardDescription>Jumlah catatan per hari pada periode terpilih</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[320px] min-h-[320px]">
            {barData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                Belum ada data
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barData} margin={{ top: 10, right: 8, left: -12, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                    contentStyle={{ background: "rgba(11,16,32,0.92)", border: "1px solid rgba(255,255,255,0.10)", borderRadius: 10, color: "#F8FAFC", backdropFilter: "blur(12px)" }}
                    itemStyle={{ color: "#E2E8F0", fontSize: 12 }}
                    labelStyle={{ color: "#94A3B8", fontSize: 12 }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11, color: '#94A3B8' }} />
                  <Bar dataKey="HADIR" stackId="a" fill="#10B981" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="IZIN" stackId="a" fill="#F59E0B" />
                  <Bar dataKey="SAKIT" stackId="a" fill="#F43F5E" />
                  <Bar dataKey="PERLU_VERIFIKASI" stackId="a" fill="#64748B" />
                  <Bar dataKey="ALPA" stackId="a" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
