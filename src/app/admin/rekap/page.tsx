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
    <AppShell role={profile.role} title="Dashboard" subtitle="Ringkasan operasional dan rekap presensi SDN Pasawahan 1" activePath="/admin/rekap" userName={profile.full_name} userEmail={user.email ?? undefined}>
      <div className="space-y-6">
        <section className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          <StatCard label="Total kelas" value={classes.filter((c) => c.is_active !== false).length} hint="Kelas aktif" icon={School} tone="primary" />
          <StatCard label="Total siswa" value={studentsRes.count ?? 0} hint="Siswa terdaftar aktif" icon={Users} />
          <StatCard label="Total guru" value={teachersRes.count ?? 0} hint="Guru aktif" icon={GraduationCap} />
          <StatCard label="Presensi hari ini" value={todayRes.count ?? 0} hint={`Per ${today}`} icon={ClipboardCheck} tone="hadir" />
        </section>

        <RecapClient classes={classes} title="Rekap presensi" />

        <section>
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#64748B]">Akses cepat</p>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {[
              { label: "Pengaturan & verifikasi", desc: "Akun, lokasi, dan antrean wali", href: "/admin/pengaturan", icon: Settings2 },
              { label: "Kalender presensi", desc: "Pantau kehadiran per tanggal", href: "/admin/kalender", icon: CalendarDays },
              { label: "Cetak kartu QR", desc: "Kartu presensi per kelas", href: "/admin/pengaturan?tab=kartu", icon: QrCode },
            ].map(({ label, desc, href, icon: Icon }) => (
              <Link
                key={label}
                href={href}
                className="group flex items-center gap-3 rounded-xl border border-white/[0.08] bg-card p-4 transition-colors hover:border-white/[0.14] hover:bg-[#0E131B]"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/[0.04] text-[#94A3B8] ring-1 ring-inset ring-white/[0.06] transition-colors group-hover:text-blue-400">
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium tracking-tight text-foreground">{label}</p>
                  <p className="truncate text-[12px] text-muted-foreground">{desc}</p>
                </div>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-[#64748B] transition-colors group-hover:text-foreground" />
              </Link>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
