import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { AuthShell } from "@/components/auth-shell";
import { RegisterForm } from "./register-form";
import Link from "next/link";

export default async function RegisterPage() {
  const configured = isSupabaseConfigured();
  const supabase = configured ? await createClient() : null;
  const { data: { user } } = supabase ? await supabase.auth.getUser() : { data: { user: null } };
  if (user && supabase) {
    const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
    const role = profile?.role;
    redirect(role === "admin" ? "/admin/rekap" : role === "guru" ? "/guru/scan" : "/wali");
  }

  return (
    <AuthShell
      heading="Registrasi Wali Murid"
      description="Daftar untuk memantau kehadiran dan mengirim catatan izin anak."
      footer={
        <>
          Sudah memiliki akun?{" "}
          <Link href="/login" className="font-semibold text-primary hover:underline">
            Masuk
          </Link>
        </>
      }
    >
      {configured ? (
        <RegisterForm />
      ) : (
        <div className="rounded-lg border border-status-sakit/30 bg-status-sakit-soft p-3 text-xs text-status-sakit-text">
          Konfigurasi Supabase belum diisi.
        </div>
      )}
    </AuthShell>
  );
}
