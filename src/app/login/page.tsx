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
      heading="Selamat Datang Kembali"
      description="Masuk ke akun Anda untuk mengakses SP-Presensi SDN Pasawahan 1."
      footer={
        <>
          Belum punya akun wali murid?{" "}
          <Link href="/register" className="font-medium text-blue-400 transition-colors hover:text-blue-300">
            Daftar di sini
          </Link>
        </>
      }
    >
      {errorMsg && (
        <div className="mb-5 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-3 text-[13px] text-rose-200">
          {errorMsg}
        </div>
      )}
      {configured ? (
        <LoginForm nextPath={sp.next} />
      ) : (
        <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3.5 text-[13px] text-amber-200">
          Salin <code>.env.example</code> ke <code>.env.local</code>, isi URL &amp; Anon Key Supabase, lalu jalankan ulang <code>npm run dev</code>.
        </div>
      )}
    </AuthShell>
  );
}
