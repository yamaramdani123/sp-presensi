"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { StatusBadge } from "@/components/status-badge";
import { cn, formatTimeID } from "@/lib/utils";
import type { Attendance } from "@/lib/types";

export type CalendarSession = {
  session_date: string;
  class_id: string | null;
  learning_mode: "TATAP_MUKA" | "ONLINE_ATAU_LIBUR";
  notes?: string | null;
};

type Props = {
  initialMonth?: string; // YYYY-MM
  classId?: string;
  studentId?: string;
  showAllClasses?: boolean;
  title?: string;
  description?: string;
};

const STATUS_COLOR: Record<string, string> = {
  HADIR: "bg-status-hadir-soft text-status-hadir-text border-status-hadir",
  SAKIT: "bg-status-sakit-soft text-status-sakit-text border-status-sakit",
  IZIN: "bg-status-izin-soft text-status-izin-text border-status-izin",
  PERLU_VERIFIKASI: "bg-status-nodata-soft text-status-nodata-text border-status-nodata",
  ALPA: "bg-status-alpa-soft text-status-alpa-text border-status-alpa",
  ONLINE_ATAU_LIBUR: "bg-status-nodata-soft text-status-nodata-text border-status-nodata",
};

const DAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function monthLabelID(month: string) {
  const [y, m] = month.split("-").map(Number);
  if (!y || !m) return "Memuat...";
  return new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" }).format(new Date(y, m - 1, 1));
}

function dominantStatus(rows: Attendance[]): string | null {
  if (!rows.length) return null;
  // Priority: ALPA > PERLU_VERIFIKASI > IZIN/SAKIT > HADIR
  const statuses = rows.map((r) => r.status);
  if (statuses.includes("ALPA")) return "ALPA";
  if (statuses.includes("PERLU_VERIFIKASI")) return "PERLU_VERIFIKASI";
  if (statuses.includes("SAKIT")) return "SAKIT";
  if (statuses.includes("IZIN")) return "IZIN";
  return "HADIR";
}

export function AttendanceCalendar({
  initialMonth,
  classId,
  studentId,
  showAllClasses,
  title = "Kalender Presensi",
  description = "Klik tanggal untuk melihat detail kehadiran",
}: Props) {
  // Defer default month to client mount to avoid SSR/client timezone/date mismatch.
  const [month, setMonth] = React.useState(initialMonth ?? "");
  const [attendances, setAttendances] = React.useState<Attendance[]>([]);
  const [sessions, setSessions] = React.useState<CalendarSession[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [selectedDate, setSelectedDate] = React.useState<string | null>(null);

  React.useEffect(() => {
    queueMicrotask(() => setMonth((prev) => prev || new Date().toISOString().slice(0, 7)));
  }, []);

  React.useEffect(() => {
    if (!month) return;
    let active = true;
    const params = new URLSearchParams({ month });
    if (classId && !showAllClasses) params.set("class_id", classId);
    if (studentId) params.set("student_id", studentId);

    queueMicrotask(() => active && setLoading(true));
    fetch(`/api/attendance/calendar?${params.toString()}`)
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        setAttendances(data.attendances ?? []);
        setSessions(data.sessions ?? []);
      })
      .catch(() => {
        if (active) {
          setAttendances([]);
          setSessions([]);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [month, classId, studentId, showAllClasses]);

  const byDate = React.useMemo(() => {
    const map = new Map<string, Attendance[]>();
    for (const a of attendances) {
      const key = a.session_date.slice(0, 10);
      const arr = map.get(key) ?? [];
      arr.push(a);
      map.set(key, arr);
    }
    return map;
  }, [attendances]);

  const sessionByDate = React.useMemo(() => {
    const map = new Map<string, CalendarSession>();
    for (const s of sessions) map.set(s.session_date.slice(0, 10), s);
    return map;
  }, [sessions]);

  const cells = React.useMemo(() => {
    if (!month) return [] as (string | null)[];
    const [y, m] = month.split("-").map(Number);
    if (!y || !m) return [] as (string | null)[];
    const first = new Date(y, m - 1, 1);
    const startOffset = (first.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(y, m, 0).getDate();
    const cells: (string | null)[] = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(`${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
    }
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [month]);

  const selectedRows = selectedDate ? byDate.get(selectedDate) ?? [] : [];
  const selectedSession = selectedDate ? sessionByDate.get(selectedDate) : undefined;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <CalendarIcon className="h-4 w-4 text-primary" /> {title}
            </CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" onClick={() => setMonth((m) => shiftMonth(m, -1))} aria-label="Bulan sebelumnya">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="min-w-[140px] text-center text-sm font-semibold capitalize">
              {monthLabelID(month)}
            </span>
            <Button variant="outline" size="icon" onClick={() => setMonth((m) => shiftMonth(m, 1))} aria-label="Bulan berikutnya">
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {DAYS.map((d) => (
            <div key={d} className="pb-1 text-center text-xs font-medium text-muted-foreground">
              {d}
            </div>
          ))}
          {cells.map((date, idx) => {
            if (!date) return <div key={`empty-${idx}`} className="aspect-square" />;
            const rows = byDate.get(date) ?? [];
            const sess = sessionByDate.get(date);
            const dom = dominantStatus(rows);
            const isLibur = sess?.learning_mode === "ONLINE_ATAU_LIBUR" && rows.length === 0;
            const bg = dom
              ? STATUS_COLOR[dom]
              : isLibur
                ? STATUS_COLOR.ONLINE_ATAU_LIBUR
                : "border-border hover:bg-muted/60";
            const dayNum = Number(date.slice(8, 10));
            return (
              <button
                key={date}
                type="button"
                onClick={() => setSelectedDate(date)}
                className={cn(
                  "aspect-square min-h-[44px] rounded-lg border p-1 text-left transition-all flex flex-col justify-between sm:min-h-[64px] sm:p-2",
                  bg
                )}
                title={rows.length ? `${rows.length} catatan` : isLibur ? "Online / Libur" : "Belum ada data"}
              >
                <span className="text-xs font-semibold sm:text-sm">{dayNum}</span>
                {rows.length > 0 && (
                  <span className="hidden text-[10px] font-medium opacity-80 sm:block">
                    {rows.length} data
                  </span>
                )}
                {isLibur && <span className="hidden text-[10px] font-medium opacity-70 sm:block">Libur</span>}
                {loading && <span className="h-1 w-1 animate-pulse rounded-full bg-current" />}
              </button>
            );
          })}
        </div>
        <div className="mt-4 flex flex-wrap gap-3 text-xs text-muted-foreground">
          {[
            ["Hadir", "bg-status-hadir"],
            ["Izin / Sakit", "bg-status-izin"],
            ["Alpa", "bg-status-alpa"],
            ["Belum Ada Data / Libur", "bg-status-nodata"],
          ].map(([label, cls]) => (
            <span key={label} className="inline-flex items-center gap-1.5">
              <span className={cn("h-2.5 w-2.5 rounded-full", cls)} /> {label}
            </span>
          ))}
        </div>
        {loading && <p className="mt-2 text-xs text-primary">Memuat data kalender...</p>}
      </CardContent>

      <Sheet open={selectedDate !== null} onOpenChange={(o) => !o && setSelectedDate(null)}>
        <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto sm:max-w-lg sm:rounded-t-xl">
          <SheetHeader className="mb-4">
            <SheetTitle className="capitalize">
              {selectedDate
                ? new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(`${selectedDate}T00:00:00`))
                : ""}
            </SheetTitle>
            <SheetDescription>
              {selectedSession?.learning_mode === "ONLINE_ATAU_LIBUR"
                ? "Mode pembelajaran: Online / Libur"
                : `${selectedRows.length} catatan presensi pada tanggal ini`}
            </SheetDescription>
          </SheetHeader>
          {selectedRows.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Tidak ada catatan presensi untuk tanggal ini.
            </p>
          ) : (
            <div className="space-y-2">
              {selectedRows.map((row) => (
                <div key={row.id} className="rounded-lg border border-border p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">
                        {row.target_type === "GURU"
                          ? row.profiles?.full_name ?? "Guru"
                          : row.students?.full_name ?? "Siswa"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {row.created_at ? `Jam ${formatTimeID(row.created_at)} WIB` : ""} ·{" "}
                        {row.method.replace("_", " ")}
                        {row.distance_meters !== null && row.distance_meters !== undefined
                          ? ` · ${Math.round(row.distance_meters)} m dari sekolah`
                          : ""}
                        {row.is_within_radius === true ? " · Dalam radius" : ""}
                        {row.is_within_radius === false ? " · Di luar radius" : ""}
                      </p>
                      {row.notes && <p className="mt-1 text-xs text-muted-foreground italic">Catatan: {row.notes}</p>}
                    </div>
                    <StatusBadge status={row.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </SheetContent>
      </Sheet>
    </Card>
  );
}
