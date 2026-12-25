"use client";

import * as React from "react";
import { QRCodeSVG } from "qrcode.react";
import { toast } from "sonner";
import {
  Settings,
  ShieldCheck,
  Users,
  QrCode,
  Save,
  Printer,
  Plus,
  Loader2,
  MapPin,
  BookOpen,
  Eye,
  EyeOff,
  Copy,
  KeyRound,
  RefreshCw,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { EmptyState, LoadingState } from "@/components/ui-state";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/status-badge";
import { toISODateLocal } from "@/lib/utils";
import type { Attendance, ClassRow, LearningMode, Profile, SchoolSettings, Student } from "@/lib/types";
import type { PendingWali } from "./page";

type Props = {
  role: Profile["role"];
  userName: string;
  userEmail?: string;
  settings: SchoolSettings;
  classes: ClassRow[];
  students: Student[];
  profiles: Profile[];
  pending: Attendance[];
  pendingWali: PendingWali[];
  sessions: { id: string; session_date: string; class_id: string | null; learning_mode: LearningMode }[];
};

const TABS = [
  { key: "umum", label: "Koordinat & Mode", icon: Settings },
  { key: "verifikasi", label: "Verifikasi", icon: ShieldCheck },
  { key: "master", label: "Master Data", icon: Users },
  { key: "akun", label: "Manajemen Akun", icon: ShieldCheck },
  { key: "kartu", label: "Kartu QR Siswa", icon: QrCode },
] as const;

export function AdminSettingsClient(props: Props) {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab");
  const [tab, setTab] = React.useState<(typeof TABS)[number]["key"]>(
    TABS.some((t) => t.key === initialTab) ? (initialTab as (typeof TABS)[number]["key"]) : "umum"
  );
  React.useEffect(() => {
    const next = searchParams.get("tab");
    if (next && TABS.some((t) => t.key === next)) {
      queueMicrotask(() => setTab(next as (typeof TABS)[number]["key"]));
    }
  }, [searchParams]);
  const [form, setForm] = React.useState({
    school_name: props.settings.school_name,
    school_address: props.settings.school_address,
    latitude: String(props.settings.latitude),
    longitude: String(props.settings.longitude),
    radius_meters: String(props.settings.radius_meters),
    default_learning_mode: props.settings.default_learning_mode,
  });
  const [saving, setSaving] = React.useState(false);
  const [pendingList, setPendingList] = React.useState(props.pending);
  const [pendingWaliList, setPendingWaliList] = React.useState<PendingWali[]>(props.pendingWali);
  const [studentList, setStudentList] = React.useState(props.students);
  const [cardClass, setCardClass] = React.useState(props.classes[0]?.id ?? "");
  // Defer to mount to avoid SSR/client timezone/date mismatch.
  const [modeDate, setModeDate] = React.useState("");
  const [newStudent, setNewStudent] = React.useState({ full_name: "", nisn: "", nis: "", gender: "L", class_id: props.classes[0]?.id ?? "", barcode_code: "" });
  const [newTeacher, setNewTeacher] = React.useState({ full_name: "", email: "", password: "", class_id: "", nip_nik: "" });
  const [selectedTeacherClassIds, setSelectedTeacherClassIds] = React.useState<string[]>([]);
  const [creatingTeacher, setCreatingTeacher] = React.useState(false);
  const [profilesList, setProfilesList] = React.useState(props.profiles);

  type AccountRow = {
    id: string; full_name: string; email: string | null; role: "guru" | "wali_murid"; is_active: boolean;
    classes: string[]; students: string[]; has_password_record: boolean; password_updated_at: string | null; password_hint: string | null;
  };
  const [accounts, setAccounts] = React.useState<AccountRow[]>([]);
  const [accountsLoading, setAccountsLoading] = React.useState(false);
  const [revealed, setRevealed] = React.useState<Record<string, string>>({});
  const [busyAccountId, setBusyAccountId] = React.useState<string | null>(null);
  const [resetDraft, setResetDraft] = React.useState<Record<string, string>>({});

  React.useEffect(() => {
    queueMicrotask(() => setModeDate((prev) => prev || toISODateLocal()));
  }, []);

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          latitude: Number(form.latitude),
          longitude: Number(form.longitude),
          radius_meters: Number(form.radius_meters),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Gagal menyimpan");
      toast.success(data.message ?? "Pengaturan tersimpan");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan");
    } finally {
      setSaving(false);
    }
  }

  async function setMode(classId: string | null, mode: LearningMode, date: string) {
    const res = await fetch("/api/admin/manage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "set_learning_mode", class_id: classId, session_date: date, learning_mode: mode }),
    });
    const data = await res.json();
    if (!res.ok) toast.error(data.error ?? "Gagal mengubah mode");
    else toast.success(data.message ?? "Mode diperbarui");
  }

  async function verify(id: string, status: "HADIR" | "ALPA" | "IZIN" | "SAKIT") {
    const res = await fetch("/api/admin/manage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "verify_attendance", attendance_id: id, status }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Gagal verifikasi");
      return;
    }
    setPendingList((prev) => prev.filter((p) => p.id !== id));
    toast.success(`Presensi diverifikasi sebagai ${status}`);
  }

  async function addStudent(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/manage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "add_student", ...newStudent }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Gagal menambah siswa");
      return;
    }
    setStudentList((prev) => [...prev, data.data as Student].sort((a, b) => a.full_name.localeCompare(b.full_name)));
    setNewStudent({ full_name: "", nisn: "", nis: "", gender: "L", class_id: newStudent.class_id, barcode_code: "" });
    toast.success("Siswa ditambahkan");
  }

  async function createTeacher(e: React.FormEvent) {
    e.preventDefault();
    setCreatingTeacher(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create_teacher", ...newTeacher, class_ids: selectedTeacherClassIds.filter(Boolean) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Gagal membuat akun guru");
      const created = data.data as { id: string; full_name: string; email: string; class_id: string | null };
      setProfilesList((prev) => [...prev, {
        id: created.id,
        full_name: created.full_name,
        role: "guru",
        nip_nik: newTeacher.nip_nik || null,
        phone: null,
        is_active: true,
      } as Profile].sort((a,b)=>a.full_name.localeCompare(b.full_name)));
      if (created.class_id) {
        // reflect homeroom assignment locally (lightweight)
        // full refresh not required; server remains source of truth
      }
      setNewTeacher({ full_name: "", email: "", password: "", class_id: "", nip_nik: "" });
      setSelectedTeacherClassIds([]);
      toast.success(data.message ?? "Akun guru dibuat");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal membuat akun guru");
    } finally {
      setCreatingTeacher(false);
    }
  }

  async function setGuardianStatus(profileId: string, action: "approve" | "reject") {
    const confirmMsg = action === "reject"
      ? "Tolak akun wali murid ini? Akun akan tetap nonaktif (ditolak). "
      : "Setujui akun wali murid ini?";
    if (action === "reject" && !window.confirm(confirmMsg)) return;
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "set_profile_active", profile_id: profileId, is_active: action === "approve" }),
    });
    const data = await res.json();
    if (!res.ok) { toast.error(data.error ?? "Gagal memperbarui status akun wali murid"); return; }
    const isActive = action === "approve";
    setProfilesList((prev) => prev.map((p) => p.id === profileId ? { ...p, is_active: isActive } : p));
    setAccounts((prev) => prev.map((a) => a.id === profileId ? { ...a, is_active: isActive } : a));
    toast.success(action === "approve" ? "Akun wali murid disetujui dan diaktifkan." : "Akun wali murid ditolak (tetap nonaktif). ");
  }

  async function toggleProfileActive(profileId: string, isActive: boolean) {
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "set_profile_active", profile_id: profileId, is_active: isActive }),
    });
    const data = await res.json();
    if (!res.ok) { toast.error(data.error ?? "Gagal memperbarui status akun"); return; }
    setProfilesList((prev) => prev.map((p) => p.id === profileId ? { ...p, is_active: isActive } : p));
    setAccounts((prev) => prev.map((a) => a.id === profileId ? { ...a, is_active: isActive } : a));
    toast.success(data.message ?? "Status akun diperbarui");
  }

  const loadAccounts = React.useCallback(async () => {
    setAccountsLoading(true);
    try {
      const res = await fetch("/api/admin/accounts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "list" }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Gagal memuat akun");
      setAccounts((data.accounts ?? []) as AccountRow[]);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal memuat akun");
    } finally {
      setAccountsLoading(false);
    }
  }, []);

  React.useEffect(() => { if (tab === "akun") queueMicrotask(() => void loadAccounts()); }, [tab, loadAccounts]);

  const refreshPendingWali = React.useCallback(async () => {
    try {
      const res = await fetch("/api/admin/pending-wali", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && Array.isArray(data.pendingWali)) setPendingWaliList(data.pendingWali as PendingWali[]);
    } catch {
      // ignore (polling/realtime best-effort)
    }
  }, []);

  React.useEffect(() => {
    queueMicrotask(() => void refreshPendingWali());
    const t = window.setInterval(() => { void refreshPendingWali(); }, 20000);
    return () => window.clearInterval(t);
  }, [refreshPendingWali]);

  React.useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel("admin-pending-wali")
      .on("postgres_changes", { event: "*", schema: "public", table: "profiles", filter: "role=eq.wali_murid" }, () => {
        void refreshPendingWali();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "student_guardians" }, () => {
        void refreshPendingWali();
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [refreshPendingWali]);

  async function revealPassword(userId: string) {
    if (revealed[userId]) { setRevealed((p) => { const n = { ...p }; delete n[userId]; return n; }); return; }
    setBusyAccountId(userId);
    try {
      const res = await fetch("/api/admin/accounts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "reveal", user_id: userId }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Gagal mengambil password");
      setRevealed((p) => ({ ...p, [userId]: String(data.password ?? "") }));
    } catch (e) { toast.error(e instanceof Error ? e.message : "Gagal mengambil password"); }
    finally { setBusyAccountId(null); }
  }

  async function copyPassword(userId: string) {
    const value = revealed[userId];
    if (!value) { toast.error("Klik tampilkan password dulu, lalu salin."); return; }
    await navigator.clipboard.writeText(value);
    toast.success("Password disalin");
  }

  async function resetPassword(userId: string) {
    const newPassword = resetDraft[userId] ?? "";
    if (newPassword.length < 6) { toast.error("Password baru minimal 6 karakter."); return; }
    setBusyAccountId(userId);
    try {
      const res = await fetch("/api/admin/accounts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "reset_password", user_id: userId, new_password: newPassword }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Gagal reset password");
      setRevealed((p) => ({ ...p, [userId]: newPassword }));
      setResetDraft((p) => ({ ...p, [userId]: "" }));
      setAccounts((prev) => prev.map((a) => a.id === userId ? { ...a, has_password_record: true, password_updated_at: new Date().toISOString(), password_hint: "direset admin" } : a));
      toast.success(data.message ?? "Password direset");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Gagal reset password"); }
    finally { setBusyAccountId(null); }
  }

  const cardStudents = studentList.filter((s) => s.class_id === cardClass);

  return (
    <AppShell role={props.role} title="Pengaturan & Master Data" subtitle={`${props.settings.school_name} · ${props.userName}`} activePath="/admin/pengaturan" userName={props.userName} userEmail={props.userEmail}>
      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-[13px] font-medium transition-colors ${
                tab === t.key
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-secondary-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
              {t.key === "verifikasi" && (pendingList.length + pendingWaliList.length) > 0 && (
                <span className="rounded-full bg-status-alpa px-1.5 text-[10px] font-semibold leading-4 text-white">{pendingList.length + pendingWaliList.length}</span>
              )}
            </button>
          );
        })}
      </div>

      {tab === "umum" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><MapPin className="h-4 w-4 text-primary" /> Koordinat & Radius Haversine</CardTitle>
              <CardDescription>Jarak dihitung ulang di server setiap presensi</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={saveSettings} className="space-y-3">
                <div className="space-y-1.5">
                  <Label>Nama Sekolah</Label>
                  <Input value={form.school_name} onChange={(e) => setForm({ ...form, school_name: e.target.value })} required />
                </div>
                <div className="space-y-1.5">
                  <Label>Alamat</Label>
                  <Input value={form.school_address} onChange={(e) => setForm({ ...form, school_address: e.target.value })} required />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Latitude</Label>
                    <Input type="number" step="any" value={form.latitude} onChange={(e) => setForm({ ...form, latitude: e.target.value })} required />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Longitude</Label>
                    <Input type="number" step="any" value={form.longitude} onChange={(e) => setForm({ ...form, longitude: e.target.value })} required />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Radius (meter)</Label>
                  <Input type="number" min={1} value={form.radius_meters} onChange={(e) => setForm({ ...form, radius_meters: e.target.value })} required />
                </div>
                <div className="space-y-1.5">
                  <Label>Mode Pembelajaran Default</Label>
                  <select
                    value={form.default_learning_mode}
                    onChange={(e) => setForm({ ...form, default_learning_mode: e.target.value as LearningMode })}
                    className="field-select"
                  >
                    <option value="TATAP_MUKA">TATAP_MUKA</option>
                    <option value="ONLINE_ATAU_LIBUR">ONLINE_ATAU_LIBUR</option>
                  </select>
                </div>
                <Button type="submit" disabled={saving}>
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Simpan Pengaturan
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><BookOpen className="h-4 w-4 text-primary" /> Mode Pembelajaran Harian per Kelas</CardTitle>
              <CardDescription>Ubah cepat TATAP_MUKA / ONLINE_ATAU_LIBUR</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Tanggal</span>
                <Input type="date" value={modeDate} onChange={(e) => setModeDate(e.target.value)} className="h-8 w-[160px] text-xs" />
              </div>
              <div className="divide-y divide-border rounded-lg border border-border">
                {props.classes.map((c) => {
                  const sess = props.sessions.find(
                    (s) => s.class_id === c.id && s.session_date === modeDate
                  );
                  const mode = sess?.learning_mode ?? props.settings.default_learning_mode;
                  return (
                    <div key={c.id} className="flex items-center justify-between gap-2 p-3">
                      <span className="text-sm font-medium">Kelas {c.name}</span>
                      <div className="flex gap-1.5">
                        <Button
                          size="sm"
                          variant={mode === "TATAP_MUKA" ? "emerald" : "outline"}
                          onClick={() => setMode(c.id, "TATAP_MUKA", modeDate)}
                        >
                          Tatap Muka
                        </Button>
                        <Button
                          size="sm"
                          variant={mode === "ONLINE_ATAU_LIBUR" ? "default" : "outline"}
                          onClick={() => setMode(c.id, "ONLINE_ATAU_LIBUR", modeDate)}
                        >
                          Online / Libur
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "verifikasi" && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-primary" /> Verifikasi Akun Wali Murid</CardTitle>
              <CardDescription>Setujui untuk mengaktifkan akun wali murid yang mendaftar, atau Tolak jika data tidak sesuai.</CardDescription>
            </CardHeader>
            <CardContent>
              {pendingWaliList.length === 0 ? (
                <EmptyState title="Tidak ada akun wali murid pending" description="Pendaftaran wali murid baru akan muncul di sini untuk diverifikasi." />
              ) : (
                <div className="divide-y divide-border">
                  {pendingWaliList.map((p) => (
                    <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold">{p.full_name}</p>
                        <p className="text-xs text-muted-foreground">{p.email ?? "-"}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          Anak: {p.students.length > 0 ? p.students.map((s: { full_name: string; class_name: string | null }) => `${s.full_name}${s.class_name ? ` (${s.class_name})` : ""}`).join(", ") : <span className="text-status-sakit-text">Belum terhubung ke siswa</span>}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">Pending</Badge>
                        <Button size="sm" variant="emerald" onClick={() => void setGuardianStatus(p.id, "approve")}>Setujui</Button>
                        <Button size="sm" variant="destructive" onClick={() => void setGuardianStatus(p.id, "reject")}>Tolak</Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-primary" /> Presensi PERLU_VERIFIKASI</CardTitle>
              <CardDescription>Catatan presensi di luar radius sekolah menunggu verifikasi admin.</CardDescription>
            </CardHeader>
            <CardContent>
              {pendingList.length === 0 ? (
                <EmptyState title="Tidak ada presensi yang perlu diverifikasi" description="Catatan di luar radius sekolah akan muncul di sini." />
              ) : (
                <div className="divide-y divide-border">
                  {pendingList.map((a) => (
                    <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div>
                        <p className="text-sm font-semibold">
                          {a.target_type === "GURU" ? "Guru" : a.students?.full_name ?? "Siswa"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {a.session_date} · {a.method.replace("_", " ")} ·{" "}
                          {a.distance_meters !== null ? `${Math.round(a.distance_meters)} m dari sekolah` : "jarak tidak tersedia"}
                          {a.location_status ? ` · ${a.location_status}` : ""}
                          {a.is_within_radius === false ? " · Di luar radius" : ""}
                          {a.notes ? ` · ${a.notes}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={a.status} />
                        <Button size="sm" variant="emerald" onClick={() => verify(a.id, "HADIR")}>Setujui HADIR</Button>
                        <Button size="sm" variant="outline" onClick={() => verify(a.id, "IZIN")}>IZIN</Button>
                        <Button size="sm" variant="destructive" onClick={() => verify(a.id, "ALPA")}>ALPA</Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "master" && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-primary" /> Verifikasi Akun Wali Murid</CardTitle>
              <CardDescription>Akun wali murid yang mendaftar mandiri berstatus menunggu verifikasi (nonaktif). Setujui untuk mengaktifkan akun, atau Tolak jika data tidak sesuai.</CardDescription>
            </CardHeader>
            <CardContent>
              {pendingWaliList.length === 0 ? (
                <EmptyState title="Tidak ada akun wali murid pending" description="Pendaftaran wali murid baru akan muncul di sini untuk diverifikasi." />
              ) : (
                <div className="divide-y divide-border">
                  {pendingWaliList.map((p) => (
                    <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold">{p.full_name}</p>
                        <p className="text-xs text-muted-foreground">{p.email ?? "-"}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          Anak: {p.students.length > 0 ? p.students.map((s: { full_name: string; class_name: string | null }) => `${s.full_name}${s.class_name ? ` (${s.class_name})` : ""}`).join(", ") : <span className="text-status-sakit-text">Belum terhubung ke siswa</span>}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">Pending</Badge>
                        <Button size="sm" variant="emerald" onClick={() => void setGuardianStatus(p.id, "approve")}>Setujui</Button>
                        <Button size="sm" variant="destructive" onClick={() => void setGuardianStatus(p.id, "reject")}>Tolak</Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Tambah Guru (Admin)</CardTitle>
                <CardDescription>Buat akun login guru (Supabase Auth) + profil role guru. Password awal wajib diganti oleh guru.</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={createTeacher} className="space-y-3">
                  <div className="space-y-1.5"><Label>Nama Lengkap</Label><Input required value={newTeacher.full_name} onChange={(e) => setNewTeacher({ ...newTeacher, full_name: e.target.value })} placeholder="Nama guru" /></div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5"><Label>Email</Label><Input required type="email" value={newTeacher.email} onChange={(e) => setNewTeacher({ ...newTeacher, email: e.target.value })} placeholder="guru@sekolah.id" /></div>
                    <div className="space-y-1.5"><Label>Password Awal</Label><Input required type="password" minLength={6} value={newTeacher.password} onChange={(e) => setNewTeacher({ ...newTeacher, password: e.target.value })} placeholder="Min. 6 karakter" /></div>
                  </div>
                  <div className="space-y-1.5"><Label>NIP/NIK (opsional)</Label><Input value={newTeacher.nip_nik} onChange={(e) => setNewTeacher({ ...newTeacher, nip_nik: e.target.value })} /></div>
                  <div className="space-y-1.5">
                    <Label>Wali Kelas (bisa lebih dari satu)</Label>
                    <div className="grid grid-cols-3 gap-2 rounded-lg border border-border p-3 sm:grid-cols-4">
                      {props.classes.map((c) => {
                        const checked = selectedTeacherClassIds.includes(c.id);
                        const taken = (c.class_teachers?.length ?? 0) > 0 || !!c.homeroom_teacher_id;
                        return (
                          <label key={c.id} className={`flex items-center gap-2 text-xs ${taken && !checked ? "opacity-50" : ""}`}>
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={taken && !checked}
                              onChange={(e) => {
                                setSelectedTeacherClassIds((prev) => e.target.checked ? [...prev, c.id] : prev.filter((id) => id !== c.id));
                              }}
                            />
                            <span>{c.name}{taken && !checked ? " (terisi)" : ""}</span>
                          </label>
                        );
                      })}
                    </div>
                    <p className="text-[11px] text-muted-foreground">Satu guru bisa memegang beberapa kelas (contoh 1A & 1B). Kelas yang sudah punya wali dinonaktifkan.</p>
                  </div>
                  <Button type="submit" disabled={creatingTeacher}>{creatingTeacher ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Buat Akun Guru</Button>
                  <p className="text-[11px] text-muted-foreground">Akun dibuat server-side (service role). Role dipaksa <code>guru</code>.</p>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Tambah Siswa</CardTitle>
                <CardDescription>Kode barcode unik untuk kartu QR siswa</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={addStudent} className="space-y-3">
                  <div className="space-y-1.5"><Label>Nama Lengkap</Label><Input required value={newStudent.full_name} onChange={(e) => setNewStudent({ ...newStudent, full_name: e.target.value })} /></div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5"><Label>NISN</Label><Input value={newStudent.nisn} onChange={(e) => setNewStudent({ ...newStudent, nisn: e.target.value })} /></div>
                    <div className="space-y-1.5"><Label>NIS</Label><Input value={newStudent.nis} onChange={(e) => setNewStudent({ ...newStudent, nis: e.target.value })} /></div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5"><Label>Kelas</Label>
                      <select value={newStudent.class_id} onChange={(e) => setNewStudent({ ...newStudent, class_id: e.target.value })} className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm">
                        {props.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1.5"><Label>Jenis Kelamin</Label>
                      <select value={newStudent.gender} onChange={(e) => setNewStudent({ ...newStudent, gender: e.target.value })} className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm">
                        <option value="L">Laki-laki</option><option value="P">Perempuan</option>
                      </select>
                    </div>
                  </div>
                  <div className="space-y-1.5"><Label>Kode Barcode / QR (unik)</Label><Input required placeholder="SDNP1-1A-0006" value={newStudent.barcode_code} onChange={(e) => setNewStudent({ ...newStudent, barcode_code: e.target.value })} className="font-mono" /></div>
                  <Button type="submit"><Plus className="h-4 w-4" /> Tambah Siswa</Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Daftar Guru</CardTitle>
                <CardDescription>Akun guru terbaru & status aktif.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {profilesList.filter((p) => p.role === "guru").map((g) => {
                  const classNames = props.classes
                    .filter((c) => (c.class_teachers ?? []).some((t) => t.teacher_id === g.id) || c.homeroom_teacher_id === g.id)
                    .map((c) => c.name)
                    .sort();
                  return (
                  <div key={g.id} className="flex items-center justify-between gap-2 rounded-lg bg-muted/50 px-3 py-2 text-[13px]">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{g.full_name}</p>
                      <p className="text-[11px] text-muted-foreground">{classNames.length > 0 ? `Wali Kelas ${classNames.join(", ")}` : "Guru"}{!g.is_active ? " · Nonaktif" : ""}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={g.is_active ? "secondary" : "outline"}>{g.is_active ? "Aktif" : "Nonaktif"}</Badge>
                      <Button size="sm" variant="outline" onClick={() => toggleProfileActive(g.id, !g.is_active)}>{g.is_active ? "Nonaktifkan" : "Aktifkan"}</Button>
                    </div>
                  </div>
                  );
                })}
                {profilesList.filter((p) => p.role === "guru").length === 0 && (
                  <EmptyState title="Belum ada profil guru" description="Gunakan form &quot;Tambah Guru&quot; di atas untuk membuat akun." />
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {tab === "akun" && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2"><KeyRound className="h-4 w-4 text-primary" /> Manajemen Akun Guru & Wali Murid</CardTitle>
                <CardDescription>Kredensial ditampilkan dari catatan terenkripsi server-side (AES-256-GCM). Akun lama tanpa catatan perlu Reset Password.</CardDescription>
              </div>
              <Button variant="outline" onClick={() => void loadAccounts()} disabled={accountsLoading}>
                {accountsLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Muat Ulang
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {accountsLoading && accounts.length === 0 ? (
              <LoadingState label="Memuat akun..." />
            ) : accounts.length === 0 ? (
              <EmptyState title="Belum ada akun guru/wali murid" description="Akun yang dibuat admin akan tampil di sini." />
            ) : (
              <div className="overflow-x-auto">
                <table className="data-table min-w-[980px]">
                  <thead>
                    <tr>
                      <th className="text-left">Nama</th>
                      <th className="text-left">Email/Username</th>
                      <th className="text-left">Role</th>
                      <th className="text-left">Kelas / Siswa Terkait</th>
                      <th className="text-left">Status</th>
                      <th className="text-left">Password</th>
                      <th className="text-left">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {accounts.map((a) => {
                      const shown = revealed[a.id];
                      const busy = busyAccountId === a.id;
                      return (
                        <tr key={a.id} className="align-top">
                          <td className="font-medium text-foreground">{a.full_name}</td>
                          <td className="font-mono text-xs">{a.email ?? <span className="text-muted-foreground">-</span>}</td>
                          <td className=""><Badge variant="secondary">{a.role}</Badge></td>
                          <td className="text-xs text-muted-foreground">
                            {a.role === "guru" ? (a.classes.length ? `Wali Kelas ${a.classes.join(", ")}` : "-") : (a.students.length ? a.students.join(", ") : "Belum terhubung ke siswa")}
                          </td>
                          <td className="">
                            <Badge variant={a.is_active ? "secondary" : "outline"}>{a.role === "wali_murid" ? (a.is_active ? "Terverifikasi/Aktif" : "Menunggu verifikasi") : (a.is_active ? "Aktif" : "Nonaktif")}</Badge>
                          </td>
                          <td className="">
                            {a.has_password_record ? (
                              <div className="flex items-center gap-2">
                                <code className="rounded bg-muted px-2 py-1 text-xs">{shown ?? "••••••••"}</code>
                                <Button size="sm" variant="outline" onClick={() => void revealPassword(a.id)} disabled={busy}>
                                  {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : shown ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                                  {shown ? "Sembunyikan" : "Tampilkan"}
                                </Button>
                                <Button size="sm" variant="outline" onClick={() => void copyPassword(a.id)} disabled={!shown}><Copy className="h-3.5 w-3.5" /> Salin</Button>
                              </div>
                            ) : (
                              <span className="text-xs text-status-sakit-text">Belum tercatat (pakai Reset Password)</span>
                            )}
                            {a.password_updated_at && <p className="mt-1 text-[10px] text-muted-foreground">Update: {new Date(a.password_updated_at).toLocaleString("id-ID")}</p>}
                          </td>
                          <td className="py-3">
                            <div className="flex min-w-[260px] items-center gap-2">
                              <Input
                                type="text"
                                placeholder="Password baru"
                                value={resetDraft[a.id] ?? ""}
                                onChange={(e) => setResetDraft((p) => ({ ...p, [a.id]: e.target.value }))}
                                className="h-9 text-xs"
                              />
                              <Button size="sm" onClick={() => void resetPassword(a.id)} disabled={busy}>
                                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />} Reset
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {tab === "kartu" && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2"><QrCode className="h-4 w-4 text-primary" /> Cetak Kartu Barcode / QR Siswa</CardTitle>
                <CardDescription>Pilih kelas lalu cetak kartu untuk dibagikan ke siswa</CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <select value={cardClass} onChange={(e) => setCardClass(e.target.value)} className="field-select w-auto min-w-[160px]">
                  {props.classes.map((c) => <option key={c.id} value={c.id}>Kelas {c.name}</option>)}
                </select>
                <Button onClick={() => window.print()}><Printer className="h-4 w-4" /> Cetak Kelas</Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-2">
              {cardStudents.map((s) => (
                <div key={s.id} className="relative overflow-hidden rounded-xl border border-border bg-card p-4 text-center text-foreground print:break-inside-avoid">
                  <div className="absolute inset-x-0 top-0 h-1 bg-primary" />
                  <p className="relative text-xs font-semibold uppercase tracking-wider text-primary">SDN Pasawahan 1</p>
                  <p className="text-[10px] text-muted-foreground">Kartu Presensi Siswa · Kelas {props.classes.find((c) => c.id === s.class_id)?.name}</p>
                  <div className="my-3 flex justify-center">
                    <QRCodeSVG value={s.barcode_code} size={128} level="M" />
                  </div>
                  <p className="text-sm font-semibold">{s.full_name}</p>
                  <p className="font-mono text-xs text-muted-foreground">NISN {s.nisn ?? "-"} · {s.barcode_code}</p>
                </div>
              ))}
              {cardStudents.length === 0 && (
                <EmptyState title="Belum ada siswa di kelas ini" className="col-span-full" />
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </AppShell>
  );
}
