-- Admin-only credential vault (encrypted password record for admin display/reset workflow)
-- NOTE: Supabase Auth does not store plaintext passwords. This table stores an encrypted
-- copy (AES-256-GCM, server-side key) so admins can view/reset as requested.

create table if not exists public.admin_account_credentials (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  encrypted_password text not null,
  password_hint text, -- e.g. "default seed" / "direset admin" (no plaintext)
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.admin_credential_audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles(id) on delete set null,
  target_user_id uuid references public.profiles(id) on delete set null,
  action text not null check (action in ('VIEW_PASSWORD','RESET_PASSWORD','SET_PASSWORD','CREATE_ACCOUNT')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists admin_credential_audit_logs_actor_idx on public.admin_credential_audit_logs(actor_id, created_at desc);
create index if not exists admin_credential_audit_logs_target_idx on public.admin_credential_audit_logs(target_user_id, created_at desc);

alter table public.admin_account_credentials enable row level security;
alter table public.admin_credential_audit_logs enable row level security;

-- Strict: no direct client access. Server uses service role (bypasses RLS) after admin check.
drop policy if exists admin_account_credentials_none on public.admin_account_credentials;
create policy admin_account_credentials_none on public.admin_account_credentials
for all using (false) with check (false);

drop policy if exists admin_credential_audit_logs_none on public.admin_credential_audit_logs;
create policy admin_credential_audit_logs_none on public.admin_credential_audit_logs
for all using (false) with check (false);

-- Do not grant to authenticated/anon.
revoke all on public.admin_account_credentials from anon, authenticated;
revoke all on public.admin_credential_audit_logs from anon, authenticated;
