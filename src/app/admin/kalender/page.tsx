export const dynamic = "force-dynamic";

import { AppShell } from "@/components/app-shell";
import { AttendanceCalendar } from "@/components/AttendanceCalendar";
import { requireProfile } from "@/lib/auth";

export default async function AdminKalenderPage() {
  const { profile, user } = await requireProfile(["admin"]);
  return (
    <AppShell role={profile.role} title="Kalender Seluruh Kelas" subtitle="Pantau kehadiran seluruh kelas SDN Pasawahan 1" activePath="/admin/kalender" userName={profile.full_name} userEmail={user.email ?? undefined}>
      <AttendanceCalendar showAllClasses title="Kalender Presensi Seluruh Kelas" description="Klik tanggal untuk melihat detail kehadiran tanpa reload" />
    </AppShell>
  );
}
