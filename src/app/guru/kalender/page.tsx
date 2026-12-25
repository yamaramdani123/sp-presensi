export const dynamic = "force-dynamic";

import { AppShell } from "@/components/app-shell";
import { AttendanceCalendar } from "@/components/AttendanceCalendar";
import { requireProfile } from "@/lib/auth";

export default async function GuruKalenderPage() {
  const { profile, user, supabase } = await requireProfile(["guru", "admin"]);
  const { data: classes } = await supabase
    .from("classes")
    .select("id, name, homeroom_teacher_id, class_teachers(teacher_id, is_primary)")
    .order("name");
  let classId: string | undefined;
  if (profile.role === "guru") {
    const list = (classes ?? []) as unknown as Array<{
      id: string;
      homeroom_teacher_id: string | null;
      class_teachers?: Array<{ teacher_id: string }> | null;
    }>;
    const mine = list.find((c) => (c.class_teachers ?? []).some((t) => t.teacher_id === user.id) || c.homeroom_teacher_id === user.id);
    classId = mine?.id;
  }

  return (
    <AppShell role={profile.role} title="Kalender Presensi Kelas" subtitle="Pantau kehadiran per tanggal, klik untuk detail" activePath="/guru/kalender" userName={profile.full_name} userEmail={user.email ?? undefined}>
      <AttendanceCalendar
        classId={classId}
        showAllClasses={profile.role === "admin"}
        title="Kalender Kehadiran"
        description="Warna menandakan status dominan pada tanggal tersebut"
      />
    </AppShell>
  );
}
