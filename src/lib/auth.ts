import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { Profile, Role } from "@/lib/types";

export async function getAuthUser() {
  if (!isSupabaseConfigured()) redirect("/login?error=config");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return { supabase, user };
}

export async function requireUser() {
  const { supabase, user } = await getAuthUser();
  if (!user) redirect("/login");
  return { supabase, user };
}

export async function requireProfile(allowedRoles?: Role[]) {
  const { supabase, user } = await requireUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) {
    redirect("/login?error=no_profile");
  }
  const p = profile as Profile;
  if (!p.is_active) {
    redirect("/login?error=inactive");
  }
  if (allowedRoles && !allowedRoles.includes(p.role)) {
    const dest = p.role === "admin" ? "/admin/rekap" : p.role === "guru" ? "/guru/scan" : "/wali";
    redirect(dest);
  }
  return { supabase, user, profile: p };
}

export function roleHome(role: Role) {
  return role === "admin" ? "/admin/rekap" : role === "guru" ? "/guru/scan" : "/wali";
}
