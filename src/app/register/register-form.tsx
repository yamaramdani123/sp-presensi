"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";

type ClassOpt = { id: string; name: string };
type StudentOpt = { id: string; full_name: string; class_id: string };

export function RegisterForm() {
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [classId, setClassId] = React.useState("");
  const [studentId, setStudentId] = React.useState("");
  const [classes, setClasses] = React.useState<ClassOpt[]>([]);
  const [students, setStudents] = React.useState<StudentOpt[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [loadingOpts, setLoadingOpts] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);

  React.useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch("/api/auth/register/options", { cache: "no-store" });
        const contentType = res.headers.get("content-type") || "";
        const data = contentType.includes("application/json") ? await res.json() : null;
        if (!res.ok) {
          const msg = (data as { error?: string } | null)?.error || `Gagal memuat data siswa (${res.status}).`;
          throw new Error(msg);
        }
        if (!alive) return;
        setClasses((((data as { classes?: ClassOpt[] } | null)?.classes) ?? []));
        setStudents((((data as { students?: StudentOpt[] } | null)?.students) ?? []));
      } catch (e) {
        if (!alive) return;
        setError(e instanceof Error ? e.message : "Gagal memuat data siswa.");
      } finally {
        if (alive) setLoadingOpts(false);
      }
    })();
    return () => { alive = false; };
  }, []);

  const filteredStudents = classId ? students.filter((s) => s.class_id === classId) : students;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const name = fullName.trim();
    const mail = email.trim().toLowerCase();
    if (!name) { setError("Nama lengkap wajib diisi."); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) { setError("Email tidak valid."); return; }
    if (!studentId) { setError("Pilih kelas dan nama siswa (anak) yang terdaftar."); return; }
    if (password.length < 6) { setError("Password minimal 6 karakter."); return; }
    if (password !== confirm) { setError("Konfirmasi password tidak sama."); return; }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_name: name, email: mail, password, student_id: studentId }),
      });
      const contentType = res.headers.get("content-type") || "";
      const data = contentType.includes("application/json") ? await res.json().catch(() => ({})) : null;
      if (!res.ok) {
        const msg = (data as { error?: string } | null)?.error || `Gagal mendaftar (${res.status}).`;
        setError(msg);
        return;
      }
      setSuccess((data as { message?: string } | null)?.message ?? "Pendaftaran berhasil. Menunggu verifikasi admin.");
      setFullName(""); setEmail(""); setPassword(""); setConfirm(""); setClassId(""); setStudentId("");
    } catch {
      setError("Terjadi kesalahan. Periksa koneksi Anda.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="full_name">Nama Lengkap Wali</Label>
        <Input id="full_name" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Nama orang tua/wali" required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@email.com" required autoComplete="email" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label htmlFor="kelas">Kelas Anak</Label>
          <select id="kelas" value={classId} onChange={(e) => { setClassId(e.target.value); setStudentId(""); }} className="field-select" required disabled={loadingOpts}>
            <option value="">{loadingOpts ? "Memuat..." : "Pilih kelas"}</option>
            {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="siswa">Nama Anak (Siswa)</Label>
          <select id="siswa" value={studentId} onChange={(e) => setStudentId(e.target.value)} className="field-select" required disabled={loadingOpts || !classId}>
            <option value="">{!classId ? "Pilih kelas dulu" : "Pilih siswa"}</option>
            {filteredStudents.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
          </select>
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">Kata sandi</Label>
        <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Min. 6 karakter" required autoComplete="new-password" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="confirm">Konfirmasi kata sandi</Label>
        <Input id="confirm" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required autoComplete="new-password" />
      </div>

      <div className="rounded-lg border border-primary-border bg-primary-soft px-3.5 py-2.5 text-[11px] leading-relaxed text-primary-hover dark:text-accent-foreground">
        Pendaftaran ini khusus <strong>Wali Murid</strong>. Akun akan berstatus <strong>menunggu verifikasi admin</strong> sebelum dapat digunakan.
      </div>

      {error && (
        <p className="rounded-lg border border-status-alpa/30 bg-status-alpa-soft px-3 py-2 text-xs font-medium text-status-alpa-text">
          {error}
        </p>
      )}
      {success && (
        <p className="rounded-lg border border-status-hadir/30 bg-status-hadir-soft px-3 py-2 text-xs font-medium text-status-hadir-text">
          {success}
        </p>
      )}

      <Button type="submit" className="w-full" disabled={loading || loadingOpts}>
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {loading ? "Memproses..." : "Daftar sebagai Wali Murid"}
      </Button>
    </form>
  );
}
