export const dynamic = "force-dynamic";

import { requireProfile } from "@/lib/auth";
import { AdminSettingsClient } from "./admin-settings-client";
import type { Attendance, ClassRow, Profile, SchoolSettings, Student } from "@/lib/types";
import { createAdminClient } from "@/lib/supabase/admin";

export type PendingWali = {
  id: string;
  full_name: string;
  email: string | null;
  is_active: boolean;
  created_at?: string | null;
  students: { id: string; full_name: string; class_name: string | null }[];
};

export default async function AdminPengaturanPage() {
  const { supabase, profile, user } = await requireProfile(["admin"]);
  const [{ data: settings }, { data: classes }, { data: students }, { data: profiles }, { data: pending }, { data: sessions }] =
    await Promise.all([
      supabase.from("school_settings").select("*").eq("id", 1).single(),
      supabase.from("classes").select("*, profiles:homeroom_teacher_id(id, full_name), class_teachers(teacher_id, is_primary, profiles:teacher_id(id, full_name))").order("name"),
      supabase.from("students").select("*, classes(name)").order("full_name"),
      supabase.from("profiles").select("*").order("full_name"),
      supabase.from("attendances").select("*, students(full_name)").eq("status", "PERLU_VERIFIKASI").order("session_date", { ascending: false }).limit(50),
      supabase.from("attendance_sessions").select("id, session_date, class_id, learning_mode").order("session_date", { ascending: false }).limit(100),
    ]);

  // Pending wali murid: fetch via service role so it's not blocked by RLS and includes email + linked student.
  let pendingWali: PendingWali[] = [];
  try {
    const admin = createAdminClient();
    const [{ data: waliProfiles }, { data: links }] = await Promise.all([
      admin.from("profiles").select("id, full_name, is_active, created_at").eq("role", "wali_murid").eq("is_active", false).order("created_at", { ascending: false }),
      admin.from("student_guardians").select("guardian_id, student_id, students(id, full_name, classes(name))"),
    ]);
    const emailPairs = await Promise.all(
      (waliProfiles ?? []).map(async (p) => {
        const { data } = await admin.auth.admin.getUserById(p.id);
        return [p.id, data.user?.email ?? null] as const;
      })
    );
    const emailById = new Map<string, string>();
    for (const [id, email] of emailPairs) { if (email) emailById.set(id, email); }
    const linksByGuardian = new Map<string, { id: string; full_name: string; class_name: string | null }[]>();
    for (const row of (links ?? []) as Array<{ guardian_id: string; students: { id: string; full_name: string; classes: { name: string } | { name: string }[] | null } | { id: string; full_name: string; classes: { name: string } | { name: string }[] | null }[] | null }>) {
      const st = Array.isArray(row.students) ? row.students[0] : row.students;
      if (!st) continue;
      const cls = Array.isArray(st.classes) ? st.classes[0]?.name : st.classes?.name;
      const arr = linksByGuardian.get(row.guardian_id) ?? [];
      arr.push({ id: st.id, full_name: st.full_name, class_name: cls ?? null });
      linksByGuardian.set(row.guardian_id, arr);
    }
    pendingWali = ((waliProfiles ?? []) as Array<{ id: string; full_name: string; is_active: boolean; created_at?: string | null }>).map((p) => ({
      id: p.id,
      full_name: p.full_name,
      email: emailById.get(p.id) ?? null,
      is_active: p.is_active,
      created_at: p.created_at ?? null,
      students: linksByGuardian.get(p.id) ?? [],
    }));
  } catch (e) {
    console.error("load pending wali failed:", e);
  }

  return (
    <AdminSettingsClient
      role={profile.role}
      userName={profile.full_name}
      userEmail={user.email ?? undefined}
      pendingWali={pendingWali}
      settings={(settings as SchoolSettings | null) ?? {
        id: 1,
        school_name: "SDN Pasawahan 1",
        school_address: "Jl. Sayati Hilir No. 111, Desa Sayati, Kec. Margahayu, Kabupaten Bandung, Jawa Barat 40226",
        latitude: -6.9719,
        longitude: 107.5791,
        radius_meters: 100,
        default_learning_mode: "TATAP_MUKA",
      }}
      classes={(classes ?? []) as ClassRow[]}
      students={(students ?? []) as Student[]}
      profiles={(profiles ?? []) as Profile[]}
      pending={(pending ?? []) as Attendance[]}
      sessions={sessions ?? []}
    />
  );
}
