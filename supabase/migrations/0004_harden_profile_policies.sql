-- Harden profile RLS for safe registration flow and prevent role escalation.
-- Self-registration (if ever done via anon/authenticated client) may only create
-- its own wali_murid profile in inactive (pending verification) state.
drop policy if exists profiles_insert_admin on public.profiles;
drop policy if exists profiles_insert_self_wali_or_admin on public.profiles;
create policy profiles_insert_self_wali_or_admin on public.profiles
for insert
with check (
  public.is_admin()
  or (
    id = auth.uid()
    and role = 'wali_murid'
    and is_active = false
  )
);

-- Only admins may update/delete profiles (role changes / activation / verification).
-- This prevents privilege escalation via direct client updates.
drop policy if exists profiles_update_admin_or_self on public.profiles;
drop policy if exists profiles_update_admin_or_self_safe on public.profiles;
create policy profiles_update_admin_only on public.profiles
for update
using (public.is_admin())
with check (public.is_admin());
