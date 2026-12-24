import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

function bad(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return bad("Unauthorized", 401);

    const { searchParams } = new URL(request.url);
    const month = searchParams.get("month") || new Date().toISOString().slice(0, 7); // YYYY-MM
    const classId = searchParams.get("class_id");
    const studentId = searchParams.get("student_id");

    if (!/^\d{4}-\d{2}$/.test(month)) return bad("Format month harus YYYY-MM");
    const [y, m] = month.split("-").map(Number);
    const start = `${y}-${String(m).padStart(2, "0")}-01`;
    const endDate = new Date(y, m, 0); // last day of month
    const end = `${endDate.getFullYear()}-${String(endDate.getMonth() + 1).padStart(2, "0")}-${String(endDate.getDate()).padStart(2, "0")}`;

    let query = supabase
      .from("attendances")
      .select("*, students(full_name, nisn, barcode_code), profiles:teacher_id(full_name)")
      .gte("session_date", start)
      .lte("session_date", end)
      .order("session_date")
      .order("created_at");

    if (classId) query = query.eq("class_id", classId);
    if (studentId) query = query.eq("student_id", studentId);

    const { data: attendances, error } = await query;
    if (error) return bad(error.message, 500);

    // Also fetch learning modes for the month
    let sessQuery = supabase
      .from("attendance_sessions")
      .select("session_date, class_id, learning_mode, notes")
      .gte("session_date", start)
      .lte("session_date", end);
    if (classId) sessQuery = sessQuery.eq("class_id", classId);
    const { data: sessions } = await sessQuery;

    return NextResponse.json({
      ok: true,
      month,
      attendances: attendances ?? [],
      sessions: sessions ?? [],
    });
  } catch (err) {
    console.error(err);
    return bad("Terjadi kesalahan server", 500);
  }
}
