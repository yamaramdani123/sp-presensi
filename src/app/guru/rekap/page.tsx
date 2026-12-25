export const dynamic = "force-dynamic";

import { AppShell } from "@/components/app-shell";
import { RecapClient } from "@/components/recap-client";
import { requireProfile } from "@/lib/auth";
import type { ClassRow } from "@/lib/types";

export default async function GuruRekapPage() {
  const { supabase, user, profile } = await requireProfile(["guru", "admin"]);
  const { data: classes } = await supabase.from("classes").select("*, class_teachers(teacher_id, is_primary, profiles:teacher_id(id, full_name))").order("name");
  let classList = (classes ?? []) as ClassRow[];
  if (profile.role === "guru") classList = classList.filter((c) => (c.class_teachers ?? []).some((t) => t.teacher_id === user.id) || c.homeroom_teacher_id === user.id);

  return (
    <AppShell role={profile.role} title="Rekap Presensi Kelas" subtitle="Ringkasan harian, mingguan, bulanan, tahunan + export" activePath="/guru/rekap" userName={profile.full_name} userEmail={user.email ?? undefined}>
      <RecapClient classes={classList} initialClassId={classList[0]?.id} title="Rekap Kelas" />
    </AppShell>
  );
}
