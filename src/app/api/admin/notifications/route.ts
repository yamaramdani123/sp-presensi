import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

function bad(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

function isMissingTable(message?: string | null) {
  const text = (message ?? "").toLowerCase();
  return text.includes("could not find the table") || text.includes("does not exist") || text.includes("42p01");
}

async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: bad("Unauthorized", 401), supabase: null as Awaited<ReturnType<typeof createClient>> | null };
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile || !profile.is_active || profile.role !== "admin") {
    return { error: bad("Hanya admin", 403), supabase: null as Awaited<ReturnType<typeof createClient>> | null };
  }
  return { error: null, supabase };
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdmin();
    if (auth.error || !auth.supabase) return auth.error ?? bad("Unauthorized", 401);
    // Gunakan client user (RLS): tabel admin_notifications memberi akses select/update
    // untuk authenticated admin, tanpa bergantung pada grant service_role.
    const supabase = auth.supabase;

    const body = await request.json().catch(() => ({}));
    const action = String(body.action ?? "list");

    if (action === "list") {
      const [{ data: notifs, error: nErr }, { count: pendingWaliCount, error: wErr }, { count: pendingAttendanceCount, error: aErr }] =
        await Promise.all([
          supabase
            .from("admin_notifications")
            .select("id, type, title, message, target_url, is_read, created_at, metadata")
            .order("created_at", { ascending: false })
            .limit(20),
          supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "wali_murid").eq("is_active", false),
          supabase.from("attendances").select("id", { count: "exact", head: true }).eq("status", "PERLU_VERIFIKASI"),
        ]);
      if (nErr && !isMissingTable(nErr.message)) return bad(nErr.message, 500);
      if (wErr) return bad(wErr.message, 500);
      if (aErr) return bad(aErr.message, 500);

      const items = notifs ?? [];
      const unreadCount = items.filter((n: { is_read: boolean }) => !n.is_read).length;
      return NextResponse.json({
        ok: true,
        notifications: items,
        unreadCount,
        pendingWaliCount: pendingWaliCount ?? 0,
        pendingAttendanceCount: pendingAttendanceCount ?? 0,
        pendingTotal: (pendingWaliCount ?? 0) + (pendingAttendanceCount ?? 0),
      });
    }

    if (action === "mark_read") {
      const id = body.id as number | undefined;
      const query = supabase.from("admin_notifications").update({ is_read: true });
      const { error } = id ? await query.eq("id", id) : await query.eq("is_read", false);
      if (error && !isMissingTable(error.message)) return bad(error.message, 500);
      return NextResponse.json({ ok: true });
    }

    return bad("Aksi tidak dikenal.");
  } catch (err) {
    console.error(err);
    return bad("Terjadi kesalahan server.", 500);
  }
}
