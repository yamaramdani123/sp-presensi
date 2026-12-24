import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { AuthShell } from "@/components/auth-shell";
import { LoginForm } from "./login-form";
import Link from "next/link";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const configured = isSupabaseConfigured();
  const supabase = configured ? await createClient() : null;
  const { data: { user } } = supabase
    ? await supabase.auth.getUser()
    : { data: { user: null } };
  const sp = await searchParams;
  if (user && supabase) {
    const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
    const role = profile?.role;
    redirect(role === "admin" ? "/admin/rekap" : role === "guru" ? "/guru/scan" : "/wali");
  }

  const errorMap: Record<string, string> = {
    config: "Konfigurasi Supabase belum diisi. Tambahkan NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY ke .env.local lalu restart server.",
    no_profile: "Akun belum memiliki profil/role. Hubungi admin sekolah.",
    inactive: "Akun Anda nonaktif. Hubungi admin sekolah.",
    forbidden: "Anda tidak memiliki akses ke halaman tersebut.",
    invalid: "Email atau kata sandi salah.",
  };
  const errorMsg = sp.error ? (errorMap[sp.error] ?? sp.error) : null;

  return (
    <AuthShell
      heading="Selamat datang kembali"
      description="Masuk menggunakan email dan kata sandi yang terdaftar di sekolah."
      footer={
        <>
          Belum punya akun wali murid?{" "}
          <Link href="/register" className="font-semibold text-primary hover:underline">
            Daftar di sini
          </Link>
        </>
      }
    >
      {errorMsg && (
        <div className="mb-4 rounded-lg border border-status-alpa/30 bg-status-alpa-soft px-3.5 py-2.5 text-xs font-medium text-status-alpa-text">
          {errorMsg}
        </div>
      )}
      {configured ? (
        <LoginForm nextPath={sp.next} />
      ) : (
        <div className="rounded-lg border border-status-sakit/30 bg-status-sakit-soft p-3 text-xs text-status-sakit-text">
          Salin <code>.env.example</code> ke <code>.env.local</code>, isi URL &amp; Anon Key Supabase, lalu jalankan ulang <code>npm run dev</code>.
        </div>
      )}
      <div className="mt-5 flex items-center justify-center gap-2 text-[11px] text-muted-foreground">
        <span className="h-1 w-1 rounded-full bg-primary" />
        Akses khusus: Admin · Guru · Wali Murid
      </div>
    </AuthShell>
  );
}
