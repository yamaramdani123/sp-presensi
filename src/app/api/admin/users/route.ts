import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { encryptPassword } from "@/lib/credentials";

type Role = "admin" | "guru" | "wali_murid";

function bad(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

function isEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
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

export async function POST(request: Request) {
  try {
    const { error: authErr, supabase } = await requireAdmin();
    if (authErr) return authErr;

    const body = await request.json();
    const action = String(body.action ?? "");

    if (action === "create_teacher") {
      const fullName = String(body.full_name ?? "").trim();
      const email = String(body.email ?? "").trim().toLowerCase();
      const password = String(body.password ?? "");
      const classId = body.class_id ? String(body.class_id) : "";
      const nipNik = body.nip_nik ? String(body.nip_nik).trim() : null;
      const phone = body.phone ? String(body.phone).trim() : null;

      if (!fullName) return bad("Nama lengkap wajib diisi.");
      if (!email || !isEmail(email)) return bad("Email tidak valid.");
      if (password.length < 6) return bad("Password awal minimal 6 karakter.");

      const classIds: string[] = Array.isArray(body.class_ids)
        ? body.class_ids.map((v: unknown) => String(v)).filter(Boolean)
        : classId ? [classId] : [];
      const uniqueClassIds = [...new Set(classIds)];
      if (uniqueClassIds.length > 0) {
        const { data: clsRows, error: clsErr } = await supabase
          .from("classes")
          .select("id, name")
          .in("id", uniqueClassIds);
        if (clsErr) return bad(clsErr.message, 500);
        if ((clsRows ?? []).length !== uniqueClassIds.length) return bad("Satu atau lebih kelas tidak ditemukan.", 404);
        const { data: taken } = await supabase
          .from("class_teachers")
          .select("class_id")
          .in("class_id", uniqueClassIds);
        if ((taken ?? []).length > 0) {
          const takenId = new Set((taken ?? []).map((t: { class_id: string }) => t.class_id));
          const names = (clsRows ?? []).filter((c: { id: string; name: string }) => takenId.has(c.id)).map((c: { name: string }) => c.name);
          if (names.length > 0) return bad(`Kelas ${names.join(", ")} sudah memiliki wali kelas. Lepas/ubah dulu sebelum menetapkan guru baru.`, 409);
        }
      }

      let admin;
      try {
        admin = createAdminClient();
      } catch (e) {
        return bad(e instanceof Error ? e.message : "Konfigurasi service role belum tersedia.", 500);
      }

      const { data: created, error: createErr } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName, role: "guru" },
      });

      if (createErr) {
        const msg = (createErr.message || "").toLowerCase();
        if (msg.includes("already") || msg.includes("exists") || msg.includes("registered")) {
          return bad("Email sudah terdaftar. Gunakan email lain.", 409);
        }
        return bad(createErr.message, 400);
      }

      const userId = created.user?.id;
      if (!userId) return bad("Gagal membuat akun guru (user ID kosong).", 500);

      const { error: profileErr } = await admin
        .from("profiles")
        .upsert({
          id: userId,
          full_name: fullName,
          role: "guru" satisfies Role,
          nip_nik: nipNik || null,
          phone: phone || null,
          is_active: true,
        }, { onConflict: "id" });

      if (profileErr) {
        await admin.auth.admin.deleteUser(userId); // rollback to avoid orphan
        return bad(`Gagal menyimpan profil guru: ${profileErr.message}`, 500);
      }

      if (uniqueClassIds.length > 0) {
        const rows = uniqueClassIds.map((cid) => ({ class_id: cid, teacher_id: userId, is_primary: true }));
        const { error: mapErr } = await admin.from("class_teachers").insert(rows);
        if (mapErr) {
          return bad(`Akun guru dibuat, tetapi gagal menetapkan wali kelas: ${mapErr.message}`, 500);
        }
      }

      // Store encrypted credential record for admin management (best-effort but reported)
      let credWarning: string | null = null;
      try {
        const { data: actor } = await supabase.auth.getUser();
        const actorId = actor.user?.id ?? null;
        const encrypted = encryptPassword(password);
        const { error: credErr } = await admin.from("admin_account_credentials").upsert({
          user_id: userId,
          encrypted_password: encrypted,
          password_hint: "set saat pembuatan akun",
          updated_by: actorId,
          updated_at: new Date().toISOString(),
        }, { onConflict: "user_id" });
        if (credErr) credWarning = `Kredensial tidak tersimpan: ${credErr.message}`;
        else {
          await admin.from("admin_credential_audit_logs").insert({
            actor_id: actorId,
            target_user_id: userId,
            action: "CREATE_ACCOUNT",
            metadata: { role: "guru", email },
          });
        }
      } catch (e) {
        credWarning = e instanceof Error ? e.message : "Gagal menyimpan catatan kredensial.";
      }

      return NextResponse.json({
        ok: true,
        message: credWarning ? `Akun guru berhasil dibuat. (${credWarning})` : "Akun guru berhasil dibuat.",
        data: { id: userId, full_name: fullName, email, role: "guru", class_id: uniqueClassIds[0] || null, class_ids: uniqueClassIds },
      });
    }

    if (action === "set_profile_active") {
      const profileId = String(body.profile_id ?? "");
      const isActive = Boolean(body.is_active);
      if (!profileId) return bad("profile_id wajib.");
      const { error } = await supabase.from("profiles").update({ is_active: isActive }).eq("id", profileId);
      if (error) return bad(error.message, 500);
      return NextResponse.json({ ok: true, message: isActive ? "Akun diaktifkan." : "Akun dinonaktifkan." });
    }

    return bad("Aksi tidak dikenal.");
  } catch (err) {
    console.error(err);
    return bad("Terjadi kesalahan server.", 500);
  }
}
