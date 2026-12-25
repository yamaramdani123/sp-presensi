"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, CheckCheck, RefreshCw } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

type Notif = {
  id: number;
  type: string;
  title: string;
  message: string;
  target_url: string | null;
  is_read: boolean;
  created_at: string;
};

type PendingNote = {
  id: string;
  session_date: string;
  note_type: "IZIN" | "SAKIT" | "INFO";
  message: string;
  status: "PENDING" | "DIBACA" | "DITINDAK";
  created_at: string;
  student_name: string;
  class_name: string;
  guardian_name: string;
};

type Summary = {
  notifications: Notif[];
  unreadCount: number;
  pendingWaliCount: number;
  pendingAttendanceCount: number;
  pendingTotal: number;
};

const EMPTY: Summary = {
  notifications: [],
  unreadCount: 0,
  pendingWaliCount: 0,
  pendingAttendanceCount: 0,
  pendingTotal: 0,
};

function noteTypeLabel(t: PendingNote["note_type"]) {
  if (t === "IZIN") return "Izin";
  if (t === "SAKIT") return "Sakit";
  return "Info";
}
function noteTypeClass(t: PendingNote["note_type"]) {
  if (t === "SAKIT") return "bg-status-sakit-soft text-status-sakit-text border-status-sakit/30";
  if (t === "IZIN") return "bg-status-izin-soft text-status-izin-text border-status-izin/30";
  return "bg-primary-soft text-primary border-primary/20";
}
function fmt(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
}

export function AdminNotifications() {
  const [open, setOpen] = React.useState(false);
  const [summary, setSummary] = React.useState<Summary>(EMPTY);
  const [pendingNotes, setPendingNotes] = React.useState<PendingNote[]>([]);
  const [loading, setLoading] = React.useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const knownIds = React.useRef<Set<number>>(new Set());
  const knownNoteIds = React.useRef<Set<string>>(new Set());
  const initialized = React.useRef(false);
  const notesInitialized = React.useRef(false);

  const refresh = React.useCallback(async (opts?: { silent?: boolean; toastNew?: boolean }) => {
    if (!opts?.silent) setLoading(true);
    try {
      const [notifRes, notesRes] = await Promise.all([
        fetch("/api/admin/notifications", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "list" }),
        }),
        fetch("/api/guardian-notes/pending", { cache: "no-store" }),
      ]);

      const data = (await notifRes.json().catch(() => ({}))) as Partial<Summary> & { error?: string };
      if (!notifRes.ok) {
        console.error("[admin-notifications] gagal memuat notifikasi:", data.error || notifRes.statusText);
        throw new Error(data.error || "Gagal memuat notifikasi");
      }

      const notesData = (await notesRes.json().catch(() => ({}))) as { ok?: boolean; notes?: PendingNote[]; error?: string };
      if (!notesRes.ok || !notesData?.ok) {
        console.error("[admin-notifications] gagal memuat guardian_notes pending:", notesData?.error || notesRes.statusText);
      }
      const nextNotes = Array.isArray(notesData?.notes) ? (notesData.notes as PendingNote[]) : [];

      const next: Summary = {
        notifications: (data.notifications ?? []) as Notif[],
        unreadCount: Number(data.unreadCount ?? 0),
        pendingWaliCount: Number(data.pendingWaliCount ?? 0),
        pendingAttendanceCount: Number(data.pendingAttendanceCount ?? 0),
        pendingTotal: Number(data.pendingTotal ?? 0),
      };

      // Toast for genuinely new wali_baru notifications (not on first load).
      if (opts?.toastNew && initialized.current) {
        for (const n of next.notifications) {
          if (!knownIds.current.has(n.id) && !n.is_read && n.type === "wali_baru") {
            toast.info(n.message || "Pendaftaran wali murid baru menunggu verifikasi.", {
              action: {
                label: "Buka Verifikasi",
                onClick: () => router.push(n.target_url || "/admin/pengaturan?tab=verifikasi"),
              },
            });
          }
        }
      }
      // Toast for newly arrived guardian notes (after initial load).
      if (opts?.toastNew && notesInitialized.current) {
        for (const n of nextNotes) {
          if (!knownNoteIds.current.has(n.id)) {
            toast.info(`Catatan ${noteTypeLabel(n.note_type)} baru dari wali ${n.student_name}.`);
          }
        }
      }

      next.notifications.forEach((n) => knownIds.current.add(n.id));
      nextNotes.forEach((n) => knownNoteIds.current.add(n.id));
      initialized.current = true;
      notesInitialized.current = true;
      setSummary(next);
      setPendingNotes(nextNotes);

      // Combined badge total: admin notifications/pending items + pending guardian notes.
      const combinedTotal = next.pendingTotal + next.unreadCount + nextNotes.length;
      window.dispatchEvent(new CustomEvent("admin:pending-counts", {
        detail: { pendingTotal: combinedTotal, pendingWaliCount: next.pendingWaliCount, pendingAttendanceCount: next.pendingAttendanceCount, pendingNotesCount: nextNotes.length },
      }));
    } catch (e) {
      console.error("[admin-notifications] refresh error:", e);
    } finally {
      if (!opts?.silent) setLoading(false);
    }
  }, [router]);

  React.useEffect(() => { queueMicrotask(() => void refresh({ silent: true })); }, [refresh, pathname]);

  React.useEffect(() => {
    // Polling fallback (lightweight) in case realtime isn't enabled on the table.
    const t = window.setInterval(() => { void refresh({ silent: true, toastNew: true }); }, 20000);
    return () => window.clearInterval(t);
  }, [refresh]);

  React.useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel("admin-notifications-combined")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "admin_notifications" }, () => {
        void refresh({ silent: true, toastNew: true });
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "profiles", filter: "role=eq.wali_murid" }, () => {
        void refresh({ silent: true, toastNew: true });
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "profiles", filter: "role=eq.wali_murid" }, () => {
        void refresh({ silent: true });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "attendances" }, () => {
        void refresh({ silent: true });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "guardian_notes" }, () => {
        void refresh({ silent: true, toastNew: true });
      })
      .subscribe((status) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          console.error("[admin-notifications] realtime subscription status:", status);
        }
      });
    return () => { void supabase.removeChannel(channel); };
  }, [refresh]);

  async function markRead(id?: number) {
    try {
      const res = await fetch("/api/admin/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark_read", id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) console.error("[admin-notifications] mark_read failed:", data?.error || res.statusText);
    } catch (err) {
      console.error("[admin-notifications] mark_read error:", err);
    }
    await refresh({ silent: true });
  }

  // Single badge: unread admin notifications + pending wali/attendance + pending guardian notes.
  const badgeCount = summary.unreadCount + summary.pendingWaliCount + summary.pendingAttendanceCount + pendingNotes.length;
  const hasAny = summary.notifications.length > 0 || pendingNotes.length > 0;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => { setOpen((v) => !v); if (!open) void refresh({ silent: true }); }}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0B1020]/80 backdrop-blur-xl text-[#94A3B8] transition-colors hover:bg-white/[0.06] hover:text-foreground"
        aria-label="Notifikasi admin"
        title="Notifikasi"
      >
        <Bell className="h-4 w-4" />
        {badgeCount > 0 && (
          <span className="absolute -right-1 -top-1 inline-flex min-w-[18px] items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-semibold leading-4 text-[#05070B] ring-2 ring-[#0C1017]">
            {badgeCount > 99 ? "99+" : badgeCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <button type="button" className="fixed inset-0 z-30 cursor-default" aria-label="Tutup notifikasi" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-40 mt-2 w-[min(380px,calc(100vw-2rem))] rounded-xl border border-white/[0.08] bg-[#0B1020]/80 backdrop-blur-xl p-3 shadow-2xl shadow-black/40">
            <div className="mb-2 flex items-center justify-between gap-2 border-b border-border pb-2.5">
              <div>
                <p className="text-sm font-semibold">Notifikasi Admin</p>
                <p className="text-[11px] text-muted-foreground">
                  {pendingNotes.length} catatan wali pending · {summary.pendingWaliCount} wali pending · {summary.pendingAttendanceCount} presensi perlu verifikasi
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => void refresh()} className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs text-primary hover:bg-primary-soft" disabled={loading} title="Muat ulang">
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                </button>
                {summary.unreadCount > 0 && (
                  <Button size="sm" variant="ghost" className="h-8 px-2 text-xs text-primary" onClick={() => void markRead()}>
                    <CheckCheck className="h-3.5 w-3.5" /> Tandai dibaca
                  </Button>
                )}
              </div>
            </div>

            <div className="max-h-96 space-y-3 overflow-auto pr-1">
              {/* Section: Guardian notes pending */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Catatan Wali Murid (PENDING)</p>
                  <span className="rounded-full bg-status-izin-soft px-2 py-0.5 text-[10px] font-semibold text-status-izin-text">{pendingNotes.length}</span>
                </div>
                {pendingNotes.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border px-3 py-2 text-center text-[11px] text-muted-foreground">Tidak ada catatan wali pending.</p>
                ) : (
                  <div className="space-y-2">
                    {pendingNotes.map((n) => (
                      <div key={n.id} className="rounded-lg border border-border bg-background px-3 py-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-foreground">{n.student_name} <span className="font-normal text-muted-foreground">· Kelas {n.class_name}</span></p>
                            <p className="text-[10px] text-muted-foreground">Dari: {n.guardian_name} · {fmt(n.created_at)}</p>
                          </div>
                          <span className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${noteTypeClass(n.note_type)}`}>{noteTypeLabel(n.note_type)}</span>
                        </div>
                        <p className="mt-1.5 text-xs text-foreground whitespace-pre-wrap break-words">{n.message}</p>
                        <p className="mt-1 text-[10px] text-muted-foreground">Tanggal: {n.session_date} · Status: PENDING</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Section: Admin notifications / attendance verification */}
              <div className="border-t border-border pt-2">
                <div className="mb-1.5 flex items-center justify-between">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Presensi Perlu Verifikasi</p>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">{summary.pendingAttendanceCount + summary.notifications.length}</span>
                </div>
                {summary.notifications.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border px-3 py-2 text-center text-[11px] text-muted-foreground">
                    {summary.pendingAttendanceCount > 0 || summary.pendingWaliCount > 0
                      ? `Ada ${summary.pendingWaliCount} wali pending dan ${summary.pendingAttendanceCount} presensi perlu verifikasi. Buka Pengaturan untuk menindaklanjuti.`
                      : "Belum ada notifikasi admin baru."}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {summary.notifications.map((n) => (
                      <div key={n.id} className={`rounded-lg border px-3 py-2 ${n.is_read ? "border-border bg-background" : "border-primary-border bg-primary-soft"}`}>
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-medium leading-snug text-foreground">{n.message || n.title}</p>
                          {!n.is_read && <span className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-primary" />}
                        </div>
                        <div className="mt-1 flex items-center justify-between gap-2">
                          <span className="text-[10px] text-muted-foreground">{new Date(n.created_at).toLocaleString("id-ID")}</span>
                          <div className="flex items-center gap-2">
                            {!n.is_read && (
                              <button type="button" className="text-[10px] text-muted-foreground underline" onClick={() => void markRead(n.id)}>
                                Dibaca
                              </button>
                            )}
                            {n.target_url && (
                              <Link href={n.target_url} className="text-[10px] font-semibold text-primary hover:underline" onClick={() => setOpen(false)}>
                                Buka
                              </Link>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {!hasAny && summary.pendingAttendanceCount === 0 && summary.pendingWaliCount === 0 && (
                <p className="py-2 text-center text-xs text-muted-foreground">Belum ada notifikasi baru.</p>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export function AdminPendingBadge({ className = "" }: { className?: string }) {
  const [count, setCount] = React.useState(0);
  React.useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<{ pendingTotal?: number }>).detail;
      setCount(Number(detail?.pendingTotal ?? 0));
    };
    window.addEventListener("admin:pending-counts", handler);
    return () => window.removeEventListener("admin:pending-counts", handler);
  }, []);
  if (count <= 0) return null;
  return (
    <span className={`inline-flex min-w-[18px] items-center justify-center rounded-full bg-status-alpa px-1 text-[10px] font-semibold leading-4 text-white ${className}`}>
      {count > 99 ? "99+" : count}
    </span>
  );
}
