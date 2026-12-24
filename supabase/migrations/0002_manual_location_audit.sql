-- Audit lokasi untuk presensi (manual & scan) + flag verifikasi admin
alter table public.attendances
  add column if not exists location_status text
    check (location_status in ('VALID', 'OUTSIDE_RADIUS', 'GPS_UNAVAILABLE', 'GPS_TIMEOUT', 'ONLINE_OR_LIBUR'));

alter table public.attendances
  add column if not exists needs_admin_verification boolean not null default false;

create index if not exists attendances_needs_admin_verification_idx
  on public.attendances(needs_admin_verification)
  where needs_admin_verification = true;

-- Backfill sederhana dari data lama
update public.attendances
set
  location_status = case
    when is_within_radius is true then 'VALID'
    when is_within_radius is false then 'OUTSIDE_RADIUS'
    else location_status
  end,
  needs_admin_verification = (status = 'PERLU_VERIFIKASI')
where location_status is null or needs_admin_verification = false;
