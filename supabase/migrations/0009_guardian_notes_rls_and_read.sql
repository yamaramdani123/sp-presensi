-- Ensure guardian_notes RLS supports wali_murid submit + read own history.
-- Safe/idempotent: re-asserts policies (in case of drift) and keeps access scoped.

alter table public.guardian_notes enable row level security;

-- Wali murid can read their own notes; guru (homeroom) and admin can read relevant notes.
drop policy if exists guardian_notes_select on public.guardian_notes;
create policy guardian_notes_select on public.guardian_notes
for select using (
  public.is_admin()
  or guardian_id = auth.uid()
  or (public.is_guru() and exists (
    select 1 from public.students s where s.id = guardian_notes.student_id and public.is_homeroom_of(s.class_id)
  ))
);

-- Only wali_murid (active) may insert a note for their own linked student.
drop policy if exists guardian_notes_insert on public.guardian_notes;
create policy guardian_notes_insert on public.guardian_notes
for insert with check (
  public.is_admin()
  or (
    public.is_wali_murid()
    and guardian_id = auth.uid()
    and public.is_guardian_of(student_id)
  )
);

-- Admin/guru (homeroom) may update status/tindaklanjut; wali cannot mutate after submit.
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

grant select, insert, update on public.guardian_notes to authenticated;
