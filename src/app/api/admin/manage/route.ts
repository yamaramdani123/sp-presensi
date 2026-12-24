import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { evaluateRadius } from "@/lib/haversine";

function bad(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return bad("Unauthorized", 401);
    const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
    if (profile?.role !== "admin") return bad("Hanya admin", 403);

    const body = await request.json();
    const action = body.action as string;

    if (action === "verify_attendance") {
      const { attendance_id, status } = body as { attendance_id: string; status: "HADIR" | "ALPA" | "IZIN" | "SAKIT" };
      if (!attendance_id || !["HADIR", "ALPA", "IZIN", "SAKIT"].includes(status)) return bad("Data tidak valid");
      const { data: att } = await supabase.from("attendances").select("*").eq("id", attendance_id).maybeSingle();
      if (!att) return bad("Presensi tidak ditemukan", 404);
      let isWithin = att.is_within_radius;
      let distance = att.distance_meters;
      if (status === "HADIR" && att.latitude !== null && att.longitude !== null) {
        const { data: settings } = await supabase.from("school_settings").select("*").eq("id", 1).single();
        if (settings) {
          const ev = evaluateRadius({
            userLat: Number(att.latitude),
            userLng: Number(att.longitude),
            schoolLat: Number(settings.latitude),
            schoolLng: Number(settings.longitude),
            radiusMeters: Number(settings.radius_meters),
          });
          isWithin = ev.isWithinRadius;
          distance = ev.distanceMeters;
        }
      }
      const { data, error } = await supabase
        .from("attendances")
        .update({
          status,
          verified_by: user.id,
          verified_at: new Date().toISOString(),
          is_within_radius: status === "HADIR" ? true : isWithin,
          distance_meters: distance,
          location_status: status === "HADIR" ? "VALID" : (isWithin === false ? "OUTSIDE_RADIUS" : att.location_status ?? null),
          needs_admin_verification: false,
        })
        .eq("id", attendance_id)
        .select()
        .single();
      if (error) return bad(error.message, 500);
      return NextResponse.json({ ok: true, data, message: "Status presensi terverifikasi." });
    }

    if (action === "set_learning_mode") {
      const { class_id, session_date, learning_mode } = body as {
        class_id: string | null;
        session_date: string;
        learning_mode: "TATAP_MUKA" | "ONLINE_ATAU_LIBUR";
      };
      if (!session_date || !["TATAP_MUKA", "ONLINE_ATAU_LIBUR"].includes(learning_mode)) return bad("Data tidak valid");
      const payload: Record<string, unknown> = { session_date, learning_mode, created_by: user.id };
      if (class_id) payload.class_id = class_id;
      const { data, error } = class_id
        ? await supabase.from("attendance_sessions").upsert(payload, { onConflict: "session_date,class_id" }).select().maybeSingle()
        : await supabase.from("attendance_sessions").insert(payload).select().maybeSingle();
      if (error) return bad(error.message, 500);
      return NextResponse.json({ ok: true, data, message: "Mode pembelajaran diperbarui." });
    }

    if (action === "add_student") {
      const { full_name, nisn, nis, gender, class_id, barcode_code } = body;
      if (!full_name || !class_id || !barcode_code) return bad("Nama, kelas, dan barcode wajib");
      const { data, error } = await supabase.from("students").insert({
        full_name, nisn: nisn || null, nis: nis || null, gender: gender || null, class_id, barcode_code,
      }).select().single();
      if (error) return bad(error.message, 500);
      return NextResponse.json({ ok: true, data, message: "Siswa ditambahkan." });
    }

    if (action === "link_guardian") {
      const { guardian_id, student_id, relation } = body;
      if (!guardian_id || !student_id) return bad("guardian_id & student_id wajib");
      const { data, error } = await supabase.from("student_guardians").upsert(
        { guardian_id, student_id, relation: relation || "orang_tua" },
        { onConflict: "guardian_id,student_id" }
      ).select().single();
      if (error) return bad(error.message, 500);
      return NextResponse.json({ ok: true, data, message: "Relasi wali murid tersimpan." });
    }

    return bad("Aksi tidak dikenal");
  } catch (err) {
    console.error(err);
    return bad("Terjadi kesalahan server", 500);
  }
}
