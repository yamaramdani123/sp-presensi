"use client";

import * as React from "react";
import { toast } from "sonner";
import { Camera, ScanLine, Keyboard, CheckCircle2, AlertTriangle, History, Loader2, Users, CalendarCheck2, Clock3 } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { StatCard } from "@/components/stat-card";
import { EmptyState } from "@/components/ui-state";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/status-badge";
import { SchoolLocationCard, useSchoolLocation } from "@/components/school-location-card";
import { formatTimeID } from "@/lib/utils";
import type { Attendance, LearningMode, Role, SchoolSettings } from "@/lib/types";

type ScanResult = {
  id: string;
  status: string;
  message: string;
  student?: string;
  distance?: number;
  isWithinRadius?: boolean;
  time: string;
};

export type GuruTodaySummary = {
  hadir: number;
  izinSakit: number;
  alpa: number;
  perluVerifikasi: number;
};

export function GuruScanClient({
  role,
  userName,
  userEmail,
  className,
  summary,
  settings,
  learningMode,
  recent,
}: {
  role: Role;
  userName: string;
  userEmail?: string;
  className?: string;
  summary?: GuruTodaySummary;
  settings: SchoolSettings;
  learningMode: LearningMode;
  recent: Attendance[];
}) {
  const gps = useSchoolLocation({
    latitude: Number(settings.latitude),
    longitude: Number(settings.longitude),
    radiusMeters: Number(settings.radius_meters),
  });
  const [manualCode, setManualCode] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [cameraActive, setCameraActive] = React.useState(false);
  const [cameraBusy, setCameraBusy] = React.useState(false);
  const [cameraError, setCameraError] = React.useState<string | null>(null);
  const [history, setHistory] = React.useState<ScanResult[]>([]);
  const scannerRef = React.useRef<{ stop: () => Promise<void>; clear: () => void } | null>(null);
  const processingRef = React.useRef(false);

  const isLibur = learningMode === "ONLINE_ATAU_LIBUR";

  async function submitScan(barcodeCode: string) {
    const code = barcodeCode.trim();
    if (!code) return;
    if (submitting || processingRef.current) return;
    processingRef.current = true;
    setSubmitting(true);
    try {
      if (gps.latitude === null || gps.longitude === null) {
        if (gps.errorCode === 3) {
          toast.error("GPS timeout (izin bisa sudah diberikan). Tekan 'Coba Lagi' di kartu Live GPS, lalu scan ulang.");
        } else {
          toast.error("GPS belum tersedia. Pastikan izin lokasi aktif, lalu coba lagi.");
        }
        return;
      }
      const res = await fetch("/api/attendance/check-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target_type: "SISWA",
          method: "SCAN_BARCODE",
          barcode_code: code,
          latitude: gps.latitude,
          longitude: gps.longitude,
          accuracy_meters: gps.accuracyMeters,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Gagal memproses scan");
        return;
      }
      const ev = data.evaluation;
      const result: ScanResult = {
        id: data.data?.id ?? String(Date.now()),
        status: ev.status,
        message: data.message,
        student: data.data?.students?.full_name ?? code,
        distance: ev.distance_meters,
        isWithinRadius: ev.is_within_radius,
        time: formatTimeID(new Date()),
      };
      setHistory((prev) => [result, ...prev].slice(0, 10));
      if (ev.is_within_radius) {
        toast.success(`${result.student} · HADIR (${Math.round(ev.distance_meters)} m)`);
      } else {
        toast.warning(`${result.student} · PERLU VERIFIKASI (${Math.round(ev.distance_meters)} m)`);
      }
      setManualCode("");
    } catch {
      toast.error("Gagal menghubungi server");
    } finally {
      setSubmitting(false);
      processingRef.current = false;
    }
  }

  async function startCamera() {
    if (cameraBusy || cameraActive) return;
    setCameraError(null);
    if (isLibur) {
      toast.warning("Mode ONLINE / LIBUR aktif — kamera tetap bisa dinyalakan untuk uji coba/keperluan khusus.");
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      const msg = "Browser tidak mendukung akses kamera / harus diakses lewat HTTPS.";
      setCameraError(msg);
      setCameraActive(false);
      return;
    }
    setCameraBusy(true);
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const scanner = new Html5Qrcode("qr-reader");
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 240, height: 160 }, aspectRatio: 1.33 },
        (decodedText) => {
          void submitScan(decodedText);
        },
        () => {
          // ignore per-frame decode errors
        }
      );
      setCameraActive(true);
      toast.success("Kamera aktif. Arahkan ke barcode/QR kartu siswa.");
    } catch (err) {
      console.error(err);
      // Ensure no leftover scanner/stream if start failed partway.
      try {
        if (scannerRef.current) {
          await scannerRef.current.stop().catch(() => {});
          scannerRef.current.clear();
          scannerRef.current = null;
        }
      } catch {
        // ignore
      }
      setCameraActive(false);
      setCameraError("Gagal membuka kamera. Pastikan izin kamera diberikan dan halaman diakses melalui HTTPS.");
    } finally {
      setCameraBusy(false);
    }
  }

  async function stopCamera(force = false) {
    if (cameraBusy && !force) return;
    setCameraBusy(true);
    try {
      const scanner = scannerRef.current;
      scannerRef.current = null;
      if (scanner) {
        await scanner.stop().catch(() => {});
        scanner.clear();
      }
      // Defensive: ensure camera tracks are stopped.
      if (typeof document !== "undefined") {
        document.querySelectorAll("#qr-reader video").forEach((el) => {
          const media = (el as HTMLVideoElement).srcObject;
          if (media instanceof MediaStream) {
            media.getTracks().forEach((track) => track.stop());
          }
          (el as HTMLVideoElement).srcObject = null;
        });
      }
    } catch {
      // ignore
    } finally {
      setCameraActive(false);
      setCameraBusy(false);
    }
  }

  async function toggleCamera() {
    if (cameraBusy) return;
    if (cameraActive) {
      await stopCamera();
    } else {
      await startCamera();
    }
  }

  React.useEffect(() => {
    return () => {
      void stopCamera(true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function selfCheckIn() {
    setSubmitting(true);
    try {
      if (gps.latitude === null || gps.longitude === null) {
        toast.error("GPS belum tersedia");
        return;
      }
      const res = await fetch("/api/attendance/check-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target_type: "GURU",
          method: "GPS_MANDIRI",
          latitude: gps.latitude,
          longitude: gps.longitude,
          accuracy_meters: gps.accuracyMeters,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Gagal presensi mandiri");
        return;
      }
      toast.success(`Presensi mandiri: ${data.evaluation.status} (${Math.round(data.evaluation.distance_meters)} m)`);
    } catch {
      toast.error("Gagal menghubungi server");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell role={role} title="Dashboard Guru" subtitle={`Halo, ${userName}${className ? ` · Kelas ${className}` : ""} · Scan QR & presensi kelas`} activePath="/guru/scan" userName={userName} userEmail={userEmail}>
      <div className="space-y-5">
      {summary && (
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Hadir Hari Ini" value={summary.hadir} icon={CalendarCheck2} tone="hadir" />
          <StatCard label="Izin / Sakit" value={summary.izinSakit} icon={Users} tone="izin" />
          <StatCard label="Alpa" value={summary.alpa} icon={AlertTriangle} tone="alpa" />
          <StatCard label="Belum Ada Data" value={summary.perluVerifikasi} icon={Clock3} tone="nodata" />
        </section>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {isLibur && (
            <div className="rounded-xl border border-status-nodata-border bg-status-nodata-soft p-4 text-sm text-secondary-foreground">
              <div className="flex items-center gap-2 font-semibold text-foreground">
                <AlertTriangle className="h-4 w-4 text-status-nodata-text" /> Mode ONLINE / LIBUR aktif
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Tombol scan barcode/check-in dinonaktifkan oleh mode pembelajaran. Panel GPS tetap bisa di-refresh untuk membaca koordinat (audit).
              </p>
            </div>
          )}

          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2"><Camera className="h-4 w-4 text-primary" /> Viewfinder Kamera</CardTitle>
                  <CardDescription>Scan kartu barcode/QR siswa kelas Anda (wajib HTTPS)</CardDescription>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant={cameraActive ? "emerald" : "outline"}
                  onClick={() => void toggleCamera()}
                  aria-pressed={cameraActive}
                  aria-label={cameraActive ? "Nonaktifkan kamera" : "Aktifkan kamera"}
                  disabled={cameraBusy}
                  className="min-w-[112px]"
                >
                  {cameraBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
                  {cameraActive ? "Aktif" : "Nonaktif"}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="scanner-frame relative flex min-h-[260px] items-center justify-center overflow-hidden rounded-xl border border-primary/30 bg-[#05080F]">
                <div id="qr-reader" className="relative z-[1] w-full" />
                {!cameraActive && (
                  <div className="absolute inset-0 z-[4] flex flex-col items-center justify-center gap-3 p-6 text-center text-slate-200">
                    <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-primary/15 text-primary border border-primary/30">
                      <ScanLine className="h-7 w-7" />
                    </div>
                    <p className="text-sm font-medium">Arahkan kamera ke kartu siswa</p>
                    <p className="text-xs text-slate-400">
                      {isLibur
                        ? "Kamera nonaktif saat mode ONLINE / LIBUR."
                        : "Tekan tombol Nonaktif/Aktif di pojok kanan atas untuk menyalakan kamera belakang."}
                    </p>
                  </div>
                )}
              </div>
              {cameraError && (
                <p className="rounded-lg border border-status-alpa/30 bg-status-alpa-soft p-3 text-xs text-status-alpa-text">
                  {cameraError}
                </p>
              )}

              <div className="border-t border-border pt-4">
                <label className="mb-2 flex items-center gap-2 text-sm font-medium">
                  <Keyboard className="h-4 w-4 text-muted-foreground" /> Input kode barcode manual
                </label>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void submitScan(manualCode);
                  }}
                  className="flex gap-2"
                >
                  <Input
                    placeholder="Contoh: SDNP1-1A-0001"
                    value={manualCode}
                    onChange={(e) => setManualCode(e.target.value)}
                    disabled={isLibur || submitting}
                    className="font-mono bg-[#162033] border-white/10 text-foreground placeholder:text-muted-foreground"
                  />
                  <Button type="submit" disabled={isLibur || submitting || !manualCode.trim()} className="bg-[#2563EB] hover:bg-[#1d4ed8] text-white">
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanLine className="h-4 w-4" />}
                    Catat
                  </Button>
                </form>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><History className="h-4 w-4 text-primary" /> Riwayat Scan Terbaru</CardTitle>
              <CardDescription>Update optimistik langsung setelah validasi server</CardDescription>
            </CardHeader>
            <CardContent>
              {history.length === 0 ? (
                <EmptyState title="Belum ada scan pada sesi ini" description="Hasil scan barcode/QR siswa akan muncul di sini setelah validasi server." />
              ) : (
                <div className="space-y-2">
                  {history.map((h) => (
                    <div key={h.id} className="flex items-center justify-between gap-2 rounded-lg border border-border p-3">
                      <div>
                        <p className="text-sm font-medium">{h.student}</p>
                        <p className="text-xs text-muted-foreground">
                          {h.time} · {h.distance !== undefined ? `${Math.round(h.distance)} m` : ""}
                        </p>
                      </div>
                      <StatusBadge status={h.status} />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <SchoolLocationCard gps={gps} radiusMeters={settings.radius_meters} onRefresh={gps.refresh} />

          <Card>
            <CardHeader>
              <CardTitle>Presensi Mandiri Guru</CardTitle>
              <CardDescription>Catat kehadiran Anda sendiri dengan GPS</CardDescription>
            </CardHeader>
            <CardContent>
              {isLibur && (
                <p className="mb-2 rounded-lg border border-border bg-muted/40 px-2.5 py-2 text-[11px] text-muted-foreground">
                  Mode pembelajaran: <b>ONLINE / LIBUR</b> (terpisah dari status GPS).
                </p>
              )}
              <Button
                className="w-full bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white border-0"
                onClick={selfCheckIn}
                disabled={isLibur || submitting || gps.latitude === null}
              >
                <CheckCircle2 className="h-4 w-4" /> Check-in Guru Sekarang
              </Button>
              <p className="mt-2 text-xs text-muted-foreground">
                Validasi Haversine dihitung ulang di server berdasarkan koordinat & radius sekolah.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Riwayat Sesi Hari Ini</CardTitle>
            </CardHeader>
            <CardContent>
              {recent.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">Belum ada catatan hari ini.</p>
              ) : (
                <div className="space-y-2">
                  {recent.slice(0, 8).map((r) => (
                    <div key={r.id} className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate">{r.students?.full_name ?? "Guru"}</span>
                      <StatusBadge status={r.status} />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
      </div>
    </AppShell>
  );
}
