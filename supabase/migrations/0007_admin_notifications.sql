-- Admin notifications (e.g. new wali murid registration)
create table if not exists public.admin_notifications (
  id bigint generated always as identity primary key,
  type text not null,
  title text not null,
  message text not null,
  target_url text,
  is_read boolean not null default false,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists admin_notifications_unread_idx on public.admin_notifications (is_read, created_at desc);

alter table public.admin_notifications enable row level security;

drop policy if exists admin_notifications_select_admin on public.admin_notifications;
create policy admin_notifications_select_admin on public.admin_notifications
for select using (public.is_admin());

drop policy if exists admin_notifications_update_admin on public.admin_notifications;
create policy admin_notifications_update_admin on public.admin_notifications
for update using (public.is_admin()) with check (public.is_admin());

-- No direct client insert/delete; server uses service role.
revoke all on public.admin_notifications from anon, authenticated;
grant select, update on public.admin_notifications to authenticated;
grant usage, select on sequence public.admin_notifications_id_seq to authenticated;

-- Enable realtime for admin_notifications (and ensure profiles is available for fallback subscription)
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'admin_notifications'
    ) then
      alter publication supabase_realtime add table public.admin_notifications;
    end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'profiles'
    ) then
      alter publication supabase_realtime add table public.profiles;
    end if;
  end if;
end $$;
