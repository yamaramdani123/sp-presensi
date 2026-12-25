export const dynamic = "force-dynamic";

import { requireProfile } from "@/lib/auth";
import { GuruManualClient } from "./manual-client";
import type { AttendanceStatus, ClassRow, LearningMode, SchoolSettings, Student } from "@/lib/types";

export default async function GuruManualPage() {
  const { supabase, user, profile } = await requireProfile(["guru", "admin"]);

  const [{ data: classes }, { data: students }, { data: settings }] = await Promise.all([
    supabase.from("classes").select("*, class_teachers(teacher_id, is_primary, profiles:teacher_id(id, full_name))").order("name"),
    supabase.from("students").select("*").order("full_name"),
    supabase.from("school_settings").select("*").eq("id", 1).single(),
  ]);

  let classList = (classes ?? []) as ClassRow[];
  let studentList = (students ?? []) as Student[];
  if (profile.role === "guru") {
    classList = classList.filter((c) => (c.class_teachers ?? []).some((t) => t.teacher_id === user.id) || c.homeroom_teacher_id === user.id);
    const ids = new Set(classList.map((c) => c.id));
    studentList = studentList.filter((s) => ids.has(s.class_id));
  }

  const today = new Date().toISOString().slice(0, 10);
  const initialClassId = classList[0]?.id ?? null;
  let learningMode: LearningMode = (settings?.default_learning_mode as LearningMode) ?? "TATAP_MUKA";
  const initialStatuses: Record<string, AttendanceStatus> = {};

  if (initialClassId) {
    const { data: sess } = await supabase
      .from("attendance_sessions")
      .select("learning_mode")
      .eq("session_date", today)
      .eq("class_id", initialClassId)
      .maybeSingle();
    if (sess?.learning_mode) learningMode = sess.learning_mode as LearningMode;

    const { data: todayRows } = await supabase
      .from("attendances")
      .select("student_id, status")
      .eq("session_date", today)
      .eq("class_id", initialClassId)
      .eq("target_type", "SISWA");
    for (const r of todayRows ?? []) {
      if (r.student_id) initialStatuses[r.student_id] = r.status as AttendanceStatus;
    }
  }

  return (
    <GuruManualClient
      role={profile.role}
      userName={profile.full_name}
      userEmail={user.email ?? undefined}
      classes={classList}
      students={studentList}
      initialClassId={initialClassId}
      initialStatuses={initialStatuses}
      learningMode={learningMode}
      settings={(settings as SchoolSettings | null) ?? {
        id: 1,
        school_name: "SDN Pasawahan 1",
        school_address: "Jl. Sayati Hilir No. 111, Desa Sayati, Kec. Margahayu, Kabupaten Bandung, Jawa Barat 40226",
        latitude: -6.9719,
        longitude: 107.5791,
        radius_meters: 100,
        default_learning_mode: "TATAP_MUKA",
      }}
    />
  );
}
