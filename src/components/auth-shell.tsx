import { GraduationCap, ShieldCheck, QrCode, MapPin } from "lucide-react";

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
    <div className="flex min-h-screen flex-col bg-background lg:flex-row">
      {/* Panel identitas (desktop) */}
      <section className="relative hidden w-[46%] flex-col justify-between overflow-hidden bg-primary p-12 text-white lg:flex">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full border border-white/15" />
        <div className="pointer-events-none absolute -bottom-32 -left-20 h-96 w-96 rounded-full border border-white/10" />
        <div className="relative flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/15">
            <GraduationCap className="h-6 w-6" />
          </span>
          <div>
            <p className="text-sm font-semibold leading-tight">SDN Pasawahan 1</p>
            <p className="text-xs text-white/75">Kec. Margahayu, Kab. Bandung</p>
          </div>
        </div>

        <div className="relative max-w-md">
          <span className="inline-flex rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold tracking-wide">
            SISTEM INFORMASI PRESENSI SISWA
          </span>
          <h2 className="mt-5 text-3xl font-semibold leading-tight tracking-tight">
            Presensi yang rapi, transparan, dan mudah dipantau.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-white/80">
            Satu platform untuk guru mencatat kehadiran, admin mengelola data sekolah, dan wali murid memantau
            perkembangan kehadiran anak secara real-time.
          </p>
          <div className="mt-8 grid grid-cols-3 gap-3">
            {[
              { icon: QrCode, label: "Scan QR" },
              { icon: MapPin, label: "Validasi GPS" },
              { icon: ShieldCheck, label: "Peran & Akses" },
            ].map(({ icon: Icon, label }) => (
              <div key={label} className="rounded-lg border border-white/15 bg-white/10 p-3">
                <Icon className="h-4 w-4" />
                <p className="mt-2 text-xs font-medium">{label}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-xs text-white/60">© SDN Pasawahan 1 · Jl. Sayati Hilir No. 111</p>
      </section>

      {/* Panel formulir */}
      <section className="flex flex-1 items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-[420px]">
          <div className="mb-7 flex items-center gap-3 lg:hidden">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-white">
              <GraduationCap className="h-6 w-6" />
            </span>
            <div>
              <p className="text-sm font-semibold text-foreground">SDN Pasawahan 1</p>
              <p className="text-xs text-muted-foreground">Sistem Informasi Presensi Siswa</p>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-6 soft-shadow sm:p-8">
            <div className="mb-6">
              <h1 className="text-xl font-semibold tracking-tight text-foreground">{heading}</h1>
              <p className="mt-1 text-xs text-muted-foreground">{description}</p>
            </div>
            {children}
          </div>

          {footer && (
            <p className="mt-5 text-center text-xs text-muted-foreground">{footer}</p>
          )}
        </div>
      </section>
    </div>
  );
}
