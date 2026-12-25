import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function bad(message: string, status = 400) {
  return NextResponse.json({ ok: false, error: message }, { status });
}

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return bad("Unauthorized", 401);

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || !profile.is_active || !["admin", "guru"].includes(profile.role)) {
    return bad("Akses ditolak", 403);
  }

  // RLS will scope guru to homeroom students; admin sees all.
  const { data, error } = await supabase
    .from("guardian_notes")
    .select("id, session_date, note_type, message, status, created_at, student_id, students(full_name, classes(name)), profiles!guardian_notes_guardian_id_fkey(full_name)")
    .eq("status", "PENDING")
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) {
    console.error("[guardian-notes/pending] query error:", error);
    return bad(error.message, 500);
  }

  const notes = (data ?? []).map((row) => {
    const student = row.students as unknown as { full_name: string; classes: { name: string } | null } | null;
    const guardian = row.profiles as unknown as { full_name: string } | null;
    return {
      id: row.id as string,
      session_date: row.session_date as string,
      note_type: row.note_type as "IZIN" | "SAKIT" | "INFO",
      message: row.message as string,
      status: row.status as "PENDING" | "DIBACA" | "DITINDAK",
      created_at: row.created_at as string,
      student_id: row.student_id as string,
      student_name: student?.full_name ?? "Siswa",
      class_name: student?.classes?.name ?? "-",
      guardian_name: guardian?.full_name ?? "Wali murid",
    };
  });

  return NextResponse.json({ ok: true, notes });
}
