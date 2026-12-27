-- Phase 3: Daily Attendance & Nepal Weekly Timetable (Sunday - Friday)

-- ============================================================================
-- 1. ATTENDANCE TABLE
-- ============================================================================

create table if not exists public.attendance (
  id bigint generated always as identity primary key,
  student_id bigint not null references public.students(id) on delete cascade,
  academic_year_id bigint not null references public.academic_years(id) on delete restrict,
  class_id bigint not null references public.classes(id) on delete restrict,
  section_id bigint not null references public.sections(id) on delete restrict,
  date_ad date not null,
  status text not null check (status in ('present', 'absent', 'late')),
  remarks text,
  marked_by uuid references auth.users(id),
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, date_ad)
);

create index if not exists attendance_class_date_idx
  on public.attendance (academic_year_id, class_id, section_id, date_ad);
create index if not exists attendance_student_date_idx
  on public.attendance (student_id, date_ad desc);
create index if not exists attendance_date_idx
  on public.attendance (date_ad);

-- ============================================================================
-- 2. TIMETABLE SLOTS TABLE (Nepal School Week: Sunday - Friday)
-- ============================================================================

create table if not exists public.timetable_slots (
  id bigint generated always as identity primary key,
  academic_year_id bigint not null references public.academic_years(id) on delete cascade,
  class_id bigint not null references public.classes(id) on delete cascade,
  section_id bigint not null references public.sections(id) on delete cascade,
  day_of_week text not null check (day_of_week in ('Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday')),
  period_no integer not null check (period_no between 1 and 10),
  start_time text not null, -- e.g. '10:00'
  end_time text not null,   -- e.g. '10:45'
  subject_id bigint references public.subjects(id) on delete set null,
  staff_id bigint references public.staff(id) on delete set null,
  room text,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  unique (academic_year_id, class_id, section_id, day_of_week, period_no)
);

create index if not exists timetable_class_idx
  on public.timetable_slots (academic_year_id, class_id, section_id);
create index if not exists timetable_staff_idx
  on public.timetable_slots (academic_year_id, staff_id);

-- ============================================================================
-- 3. RLS POLICIES
-- ============================================================================

alter table public.attendance enable row level security;
alter table public.timetable_slots enable row level security;

-- attendance SELECT: admin/super_admin all; teacher assigned classes; parent own child
create policy "attendance_select"
  on public.attendance for select to authenticated
  using (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin', 'accountant')
    or (
      ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'teacher'
      and exists (
        select 1
        from public.teacher_assignments ta
        join public.staff s on s.id = ta.staff_id
        where ta.academic_year_id = attendance.academic_year_id
          and ta.class_id = attendance.class_id
          and ta.section_id = attendance.section_id
          and s.profile_id = (select auth.uid())
      )
    )
    or (
      ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'parent'
      and exists (
        select 1 from public.parent_students ps
        where ps.student_id = attendance.student_id
          and ps.parent_profile_id = (select auth.uid())
      )
    )
  );

create policy "attendance_insert"
  on public.attendance for insert to authenticated
  with check (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin')
    or (
      ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'teacher'
      and exists (
        select 1
        from public.teacher_assignments ta
        join public.staff s on s.id = ta.staff_id
        where ta.academic_year_id = attendance.academic_year_id
          and ta.class_id = attendance.class_id
          and ta.section_id = attendance.section_id
          and s.profile_id = (select auth.uid())
      )
    )
  );

create policy "attendance_update"
  on public.attendance for update to authenticated
  using (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin')
    or (
      ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'teacher'
      and exists (
        select 1
        from public.teacher_assignments ta
        join public.staff s on s.id = ta.staff_id
        where ta.academic_year_id = attendance.academic_year_id
          and ta.class_id = attendance.class_id
          and ta.section_id = attendance.section_id
          and s.profile_id = (select auth.uid())
      )
    )
  )
  with check (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin')
    or (
      ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'teacher'
      and exists (
        select 1
        from public.teacher_assignments ta
        join public.staff s on s.id = ta.staff_id
        where ta.academic_year_id = attendance.academic_year_id
          and ta.class_id = attendance.class_id
          and ta.section_id = attendance.section_id
          and s.profile_id = (select auth.uid())
      )
    )
  );

create policy "attendance_delete"
  on public.attendance for delete to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'));

-- timetable_slots: authenticated read; admin/super_admin write
create policy "timetable_select"
  on public.timetable_slots for select to authenticated
  using (true);

create policy "timetable_insert"
  on public.timetable_slots for insert to authenticated
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'));

create policy "timetable_update"
  on public.timetable_slots for update to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'))
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'));

create policy "timetable_delete"
  on public.timetable_slots for delete to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'));

grant select, insert, update, delete on public.attendance to authenticated;
grant select, insert, update, delete on public.timetable_slots to authenticated;
grant all privileges on public.attendance to service_role;
grant all privileges on public.timetable_slots to service_role;
grant usage, select on all sequences in schema public to authenticated;
grant all privileges on all sequences in schema public to service_role;
