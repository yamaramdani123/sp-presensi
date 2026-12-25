"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Loader2, Mail, Lock, Eye, EyeOff } from "lucide-react";

export function LoginForm({ nextPath }: { nextPath?: string }) {
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (signInError) {
        setError("Email atau kata sandi salah.");
        return;
      }
      const user = data.user;
      if (!user) {
        setError("Gagal masuk. Coba lagi.");
        return;
      }
      const { data: profile } = await supabase
        .from("profiles")
        .select("role, is_active")
        .eq("id", user.id)
        .maybeSingle();

      if (!profile) {
        await supabase.auth.signOut();
        setError("Akun belum memiliki profil/role. Hubungi admin sekolah.");
        return;
      }
      if (profile.is_active === false) {
        await supabase.auth.signOut();
        setError("Akun Anda nonaktif. Hubungi admin sekolah.");
        return;
      }

      const role = profile.role as string;
      const dest =
        nextPath && nextPath.startsWith("/")
          ? nextPath
          : role === "admin"
            ? "/admin/rekap"
            : role === "guru"
              ? "/guru/scan"
              : "/wali";
      router.push(dest);
      router.refresh();
    } catch {
      setError("Terjadi kesalahan. Periksa koneksi Anda.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div className="space-y-2">
        <label htmlFor="email" className="block text-[13px] font-medium text-[#E2E8F0]">
          Email
        </label>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            id="email"
            type="email"
            placeholder="nama@sekolah.id"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
            className="h-12 w-full rounded-xl border border-white/[0.12] bg-white/[0.03] py-2 pl-11 pr-4 text-[14px] text-[#F8FAFC] placeholder:text-[#64748B] outline-none transition-colors focus:border-blue-500/60 focus:ring-2 focus:ring-blue-500/20"
          />
        </div>
      </div>

      <div className="space-y-2">
        <label htmlFor="password" className="block text-[13px] font-medium text-[#E2E8F0]">
          Kata sandi
        </label>
        <div className="relative">
          <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            id="password"
            type={showPassword ? "text" : "password"}
            placeholder="Masukkan kata sandi"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
            className="h-12 w-full rounded-xl border border-white/[0.12] bg-white/[0.03] py-2 pl-11 pr-12 text-[14px] text-[#F8FAFC] placeholder:text-[#64748B] outline-none transition-colors focus:border-blue-500/60 focus:ring-2 focus:ring-blue-500/20"
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-[#64748B] transition-colors hover:text-[#CBD5E1]"
            aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {error && (
        <p className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-3 text-[13px] text-rose-200">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-blue-600 via-blue-500 to-indigo-600 px-6 text-[14px] font-semibold text-white shadow-[0_10px_30px_-10px_rgba(59,130,246,0.75)] transition-all hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/50 disabled:pointer-events-none disabled:opacity-60"
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {loading ? "Memproses..." : "Masuk"}
      </button>
    </form>
  );
}
