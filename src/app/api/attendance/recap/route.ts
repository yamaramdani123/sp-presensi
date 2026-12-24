import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

function bad(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return bad("Unauthorized", 401);

    const { searchParams } = new URL(request.url);
    const period = searchParams.get("period") || "monthly";
    const date = searchParams.get("date") || new Date().toISOString().slice(0, 10);
    const classId = searchParams.get("class_id") || null;
    const studentId = searchParams.get("student_id") || null;

    if (!["daily", "weekly", "monthly", "yearly"].includes(period)) {
      return bad("period harus daily|weekly|monthly|yearly");
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return bad("Format date harus YYYY-MM-DD");

    // Use Postgres recap function
    const { data, error } = await supabase.rpc("recap_attendance", {
      p_period: period,
      p_date: date,
      p_class_id: classId,
      p_student_id: studentId,
    });
    if (error) return bad(error.message, 500);

    // Trend series (buckets) for charts: daily counts over the chosen period
    const start = new Date(`${date}T00:00:00`);
    let startDate = new Date(start);
    let endDate = new Date(start);
    if (period === "daily") {
      // no change
    } else if (period === "weekly") {
      const day = (start.getDay() + 6) % 7; // Monday = 0
      startDate.setDate(start.getDate() - day);
      endDate.setDate(startDate.getDate() + 6);
    } else if (period === "monthly") {
      startDate = new Date(start.getFullYear(), start.getMonth(), 1);
      endDate = new Date(start.getFullYear(), start.getMonth() + 1, 0);
    } else if (period === "yearly") {
      startDate = new Date(start.getFullYear(), 0, 1);
      endDate = new Date(start.getFullYear(), 11, 31);
    }

    const toDate = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

    let trendQuery = supabase
      .from("attendances")
      .select("session_date, status")
      .gte("session_date", toDate(startDate))
      .lte("session_date", toDate(endDate))
      .eq("target_type", "SISWA");
    if (classId) trendQuery = trendQuery.eq("class_id", classId);
    if (studentId) trendQuery = trendQuery.eq("student_id", studentId);
    const { data: rawTrend } = await trendQuery;

    const buckets = new Map<string, { date: string; HADIR: number; SAKIT: number; IZIN: number; ALPA: number; PERLU_VERIFIKASI: number }>();
    // Initialize all days in range for line/bar continuity
    const cur = new Date(startDate);
    while (cur <= endDate) {
      const key = toDate(cur);
      if (buckets.size < 120) {
        buckets.set(key, { date: key, HADIR: 0, SAKIT: 0, IZIN: 0, ALPA: 0, PERLU_VERIFIKASI: 0 });
      }
      cur.setDate(cur.getDate() + 1);
    }
    for (const r of rawTrend ?? []) {
      const key = r.session_date;
      if (!buckets.has(key)) continue;
      const st = r.status as keyof Omit<typeof buckets extends Map<string, infer V> ? V : never, "date">;
      if (st in buckets.get(key)!) {
        buckets.get(key)![st] += 1;
      }
    }
    const trend = Array.from(buckets.values()).sort((a, b) => a.date.localeCompare(b.date));

    const totals = ((data ?? []) as Array<Record<string, number>>).reduce(
      (acc: { hadir: number; sakit: number; izin: number; alpa: number; perlu_verifikasi: number; total: number }, row) => ({
        hadir: acc.hadir + Number(row.hadir),
        sakit: acc.sakit + Number(row.sakit),
        izin: acc.izin + Number(row.izin),
        alpa: acc.alpa + Number(row.alpa),
        perlu_verifikasi: acc.perlu_verifikasi + Number(row.perlu_verifikasi),
        total: acc.total + Number(row.total),
      }),
      { hadir: 0, sakit: 0, izin: 0, alpa: 0, perlu_verifikasi: 0, total: 0 }
    );

    return NextResponse.json({
      ok: true,
      period,
      date,
      class_id: classId,
      student_id: studentId,
      totals,
      hadir_pct: totals.total > 0 ? Math.round((totals.hadir / totals.total) * 10000) / 100 : 0,
      rows: data ?? [],
      trend,
    });
  } catch (err) {
    console.error(err);
    return bad("Terjadi kesalahan server", 500);
  }
}
