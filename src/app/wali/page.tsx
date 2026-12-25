export const dynamic = "force-dynamic";

import { requireProfile } from "@/lib/auth";
import { WaliClient } from "./wali-client";
import type { Attendance } from "@/lib/types";

export default async function WaliPage() {
  const { supabase, user, profile } = await requireProfile(["wali_murid"]);
  const [{ data: links }, { data: recent }] = await Promise.all([
    supabase
      .from("student_guardians")
      .select("student_id, students(id, full_name, class_id, classes(name))")
      .eq("guardian_id", user.id),
    supabase
      .from("attendances")
      .select("*, students(full_name)")
      .eq("target_type", "SISWA")
      .order("session_date", { ascending: false })
      .limit(50),
  ]);

  const kids = (links ?? [])
    .map((l) => {
      const s = l.students as unknown as {
        id: string;
        full_name: string;
        class_id: string;
        classes: { name: string } | null;
      } | null;
      return s ? { id: s.id, full_name: s.full_name, class_id: s.class_id, classes: s.classes } : null;
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const studentIds = new Set(kids.map((k) => k.id));
  const filteredRecent = (recent ?? []).filter((r) => r.student_id && studentIds.has(r.student_id));

  let initialNotes: Array<{
    id: string;
    session_date: string;
    note_type: "IZIN" | "SAKIT" | "INFO";
    message: string;
    status: "PENDING" | "DIBACA" | "DITINDAK";
    created_at: string;
    student_id: string;
  }> = [];

  const firstKidId = kids[0]?.id;
  if (firstKidId) {
    const { data: notes } = await supabase
      .from("guardian_notes")
      .select("id, session_date, note_type, message, status, created_at, student_id")
      .eq("guardian_id", user.id)
      .eq("student_id", firstKidId)
      .order("created_at", { ascending: false })
      .limit(30);
    initialNotes = (notes ?? []) as typeof initialNotes;
  }

  return (
    <WaliClient
      role={profile.role}
      userName={profile.full_name}
      userEmail={user.email ?? undefined}
      kids={kids}
      recent={filteredRecent as Attendance[]}
      initialNotes={initialNotes}
    />
  );
}
