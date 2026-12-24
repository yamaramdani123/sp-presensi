import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

// Public endpoint: returns minimal class/student list for wali registration form.
// Uses service role because students/classes are protected by RLS for authenticated users.
export async function GET() {
  try {
    const admin = createAdminClient();
    const [{ data: classes, error: cErr }, { data: students, error: sErr }] = await Promise.all([
      admin.from("classes").select("id, name").eq("is_active", true).order("name"),
      admin.from("students").select("id, full_name, class_id").eq("is_active", true).order("full_name"),
    ]);
    if (cErr) return NextResponse.json({ error: cErr.message }, { status: 500 });
    if (sErr) return NextResponse.json({ error: sErr.message }, { status: 500 });
    return NextResponse.json({ classes: classes ?? [], students: students ?? [] });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Gagal memuat data." }, { status: 500 });
  }
}
