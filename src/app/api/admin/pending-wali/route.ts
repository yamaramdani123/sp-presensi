import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

function bad(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return bad("Unauthorized", 401);
    const { data: profile } = await supabase.from("profiles").select("role, is_active").eq("id", user.id).maybeSingle();
    if (!profile || !profile.is_active || profile.role !== "admin") return bad("Hanya admin", 403);

    const admin = createAdminClient();
    const [{ data: waliProfiles, error: pErr }, { data: links, error: lErr }] = await Promise.all([
      admin.from("profiles").select("id, full_name, is_active, created_at").eq("role", "wali_murid").eq("is_active", false).order("created_at", { ascending: false }),
      admin.from("student_guardians").select("guardian_id, student_id, students(id, full_name, classes(name))"),
    ]);
    if (pErr) return bad(pErr.message, 500);
    if (lErr) return bad(lErr.message, 500);

    // Ambil email hanya untuk akun yang menunggu verifikasi, bukan seluruh user (lebih cepat).
    const emailPairs = await Promise.all(
      (waliProfiles ?? []).map(async (p) => {
        const { data } = await admin.auth.admin.getUserById(p.id);
        return [p.id, data.user?.email ?? null] as const;
      })
    );
    const emailById = new Map<string, string>();
    for (const [id, email] of emailPairs) { if (email) emailById.set(id, email); }

    const linksByGuardian = new Map<string, { id: string; full_name: string; class_name: string | null }[]>();
    for (const row of (links ?? []) as Array<{ guardian_id: string; students: { id: string; full_name: string; classes: { name: string } | { name: string }[] | null } | { id: string; full_name: string; classes: { name: string } | { name: string }[] | null }[] | null }>) {
      const st = Array.isArray(row.students) ? row.students[0] : row.students;
      if (!st) continue;
      const cls = Array.isArray(st.classes) ? st.classes[0]?.name : st.classes?.name;
      const arr = linksByGuardian.get(row.guardian_id) ?? [];
      arr.push({ id: st.id, full_name: st.full_name, class_name: cls ?? null });
      linksByGuardian.set(row.guardian_id, arr);
    }

    const pendingWali = ((waliProfiles ?? []) as Array<{ id: string; full_name: string; is_active: boolean; created_at?: string | null }>).map((p) => ({
      id: p.id,
      full_name: p.full_name,
      email: emailById.get(p.id) ?? null,
      is_active: p.is_active,
      created_at: p.created_at ?? null,
      students: linksByGuardian.get(p.id) ?? [],
    }));

    return NextResponse.json({ ok: true, pendingWali });
  } catch (e) {
    console.error(e);
    return bad("Terjadi kesalahan server.", 500);
  }
}
