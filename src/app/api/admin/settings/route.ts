import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

function bad(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

async function requireAdmin() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: bad("Unauthorized", 401) as never, supabase, user: null };
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile || !profile.is_active || profile.role !== "admin") {
    return { error: bad("Hanya admin yang dapat mengakses", 403) as never, supabase, user: null };
  }
  return { error: null, supabase, user };
}

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return bad("Unauthorized", 401);

    const { data: settings, error } = await supabase
      .from("school_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();
    if (error) return bad(error.message, 500);

    // also return classes for admin UI convenience
    const { data: classes } = await supabase
      .from("classes")
      .select("*, profiles:homeroom_teacher_id(id, full_name)")
      .order("grade")
      .order("section");

    return NextResponse.json({ ok: true, settings, classes: classes ?? [] });
  } catch (err) {
    console.error(err);
    return bad("Terjadi kesalahan server", 500);
  }
}

export async function PATCH(request: Request) {
  try {
    const { error: authErr, supabase } = await requireAdmin();
    if (authErr) return authErr;

    const body = await request.json();
    const allowed = [
      "school_name",
      "school_address",
      "latitude",
      "longitude",
      "radius_meters",
      "default_learning_mode",
    ] as const;
    const update: Record<string, unknown> = {};
    for (const k of allowed) {
      if (body[k] !== undefined) update[k] = body[k];
    }

    if (update.latitude !== undefined && (Number(update.latitude) < -90 || Number(update.latitude) > 90)) {
      return bad("Latitude tidak valid");
    }
    if (update.longitude !== undefined && (Number(update.longitude) < -180 || Number(update.longitude) > 180)) {
      return bad("Longitude tidak valid");
    }
    if (update.radius_meters !== undefined && Number(update.radius_meters) <= 0) {
      return bad("Radius harus > 0");
    }
    if (update.default_learning_mode !== undefined && !["TATAP_MUKA", "ONLINE_ATAU_LIBUR"].includes(String(update.default_learning_mode))) {
      return bad("Mode pembelajaran tidak valid");
    }

    const { data, error } = await supabase
      .from("school_settings")
      .update(update)
      .eq("id", 1)
      .select()
      .single();
    if (error) return bad(error.message, 500);

    return NextResponse.json({ ok: true, settings: data, message: "Pengaturan berhasil disimpan." });
  } catch (err) {
    console.error(err);
    return bad("Terjadi kesalahan server", 500);
  }
}
