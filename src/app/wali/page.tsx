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

  return (
    <WaliClient
      role={profile.role}
      userName={profile.full_name}
      kids={kids}
      recent={filteredRecent as Attendance[]}
    />
  );
}
