-- Support one teacher (wali kelas) owning multiple classes.
create table if not exists public.class_teachers (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  is_primary boolean not null default true,
  created_at timestamptz not null default now(),
  unique (class_id, teacher_id)
);

create index if not exists class_teachers_teacher_idx on public.class_teachers(teacher_id);
create index if not exists class_teachers_class_idx on public.class_teachers(class_id);
-- one primary teacher per class (matches real wali kelas; can be relaxed later)
create unique index if not exists class_teachers_one_primary_per_class
  on public.class_teachers(class_id) where is_primary = true;

-- Backfill from legacy column
insert into public.class_teachers (class_id, teacher_id, is_primary)
select c.id, c.homeroom_teacher_id, true
from public.classes c
where c.homeroom_teacher_id is not null
on conflict (class_id, teacher_id) do nothing;

-- Keep legacy column in sync (for old code paths / compatibility)
create or replace function public.sync_class_homeroom_teacher()
returns trigger
language plpgsql
as $$
begin
  if (tg_op = 'DELETE') then
    update public.classes set homeroom_teacher_id = (
      select ct.teacher_id from public.class_teachers ct
      where ct.class_id = old.class_id and ct.is_primary = true
      limit 1
    ) where id = old.class_id;
    return old;
  end if;

  update public.classes set homeroom_teacher_id = (
    select ct.teacher_id from public.class_teachers ct
    where ct.class_id = new.class_id and ct.is_primary = true
    limit 1
  ) where id = new.class_id;
  return new;
end;
$$;

drop trigger if exists trg_sync_class_homeroom_teacher on public.class_teachers;
create trigger trg_sync_class_homeroom_teacher
after insert or update or delete on public.class_teachers
for each row execute function public.sync_class_homeroom_teacher();

-- Update helper to use join table (fallback to legacy column)
create or replace function public.is_homeroom_of(p_class_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.class_teachers ct
    where ct.class_id = p_class_id and ct.teacher_id = auth.uid()
  ) or exists (
    select 1 from public.classes c
    where c.id = p_class_id and c.homeroom_teacher_id = auth.uid()
  );
$$;

alter table public.class_teachers enable row level security;

drop policy if exists class_teachers_select_auth on public.class_teachers;
create policy class_teachers_select_auth on public.class_teachers
for select using (auth.uid() is not null);

drop policy if exists class_teachers_write_admin on public.class_teachers;
create policy class_teachers_write_admin on public.class_teachers
for all using (public.is_admin()) with check (public.is_admin());

grant select, insert, update, delete on public.class_teachers to authenticated;

-- Refresh policies that referenced classes.homeroom_teacher_id directly.
-- (Keep wali_murid behavior same as original: any authenticated wali_murid may read sessions.)
drop policy if exists attendance_sessions_select on public.attendance_sessions;
create policy attendance_sessions_select on public.attendance_sessions
for select using (
  public.is_admin()
  or (public.is_guru() and (class_id is null or public.is_homeroom_of(class_id)))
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
)
with check (
  public.is_admin()
  or (public.is_guru() and class_id is not null and public.is_homeroom_of(class_id))
);
