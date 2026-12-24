-- SDN Pasawahan 1 - Sistem Informasi Presensi Siswa
-- Migration 0001: schema, helper, RLS, recap views/functions

set search_path = public, extensions;
create extension if not exists pgcrypto;

-- =========================
-- ENUM-LIKE CHECKS VIA DOMAINS/CONSTRAINTS
-- =========================

-- =========================
-- PROFILES (linked to auth.users)
-- =========================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role text not null check (role in ('admin', 'guru', 'wali_murid')),
  nip_nik text,
  phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists profiles_role_idx on public.profiles(role);

-- =========================
-- SCHOOL SETTINGS (single row)
-- =========================
create table if not exists public.school_settings (
  id int primary key default 1 check (id = 1),
  school_name text not null default 'SDN Pasawahan 1',
  school_address text not null default 'Jl. Sayati Hilir No. 111, Kec. Margahayu, Kab. Bandung',
  latitude double precision not null,
  longitude double precision not null,
  radius_meters integer not null default 100 check (radius_meters > 0),
  default_learning_mode text not null default 'TATAP_MUKA' check (default_learning_mode in ('TATAP_MUKA', 'ONLINE_ATAU_LIBUR')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- =========================
-- CLASSES (1A-6B)
-- =========================
create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  name text not null unique, -- e.g. 1A
  grade integer not null check (grade between 1 and 6),
  section text not null check (section in ('A','B')),
  homeroom_teacher_id uuid references public.profiles(id) on delete set null,
  academic_year text not null default '2025/2026',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (grade, section, academic_year)
);

create index if not exists classes_homeroom_teacher_idx on public.classes(homeroom_teacher_id);

-- =========================
-- STUDENTS
-- =========================
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  nisn text unique,
  nis text,
  full_name text not null,
  gender text check (gender in ('L','P')),
  class_id uuid not null references public.classes(id) on delete restrict,
  barcode_code text not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists students_class_idx on public.students(class_id);
create index if not exists students_barcode_idx on public.students(barcode_code);

-- =========================
-- STUDENT GUARDIANS (wali murid <-> siswa)
-- =========================
create table if not exists public.student_guardians (
  id uuid primary key default gen_random_uuid(),
  guardian_id uuid not null references public.profiles(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  relation text default 'orang_tua',
  created_at timestamptz not null default now(),
  unique (guardian_id, student_id)
);

create index if not exists student_guardians_guardian_idx on public.student_guardians(guardian_id);
create index if not exists student_guardians_student_idx on public.student_guardians(student_id);

-- =========================
-- ATTENDANCE SESSIONS (per hari, per kelas/umum)
-- =========================
create table if not exists public.attendance_sessions (
  id uuid primary key default gen_random_uuid(),
  session_date date not null,
  class_id uuid references public.classes(id) on delete cascade,
  learning_mode text not null default 'TATAP_MUKA' check (learning_mode in ('TATAP_MUKA', 'ONLINE_ATAU_LIBUR')),
  notes text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_date, class_id)
);

create index if not exists attendance_sessions_session_date_idx on public.attendance_sessions(session_date);
create index if not exists attendance_sessions_class_date_idx on public.attendance_sessions(class_id, session_date);

-- =========================
-- ATTENDANCES
-- =========================
create table if not exists public.attendances (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references public.attendance_sessions(id) on delete set null,
  session_date date not null,
  target_type text not null check (target_type in ('GURU', 'SISWA')),
  student_id uuid references public.students(id) on delete cascade,
  teacher_id uuid references public.profiles(id) on delete cascade,
  class_id uuid references public.classes(id) on delete set null,
  method text not null check (method in ('GPS_MANDIRI', 'SCAN_BARCODE', 'MANUAL', 'IZIN_WALI')),
  status text not null check (status in ('HADIR', 'SAKIT', 'IZIN', 'ALPA', 'PERLU_VERIFIKASI')),
  latitude double precision,
  longitude double precision,
  accuracy_meters double precision,
  distance_meters double precision,
  is_within_radius boolean,
  notes text,
  recorded_by uuid references public.profiles(id) on delete set null,
  verified_by uuid references public.profiles(id) on delete set null,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (target_type = 'SISWA' and student_id is not null and teacher_id is null)
    or
    (target_type = 'GURU' and teacher_id is not null and student_id is null)
  )
);

create index if not exists attendances_date_idx on public.attendances(session_date);
create index if not exists attendances_student_date_idx on public.attendances(student_id, session_date);
create index if not exists attendances_teacher_date_idx on public.attendances(teacher_id, session_date);
create index if not exists attendances_class_date_idx on public.attendances(class_id, session_date);
create index if not exists attendances_status_idx on public.attendances(status);
create index if not exists attendances_target_type_idx on public.attendances(target_type);

-- Partial unique: one attendance per student per day (latest wins handled by app via upsert logic)
create unique index if not exists attendances_student_day_unique
  on public.attendances(student_id, session_date)
  where target_type = 'SISWA' and student_id is not null;

create unique index if not exists attendances_teacher_day_unique
  on public.attendances(teacher_id, session_date)
  where target_type = 'GURU' and teacher_id is not null;

-- =========================
-- GUARDIAN NOTES / IZIN-SAKIT REQUESTS
-- =========================
create table if not exists public.guardian_notes (
  id uuid primary key default gen_random_uuid(),
  guardian_id uuid not null references public.profiles(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  session_date date not null default current_date,
  note_type text not null check (note_type in ('IZIN','SAKIT','INFO')),
  message text not null,
  status text not null default 'PENDING' check (status in ('PENDING','DIBACA','DITINDAK')),
  created_at timestamptz not null default now()
);

create index if not exists guardian_notes_student_date_idx on public.guardian_notes(student_id, session_date);
create index if not exists guardian_notes_guardian_idx on public.guardian_notes(guardian_id);

-- =========================
-- UPDATED_AT trigger
-- =========================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists trg_school_settings_updated_at on public.school_settings;
create trigger trg_school_settings_updated_at before update on public.school_settings
for each row execute function public.set_updated_at();

drop trigger if exists trg_classes_updated_at on public.classes;
create trigger trg_classes_updated_at before update on public.classes
for each row execute function public.set_updated_at();

drop trigger if exists trg_students_updated_at on public.students;
create trigger trg_students_updated_at before update on public.students
for each row execute function public.set_updated_at();

drop trigger if exists trg_attendance_sessions_updated_at on public.attendance_sessions;
create trigger trg_attendance_sessions_updated_at before update on public.attendance_sessions
for each row execute function public.set_updated_at();

drop trigger if exists trg_attendances_updated_at on public.attendances;
create trigger trg_attendances_updated_at before update on public.attendances
for each row execute function public.set_updated_at();

-- =========================
-- HELPER: current_user_role()
-- =========================
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and is_active = true);
$$;

create or replace function public.is_guru()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'guru' and is_active = true);
$$;

create or replace function public.is_wali_murid()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'wali_murid' and is_active = true);
$$;

-- Check if current guru is homeroom for a class
create or replace function public.is_homeroom_of(p_class_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.classes c
    where c.id = p_class_id and c.homeroom_teacher_id = auth.uid()
  );
$$;

-- Check if current wali is guardian of student
create or replace function public.is_guardian_of(p_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.student_guardians sg
    where sg.student_id = p_student_id and sg.guardian_id = auth.uid()
  );
$$;

-- =========================
-- VIEW: attendance recap per student per period helper
-- =========================
create or replace view public.attendance_recap_student
with (security_invoker = true) as
select
  a.student_id,
  s.full_name as student_name,
  s.class_id,
  c.name as class_name,
  date_trunc('day', a.session_date)::date as day,
  date_trunc('week', a.session_date)::date as week_start,
  date_trunc('month', a.session_date)::date as month_start,
  date_trunc('year', a.session_date)::date as year_start,
  a.status,
  a.is_within_radius,
  a.distance_meters,
  a.method,
  a.session_date
from public.attendances a
join public.students s on s.id = a.student_id
join public.classes c on c.id = s.class_id
where a.target_type = 'SISWA';

-- Aggregated recap function
create or replace function public.recap_attendance(
  p_period text, -- daily|weekly|monthly|yearly
  p_date date,
  p_class_id uuid default null,
  p_student_id uuid default null
)
returns table (
  period_start date,
  class_id uuid,
  class_name text,
  student_id uuid,
  student_name text,
  hadir bigint,
  sakit bigint,
  izin bigint,
  alpa bigint,
  perlu_verifikasi bigint,
  total bigint,
  hadir_pct numeric
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_start date;
  v_end date;
begin
  if p_period = 'daily' then
    v_start := p_date;
    v_end := p_date;
  elsif p_period = 'weekly' then
    v_start := date_trunc('week', p_date)::date;
    v_end := (v_start + interval '6 day')::date;
  elsif p_period = 'monthly' then
    v_start := date_trunc('month', p_date)::date;
    v_end := (date_trunc('month', p_date) + interval '1 month - 1 day')::date;
  elsif p_period = 'yearly' then
    v_start := date_trunc('year', p_date)::date;
    v_end := (date_trunc('year', p_date) + interval '1 year - 1 day')::date;
  else
    raise exception 'Invalid period: %', p_period;
  end if;

  -- Enforce RBAC inside security definer function
  if public.is_admin() then
    null;
  elsif public.is_guru() then
    if p_class_id is not null and not public.is_homeroom_of(p_class_id) then
      return;
    end if;
  elsif public.is_wali_murid() then
    if p_student_id is not null and not public.is_guardian_of(p_student_id) then
      return;
    end if;
  else
    return;
  end if;

  return query
  select
    v_start as period_start,
    c.id as class_id,
    c.name as class_name,
    s.id as student_id,
    s.full_name as student_name,
    count(*) filter (where a.status = 'HADIR') as hadir,
    count(*) filter (where a.status = 'SAKIT') as sakit,
    count(*) filter (where a.status = 'IZIN') as izin,
    count(*) filter (where a.status = 'ALPA') as alpa,
    count(*) filter (where a.status = 'PERLU_VERIFIKASI') as perlu_verifikasi,
    count(*) as total,
    case when count(*) = 0 then 0
      else round((count(*) filter (where a.status = 'HADIR'))::numeric * 100.0 / count(*), 2)
    end as hadir_pct
  from public.students s
  join public.classes c on c.id = s.class_id
  left join public.attendances a
    on a.student_id = s.id
    and a.target_type = 'SISWA'
    and a.session_date between v_start and v_end
  where s.is_active = true
    and (p_class_id is null or s.class_id = p_class_id)
    and (p_student_id is null or s.id = p_student_id)
    and (
      public.is_admin()
      or (public.is_guru() and public.is_homeroom_of(s.class_id))
      or (public.is_wali_murid() and public.is_guardian_of(s.id))
    )
  group by c.id, c.name, s.id, s.full_name
  order by c.name, s.full_name;
end;
$$;

-- =========================
-- RLS
-- =========================
alter table public.profiles enable row level security;
alter table public.school_settings enable row level security;
alter table public.classes enable row level security;
alter table public.students enable row level security;
alter table public.student_guardians enable row level security;
alter table public.attendance_sessions enable row level security;
alter table public.attendances enable row level security;
alter table public.guardian_notes enable row level security;

-- PROFILES
drop policy if exists profiles_select_own_or_admin on public.profiles;
create policy profiles_select_own_or_admin on public.profiles
for select using (
  id = auth.uid() or public.is_admin() or public.is_guru()
);

drop policy if exists profiles_insert_admin on public.profiles;
create policy profiles_insert_admin on public.profiles
for insert with check (public.is_admin() or id = auth.uid());

drop policy if exists profiles_update_admin_or_self on public.profiles;
create policy profiles_update_admin_or_self on public.profiles
for update using (public.is_admin() or id = auth.uid())
with check (public.is_admin() or id = auth.uid());

drop policy if exists profiles_delete_admin on public.profiles;
create policy profiles_delete_admin on public.profiles
for delete using (public.is_admin());

-- SCHOOL SETTINGS
drop policy if exists school_settings_select_all_auth on public.school_settings;
create policy school_settings_select_all_auth on public.school_settings
for select using (auth.uid() is not null);

drop policy if exists school_settings_insert_admin on public.school_settings;
create policy school_settings_insert_admin on public.school_settings
for insert with check (public.is_admin());

drop policy if exists school_settings_update_admin on public.school_settings;
create policy school_settings_update_admin on public.school_settings
for update using (public.is_admin()) with check (public.is_admin());

-- CLASSES
drop policy if exists classes_select_auth on public.classes;
create policy classes_select_auth on public.classes
for select using (auth.uid() is not null);

drop policy if exists classes_write_admin on public.classes;
create policy classes_write_admin on public.classes
for all using (public.is_admin()) with check (public.is_admin());

-- STUDENTS
drop policy if exists students_select_role on public.students;
create policy students_select_role on public.students
for select using (
  public.is_admin()
  or (public.is_guru() and public.is_homeroom_of(class_id))
  or (public.is_wali_murid() and public.is_guardian_of(id))
);

drop policy if exists students_write_admin on public.students;
create policy students_write_admin on public.students
for all using (public.is_admin()) with check (public.is_admin());

-- STUDENT GUARDIANS
drop policy if exists student_guardians_select on public.student_guardians;
create policy student_guardians_select on public.student_guardians
for select using (
  public.is_admin()
  or guardian_id = auth.uid()
  or (public.is_guru() and exists (
    select 1 from public.students s where s.id = student_guardians.student_id and public.is_homeroom_of(s.class_id)
  ))
);

drop policy if exists student_guardians_write_admin on public.student_guardians;
create policy student_guardians_write_admin on public.student_guardians
for all using (public.is_admin()) with check (public.is_admin());

-- ATTENDANCE SESSIONS
drop policy if exists attendance_sessions_select on public.attendance_sessions;
create policy attendance_sessions_select on public.attendance_sessions
for select using (
  public.is_admin()
  or public.is_guru()
  or public.is_wali_murid()
);

drop policy if exists attendance_sessions_insert on public.attendance_sessions;
create policy attendance_sessions_insert on public.attendance_sessions
for insert with check (
  public.is_admin()
  or (public.is_guru() and class_id is not null and public.is_homeroom_of(class_id))
);

drop policy if exists attendance_sessions_update on public.attendance_sessions;
create policy attendance_sessions_update on public.attendance_sessions
for update using (
  public.is_admin()
  or (public.is_guru() and class_id is not null and public.is_homeroom_of(class_id))
) with check (
  public.is_admin()
  or (public.is_guru() and class_id is not null and public.is_homeroom_of(class_id))
);

drop policy if exists attendance_sessions_delete_admin on public.attendance_sessions;
create policy attendance_sessions_delete_admin on public.attendance_sessions
for delete using (public.is_admin());

-- ATTENDANCES
drop policy if exists attendances_select on public.attendances;
create policy attendances_select on public.attendances
for select using (
  public.is_admin()
  or (public.is_guru() and (
      (target_type = 'GURU' and teacher_id = auth.uid())
      or (target_type = 'SISWA' and (class_id is null or public.is_homeroom_of(class_id)))
      or recorded_by = auth.uid()
    ))
  or (public.is_wali_murid() and target_type = 'SISWA' and public.is_guardian_of(student_id))
);

drop policy if exists attendances_insert on public.attendances;
create policy attendances_insert on public.attendances
for insert with check (
  public.is_admin()
  or (public.is_guru() and (
      (target_type = 'GURU' and teacher_id = auth.uid())
      or (target_type = 'SISWA' and (class_id is null or public.is_homeroom_of(class_id)))
    ))
  or (public.is_wali_murid() and target_type = 'SISWA' and method = 'IZIN_WALI' and public.is_guardian_of(student_id) and status in ('IZIN','SAKIT'))
);

drop policy if exists attendances_update on public.attendances;
create policy attendances_update on public.attendances
for update using (
  public.is_admin()
  or (public.is_guru() and (
      (target_type = 'GURU' and teacher_id = auth.uid())
      or (target_type = 'SISWA' and (class_id is null or public.is_homeroom_of(class_id)))
      or recorded_by = auth.uid()
    ))
) with check (
  public.is_admin()
  or (public.is_guru() and (
      (target_type = 'GURU' and teacher_id = auth.uid())
      or (target_type = 'SISWA' and (class_id is null or public.is_homeroom_of(class_id)))
      or recorded_by = auth.uid()
    ))
);

drop policy if exists attendances_delete_admin on public.attendances;
create policy attendances_delete_admin on public.attendances
for delete using (public.is_admin());

-- GUARDIAN NOTES
drop policy if exists guardian_notes_select on public.guardian_notes;
create policy guardian_notes_select on public.guardian_notes
for select using (
  public.is_admin()
  or guardian_id = auth.uid()
  or (public.is_guru() and exists (
    select 1 from public.students s where s.id = guardian_notes.student_id and public.is_homeroom_of(s.class_id)
  ))
);

drop policy if exists guardian_notes_insert on public.guardian_notes;
create policy guardian_notes_insert on public.guardian_notes
for insert with check (
  public.is_admin()
  or (public.is_wali_murid() and guardian_id = auth.uid() and public.is_guardian_of(student_id))
);

drop policy if exists guardian_notes_update on public.guardian_notes;
create policy guardian_notes_update on public.guardian_notes
for update using (
  public.is_admin() or (public.is_guru() and exists (
    select 1 from public.students s where s.id = guardian_notes.student_id and public.is_homeroom_of(s.class_id)
  ))
) with check (
  public.is_admin() or (public.is_guru() and exists (
    select 1 from public.students s where s.id = guardian_notes.student_id and public.is_homeroom_of(s.class_id)
  ))
);

-- Grant access for authenticated users (RLS still applies)
grant usage on schema public to anon, authenticated;
grant select on public.school_settings to anon, authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.classes to authenticated;
grant select, insert, update, delete on public.students to authenticated;
grant select, insert, update, delete on public.student_guardians to authenticated;
grant select, insert, update, delete on public.attendance_sessions to authenticated;
grant select, insert, update, delete on public.attendances to authenticated;
grant select, insert, update, delete on public.guardian_notes to authenticated;
grant select on public.attendance_recap_student to authenticated;
grant execute on function public.current_user_role() to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_guru() to authenticated;
grant execute on function public.is_wali_murid() to authenticated;
grant execute on function public.is_homeroom_of(uuid) to authenticated;
grant execute on function public.is_guardian_of(uuid) to authenticated;
grant execute on function public.recap_attendance(text, date, uuid, uuid) to authenticated;
