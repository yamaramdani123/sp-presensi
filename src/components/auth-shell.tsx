import { GraduationCap } from "lucide-react";
import { LoginHero3D } from "@/components/login-hero-3d";

export function AuthShell({
  heading,
  description,
  children,
  footer,
}: {
  heading: string;
  description: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#090C15] text-foreground">
      <div className="mx-auto flex min-h-screen w-full max-w-[1680px] flex-col lg:flex-row">
        {/* Kiri: Form */}
        <section className="flex w-full items-center justify-center px-6 py-10 sm:px-10 lg:w-[48%] lg:px-16 xl:px-24">
          <div className="w-full max-w-[440px]">
            <div className="mb-8">
              <h1 className="text-[34px] font-semibold leading-[1.15] tracking-tight text-[#F8FAFC] sm:text-[40px]">
                {heading}
              </h1>
              <p className="mt-3 max-w-[380px] text-[14px] leading-relaxed text-[#94A3B8]">
                {description}
              </p>
            </div>

            {children}

            {footer && (
              <p className="mt-8 text-[13px] text-[#94A3B8]">{footer}</p>
            )}
          </div>
        </section>

        {/* Kanan: Visual card */}
        <section className="hidden p-4 md:p-6 lg:flex lg:w-[52%]">
          <div className="relative flex min-h-[620px] w-full flex-col overflow-hidden rounded-[28px] border border-white/[0.1] bg-gradient-to-br from-[#2563EB] via-[#1D4ED8] to-[#1E3A8A] shadow-2xl shadow-blue-950/40">
            {/* texture */}
            <div className="pointer-events-none absolute inset-0 opacity-[0.18] [background-image:radial-gradient(rgba(255,255,255,0.9)_0.7px,transparent_0.7px)] [background-size:22px_22px]" />
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_55%_at_50%_30%,rgba(255,255,255,0.18),transparent_60%)]" />
            <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-cyan-300/20 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-16 -left-10 h-72 w-72 rounded-full bg-indigo-400/25 blur-3xl" />
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent" />

            <div className="relative flex flex-1 items-center justify-center px-8 pt-10">
              <LoginHero3D />
            </div>

            <div className="relative mt-auto px-8 pb-8 pt-6 sm:px-10 sm:pb-10">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/[0.12] ring-1 ring-white/20 backdrop-blur-sm">
                  <GraduationCap className="h-4.5 w-4.5 text-white" style={{ width: 18, height: 18 }} />
                </span>
                <span className="text-[18px] font-semibold tracking-tight text-white">SP-Presensi</span>
              </div>
              <p className="mt-4 max-w-[460px] text-[14px] leading-relaxed text-blue-50/85">
                SP-Presensi adalah sistem presensi digital berbasis QR dan validasi GPS untuk SDN Pasawahan 1, Kec. Margahayu, Kab. Bandung.
              </p>
              <p className="mt-3 text-[12px] text-blue-100/55">Jl. Sayati Hilir No. 111, Desa Sayati, Kec. Margahayu, Kabupaten Bandung, Jawa Barat 40226</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
