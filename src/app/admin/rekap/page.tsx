export const dynamic = "force-dynamic";

import Link from "next/link";
import { ArrowUpRight, CalendarDays, Settings2, QrCode, Users, GraduationCap, School, ClipboardCheck } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { StatCard } from "@/components/stat-card";
import { RecapClient } from "@/components/recap-client";
import { requireProfile } from "@/lib/auth";
import { toISODateLocal } from "@/lib/utils";
import type { ClassRow } from "@/lib/types";

export default async function AdminRekapPage() {
  const { supabase, profile, user } = await requireProfile(["admin"]);
  const today = toISODateLocal();
  const [classesRes, studentsRes, teachersRes, todayRes] = await Promise.all([
    supabase.from("classes").select("*").order("name"),
    supabase.from("students").select("id", { count: "exact", head: true }).eq("is_active", true),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "guru").eq("is_active", true),
    supabase.from("attendances").select("id", { count: "exact", head: true }).eq("session_date", today),
  ]);
  const classes = (classesRes.data ?? []) as ClassRow[];

  return (
    <AppShell role={profile.role} title="Dashboard Admin" subtitle="Ringkasan sekolah dan rekap presensi seluruh kelas · SDN Pasawahan 1" activePath="/admin/rekap" userName={profile.full_name} userEmail={user.email ?? undefined}>
      <div className="space-y-6">
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Total Kelas" value={classes.filter((c) => c.is_active !== false).length} hint="Kelas aktif tahun berjalan" icon={School} tone="primary" />
          <StatCard label="Total Siswa" value={studentsRes.count ?? 0} hint="Siswa aktif terdaftar" icon={Users} />
          <StatCard label="Total Guru" value={teachersRes.count ?? 0} hint="Guru aktif" icon={GraduationCap} />
          <StatCard label="Presensi Hari Ini" value={todayRes.count ?? 0} hint={`Tanggal ${today}`} icon={ClipboardCheck} tone="hadir" />
        </section>

        <RecapClient classes={classes} title="Rekap Seluruh Kelas" />

        <section>
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Akses Cepat</p>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { label: "Pengaturan & Verifikasi", desc: "Kelola akun, lokasi, dan antrean wali", href: "/admin/pengaturan", icon: Settings2 },
              { label: "Kalender Seluruh Kelas", desc: "Pantau kehadiran per tanggal", href: "/admin/kalender", icon: CalendarDays },
              { label: "Cetak Kartu QR Siswa", desc: "Cetak kartu presensi per kelas", href: "/admin/pengaturan?tab=kartu", icon: QrCode },
            ].map(({ label, desc, href, icon: Icon }) => (
              <Link
                key={label}
                href={href}
                className="group flex items-center gap-3 rounded-xl border border-border bg-card p-4 soft-shadow transition-colors hover:border-primary/40"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold text-foreground">{label}</p>
                  <p className="truncate text-xs text-muted-foreground">{desc}</p>
                </div>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
              </Link>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
