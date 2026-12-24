"use client";

import * as React from "react";
import { toast } from "sonner";
import {
  CalendarDays,
  MessageSquarePlus,
  Send,
  BarChart3,
  Loader2,
  GraduationCap,
  HeartPulse,
  Info,
  UserRound,
  CheckCircle2,
  AlertTriangle,
  CalendarCheck2,
  Percent,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { AttendanceCalendar } from "@/components/AttendanceCalendar";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatCard } from "@/components/stat-card";
import { EmptyState } from "@/components/ui-state";
import { StatusBadge } from "@/components/status-badge";
import { RecapCharts, type RecapTotals, type TrendPoint } from "@/components/recap-charts";
import { toISODateLocal } from "@/lib/utils";
import type { Attendance, Role } from "@/lib/types";

type Props = {
  role: Role;
  userName: string;
  kids: Array<{ id: string; full_name: string; class_id: string; classes: { name: string } | null }>;
  recent: Attendance[];
};

const NOTE_TYPES = [
  { value: "IZIN", label: "Izin", icon: UserRound },
  { value: "SAKIT", label: "Sakit", icon: HeartPulse },
  { value: "INFO", label: "Info", icon: Info },
] as const;

export function WaliClient({ role, userName, kids, recent }: Props) {
  const [studentId, setStudentId] = React.useState(kids[0]?.id ?? "");
  const [noteType, setNoteType] = React.useState<"IZIN" | "SAKIT" | "INFO">("IZIN");
  const [message, setMessage] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [recap, setRecap] = React.useState<{ totals: RecapTotals; trend: TrendPoint[] } | null>(null);
  const [recapError, setRecapError] = React.useState(false);

  React.useEffect(() => {
    if (!studentId) return;
    let active = true;
    fetch(`/api/attendance/recap?period=monthly&date=${toISODateLocal()}&student_id=${studentId}`)
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        if (d.ok) {
          setRecap({ totals: d.totals, trend: d.trend });
          setRecapError(false);
        } else {
          setRecapError(true);
        }
      })
      .catch(() => active && setRecapError(true));
    return () => { active = false; };
  }, [studentId]);

  async function sendNote(e: React.FormEvent) {
    e.preventDefault();
    if (!studentId || !message.trim()) return;
    setSending(true);
    try {
      const supabase = (await import("@/lib/supabase/client")).createClient();
      const { error } = await supabase.from("guardian_notes").insert({
        guardian_id: (await supabase.auth.getUser()).data.user?.id,
        student_id: studentId,
        session_date: toISODateLocal(),
        note_type: noteType,
        message: message.trim(),
      });
      if (error) throw error;
      setMessage("");
      toast.success("Catatan izin/sakit berhasil dikirim ke pihak sekolah");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengirim catatan");
    } finally {
      setSending(false);
    }
  }

  const selected = kids.find((k) => k.id === studentId);
  const studentRecent = recent.filter((r) => r.student_id === studentId).slice(0, 10);
  const pct = recap ? Math.round((recap.totals.hadir / Math.max(recap.totals.total, 1)) * 1000) / 10 : 0;

  return (
    <AppShell role={role} title="Dashboard Wali Murid" subtitle={`Halo, ${userName} · Pantau kehadiran anak`} activePath="/wali">
      <div className="space-y-5">
        {/* Ringkasan anak & pemilih */}
        <div className="rounded-xl bg-primary p-5 text-white soft-shadow sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div className="min-w-0">
              <span className="inline-flex rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold">
                PORTAL ORANG TUA &amp; WALI MURID
              </span>
              <h2 className="mt-3 text-xl font-semibold tracking-tight sm:text-2xl">Halo, {userName}</h2>
              <p className="mt-1 text-xs text-white/80">
                Pantau kehadiran sekolah dan kirim keterangan izin/sakit dengan mudah.
              </p>
              {selected && (
                <div className="mt-3 inline-flex items-center gap-2 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-medium">
                  <GraduationCap className="h-4 w-4" />
                  <span>{selected.full_name}</span>
                  <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-primary">
                    Kelas {selected.classes?.name ?? "-"}
                  </span>
                </div>
              )}
            </div>

            {kids.length > 0 && (
              <div className="w-full sm:w-auto sm:min-w-[240px]">
                <Label htmlFor="student-select" className="mb-1.5 block text-white/85">Pilih Anak</Label>
                <select
                  id="student-select"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  className="h-10 w-full rounded-lg border border-white/25 bg-white/15 px-3 text-[13px] font-medium text-white outline-none focus:border-white [&>option]:text-foreground"
                >
                  {kids.map((k) => (
                    <option key={k.id} value={k.id}>{k.full_name} · Kelas {k.classes?.name ?? "-"}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>

        {kids.length === 0 ? (
          <EmptyState
            title="Belum ada data anak terhubung"
            description="Akun Anda belum terhubung dengan siswa. Hubungi admin sekolah untuk mengatur relasi wali murid."
          />
        ) : (
          <>
            <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StatCard label="Tingkat Kehadiran" value={`${pct}%`} icon={Percent} tone="primary" />
              <StatCard label="Hadir" value={recap?.totals.hadir ?? 0} icon={CheckCircle2} tone="hadir" />
              <StatCard label="Izin / Sakit" value={(recap?.totals.izin ?? 0) + (recap?.totals.sakit ?? 0)} icon={CalendarCheck2} tone="izin" />
              <StatCard label="Alpa / Belum Ada Data" value={(recap?.totals.alpa ?? 0) + (recap?.totals.perlu_verifikasi ?? 0)} icon={AlertTriangle} tone="alpa" />
            </section>
            {recapError && (
              <p className="rounded-lg border border-status-alpa/30 bg-status-alpa-soft px-3 py-2 text-xs text-status-alpa-text">
                Ringkasan bulanan belum dapat dimuat. Silakan muat ulang halaman.
              </p>
            )}

            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><MessageSquarePlus className="h-4 w-4 text-primary" /> Kirim Catatan Izin / Sakit</CardTitle>
                  <CardDescription>Catatan langsung diterima guru &amp; admin sekolah</CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={sendNote} className="space-y-3.5">
                    <div className="grid grid-cols-3 gap-2">
                      {NOTE_TYPES.map(({ value, label, icon: Icon }) => {
                        const active = noteType === value;
                        const tone = value === "IZIN"
                          ? active
                            ? "border-status-izin bg-status-izin-soft text-status-izin-text"
                            : "border-border bg-card text-secondary-foreground hover:bg-status-izin-soft"
                          : value === "SAKIT"
                            ? active
                              ? "border-status-sakit bg-status-sakit-soft text-status-sakit-text"
                              : "border-border bg-card text-secondary-foreground hover:bg-status-sakit-soft"
                            : active
                              ? "border-primary bg-primary-soft text-primary"
                              : "border-border bg-card text-secondary-foreground hover:bg-primary-soft";
                        return (
                          <button
                            key={value}
                            type="button"
                            onClick={() => setNoteType(value)}
                            aria-pressed={active}
                            className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2.5 text-xs font-semibold transition-colors ${tone}`}
                          >
                            <Icon className="h-3.5 w-3.5" /> {label}
                          </button>
                        );
                      })}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="guardian-note">Keterangan</Label>
                      <Input id="guardian-note" placeholder="Tuliskan alasan / keterangan..." value={message} onChange={(e) => setMessage(e.target.value)} required />
                    </div>
                    <Button type="submit" disabled={sending || !message.trim()}>
                      {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                      Kirim Catatan
                    </Button>
                  </form>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><BarChart3 className="h-4 w-4 text-primary" /> Ringkasan Bulan Ini</CardTitle>
                  <CardDescription>Kehadiran {selected?.full_name ?? "anak"} · {recap?.totals.total ?? 0} hari tercatat</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="mb-4 flex items-center justify-between rounded-lg border border-primary-border bg-primary-soft px-4 py-3">
                    <div>
                      <p className="text-xs font-medium text-secondary-foreground">Tingkat Kehadiran</p>
                      <p className="text-3xl font-semibold tracking-tight text-status-hadir-text tabular-nums">{pct}%</p>
                    </div>
                    <span className="rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold text-foreground tabular-nums">
                      {recap?.totals.total ?? 0} hari tercatat
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-2 text-center">
                    {[
                      ["Hadir", recap?.totals.hadir ?? 0, "text-status-hadir-text"],
                      ["Sakit", recap?.totals.sakit ?? 0, "text-status-sakit-text"],
                      ["Izin", recap?.totals.izin ?? 0, "text-status-izin-text"],
                      ["Belum Ada", recap?.totals.perlu_verifikasi ?? 0, "text-status-nodata-text"],
                      ["Alpa", recap?.totals.alpa ?? 0, "text-status-alpa-text"],
                    ].map(([label, value, tone]) => (
                      <div key={String(label)} className="rounded-lg border border-border bg-muted/40 px-1 py-2.5">
                        <p className={`text-lg font-semibold tabular-nums ${tone}`}>{value}</p>
                        <p className="text-[10px] font-medium text-muted-foreground">{label}</p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>

            {recap && (
              <RecapCharts
                totals={recap.totals}
                trend={recap.trend}
                title="Visualisasi Kehadiran Bulanan"
              />
            )}

            <AttendanceCalendar
              studentId={studentId}
              title="Kalender Presensi Anak"
              description="Klik tanggal untuk detail jam, metode, dan jarak"
            />

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-primary" /> Riwayat Terbaru</CardTitle>
                <CardDescription>10 catatan presensi terakhir</CardDescription>
              </CardHeader>
              <CardContent>
                {studentRecent.length === 0 ? (
                  <EmptyState title="Belum ada riwayat presensi" description="Catatan kehadiran anak akan tampil di sini." />
                ) : (
                  <div className="divide-y divide-border">
                    {studentRecent.map((r) => (
                      <div key={r.id} className="flex items-center justify-between gap-2 py-2.5 text-[13px]">
                        <div>
                          <p className="font-medium text-foreground">{r.session_date}</p>
                          <p className="text-xs text-muted-foreground">
                            {r.method.replace("_", " ")}{r.distance_meters !== null ? ` · ${Math.round(r.distance_meters)} m` : ""}
                          </p>
                        </div>
                        <StatusBadge status={r.status} />
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </AppShell>
  );
}
