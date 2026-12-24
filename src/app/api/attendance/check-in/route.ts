import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { evaluateRadius } from "@/lib/haversine";
import type { AttendanceMethod, TargetType } from "@/lib/types";

type Body = {
  target_type: TargetType; // 'GURU' | 'SISWA'
  method: AttendanceMethod; // 'GPS_MANDIRI' | 'SCAN_BARCODE'
  latitude: number;
  longitude: number;
  accuracy_meters?: number;
  // for SISWA scan
  barcode_code?: string;
  student_id?: string;
  class_id?: string;
  session_date?: string; // YYYY-MM-DD, defaults today
  notes?: string;
};

function bad(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

function num(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
  return null;
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return bad("Unauthorized", 401);

    const { data: profile } = await supabase
      .from("profiles")
      .select("id, role, is_active")
      .eq("id", user.id)
      .maybeSingle();
    if (!profile || !profile.is_active) return bad("Profil tidak aktif", 403);
    if (profile.role !== "guru" && profile.role !== "admin") {
      return bad("Hanya guru/admin yang dapat melakukan check-in presensi ini", 403);
    }

    const body = (await request.json()) as Body;
    const targetType = body.target_type;
    const method = body.method;
    const lat = num(body.latitude);
    const lng = num(body.longitude);
    const accuracy = num(body.accuracy_meters ?? null);

    if (targetType !== "GURU" && targetType !== "SISWA") return bad("target_type tidak valid");
    if (method !== "GPS_MANDIRI" && method !== "SCAN_BARCODE") return bad("method tidak valid");
    if (lat === null || lng === null) return bad("latitude/longitude wajib dikirim");
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return bad("Koordinat tidak valid");

    const sessionDate = body.session_date || new Date().toISOString().slice(0, 10);

    // Get school settings (server-side source of truth)
    const { data: settings, error: settingsErr } = await supabase
      .from("school_settings")
      .select("*")
      .eq("id", 1)
      .single();
    if (settingsErr || !settings) return bad("Pengaturan sekolah belum dikonfigurasi", 500);

    // Determine session learning mode (class-specific or default)
    let classId: string | null = body.class_id ?? null;
    let studentId: string | null = body.student_id ?? null;

    // Resolve student for scan
    if (targetType === "SISWA") {
      if (method !== "SCAN_BARCODE") return bad("Metode siswa harus SCAN_BARCODE untuk check-in ini");
      if (!body.barcode_code && !body.student_id) return bad("barcode_code atau student_id wajib");
      const q = supabase.from("students").select("id, full_name, class_id, barcode_code, is_active").limit(1);
      const { data: student } = body.student_id
        ? await q.eq("id", body.student_id).maybeSingle()
        : await q.eq("barcode_code", body.barcode_code!).maybeSingle();
      if (!student) return bad("Siswa tidak ditemukan", 404);
      if (!student.is_active) return bad("Siswa tidak aktif", 400);
      studentId = student.id;
      classId = student.class_id;

      // Guru must be homeroom of student's class (admin allowed; supports multi-class)
      if (profile.role === "guru") {
        const { data: cls } = await supabase
          .from("classes")
          .select("id, homeroom_teacher_id, name, class_teachers(teacher_id)")
          .eq("id", classId)
          .maybeSingle();
        const isHomeroom = !!cls && ((cls.class_teachers ?? []).some((t: { teacher_id: string }) => t.teacher_id === user.id) || cls.homeroom_teacher_id === user.id);
        if (!isHomeroom) {
          return bad("Anda bukan wali kelas dari kelas siswa ini", 403);
        }
      }
    } else {
      // GURU self check-in
      if (method !== "GPS_MANDIRI") return bad("Metode guru harus GPS_MANDIRI");
      // classId optional (guru may be homeroom of a class; we try to detect)
      if (!classId && profile.role === "guru") {
        const { data: map } = await supabase
          .from("class_teachers")
          .select("class_id")
          .eq("teacher_id", user.id)
          .limit(1)
          .maybeSingle();
        if (map?.class_id) classId = map.class_id;
        else {
          const { data: cls } = await supabase
            .from("classes")
            .select("id")
            .eq("homeroom_teacher_id", user.id)
            .limit(1)
            .maybeSingle();
          classId = cls?.id ?? null;
        }
      }
    }

    // Check learning mode for the class/session
    const sessionQuery = supabase
      .from("attendance_sessions")
      .select("id, learning_mode")
      .eq("session_date", sessionDate);
    const { data: session } = classId
      ? await sessionQuery.eq("class_id", classId).maybeSingle()
      : await sessionQuery.is("class_id", null).maybeSingle();

    const learningMode = session?.learning_mode ?? settings.default_learning_mode ?? "TATAP_MUKA";
    if (learningMode === "ONLINE_ATAU_LIBUR") {
      return bad("Mode hari ini ONLINE/LIBUR. Scan GPS dinonaktifkan, gunakan input manual/rekap.", 409);
    }

    // Haversine validation (SERVER-SIDE)
    const evalResult = evaluateRadius({
      userLat: lat,
      userLng: lng,
      schoolLat: Number(settings.latitude),
      schoolLng: Number(settings.longitude),
      radiusMeters: Number(settings.radius_meters),
    });

    const payload = {
      session_id: session?.id ?? null,
      session_date: sessionDate,
      target_type: targetType,
      student_id: targetType === "SISWA" ? studentId : null,
      teacher_id: targetType === "GURU" ? user.id : null,
      class_id: classId,
      method,
      status: evalResult.status,
      latitude: lat,
      longitude: lng,
      accuracy_meters: accuracy,
      distance_meters: evalResult.distanceMeters,
      is_within_radius: evalResult.isWithinRadius,
      location_status: evalResult.isWithinRadius ? "VALID" : "OUTSIDE_RADIUS",
      needs_admin_verification: !evalResult.isWithinRadius,
      notes: body.notes ?? null,
      recorded_by: user.id,
      verified_by: evalResult.isWithinRadius ? user.id : null,
      verified_at: evalResult.isWithinRadius ? new Date().toISOString() : null,
    };

    // Upsert by unique day constraint
    let upsertQuery = supabase.from("attendances").select("id").eq("session_date", sessionDate).eq("target_type", targetType);
    if (targetType === "SISWA") upsertQuery = upsertQuery.eq("student_id", studentId!);
    else upsertQuery = upsertQuery.eq("teacher_id", user.id);
    const { data: existing } = await upsertQuery.maybeSingle();

    let result;
    if (existing) {
      result = await supabase
        .from("attendances")
        .update(payload)
        .eq("id", existing.id)
        .select("*, students(full_name, nisn, barcode_code)")
        .single();
    } else {
      result = await supabase
        .from("attendances")
        .insert(payload)
        .select("*, students(full_name, nisn, barcode_code)")
        .single();
    }

    if (result.error) {
      return bad(result.error.message, 500);
    }

    // Also ensure session exists
    if (!session && classId) {
      await supabase.from("attendance_sessions").upsert({
        session_date: sessionDate,
        class_id: classId,
        learning_mode: settings.default_learning_mode ?? "TATAP_MUKA",
        created_by: user.id,
      }, { onConflict: "session_date,class_id" });
    }

    return NextResponse.json({
      ok: true,
      message: evalResult.isWithinRadius
        ? "Presensi berhasil: HADIR (dalam radius)."
        : "Presensi tercatat: PERLU VERIFIKASI (di luar radius).",
      data: result.data,
      evaluation: {
        distance_meters: evalResult.distanceMeters,
        radius_meters: Number(settings.radius_meters),
        is_within_radius: evalResult.isWithinRadius,
        status: evalResult.status,
      },
    });
  } catch (err) {
    console.error("check-in error", err);
    return bad("Terjadi kesalahan server", 500);
  }
}
