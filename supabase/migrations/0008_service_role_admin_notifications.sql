-- Pastikan service_role (server-side API) dapat menulis/membaca notifikasi admin.
-- Migrasi 0007 hanya memberi grant select/update ke authenticated, sehingga
-- insert notifikasi dari /api/auth/register dengan service_role ditolak (42501).
grant all on public.admin_notifications to service_role;
grant usage, select on sequence public.admin_notifications_id_seq to service_role;
