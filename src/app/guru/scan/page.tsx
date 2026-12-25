export const dynamic = "force-dynamic";

import { requireProfile } from "@/lib/auth";
import { toISODateLocal } from "@/lib/utils";
import { GuruScanClient, type GuruTodaySummary } from "./scan-client";
import type { LearningMode, SchoolSettings } from "@/lib/types";

type ClassWithTeachers = {
  id: string;
  name: string;
  homeroom_teacher_id: string | null;
  class_teachers?: Array<{ teacher_id: string; is_primary?: boolean }> | null;
};

export default async function GuruScanPage() {
  const { supabase, user, profile } = await requireProfile(["guru", "admin"]);
  const today = toISODateLocal();

  const [{ data: settings }, { data: classes }, { data: recent }] =
    await Promise.all([
      supabase.from("school_settings").select("*").eq("id", 1).single(),
      supabase.from("classes").select("id, name, homeroom_teacher_id, class_teachers(teacher_id, is_primary)").order("name"),
      supabase
        .from("attendances")
        .select("*, students(full_name, nisn, barcode_code)")
        .eq("session_date", today)
        .order("created_at", { ascending: false })
        .limit(8),
    ]);

  // Resolve teacher's classes (supports multi-class via class_teachers)
  const allClasses = (classes ?? []) as unknown as ClassWithTeachers[];
  const myClasses = allClasses.filter(
    (c) => (c.class_teachers ?? []).some((t) => t.teacher_id === user.id) || c.homeroom_teacher_id === user.id
  );
  const myClass = myClasses[0];
  const myClassIds = myClasses.map((c) => c.id);
  let learningMode: LearningMode = (settings?.default_learning_mode as LearningMode) ?? "TATAP_MUKA";
  if (myClass) {
    const { data: sess } = await supabase
      .from("attendance_sessions")
      .select("learning_mode")
      .eq("session_date", today)
      .eq("class_id", myClass.id)
      .maybeSingle();
    if (sess?.learning_mode) learningMode = sess.learning_mode as LearningMode;
  }

  const summary: GuruTodaySummary = { hadir: 0, izinSakit: 0, alpa: 0, perluVerifikasi: 0 };
  if (myClassIds.length > 0) {
    const [h, i, a, v] = await Promise.all([
      supabase.from("attendances").select("id", { count: "exact", head: true }).eq("session_date", today).in("class_id", myClassIds).eq("status", "HADIR"),
      supabase.from("attendances").select("id", { count: "exact", head: true }).eq("session_date", today).in("class_id", myClassIds).in("status", ["IZIN", "SAKIT"]),
      supabase.from("attendances").select("id", { count: "exact", head: true }).eq("session_date", today).in("class_id", myClassIds).eq("status", "ALPA"),
      supabase.from("attendances").select("id", { count: "exact", head: true }).eq("session_date", today).in("class_id", myClassIds).eq("status", "PERLU_VERIFIKASI"),
    ]);
    summary.hadir = h.count ?? 0;
    summary.izinSakit = i.count ?? 0;
    summary.alpa = a.count ?? 0;
    summary.perluVerifikasi = v.count ?? 0;
  }

  return (
    <GuruScanClient
      role={profile.role}
      userName={profile.full_name}
      userEmail={user.email ?? undefined}
      className={myClasses.map((c) => c.name).join(", ")}
      summary={summary}
      settings={(settings as SchoolSettings | null) ?? {
        id: 1,
        school_name: "SDN Pasawahan 1",
        school_address: "Jl. Sayati Hilir No. 111, Desa Sayati, Kec. Margahayu, Kabupaten Bandung, Jawa Barat 40226",
        latitude: -6.9719,
        longitude: 107.5791,
        radius_meters: 100,
        default_learning_mode: "TATAP_MUKA",
      }}
      learningMode={learningMode}
      recent={recent ?? []}
    />
  );
}
