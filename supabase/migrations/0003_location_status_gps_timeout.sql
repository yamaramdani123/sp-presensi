-- Allow GPS_TIMEOUT as explicit audit status (permission may be granted but coordinate read timed out)
alter table public.attendances
  drop constraint if exists attendances_location_status_check;

alter table public.attendances
  add constraint attendances_location_status_check
  check (location_status in ('VALID', 'OUTSIDE_RADIUS', 'GPS_UNAVAILABLE', 'ONLINE_OR_LIBUR', 'GPS_TIMEOUT'));
