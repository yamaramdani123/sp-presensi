import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { encryptPassword } from "@/lib/credentials";

function bad(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

function isEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const fullName = String(body.full_name ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const studentId = String(body.student_id ?? "").trim();
    const relation = String(body.relation ?? "orang_tua").trim() || "orang_tua";

    // Force role to wali_murid only (public registration)
    if (!fullName) return bad("Nama lengkap wajib diisi.");
    if (!email || !isEmail(email)) return bad("Email tidak valid.");
    if (password.length < 6) return bad("Password minimal 6 karakter.");
    if (!studentId) return bad("Pilih siswa (anak) yang terdaftar.");

    let admin;
    try {
      admin = createAdminClient();
    } catch (e) {
      return bad(e instanceof Error ? e.message : "Konfigurasi server belum lengkap.", 500);
    }

    // Validate selected student exists (and get label for notification)
    const { data: student, error: studentErr } = await admin
      .from("students")
      .select("id, full_name, class_id, classes(name)")
      .eq("id", studentId)
      .eq("is_active", true)
      .maybeSingle();
    if (studentErr) return bad(studentErr.message, 500);
    if (!student) return bad("Data siswa tidak ditemukan. Pilih siswa yang valid.", 400);
    const studentLabel = `${(student as { full_name: string; classes?: { name?: string } | { name?: string }[] | null }).full_name}${
      (() => { const c = (student as { classes?: { name?: string } | { name?: string }[] | null }).classes; const name = Array.isArray(c) ? c[0]?.name : c?.name; return name ? ` (${name})` : ""; })()
    }`;

    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName, role: "wali_murid" },
    });

    if (createErr) {
      const msg = (createErr.message || "").toLowerCase();
      if (msg.includes("already") || msg.includes("exists") || msg.includes("registered")) {
        return bad("Email sudah terdaftar. Silakan masuk.", 409);
      }
      return bad(createErr.message, 400);
    }

    const userId = created.user?.id;
    if (!userId) return bad("Gagal membuat akun.", 500);

    const { error: profileErr } = await admin.from("profiles").upsert({
      id: userId,
      full_name: fullName,
      role: "wali_murid",
      is_active: false, // antrean verifikasi admin (pending)
    }, { onConflict: "id" });

    if (profileErr) {
      // rollback auth user to avoid orphan account
      await admin.auth.admin.deleteUser(userId);
      return bad(`Gagal menyimpan profil wali murid: ${profileErr.message}`, 500);
    }

    // Save guardian-student relation (uses service role; RLS-safe). Roll back on failure.
    const { error: linkErr } = await admin.from("student_guardians").upsert({
      guardian_id: userId,
      student_id: studentId,
      relation,
    }, { onConflict: "guardian_id,student_id" });
    if (linkErr) {
      await admin.from("profiles").delete().eq("id", userId);
      await admin.auth.admin.deleteUser(userId);
      return bad(`Gagal menyimpan relasi wali-siswa: ${linkErr.message}`, 500);
    }

    // Best-effort: store encrypted credential record for admin management (server-side only).
    try {
      const encrypted = encryptPassword(password);
      await admin.from("admin_account_credentials").upsert({
        user_id: userId,
        encrypted_password: encrypted,
        password_hint: "set saat registrasi wali murid",
        updated_by: null,
        updated_at: new Date().toISOString(),
      }, { onConflict: "user_id" });
      await admin.from("admin_credential_audit_logs").insert({
        actor_id: null,
        target_user_id: userId,
        action: "CREATE_ACCOUNT",
        metadata: { role: "wali_murid", email, source: "self_register" },
      });
    } catch (e) {
      // Registration should still succeed; admin can use Reset Password later.
      console.error("credential record store failed:", e);
    }

    // Best-effort: create admin notification (realtime will pick this up).
    try {
      const { error: notifErr } = await admin.from("admin_notifications").insert({
        type: "wali_baru",
        title: "Pendaftaran wali murid baru",
        message: `${fullName} (${email}) mendaftar sebagai wali ${studentLabel}. Menunggu verifikasi.`,
        target_url: "/admin/pengaturan?tab=verifikasi",
        is_read: false,
        metadata: { user_id: userId, email, full_name: fullName, student_id: studentId, student_label: studentLabel },
      });
      if (notifErr) console.error("admin notification insert failed:", notifErr.message);
    } catch (e) {
      console.error("admin notification insert failed:", e);
    }

    return NextResponse.json({
      ok: true,
      message: "Pendaftaran berhasil. Akun wali murid menunggu verifikasi admin sebelum bisa masuk.",
    });
  } catch (err) {
    console.error(err);
    return bad("Terjadi kesalahan server.", 500);
  }
}
