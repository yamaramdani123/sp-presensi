import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { decryptPassword, encryptPassword } from "@/lib/credentials";

function bad(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

async function requireAdmin(): Promise<
  | { error: NextResponse; adminUserId: null }
  | { error: null; adminUserId: string }
> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: bad("Unauthorized", 401), adminUserId: null };
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active, full_name")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile || !profile.is_active || profile.role !== "admin") {
    return { error: bad("Hanya admin yang dapat mengakses", 403), adminUserId: null };
  }
  return { error: null, adminUserId: user.id };
}

type ProfileRow = { id: string; full_name: string; role: "guru" | "wali_murid"; is_active: boolean };

export async function POST(request: Request) {
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const adminUserId = auth.adminUserId;

    const body = await request.json().catch(() => ({}));
    const action = String(body.action ?? "");

    let admin;
    try {
      admin = createAdminClient();
    } catch (e) {
      return bad(e instanceof Error ? e.message : "Konfigurasi service role belum tersedia.", 500);
    }

    if (action === "list") {
      const { data: profiles, error: pErr } = await admin
        .from("profiles")
        .select("id, full_name, role, is_active")
        .in("role", ["guru", "wali_murid"])
        .order("full_name");
      if (pErr) return bad(pErr.message, 500);
      const rows = (profiles ?? []) as ProfileRow[];
      const ids = rows.map((r) => r.id);
      const safeIds = ids.length ? ids : ["00000000-0000-0000-0000-000000000000"];

      const [{ data: classTeachers }, { data: guardians }, { data: creds }, usersRes] = await Promise.all([
        admin.from("class_teachers").select("teacher_id, classes(name)").in("teacher_id", safeIds),
        admin.from("student_guardians").select("guardian_id, students(full_name, classes(name))").in("guardian_id", safeIds),
        admin.from("admin_account_credentials").select("user_id, updated_at, password_hint").in("user_id", safeIds),
        admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
      ]);

      const emailById = new Map<string, string>();
      for (const u of usersRes.data?.users ?? []) {
        if (u.id && u.email) emailById.set(u.id, u.email);
      }

      const classesByTeacher = new Map<string, string[]>();
      for (const row of (classTeachers ?? []) as Array<{ teacher_id: string; classes: { name: string } | { name: string }[] | null }>) {
        const name = Array.isArray(row.classes) ? row.classes[0]?.name : row.classes?.name;
        if (!name) continue;
        const arr = classesByTeacher.get(row.teacher_id) ?? [];
        arr.push(name);
        classesByTeacher.set(row.teacher_id, arr);
      }

      const studentsByGuardian = new Map<string, string[]>();
      for (const row of (guardians ?? []) as Array<{ guardian_id: string; students: { full_name: string; classes: { name: string } | { name: string }[] | null } | { full_name: string; classes: { name: string } | { name: string }[] | null }[] | null }>) {
        const st = Array.isArray(row.students) ? row.students[0] : row.students;
        if (!st) continue;
        const cls = Array.isArray(st.classes) ? st.classes[0]?.name : st.classes?.name;
        const label = cls ? `${st.full_name} (${cls})` : st.full_name;
        const arr = studentsByGuardian.get(row.guardian_id) ?? [];
        arr.push(label);
        studentsByGuardian.set(row.guardian_id, arr);
      }

      const credByUser = new Map<string, { updated_at: string; password_hint: string | null }>();
      for (const c of (creds ?? []) as Array<{ user_id: string; updated_at: string; password_hint: string | null }>) {
        credByUser.set(c.user_id, { updated_at: c.updated_at, password_hint: c.password_hint });
      }

      const accounts = rows.map((p) => {
        const cred = credByUser.get(p.id);
        return {
          id: p.id,
          full_name: p.full_name,
          email: emailById.get(p.id) ?? null,
          role: p.role,
          is_active: p.is_active,
          classes: (classesByTeacher.get(p.id) ?? []).sort(),
          students: (studentsByGuardian.get(p.id) ?? []).sort(),
          has_password_record: !!cred,
          password_updated_at: cred?.updated_at ?? null,
          password_hint: cred?.password_hint ?? null,
        };
      });

      return NextResponse.json({ ok: true, accounts });
    }

    if (action === "reveal") {
      const userId = String(body.user_id ?? "");
      if (!userId) return bad("user_id wajib.");
      const { data: cred, error } = await admin
        .from("admin_account_credentials")
        .select("encrypted_password")
        .eq("user_id", userId)
        .maybeSingle();
      if (error) return bad(error.message, 500);
      if (!cred?.encrypted_password) return bad("Kredensial belum tercatat untuk akun ini. Gunakan Reset Password.", 404);

      let password: string;
      try {
        password = decryptPassword(String(cred.encrypted_password));
      } catch (e) {
        return bad(e instanceof Error ? e.message : "Gagal mendekripsi kredensial.", 500);
      }

      await admin.from("admin_credential_audit_logs").insert({
        actor_id: adminUserId,
        target_user_id: userId,
        action: "VIEW_PASSWORD",
        metadata: { at: new Date().toISOString() },
      });

      return NextResponse.json({ ok: true, password });
    }

    if (action === "reset_password") {
      const userId = String(body.user_id ?? "");
      const newPassword = String(body.new_password ?? "");
      if (!userId) return bad("user_id wajib.");
      if (newPassword.length < 6) return bad("Password baru minimal 6 karakter.");

      const { data: target } = await admin.from("profiles").select("id, role, full_name").eq("id", userId).maybeSingle();
      if (!target) return bad("Profil akun tidak ditemukan.", 404);
      if (target.role !== "guru" && target.role !== "wali_murid") return bad("Reset password di sini hanya untuk akun Guru/Wali Murid.", 400);

      const { error: updErr } = await admin.auth.admin.updateUserById(userId, { password: newPassword });
      if (updErr) return bad(updErr.message, 400);

      let encrypted: string;
      try {
        encrypted = encryptPassword(newPassword);
      } catch (e) {
        return bad(e instanceof Error ? e.message : "Password sudah direset di Auth, tetapi gagal mengenkripsi catatan kredensial.", 500);
      }

      const { error: upsertErr } = await admin.from("admin_account_credentials").upsert({
        user_id: userId,
        encrypted_password: encrypted,
        password_hint: "direset admin",
        updated_by: adminUserId,
        updated_at: new Date().toISOString(),
      }, { onConflict: "user_id" });
      if (upsertErr) return bad(upsertErr.message, 500);

      await admin.from("admin_credential_audit_logs").insert({
        actor_id: adminUserId,
        target_user_id: userId,
        action: "RESET_PASSWORD",
        metadata: { at: new Date().toISOString() },
      });

      return NextResponse.json({ ok: true, message: `Password ${target.full_name} berhasil direset.` });
    }

    return bad("Aksi tidak dikenal.");
  } catch (err) {
    console.error(err);
    return bad("Terjadi kesalahan server.", 500);
  }
}
