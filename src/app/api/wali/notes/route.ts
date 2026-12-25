import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function bad(message: string, status = 400) {
  return NextResponse.json({ ok: false, error: message }, { status });
}

export async function GET(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return bad("Unauthorized", 401);

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile || profile.role !== "wali_murid" || !profile.is_active) {
    return bad("Akses ditolak", 403);
  }

  const { searchParams } = new URL(req.url);
  const studentId = searchParams.get("student_id");
  if (!studentId) return bad("student_id wajib diisi");

  const { data: link } = await supabase
    .from("student_guardians")
    .select("id")
    .eq("guardian_id", user.id)
    .eq("student_id", studentId)
    .maybeSingle();
  if (!link) return bad("Siswa tidak terhubung dengan akun wali ini", 403);

  const { data, error } = await supabase
    .from("guardian_notes")
    .select("id, session_date, note_type, message, status, created_at, student_id")
    .eq("guardian_id", user.id)
    .eq("student_id", studentId)
    .order("created_at", { ascending: false })
    .limit(30);

  if (error) {
    console.error("[wali/notes][GET] guardian_notes query error:", error);
    return bad(error.message, 500);
  }
  return NextResponse.json({ ok: true, notes: data ?? [] });
}

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return bad("Unauthorized", 401);

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile || profile.role !== "wali_murid" || !profile.is_active) {
    return bad("Akses ditolak", 403);
  }

  const body = await req.json().catch(() => ({} as Record<string, unknown>));
  const studentId = typeof body.student_id === "string" ? body.student_id : "";
  const noteType = typeof body.note_type === "string" ? body.note_type : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";
  const sessionDate = typeof body.session_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.session_date)
    ? body.session_date
    : new Date().toISOString().slice(0, 10);

  if (!studentId) return bad("Pilih siswa terlebih dahulu");
  if (!["IZIN", "SAKIT", "INFO"].includes(noteType)) return bad("Jenis catatan tidak valid");
  if (!message) return bad("Keterangan wajib diisi");
  if (message.length > 500) return bad("Keterangan terlalu panjang (maks. 500 karakter)");

  const { data: link } = await supabase
    .from("student_guardians")
    .select("id")
    .eq("guardian_id", user.id)
    .eq("student_id", studentId)
    .maybeSingle();
  if (!link) return bad("Siswa tidak terhubung dengan akun wali ini", 403);

  const { data, error } = await supabase
    .from("guardian_notes")
    .insert({
      guardian_id: user.id,
      student_id: studentId,
      session_date: sessionDate,
      note_type: noteType,
      message,
    })
    .select("id, session_date, note_type, message, status, created_at, student_id")
    .single();

  if (error) {
    console.error("[wali/notes][POST] guardian_notes insert error:", error);
    const msg = error.message || "Gagal menyimpan catatan";
    return bad(msg, 400);
  }

  return NextResponse.json({ ok: true, note: data });
}
