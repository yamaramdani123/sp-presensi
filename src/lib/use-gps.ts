"use client";

import * as React from "react";
import { haversineDistanceMeters } from "@/lib/haversine";

export type PermissionState = "granted" | "denied" | "prompt" | "unsupported" | "unknown";

export type GpsState = {
  latitude: number | null;
  longitude: number | null;
  accuracyMeters: number | null;
  distanceMeters: number | null;
  isWithinRadius: boolean | null;
  error: string | null;
  errorCode: number | null;
  permissionState: PermissionState;
  loading: boolean;
  lastUpdated: Date | null;
  isLastKnown: boolean;
  diagnostic: string | null;
};

export type CapturedLocation = {
  latitude: number;
  longitude: number;
  accuracyMeters: number | null;
  isLastKnown?: boolean;
  source?: "gps" | "last_known" | "dev_fallback";
  gpsErrorCode?: number | null;
  gpsErrorMessage?: string | null;
};

type GeoOpts = {
  enableHighAccuracy: boolean;
  timeout: number;
  maximumAge: number;
};

const DEV_FALLBACK_COORDS = {
  // SDN Pasawahan 1, Margahayu, Kab. Bandung (dev-only, explicit opt-in)
  latitude: -6.9750962,
  longitude: 107.5759467,
  accuracyMeters: 25,
};

function devFallbackEnabled(): boolean {
  return process.env.NODE_ENV === "development" && process.env.NEXT_PUBLIC_DEV_GPS_FALLBACK === "1";
}

function getDevFallbackLocation(): CapturedLocation | null {
  if (!devFallbackEnabled()) return null;
  return { ...DEV_FALLBACK_COORDS };
}

const INITIAL_STATE: GpsState = {
  latitude: null,
  longitude: null,
  accuracyMeters: null,
  distanceMeters: null,
  isWithinRadius: null,
  error: null,
  errorCode: null,
  permissionState: "unknown",
  loading: false,
  lastUpdated: null,
  isLastKnown: false,
  diagnostic: null,
};

function messageForCode(code: number, permissionState: PermissionState): string {
  if (code === 1) {
    if (permissionState === "granted") {
      return "Izin lokasi di browser sudah Allow, tetapi layanan lokasi perangkat/browser gagal memberikan koordinat (bukan penolakan izin browser). Coba lagi.";
    }
    return "Izin lokasi ditolak. Aktifkan kembali izin lokasi untuk situs ini di pengaturan browser (ikon gembok/info situs > Izin/Location > Izinkan), lalu coba lagi.";
  }
  if (code === 2) {
    return "Sinyal/provider lokasi tidak tersedia. Pastikan GPS/lokasi perangkat aktif, lalu coba lagi.";
  }
  if (code === 3) {
    if (permissionState === "granted") {
      return "Izin lokasi browser sudah Allow, tetapi waktu pembacaan koordinat habis (timeout). Ini masalah sinyal/perangkat, bukan izin.";
    }
    return "Waktu permintaan lokasi habis (timeout). Coba lagi (sistem akan mencoba mode yang lebih kompatibel).";
  }
  return "Gagal mengambil lokasi.";
}

async function readPermissionState(): Promise<PermissionState> {
  try {
    if (typeof navigator === "undefined" || !("permissions" in navigator) || !navigator.permissions?.query) {
      return "unsupported";
    }
    const status = await navigator.permissions.query({ name: "geolocation" as PermissionName });
    if (status.state === "granted" || status.state === "denied" || status.state === "prompt") return status.state;
    return "unknown";
  } catch {
    return "unknown";
  }
}

function getCurrentPositionAsync(options: GeoOpts): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

async function watchPositionForFix(options: GeoOpts, maxWaitMs: number): Promise<{ position: GeolocationPosition; watchId: number | null }> {
  return new Promise((resolve, reject) => {
    let settled = false;
    let watchId: number | null = null;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      if (watchId !== null) navigator.geolocation.clearWatch(watchId);
      const err = Object.assign(new Error("Timeout watchPosition"), { code: 3 });
      reject(err);
    }, maxWaitMs);

    const cleanup = () => {
      clearTimeout(timer);
      if (watchId !== null && !settled) navigator.geolocation.clearWatch(watchId);
    };

    try {
      watchId = navigator.geolocation.watchPosition(
        (pos) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          // Caller is responsible for clearing watchId (we return it). Clear here to be safe.
          if (watchId !== null) navigator.geolocation.clearWatch(watchId);
          resolve({ position: pos, watchId: null });
        },
        (err) => {
          // Ignore intermittent POSITION_UNAVAILABLE during watch; wait for a fix until timeout.
          if (!settled && err.code === 2) return;
          if (settled) return;
          settled = true;
          cleanup();
          reject(err);
        },
        options
      );
    } catch (e) {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(e);
      }
    }
  });
}

type TieredResult =
  | { ok: true; position: GeolocationPosition; tier: string }
  | { ok: false; errorCode: number | null; errorMessage: string; tier: string; permissionState: PermissionState };

async function getPositionWithTiers(): Promise<TieredResult> {
  // Attempt 1: high accuracy
  try {
    const position = await getCurrentPositionAsync({ enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 });
    return { ok: true, position, tier: "high-accuracy" };
  } catch (err1) {
    const e1 = err1 as GeolocationPositionError;
    if (e1?.code === 1) {
      const p = await readPermissionState();
      if (p !== "granted") {
        return { ok: false, errorCode: 1, errorMessage: messageForCode(1, p), tier: "high-accuracy", permissionState: p };
      }
      // Permission is granted but provider returned PERMISSION_DENIED-like code; continue to fallbacks.
    }

    // Fallback 2: low accuracy
    try {
      const position = await getCurrentPositionAsync({ enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 });
      return { ok: true, position, tier: "low-accuracy-fallback" };
    } catch (err2) {
      const e2 = err2 as GeolocationPositionError;
      if (e2?.code === 1) {
        const p = await readPermissionState();
        if (p !== "granted") {
          return { ok: false, errorCode: 1, errorMessage: messageForCode(1, p), tier: "low-accuracy-fallback", permissionState: p };
        }
        // continue
      }

      // Fallback 3: short watchPosition
      try {
        const watched = await watchPositionForFix({ enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }, 12000);
        return { ok: true, position: watched.position, tier: "watchPosition-fallback" };
      } catch (err3) {
        const e3 = err3 as GeolocationPositionError;
        const p = await readPermissionState();
        const code = typeof e3?.code === "number" ? e3.code : (typeof e2?.code === "number" ? e2.code : (typeof e1?.code === "number" ? e1.code : null));

        // Important: browser permission granted but provider still fails -> don't label as permission denied.
        if (p === "granted" && code === 1) {
          return {
            ok: false,
            errorCode: null,
            errorMessage: "Izin lokasi browser sudah Allow, tetapi layanan lokasi perangkat/browser gagal memberikan koordinat. Pastikan Location Services OS aktif, lalu coba lagi.",
            tier: "watchPosition-fallback",
            permissionState: p,
          };
        }

        return {
          ok: false,
          errorCode: code,
          errorMessage: messageForCode(code ?? 3, p),
          tier: "watchPosition-fallback",
          permissionState: p,
        };
      }
    }
  }
}

export type CaptureResult = {
  location: CapturedLocation | null;
  errorCode: number | null;
  errorMessage: string | null;
  permissionState: PermissionState;
  tier: string;
};

export async function captureCurrentPositionWithMeta(): Promise<CaptureResult> {
  const permissionState = await readPermissionState();
  const result = await getPositionWithTiers();
  if (result.ok) {
    return {
      location: {
        latitude: result.position.coords.latitude,
        longitude: result.position.coords.longitude,
        accuracyMeters: Number.isFinite(result.position.coords.accuracy) ? result.position.coords.accuracy : null,
        source: "gps",
        gpsErrorCode: null,
        gpsErrorMessage: null,
      },
      errorCode: null,
      errorMessage: null,
      permissionState: "granted",
      tier: result.tier,
    };
  }

  const dev = getDevFallbackLocation();
  if (dev) {
    return {
      location: { ...dev, gpsErrorCode: result.errorCode, gpsErrorMessage: result.errorMessage },
      errorCode: result.errorCode,
      errorMessage: result.errorMessage,
      permissionState,
      tier: `${result.tier}+dev-fallback`,
    };
  }

  return { location: null, errorCode: result.errorCode, errorMessage: result.errorMessage, permissionState, tier: result.tier };
}

/**
 * Silent on-demand capture for /guru/manual submit.
 * No UI/polling. Returns null location on failure (server will mark GPS_TIMEOUT/PERLU_VERIFIKASI).
 */
export async function captureCurrentPosition(options?: {
  timeoutMs?: number;
  enableHighAccuracy?: boolean;
}): Promise<CapturedLocation | null> {
  void options;
  const r = await captureCurrentPositionWithMeta();
  return r.location;
}

type LastKnown = { latitude: number; longitude: number; accuracyMeters: number | null; capturedAt: number };

export function useGps(
  school: { latitude: number; longitude: number; radiusMeters: number } | null,
  watch = true
) {
  const [state, setState] = React.useState<GpsState>(INITIAL_STATE);
  const schoolRef = React.useRef(school);
  const lastRequestAtRef = React.useRef(0);
  const mountedRef = React.useRef(true);
  const lastKnownRef = React.useRef<LastKnown | null>(null);
  const inFlightRef = React.useRef(false);
  const passiveWatchIdRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const safeSetState = React.useCallback((updater: React.SetStateAction<GpsState>) => {
    if (!mountedRef.current) return;
    setState(updater);
  }, []);

  React.useEffect(() => {
    schoolRef.current = school;
  }, [school]);

  const clearPassiveWatch = React.useCallback(() => {
    if (passiveWatchIdRef.current !== null && typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.clearWatch(passiveWatchIdRef.current);
      passiveWatchIdRef.current = null;
    }
  }, []);

  const applyPosition = React.useCallback(
    (pos: GeolocationPosition, opts?: { isLastKnown?: boolean; diagnostic?: string | null; permissionState?: PermissionState }) => {
      const s = schoolRef.current;
      const { latitude, longitude, accuracy } = pos.coords;
      const distance =
        s !== null
          ? Math.round(haversineDistanceMeters(latitude, longitude, s.latitude, s.longitude) * 100) / 100
          : null;
      const acc = Number.isFinite(accuracy) ? accuracy : null;
      if (!opts?.isLastKnown) {
        lastKnownRef.current = { latitude, longitude, accuracyMeters: acc, capturedAt: Date.now() };
      }
      safeSetState({
        latitude,
        longitude,
        accuracyMeters: acc,
        distanceMeters: distance,
        isWithinRadius: s !== null && distance !== null ? distance <= s.radiusMeters : null,
        error: null,
        errorCode: null,
        permissionState: opts?.permissionState ?? "granted",
        loading: false,
        lastUpdated: new Date(opts?.isLastKnown && lastKnownRef.current ? lastKnownRef.current.capturedAt : Date.now()),
        isLastKnown: !!opts?.isLastKnown,
        diagnostic: opts?.diagnostic ?? null,
      });
    },
    [safeSetState]
  );

  const applyDevFallback = React.useCallback(async (reason: string, permissionState: PermissionState) => {
    const dev = getDevFallbackLocation();
    if (!dev) return false;
    const s = schoolRef.current;
    const distance =
      s !== null
        ? Math.round(haversineDistanceMeters(dev.latitude, dev.longitude, s.latitude, s.longitude) * 100) / 100
        : null;
    safeSetState({
      latitude: dev.latitude,
      longitude: dev.longitude,
      accuracyMeters: dev.accuracyMeters,
      distanceMeters: distance,
      isWithinRadius: s !== null && distance !== null ? distance <= s.radiusMeters : null,
      error: null,
      errorCode: null,
      permissionState,
      loading: false,
      lastUpdated: new Date(),
      isLastKnown: false,
      diagnostic: `Mode uji dev (NEXT_PUBLIC_DEV_GPS_FALLBACK=1): memakai koordinat uji SDN Pasawahan 1. ${reason}`,
    });
    return true;
  }, [safeSetState]);

  const startPassiveWatch = React.useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return;
    clearPassiveWatch();
    passiveWatchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        applyPosition(pos, { permissionState: "granted" });
      },
      () => {
        // Passive watch errors are ignored; explicit "Coba Lagi" handles user-facing status.
      },
      { enableHighAccuracy: false, timeout: 20000, maximumAge: 300000 }
    );
  }, [applyPosition, clearPassiveWatch]);

  const requestOnce = React.useCallback(async (opts?: { force?: boolean }) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      safeSetState((prev) => ({ ...prev, error: "Browser tidak mendukung Geolocation.", loading: false, permissionState: "unsupported" }));
      return;
    }
    const now = Date.now();
    if (!opts?.force && now - lastRequestAtRef.current < 3000) return;
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    lastRequestAtRef.current = now;

    const permissionBefore = await readPermissionState();
    // Clear stale error immediately on manual/forced retry.
    safeSetState((prev) => ({ ...prev, loading: true, error: null, errorCode: null, diagnostic: null, permissionState: permissionBefore }));

    try {
      const result = await getPositionWithTiers();
      if (!mountedRef.current) return;

      if (result.ok) {
        const p = await readPermissionState();
        applyPosition(result.position, { permissionState: p === "unknown" ? "granted" : p });
        startPassiveWatch();
        return;
      }

      const p = result.permissionState ?? (await readPermissionState());

      // Timeout: use last known coords as fallback (do not fake permission error)
      if (result.errorCode === 3) {
        const last = lastKnownRef.current;
        if (last && Date.now() - last.capturedAt < 10 * 60 * 1000) {
          const fakePos = {
            coords: {
              latitude: last.latitude,
              longitude: last.longitude,
              accuracy: last.accuracyMeters ?? 9999,
              altitude: null,
              altitudeAccuracy: null,
              heading: null,
              speed: null,
              toJSON() { return this; },
            },
            timestamp: last.capturedAt,
            toJSON() { return this; },
          } as unknown as GeolocationPosition;
          applyPosition(fakePos, {
            isLastKnown: true,
            permissionState: p,
            diagnostic: "Timeout membaca GPS baru. Menampilkan koordinat terakhir yang tersimpan sementara (cadangan).",
          });
          // Keep a visible timeout diagnostic but don't block display of last-known coords.
          safeSetState((prev) => ({
            ...prev,
            error: "Waktu permintaan lokasi habis (timeout). Koordinat cadangan ditampilkan.",
            errorCode: 3,
            permissionState: p,
            loading: false,
          }));
          startPassiveWatch();
          return;
        }

        // Dev-only explicit fallback for desktop testing (no GPS hardware)
        const usedDev = await applyDevFallback(`GPS timeout (${result.tier}). Izin browser: ${p}.`, p);
        if (usedDev) return;
      }

      // Permission granted but provider failed (common on desktop Linux without GPS/location service).
      // Don't mislabel as "izin ditolak". Offer dev fallback when explicitly enabled.
      if (p === "granted" && (result.errorCode === 1 || result.errorCode === 2 || result.errorCode === null)) {
        const usedDev = await applyDevFallback(`Gagal baca koordinat (${result.tier}, code=${result.errorCode ?? "unknown"}). Izin browser: granted.`, p);
        if (usedDev) return;
        safeSetState((prev) => ({
          ...prev,
          loading: false,
          error:
            result.errorMessage ||
            "Izin lokasi browser sudah Allow, tetapi perangkat/browser tidak bisa memberikan koordinat. Pastikan Location Services OS aktif atau gunakan perangkat dengan GPS.",
          errorCode: result.errorCode,
          permissionState: p,
          diagnostic: `Diagnosis: ${result.tier} (izin browser: granted). Pada desktop Linux tanpa sensor GPS, ini normal; aktifkan fallback dev dengan NEXT_PUBLIC_DEV_GPS_FALLBACK=1 untuk pengujian.`,
        }));
        startPassiveWatch();
        return;
      }

      safeSetState((prev) => ({
        ...prev,
        loading: false,
        error: result.errorCode === 3 ? messageForCode(3, p) : result.errorMessage,
        errorCode: result.errorCode,
        permissionState: p,
        diagnostic:
          result.errorCode === 3
            ? `Diagnosis: timeout pada tahap ${result.tier}. Izin browser: ${p}.`
            : `Diagnosis: ${result.tier}. Izin browser: ${p}.`,
      }));
      startPassiveWatch();
    } finally {
      inFlightRef.current = false;
    }
  }, [safeSetState, applyPosition, startPassiveWatch, applyDevFallback]);

  React.useEffect(() => {
    if (!watch) return;
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      queueMicrotask(() => safeSetState((prev) => ({ ...prev, error: "Browser tidak mendukung Geolocation.", permissionState: "unsupported" })));
      return;
    }
    // initial read once (no aggressive repeated polling)
    queueMicrotask(() => { void requestOnce({ force: true }); });
    return () => clearPassiveWatch();
  }, [watch, requestOnce, clearPassiveWatch, safeSetState]);

  const refresh = React.useCallback(() => {
    void requestOnce({ force: true });
  }, [requestOnce]);

  return { ...state, refresh };
}
