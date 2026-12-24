import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { evaluateRadius } from "@/lib/haversine";
import type { AttendanceStatus } from "@/lib/types";

type ManualItem = {
  student_id: string;
  status: AttendanceStatus;
  notes?: string | null;
};

type Body = {
  class_id: string;
  session_date?: string; // YYYY-MM-DD
  items?: ManualItem[]; // bulk
  // single mode
  student_id?: string;
  status?: ManualItem["status"];
  notes?: string | null;
  learning_mode?: "TATAP_MUKA" | "ONLINE_ATAU_LIBUR";
  // location audit (client-provided, server-validated)
  latitude?: number | null;
  longitude?: number | null;
  accuracy_meters?: number | null;
  // optional client hint (server still decides final audit status)
  location_status_hint?: "GPS_TIMEOUT" | "GPS_UNAVAILABLE" | "GPS_DENIED" | null;
  gps_error_code?: number | null;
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
      return bad("Hanya guru/admin yang dapat input manual", 403);
    }

    const body = (await request.json()) as Body;
    const classId = body.class_id;
    if (!classId) return bad("class_id wajib");
    const sessionDate = body.session_date || new Date().toISOString().slice(0, 10);

    // Verify class access for guru (supports multi-class via class_teachers)
    const { data: cls } = await supabase
      .from("classes")
      .select("id, name, homeroom_teacher_id, class_teachers(teacher_id)")
      .eq("id", classId)
      .maybeSingle();
    if (!cls) return bad("Kelas tidak ditemukan", 404);
    const isHomeroom = (cls.class_teachers ?? []).some((t: { teacher_id: string }) => t.teacher_id === user.id) || cls.homeroom_teacher_id === user.id;
    if (profile.role === "guru" && !isHomeroom) {
      return bad("Anda bukan wali kelas ini", 403);
    }

    // Get school settings (server-side source of truth for radius/coords)
    const { data: settings, error: settingsErr } = await supabase
      .from("school_settings")
      .select("*")
      .eq("id", 1)
      .single();
    if (settingsErr || !settings) return bad("Pengaturan sekolah belum dikonfigurasi", 500);

    // Upsert session
    const learningMode = body.learning_mode ?? settings.default_learning_mode ?? "TATAP_MUKA";
    const { data: session, error: sessionErr } = await supabase
      .from("attendance_sessions")
      .upsert(
        {
          session_date: sessionDate,
          class_id: classId,
          learning_mode: learningMode,
          created_by: user.id,
        },
        { onConflict: "session_date,class_id" }
      )
      .select("id, learning_mode")
      .single();
    if (sessionErr) return bad(sessionErr.message, 500);

    const items: ManualItem[] = body.items?.length
      ? body.items
      : body.student_id && body.status
        ? [{ student_id: body.student_id, status: body.status, notes: body.notes ?? null }]
        : [];

    if (items.length === 0) {
      return NextResponse.json({ ok: true, message: "Sesi diperbarui.", session });
    }

    // Validate students belong to class
    const studentIds = items.map((i) => i.student_id);
    const { data: students } = await supabase
      .from("students")
      .select("id, class_id")
      .in("id", studentIds);
    const allowed = new Set((students ?? []).filter((s) => s.class_id === classId).map((s) => s.id));
    const invalid = studentIds.filter((id) => !allowed.has(id));
    if (invalid.length > 0) return bad("Ada siswa yang tidak termasuk kelas ini", 403);

    // Server-side Haversine validation (do not trust client status)
    const lat = num(body.latitude);
    const lng = num(body.longitude);
    const accuracy = num(body.accuracy_meters ?? null);
    const hasCoords = lat !== null && lng !== null && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
    const hint = body.location_status_hint ?? null;
    const gpsErrorCode = num(body.gps_error_code ?? null);

    let distanceMeters: number | null = null;
    let isWithinRadius: boolean | null = null;
    let locationStatus: "VALID" | "OUTSIDE_RADIUS" | "GPS_UNAVAILABLE" | "GPS_TIMEOUT" | "ONLINE_OR_LIBUR" = "GPS_UNAVAILABLE";

    if (learningMode === "ONLINE_ATAU_LIBUR") {
      locationStatus = "ONLINE_OR_LIBUR";
      if (hasCoords) {
        const evalResult = evaluateRadius({
          userLat: lat!,
          userLng: lng!,
          schoolLat: Number(settings.latitude),
          schoolLng: Number(settings.longitude),
          radiusMeters: Number(settings.radius_meters),
        });
        distanceMeters = evalResult.distanceMeters;
        isWithinRadius = evalResult.isWithinRadius;
      }
    } else if (hasCoords) {
      const evalResult = evaluateRadius({
        userLat: lat!,
        userLng: lng!,
        schoolLat: Number(settings.latitude),
        schoolLng: Number(settings.longitude),
        radiusMeters: Number(settings.radius_meters),
      });
      distanceMeters = evalResult.distanceMeters;
      isWithinRadius = evalResult.isWithinRadius;
      // Dev fallback case: coords may be supplied for Haversine testing, but client indicates GPS timeout.
      if (hint === "GPS_TIMEOUT" || gpsErrorCode === 3) {
        locationStatus = "GPS_TIMEOUT";
      } else {
        locationStatus = evalResult.isWithinRadius ? "VALID" : "OUTSIDE_RADIUS";
      }
    } else {
      // No coords from client. Distinguish timeout vs unavailable for audit.
      if (hint === "GPS_TIMEOUT" || gpsErrorCode === 3) locationStatus = "GPS_TIMEOUT";
      else locationStatus = "GPS_UNAVAILABLE";
    }

    const nowIso = new Date().toISOString();
    const rows = items.map((item) => {
      // For face-to-face mode, HADIR outside radius / without GPS must become PERLU_VERIFIKASI.
      const forcedNeedsVerification =
        learningMode === "TATAP_MUKA" &&
        item.status === "HADIR" &&
        locationStatus !== "VALID";
      const finalStatus: AttendanceStatus = forcedNeedsVerification ? "PERLU_VERIFIKASI" : item.status;
      const needsAdminVerification = finalStatus === "PERLU_VERIFIKASI";

      return {
        session_id: session.id,
        session_date: sessionDate,
        target_type: "SISWA" as const,
        student_id: item.student_id,
        teacher_id: null,
        class_id: classId,
        method: "MANUAL" as const,
        status: finalStatus,
        latitude: hasCoords ? lat : null,
        longitude: hasCoords ? lng : null,
        accuracy_meters: hasCoords ? accuracy : null,
        distance_meters: distanceMeters,
        is_within_radius: isWithinRadius,
        location_status: locationStatus,
        needs_admin_verification: needsAdminVerification,
        notes: item.notes ?? null,
        recorded_by: user.id,
        verified_by: needsAdminVerification ? null : user.id,
        verified_at: needsAdminVerification ? null : nowIso,
      };
    });

    // Upsert per student-day: fetch existing then update/insert
    const results: unknown[] = [];
    for (const row of rows) {
      const { data: existing } = await supabase
        .from("attendances")
        .select("id")
        .eq("session_date", sessionDate)
        .eq("target_type", "SISWA")
        .eq("student_id", row.student_id)
        .maybeSingle();
      if (existing) {
        const r = await supabase.from("attendances").update(row).eq("id", existing.id).select().single();
        if (r.error) return bad(r.error.message, 500);
        results.push(r.data);
      } else {
        const r = await supabase.from("attendances").insert(row).select().single();
        if (r.error) return bad(r.error.message, 500);
        results.push(r.data);
      }
    }

    const needsAdminVerification = rows.some((r) => r.needs_admin_verification);
    const outside = locationStatus === "OUTSIDE_RADIUS";

    let message = `Berhasil menyimpan ${results.length} data presensi manual.`;
    if (learningMode === "TATAP_MUKA" && outside) {
      message = `Presensi manual tersimpan. Lokasi di luar radius (${Math.round(distanceMeters ?? 0)} m) — status HADIR ditandai PERLU_VERIFIKASI untuk persetujuan admin.`;
    } else if (learningMode === "TATAP_MUKA" && locationStatus === "GPS_TIMEOUT") {
      message = "Presensi manual tersimpan, tetapi pembacaan GPS timeout (izin browser bisa saja sudah Allow) sehingga status HADIR ditandai PERLU_VERIFIKASI.";
    } else if (learningMode === "TATAP_MUKA" && locationStatus === "GPS_UNAVAILABLE") {
      message = "Presensi manual tersimpan, tetapi GPS tidak tersedia sehingga status HADIR ditandai PERLU_VERIFIKASI.";
    } else if (learningMode === "ONLINE_ATAU_LIBUR") {
      message = `Presensi manual tersimpan (mode online/libur). Lokasi tetap dicatat untuk audit.`;
    }

    return NextResponse.json({
      ok: true,
      message,
      count: results.length,
      session,
      location: {
        latitude: hasCoords ? lat : null,
        longitude: hasCoords ? lng : null,
        accuracy_meters: hasCoords ? accuracy : null,
        distance_meters: distanceMeters,
        radius_meters: Number(settings.radius_meters),
        is_within_radius: isWithinRadius,
        location_status: locationStatus,
        learning_mode: learningMode,
      },
      needs_admin_verification: needsAdminVerification,
    });
  } catch (err) {
    console.error("manual attendance error", err);
    return bad("Terjadi kesalahan server", 500);
  }
}
