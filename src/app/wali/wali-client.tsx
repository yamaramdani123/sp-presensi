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
  Clock3,
  RefreshCw,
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

type GuardianNote = {
  id: string;
  session_date: string;
  note_type: "IZIN" | "SAKIT" | "INFO";
  message: string;
  status: "PENDING" | "DIBACA" | "DITINDAK" | "APPROVED" | "REJECTED";
  created_at: string;
  student_id: string;
};

type Props = {
  role: Role;
  userName: string;
  userEmail?: string;
  kids: Array<{ id: string; full_name: string; class_id: string; classes: { name: string } | null }>;
  recent: Attendance[];
  initialNotes: GuardianNote[];
};

const NOTE_TYPES = [
  { value: "IZIN", label: "Izin", icon: UserRound },
  { value: "SAKIT", label: "Sakit", icon: HeartPulse },
  { value: "INFO", label: "Info", icon: Info },
] as const;

function noteTypeLabel(v: GuardianNote["note_type"]) {
  if (v === "IZIN") return "Izin";
  if (v === "SAKIT") return "Sakit";
  return "Info";
}

function noteStatusLabel(v: GuardianNote["status"]) {
  if (v === "DITINDAK" || v === "APPROVED") return "Disetujui / Ditindaklanjuti";
  if (v === "REJECTED") return "Ditolak";
  if (v === "DIBACA") return "Sudah dibaca";
  return "Menunggu verifikasi (PENDING)";
}

function noteStatusClass(v: GuardianNote["status"]) {
  if (v === "DITINDAK" || v === "APPROVED") return "bg-emerald-500/15 text-emerald-300 border-emerald-500/30";
  if (v === "REJECTED") return "bg-rose-500/15 text-rose-300 border-rose-500/30";
  if (v === "DIBACA") return "bg-sky-500/15 text-sky-300 border-sky-500/30";
  return "bg-amber-500/15 text-amber-300 border-amber-500/30"; // PENDING
}

function noteTypeClass(v: GuardianNote["note_type"]) {
  if (v === "SAKIT") return "bg-status-sakit-soft text-status-sakit-text border-status-sakit/30";
  if (v === "IZIN") return "bg-status-izin-soft text-status-izin-text border-status-izin/30";
  return "bg-primary-soft text-primary border-primary/20";
}

function formatDateTimeID(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

export function WaliClient({ role, userName, userEmail, kids, recent, initialNotes }: Props) {
  const [studentId, setStudentId] = React.useState(kids[0]?.id ?? "");
  const [noteType, setNoteType] = React.useState<"IZIN" | "SAKIT" | "INFO">("IZIN");
  const [message, setMessage] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [notes, setNotes] = React.useState<GuardianNote[]>(initialNotes);
  const [loadingNotes, setLoadingNotes] = React.useState(false);
  const [recap, setRecap] = React.useState<{ totals: RecapTotals; trend: TrendPoint[] } | null>(null);
  const [recapError, setRecapError] = React.useState(false);

  const loadNotes = React.useCallback(async (sid: string) => {
    if (!sid) {
      setNotes([]);
      return;
    }
    setLoadingNotes(true);
    try {
      const supabase = (await import("@/lib/supabase/client")).createClient();
      const { data, error } = await supabase
        .from("guardian_notes")
        .select("id, session_date, note_type, message, status, created_at, student_id")
        .eq("student_id", sid)
        .order("created_at", { ascending: false })
        .limit(30);

      if (error) {
        console.error("[wali/notes] gagal membaca guardian_notes:", error);
        throw new Error(error.message || "Gagal memuat riwayat catatan");
      }
      setNotes((data ?? []) as GuardianNote[]);
    } catch (err) {
      // Keep existing notes visible; show explicit error.
      console.error("[wali/notes] gagal memuat riwayat guardian_notes:", err);
      toast.error(err instanceof Error ? err.message : "Gagal memuat riwayat catatan");
    } finally {
      setLoadingNotes(false);
    }
  }, []);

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

  React.useEffect(() => {
    // Load notes for the selected student (including first mount / student change).
    void loadNotes(studentId);
  }, [studentId, loadNotes]);

  // Realtime: auto-refresh riwayat saat guardian_notes berubah (status update / insert baru).
  React.useEffect(() => {
    if (!studentId) return;
    let cancelled = false;
    let channel: any = null;
    (async () => {
      const supabase = (await import("@/lib/supabase/client")).createClient();
      if (cancelled) return;
      channel = supabase
        .channel(`wali-guardian-notes-${studentId}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "guardian_notes", filter: `student_id=eq.${studentId}` },
          () => { void loadNotes(studentId); }
        )
        .subscribe((status: string) => {
          if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            console.error("[wali/notes] realtime guardian_notes subscription status:", status);
          }
        });
    })().catch((err) => {
      console.error("[wali/notes] gagal subscribe realtime guardian_notes:", err);
    });
    return () => {
      cancelled = true;
      void (async () => {
        if (channel) {
          const supabase = (await import("@/lib/supabase/client")).createClient();
          await supabase.removeChannel(channel);
        }
      })();
    };
  }, [studentId, loadNotes]);

  async function sendNote(e: React.FormEvent) {
    e.preventDefault();
    if (!studentId || !message.trim() || sending) return;
    setSending(true);
    try {
      const res = await fetch("/api/wali/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_id: studentId,
          note_type: noteType,
          message: message.trim(),
          session_date: toISODateLocal(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || "Gagal mengirim catatan");
      }

      const saved = data.note as GuardianNote | undefined;
      setMessage("");
      if (saved && saved.student_id === studentId) {
        setNotes((prev) => [saved, ...prev.filter((n) => n.id !== saved.id)]);
      } else {
        // Fallback: refresh from server source of truth
        await loadNotes(studentId);
      }
      toast.success("Catatan izin/sakit berhasil dikirim ke pihak sekolah");
    } catch (err) {
      console.error("[wali/notes] gagal mengirim catatan guardian_notes:", err);
      toast.error(err instanceof Error ? err.message : "Gagal mengirim catatan");
    } finally {
      setSending(false);
    }
  }

  const selected = kids.find((k) => k.id === studentId);
  const studentRecent = recent.filter((r) => r.student_id === studentId).slice(0, 10);
  const pct = recap ? Math.round((recap.totals.hadir / Math.max(recap.totals.total, 1)) * 1000) / 10 : 0;

  return (
    <AppShell role={role} title="Dashboard Wali Murid" subtitle={`Halo, ${userName?.trim() || userEmail?.trim() || "Wali Murid"} · Pantau kehadiran anak`} activePath="/wali" userName={userName} userEmail={userEmail}>
      <div className="space-y-5">
        <div className="relative overflow-hidden rounded-2xl border border-white/[0.10] border-t-white/[0.15] bg-gradient-to-br from-indigo-500/20 via-[#0B1020]/70 to-[#0B1020]/70 p-5 backdrop-blur-xl shadow-[0_10px_40px_-16px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(255,255,255,0.06)] sm:p-6">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_70%_at_10%_0%,rgba(99,102,241,0.20),transparent_55%),radial-gradient(ellipse_40%_50%_at_90%_100%,rgba(6,182,212,0.10),transparent_60%)]" />
          <div className="relative flex flex-wrap items-end justify-between gap-6">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 text-[11px] font-medium text-slate-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Portal wali murid
              </span>
              <h2 className="mt-4 text-2xl font-semibold tracking-tight text-foreground sm:text-[28px]">Halo, {userName?.trim() || userEmail?.trim() || "Wali Murid"}</h2>
              <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-muted-foreground">
                Pantau kehadiran anak dan kirim keterangan izin atau sakit langsung ke sekolah.
              </p>
              {selected && (
                <div className="mt-4 inline-flex items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-[12px] text-slate-200">
                  <GraduationCap className="h-4 w-4 text-blue-400" />
                  <span className="font-medium text-foreground">{selected.full_name}</span>
                  <span className="text-slate-600">·</span>
                  <span className="tabular-nums text-muted-foreground">Kelas {selected.classes?.name ?? "-"}</span>
                </div>
              )}
            </div>

            {kids.length > 0 && (
              <div className="w-full sm:w-auto sm:min-w-[260px]">
                <Label htmlFor="student-select" className="mb-1.5 block">Pilih anak</Label>
                <select
                  id="student-select"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  className="field-select h-10"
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
            <section className="grid grid-cols-2 gap-4 xl:grid-cols-4">
              <StatCard label="Tingkat kehadiran" value={`${pct}%`} icon={Percent} tone="primary" hint="Bulan ini" />
              <StatCard label="Hadir" value={recap?.totals.hadir ?? 0} icon={CheckCircle2} tone="hadir" hint="Hari tercatat" />
              <StatCard label="Izin / sakit" value={(recap?.totals.izin ?? 0) + (recap?.totals.sakit ?? 0)} icon={CalendarCheck2} tone="izin" hint="Total keterangan" />
              <StatCard label="Alpa / belum ada" value={(recap?.totals.alpa ?? 0) + (recap?.totals.perlu_verifikasi ?? 0)} icon={AlertTriangle} tone="alpa" hint="Perlu perhatian" />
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
                            ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                            : "border-white/[0.08] bg-transparent text-slate-400 hover:bg-white/[0.03] hover:text-slate-200"
                          : value === "SAKIT"
                            ? active
                              ? "border-rose-500/30 bg-rose-500/10 text-rose-300"
                              : "border-white/[0.08] bg-transparent text-slate-400 hover:bg-white/[0.03] hover:text-slate-200"
                            : active
                              ? "border-cyan-400/30 bg-cyan-500/10 text-cyan-300"
                              : "border-white/[0.08] bg-transparent text-slate-400 hover:bg-white/[0.03] hover:text-slate-200";
                        return (
                          <button
                            key={value}
                            type="button"
                            onClick={() => setNoteType(value)}
                            aria-pressed={active}
                            className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2.5 text-[12px] font-medium transition-colors ${tone}`}
                          >
                            <Icon className="h-3.5 w-3.5" /> {label}
                          </button>
                        );
                      })}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="guardian-note">Keterangan</Label>
                      <Input id="guardian-note" placeholder="Tuliskan alasan / keterangan..." value={message} onChange={(e) => setMessage(e.target.value)} required maxLength={500} />
                      <p className="text-[11px] text-muted-foreground">Maks. 500 karakter. Catatan dikirim untuk tanggal {toISODateLocal()}.</p>
                    </div>
                    <Button type="submit" disabled={sending || !message.trim() || !studentId}>
                      {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                      {sending ? "Mengirim..." : "Kirim Catatan"}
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
                  <div className="mb-4 flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#0A0E14] px-4 py-4">
                    <div>
                      <p className="text-[12px] font-medium text-muted-foreground">Tingkat kehadiran</p>
                      <p className="mt-1 text-3xl font-semibold tracking-tight text-foreground tabular-nums">{pct}%</p>
                    </div>
                    <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 text-[11px] font-medium text-secondary-foreground tabular-nums">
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
                      <div key={String(label)} className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-1 py-2.5">
                        <p className={`text-lg font-semibold tabular-nums ${tone}`}>{value}</p>
                        <p className="mt-0.5 text-[10px] font-medium text-muted-foreground">{label}</p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <CardTitle className="flex items-center gap-2"><Clock3 className="h-4 w-4 text-primary" /> Riwayat Catatan Izin / Sakit</CardTitle>
                    <CardDescription>Catatan yang sudah Anda kirim untuk {selected?.full_name ?? "anak terpilih"}</CardDescription>
                  </div>
                  <Button type="button" variant="outline" size="sm" onClick={() => void loadNotes(studentId)} disabled={loadingNotes || !studentId}>
                    {loadingNotes ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                    Muat Ulang
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {loadingNotes && notes.length === 0 ? (
                  <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" /> Memuat riwayat catatan...
                  </div>
                ) : notes.length === 0 ? (
                  <EmptyState title="Belum ada catatan terkirim" description="Catatan izin/sakit/info yang Anda kirim akan muncul di sini beserta status verifikasinya." />
                ) : (
                  <div className="space-y-2.5">
                    {notes.map((n) => (
                      <div key={n.id} className="rounded-lg border border-border bg-card p-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${noteTypeClass(n.note_type)}`}>
                              {noteTypeLabel(n.note_type)}
                            </span>
                            <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${noteStatusClass(n.status)}`}>
                              {noteStatusLabel(n.status)}
                            </span>
                          </div>
                          <span className="text-[11px] text-muted-foreground">{formatDateTimeID(n.created_at)}</span>
                        </div>
                        <p className="mt-2 text-sm text-foreground whitespace-pre-wrap break-words">{n.message}</p>
                        <p className="mt-1.5 text-[11px] text-muted-foreground">Tanggal pengajuan: {n.session_date}</p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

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
                <CardTitle className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-primary" /> Riwayat Presensi Terbaru</CardTitle>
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
