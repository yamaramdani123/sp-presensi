"use client";

import * as React from "react";
import { GraduationCap, MapPin, CircleCheck } from "lucide-react";

function QrPattern() {
  // Decorative QR-like SVG (static, not a real payload)
  return (
    <svg viewBox="0 0 33 33" className="h-full w-full" aria-hidden="true" shapeRendering="crispEdges">
      <rect width="33" height="33" fill="white" />
      <g fill="#0B1220">
        {/* Finder - top left */}
        <rect x="1" y="1" width="7" height="7" />
        <rect x="2" y="2" width="5" height="5" fill="white" />
        <rect x="3" y="3" width="3" height="3" fill="#0B1220" />
        {/* Finder - top right */}
        <rect x="25" y="1" width="7" height="7" />
        <rect x="26" y="2" width="5" height="5" fill="white" />
        <rect x="27" y="3" width="3" height="3" fill="#0B1220" />
        {/* Finder - bottom left */}
        <rect x="1" y="25" width="7" height="7" />
        <rect x="2" y="26" width="5" height="5" fill="white" />
        <rect x="3" y="27" width="3" height="3" fill="#0B1220" />
        {/* Timing */}
        <rect x="8" y="6" width="1" height="1" />
        <rect x="10" y="6" width="1" height="1" />
        <rect x="12" y="6" width="1" height="1" />
        <rect x="14" y="6" width="1" height="1" />
        <rect x="16" y="6" width="1" height="1" />
        <rect x="18" y="6" width="1" height="1" />
        <rect x="20" y="6" width="1" height="1" />
        <rect x="22" y="6" width="1" height="1" />
        <rect x="6" y="8" width="1" height="1" />
        <rect x="6" y="10" width="1" height="1" />
        <rect x="6" y="12" width="1" height="1" />
        <rect x="6" y="14" width="1" height="1" />
        <rect x="6" y="16" width="1" height="1" />
        <rect x="6" y="18" width="1" height="1" />
        <rect x="6" y="20" width="1" height="1" />
        <rect x="6" y="22" width="1" height="1" />
        {/* Alignment */}
        <rect x="25" y="25" width="5" height="5" />
        <rect x="26" y="26" width="3" height="3" fill="white" />
        <rect x="27" y="27" width="1" height="1" fill="#0B1220" />
        {/* Data modules (decorative) */}
        <rect x="9" y="1" width="1" height="2" />
        <rect x="11" y="1" width="2" height="1" />
        <rect x="14" y="2" width="1" height="2" />
        <rect x="16" y="1" width="1" height="1" />
        <rect x="18" y="2" width="2" height="1" />
        <rect x="21" y="1" width="1" height="3" />
        <rect x="9" y="9" width="2" height="1" />
        <rect x="12" y="8" width="1" height="2" />
        <rect x="14" y="9" width="3" height="1" />
        <rect x="18" y="8" width="1" height="3" />
        <rect x="20" y="9" width="2" height="1" />
        <rect x="23" y="8" width="1" height="2" />
        <rect x="9" y="12" width="1" height="2" />
        <rect x="11" y="13" width="2" height="1" />
        <rect x="14" y="12" width="1" height="1" />
        <rect x="16" y="12" width="2" height="2" />
        <rect x="19" y="12" width="1" height="1" />
        <rect x="21" y="13" width="3" height="1" />
        <rect x="25" y="12" width="2" height="1" />
        <rect x="28" y="13" width="2" height="1" />
        <rect x="30" y="12" width="1" height="2" />
        <rect x="9" y="16" width="2" height="2" />
        <rect x="12" y="16" width="1" height="1" />
        <rect x="14" y="17" width="2" height="1" />
        <rect x="17" y="16" width="1" height="2" />
        <rect x="19" y="17" width="2" height="1" />
        <rect x="22" y="16" width="1" height="2" />
        <rect x="24" y="17" width="2" height="1" />
        <rect x="27" y="16" width="1" height="1" />
        <rect x="29" y="17" width="2" height="2" />
        <rect x="1" y="9" width="2" height="1" />
        <rect x="4" y="10" width="1" height="2" />
        <rect x="1" y="12" width="1" height="2" />
        <rect x="3" y="14" width="2" height="1" />
        <rect x="1" y="16" width="1" height="1" />
        <rect x="3" y="17" width="1" height="2" />
        <rect x="1" y="20" width="2" height="1" />
        <rect x="4" y="21" width="1" height="1" />
        <rect x="2" y="22" width="2" height="1" />
        <rect x="9" y="20" width="1" height="2" />
        <rect x="11" y="21" width="2" height="1" />
        <rect x="14" y="20" width="1" height="1" />
        <rect x="16" y="21" width="2" height="2" />
        <rect x="19" y="20" width="1" height="2" />
        <rect x="21" y="22" width="1" height="1" />
        <rect x="9" y="24" width="2" height="1" />
        <rect x="12" y="25" width="1" height="2" />
        <rect x="14" y="24" width="2" height="2" />
        <rect x="17" y="25" width="1" height="1" />
        <rect x="19" y="26" width="2" height="1" />
        <rect x="22" y="24" width="1" height="3" />
        <rect x="9" y="28" width="1" height="2" />
        <rect x="11" y="29" width="2" height="1" />
        <rect x="14" y="28" width="1" height="1" />
        <rect x="16" y="29" width="2" height="2" />
        <rect x="19" y="28" width="1" height="1" />
        <rect x="20" y="30" width="2" height="1" />
        <rect x="24" y="29" width="1" height="2" />
        <rect x="27" y="30" width="2" height="1" />
        <rect x="30" y="28" width="1" height="2" />
        <rect x="25" y="21" width="1" height="2" />
        <rect x="27" y="20" width="2" height="1" />
        <rect x="30" y="21" width="1" height="1" />
        <rect x="28" y="23" width="2" height="1" />
      </g>
    </svg>
  );
}

export function LoginHero3D() {
  const ref = React.useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = React.useState(false);

  React.useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const fine = window.matchMedia("(pointer: fine)");
    const update = () => setEnabled(!mq.matches && fine.matches);
    update();
    mq.addEventListener("change", update);
    fine.addEventListener("change", update);
    return () => {
      mq.removeEventListener("change", update);
      fine.removeEventListener("change", update);
    };
  }, []);

  function onMove(e: React.MouseEvent<HTMLDivElement>) {
    if (!enabled || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    ref.current.style.setProperty("--ry", `${x * 14}deg`);
    ref.current.style.setProperty("--rx", `${-y * 12}deg`);
  }

  function onLeave() {
    if (!ref.current) return;
    ref.current.style.setProperty("--ry", "0deg");
    ref.current.style.setProperty("--rx", "0deg");
  }

  return (
    <div
      className="relative flex min-h-[420px] w-full items-center justify-center py-6"
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      aria-hidden="true"
    >
      {/* ambient glow behind card */}
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-72 w-56 -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-300/20 blur-3xl" />
      <div className="pointer-events-none absolute bottom-[10%] left-1/2 h-16 w-64 -translate-x-1/2 rounded-[100%] bg-black/25 blur-2xl" />

      <div ref={ref} className="idcard-scene">
        <div className="idcard-float">
          {/* Floating badge: GPS Valid */}
          <div className="idcard-badge idcard-badge-gps">
            <span className="idcard-badge-dot bg-emerald-400" />
            <MapPin className="h-3 w-3 text-emerald-300" />
            <span>GPS Valid</span>
          </div>

          {/* Floating badge: Hadir */}
          <div className="idcard-badge idcard-badge-hadir">
            <CircleCheck className="h-3 w-3 text-blue-200" />
            <span>Hadir</span>
          </div>

          {/* Main ID card */}
          <div className="idcard">
            <div className="idcard-shine" />
            <div className="idcard-top">
              <div className="idcard-school">
                <span className="idcard-school-icon">
                  <GraduationCap className="h-4 w-4 text-white" />
                </span>
                <div className="min-w-0">
                  <p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-blue-100/70">Kartu Presensi</p>
                  <p className="truncate text-[11px] font-semibold text-white/95">SDN Pasawahan 1</p>
                </div>
              </div>
              <span className="idcard-chip" />
            </div>

            <div className="idcard-qr-wrap">
              <div className="idcard-qr">
                <QrPattern />
                <div className="idcard-scanline" />
              </div>
            </div>

            <div className="idcard-meta">
              <div>
                <p className="text-[8px] uppercase tracking-[0.16em] text-blue-100/55">Siswa</p>
                <p className="mt-0.5 text-[11px] font-medium text-white/90">Presensi Digital</p>
              </div>
              <div className="text-right">
                <p className="text-[8px] uppercase tracking-[0.16em] text-blue-100/55">Status</p>
                <p className="mt-0.5 text-[11px] font-medium text-emerald-300">Aktif</p>
              </div>
            </div>

            <div className="idcard-footer">
              <span className="idcard-footer-line" />
              <span className="text-[8px] tracking-[0.2em] text-blue-100/45">QR + GPS</span>
              <span className="idcard-footer-line" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
