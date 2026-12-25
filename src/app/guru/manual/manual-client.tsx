"use client";

import * as React from "react";
import { toast } from "sonner";
import { ClipboardList, Save, Loader2, Search, AlertTriangle } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatCard } from "@/components/stat-card";
import { EmptyState } from "@/components/ui-state";
import { StatusBadge } from "@/components/status-badge";
import { captureCurrentPositionWithMeta } from "@/lib/use-gps";
import type { AttendanceStatus, LearningMode, Role, Student, ClassRow, SchoolSettings } from "@/lib/types";

const STATUS_OPTIONS: { key: AttendanceStatus; label: string; cls: string; active: string }[] = [
  { key: "HADIR", label: "H", cls: "border-border bg-card text-secondary-foreground hover:bg-status-hadir-soft hover:text-status-hadir-text", active: "border-status-hadir-text bg-status-hadir-text text-white" },
  { key: "SAKIT", label: "S", cls: "border-border bg-card text-secondary-foreground hover:bg-status-sakit-soft hover:text-status-sakit-text", active: "border-status-sakit-text bg-status-sakit-text text-white" },
  { key: "IZIN", label: "I", cls: "border-border bg-card text-secondary-foreground hover:bg-status-izin-soft hover:text-status-izin-text", active: "border-status-izin-text bg-status-sakit-text text-white" },
  { key: "ALPA", label: "A", cls: "border-border bg-card text-secondary-foreground hover:bg-status-alpa-soft hover:text-status-alpa-text", active: "border-status-alpa-text bg-status-alpa-text text-white" },
];

type Row = Student & { attendance?: AttendanceStatus; notes?: string };

export function GuruManualClient({
  role,
  userName,
  userEmail,
  classes,
  students,
  initialClassId,
  initialStatuses,
  learningMode,
  settings,
}: {
  role: Role;
  userName: string;
  userEmail?: string;
  classes: ClassRow[];
  students: Student[];
  initialClassId: string | null;
  initialStatuses: Record<string, AttendanceStatus>;
  learningMode: LearningMode;
  settings: SchoolSettings;
}) {
  const [classId, setClassId] = React.useState(initialClassId ?? classes[0]?.id ?? "");
  const [rows, setRows] = React.useState<Row[]>(() =>
    students
      .filter((s) => s.class_id === (initialClassId ?? classes[0]?.id))
      .map((s) => ({ ...s, attendance: initialStatuses[s.id] }))
  );
  const [search, setSearch] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    if (!classId) return;
    fetch(`/api/attendance/calendar?class_id=${classId}&month=${new Date().toISOString().slice(0, 7)}`)
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        const today = new Date().toISOString().slice(0, 10);
        const map: Record<string, AttendanceStatus> = {};
        for (const a of data.attendances ?? []) {
          if (a.session_date.slice(0, 10) === today && a.student_id) {
            map[a.student_id] = a.status as AttendanceStatus;
          }
        }
        setRows((prev) => prev.map((r) => ({ ...r, attendance: map[r.id] })));
      })
      .catch(() => {});
    return () => { active = false; };
  }, [classId]);

  function changeClass(next: string) {
    setClassId(next);
    setRows(students.filter((s) => s.class_id === next).map((s) => ({ ...s })));
  }

  function toggle(studentId: string, status: AttendanceStatus) {
    setRows((prev) =>
      prev.map((r) => (r.id === studentId ? { ...r, attendance: r.attendance === status ? undefined : status } : r))
    );
  }

  function setNote(studentId: string, notes: string) {
    setRows((prev) => prev.map((r) => (r.id === studentId ? { ...r, notes } : r)));
  }

  async function save() {
    if (!classId) return;
    const items = rows
      .filter((r) => r.attendance)
      .map((r) => ({ student_id: r.id, status: r.attendance!, notes: r.notes || null }));
    if (items.length === 0) {
      toast.warning("Pilih minimal satu status siswa terlebih dahulu.");
      return;
    }
    setSaving(true);
    try {
      // Silent/on-demand location capture (no GPS UI card on /guru/manual).
      // Tiered retry happens inside helper; no polling on page load.
      const locMeta = await captureCurrentPositionWithMeta();
      const loc = locMeta.location;
      const isTimeout = locMeta.errorCode === 3;
      // If dev fallback provided coords after timeout, keep coords for Haversine audit but mark timeout hint.
      const hint = !loc ? (locMeta.errorCode === 3 ? "GPS_TIMEOUT" : "GPS_UNAVAILABLE") : (isTimeout ? "GPS_TIMEOUT" : null);

      const res = await fetch("/api/attendance/manual", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          class_id: classId,
          items,
          learning_mode: learningMode,
          latitude: loc?.latitude ?? null,
          longitude: loc?.longitude ?? null,
          accuracy_meters: loc?.accuracyMeters ?? null,
          location_status_hint: hint,
          gps_error_code: locMeta.errorCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Gagal menyimpan");
      if (data.needs_admin_verification) {
        toast.warning(data.message ?? "Presensi manual tersimpan, perlu verifikasi admin (di luar radius / GPS bermasalah).");
      } else {
        toast.success(data.message ?? "Presensi tersimpan");
      }


    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan");
    } finally {
      setSaving(false);
    }
  }

  const filtered = rows.filter((r) =>
    r.full_name.toLowerCase().includes(search.toLowerCase()) ||
    (r.nisn ?? "").includes(search) ||
    r.barcode_code.toLowerCase().includes(search.toLowerCase())
  );

  const counts = rows.reduce((acc, r) => {
    if (r.attendance) acc[r.attendance] = (acc[r.attendance] ?? 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  return (
    <AppShell role={role} title="Input Presensi Manual" subtitle={`${userName} · Toggle cepat H / S / I / A`} activePath="/guru/manual" userName={userName} userEmail={userEmail}>
      <div className="space-y-4">
        {learningMode === "ONLINE_ATAU_LIBUR" && (
          <div className="flex items-start gap-2 rounded-xl border border-status-nodata-border bg-status-nodata-soft p-4 text-sm text-secondary-foreground">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-status-nodata-text" />
            <span>Mode <b>ONLINE / LIBUR</b> aktif. Input manual tetap tersedia, dan lokasi (jika tersedia) tetap dikirim untuk audit admin.</span>
          </div>
        )}

        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <Card>
              <CardContent className="flex flex-wrap items-end gap-3 pt-5">
                <div className="min-w-[180px] flex-1">
                  <Label className="mb-1.5 block" htmlFor="manual-class">Kelas</Label>
                  <select
                    id="manual-class"
                    value={classId}
                    onChange={(e) => changeClass(e.target.value)}
                    className="field-select"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>Kelas {c.name}</option>
                    ))}
                  </select>
                </div>
                <div className="min-w-[200px] flex-1">
                  <Label className="mb-1.5 block" htmlFor="manual-search">Cari siswa</Label>
                  <div className="relative">
                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input id="manual-search" className="pl-9" placeholder="Nama / NISN / barcode" value={search} onChange={(e) => setSearch(e.target.value)} />
                  </div>
                </div>
                <Button onClick={save} disabled={saving || !classId}>
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Simpan Presensi
                </Button>
              </CardContent>
            </Card>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatCard label="Hadir (H)" value={counts.HADIR ?? 0} tone="hadir" />
              <StatCard label="Sakit (S)" value={counts.SAKIT ?? 0} tone="izin" />
              <StatCard label="Izin (I)" value={counts.IZIN ?? 0} tone="izin" />
              <StatCard label="Alpa (A)" value={counts.ALPA ?? 0} tone="alpa" />
            </div>
          </div>

          <div className="space-y-4">
            <Card>
              <CardContent className="p-4">
                <p className="text-[13px] font-semibold text-foreground">Aturan Validasi Lokasi (Otomatis)</p>
                <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-muted-foreground">
                  <li>• Lokasi divalidasi otomatis saat simpan (radius sekolah {settings.radius_meters} m, sama dengan Scan).</li>
                  <li>• Tatap muka + dalam radius: <span className="font-semibold text-status-hadir-text">HADIR valid</span>.</li>
                  <li>• Tatap muka + luar radius/GPS gagal: <span className="font-semibold text-status-nodata-text">Belum Ada Data</span> (perlu verifikasi admin).</li>
                  <li>• Online/libur: manual diizinkan, lokasi tetap diaudit bila tersedia.</li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><ClipboardList className="h-4 w-4 text-primary" /> Daftar Siswa · {classes.find((c) => c.id === classId)?.name ?? "-"}</CardTitle>
            <CardDescription>Satu ketuk untuk H / S / I / A · klik lagi untuk membatalkan</CardDescription>
          </CardHeader>
          <CardContent>
            {filtered.length === 0 ? (
              <EmptyState title="Tidak ada siswa di kelas ini" description="Pilih kelas lain atau ubah kata kunci pencarian." />
            ) : (
              <div className="divide-y divide-border">
                {filtered.map((r) => (
                  <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-[180px] flex-1">
                      <p className="truncate text-[13px] font-medium text-foreground">{r.full_name}</p>
                      <p className="text-xs text-muted-foreground">NISN: {r.nisn ?? "-"} · {r.barcode_code}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {STATUS_OPTIONS.map((o) => (
                        <button
                          key={o.key}
                          type="button"
                          onClick={() => toggle(r.id, o.key)}
                          title={o.key}
                          aria-label={`${r.full_name}: ${o.key}`}
                          aria-pressed={r.attendance === o.key}
                          className={`h-8 w-8 rounded-lg border text-xs font-semibold transition-colors ${r.attendance === o.key ? o.active : o.cls}`}
                        >
                          {o.label}
                        </button>
                      ))}
                      {r.attendance && <StatusBadge status={r.attendance} />}
                    </div>
                    <Input
                      className="h-8 w-full text-xs sm:w-48"
                      placeholder="Catatan (opsional)"
                      value={r.notes ?? ""}
                      onChange={(e) => setNote(r.id, e.target.value)}
                    />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
