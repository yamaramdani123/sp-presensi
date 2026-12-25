"use client";

import * as React from "react";
import { BellRing, RefreshCw } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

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

function typeLabel(t: PendingNote["note_type"]) {
  if (t === "IZIN") return "Izin";
  if (t === "SAKIT") return "Sakit";
  return "Info";
}

function typeClass(t: PendingNote["note_type"]) {
  if (t === "SAKIT") return "bg-status-sakit-soft text-status-sakit-text border-status-sakit/30";
  if (t === "IZIN") return "bg-status-izin-soft text-status-izin-text border-status-izin/30";
  return "bg-primary-soft text-primary border-primary/20";
}

function fmt(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
}

export function GuardianNotesPending() {
  const [open, setOpen] = React.useState(false);
  const [notes, setNotes] = React.useState<PendingNote[]>([]);
  const [loading, setLoading] = React.useState(false);

  const refresh = React.useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch("/api/guardian-notes/pending", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        const msg = data?.error || "Gagal memuat catatan wali pending";
        console.error("[guardian-notes/pending] fetch failed:", msg, data);
        return;
      }
      setNotes(Array.isArray(data.notes) ? (data.notes as PendingNote[]) : []);
    } catch (err) {
      console.error("[guardian-notes/pending] fetch error:", err);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  React.useEffect(() => { void refresh(true); }, [refresh]);

  React.useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel("guardian-notes-pending")
      .on("postgres_changes", { event: "*", schema: "public", table: "guardian_notes" }, () => {
        void refresh(true);
      })
      .subscribe((status) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          console.error("[guardian-notes/pending] realtime subscription status:", status);
        }
      });
    return () => { void supabase.removeChannel(channel); };
  }, [refresh]);

  const count = notes.length;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => { setOpen((v) => !v); if (!open) void refresh(true); }}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0B1020]/80 backdrop-blur-xl text-[#94A3B8] transition-colors hover:bg-white/[0.06] hover:text-foreground"
        aria-label="Catatan izin/sakit wali pending"
        title="Catatan wali pending"
      >
        <BellRing className="h-4 w-4" />
        {count > 0 && (
          <span className="absolute -right-1 -top-1 inline-flex min-w-[18px] items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-semibold leading-4 text-[#05070B] ring-2 ring-[#0C1017]">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </button>

      {open && (
        <>
          <button type="button" className="fixed inset-0 z-30 cursor-default" aria-label="Tutup" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-40 mt-2 w-[min(360px,calc(100vw-2rem))] rounded-xl border border-white/[0.08] bg-[#0B1020]/80 backdrop-blur-xl p-3 shadow-2xl shadow-black/40">
            <div className="mb-2 flex items-center justify-between gap-2 border-b border-border pb-2.5">
              <div>
                <p className="text-sm font-semibold">Catatan Wali (Pending)</p>
                <p className="text-[11px] text-muted-foreground">{count} catatan menunggu verifikasi</p>
              </div>
              <button type="button" onClick={() => void refresh()} className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs text-primary hover:bg-primary-soft" disabled={loading}>
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Muat
              </button>
            </div>

            <div className="max-h-80 space-y-2 overflow-auto pr-1">
              {notes.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">Tidak ada catatan izin/sakit pending.</p>
              ) : (
                notes.map((n) => (
                  <div key={n.id} className="rounded-lg border border-border bg-background px-3 py-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-foreground">{n.student_name} <span className="font-normal text-muted-foreground">· Kelas {n.class_name}</span></p>
                        <p className="text-[10px] text-muted-foreground">Dari: {n.guardian_name} · {fmt(n.created_at)}</p>
                      </div>
                      <span className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${typeClass(n.note_type)}`}>{typeLabel(n.note_type)}</span>
                    </div>
                    <p className="mt-1.5 text-xs text-foreground whitespace-pre-wrap break-words">{n.message}</p>
                    <p className="mt-1 text-[10px] text-muted-foreground">Tanggal: {n.session_date} · Status: PENDING</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
