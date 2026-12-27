-- Phase 5 & Phase 6 Complete Schema:
-- Exams, Routines, Marks, Notices, Notice Reads, Events, Homework, Submissions,
-- Library Books/Issues, Transport Routes/Assignments + Full RLS Policies

-- ============================================================================
-- 1. EXAMS & RESULTS (PHASE 5)
-- ============================================================================

create table if not exists public.exams (
  id bigint generated always as identity primary key,
  academic_year_id bigint not null references public.academic_years(id) on delete cascade,
  name text not null, -- e.g. 'First Terminal Examination 2083'
  term_type text not null check (term_type in ('first_term', 'second_term', 'third_term', 'final', 'unit_test')),
  start_date_ad date not null,
  end_date_ad date not null,
  is_published boolean not null default false,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  constraint exams_dates_valid check (end_date_ad >= start_date_ad)
);

create index if not exists exams_year_idx on public.exams (academic_year_id);

create table if not exists public.exam_routines (
  id bigint generated always as identity primary key,
  exam_id bigint not null references public.exams(id) on delete cascade,
  class_id bigint not null references public.classes(id) on delete cascade,
  subject_id bigint not null references public.subjects(id) on delete cascade,
  exam_date_ad date not null,
  start_time text not null default '10:30',
  end_time text not null default '13:30',
  full_marks numeric(5,2) not null default 100 check (full_marks > 0),
  pass_marks numeric(5,2) not null default 35 check (pass_marks >= 0 and pass_marks <= full_marks),
  is_sample boolean not null default false,
  unique (exam_id, class_id, subject_id)
);

create index if not exists exam_routines_exam_class_idx on public.exam_routines (exam_id, class_id);

create table if not exists public.exam_marks (
  id bigint generated always as identity primary key,
  exam_id bigint not null references public.exams(id) on delete cascade,
  student_id bigint not null references public.students(id) on delete cascade,
  class_id bigint not null references public.classes(id) on delete restrict,
  section_id bigint not null references public.sections(id) on delete restrict,
  subject_id bigint not null references public.subjects(id) on delete cascade,
  theory_obtained numeric(5,2) not null default 0 check (theory_obtained >= 0),
  practical_obtained numeric(5,2) not null default 0 check (practical_obtained >= 0),
  marks_obtained numeric(5,2) not null default 0 check (marks_obtained >= 0),
  full_marks numeric(5,2) not null default 100 check (full_marks > 0),
  pass_marks numeric(5,2) not null default 35 check (pass_marks >= 0),
  is_absent boolean not null default false,
  grade text not null default 'NG',
  gpa numeric(3,2) not null default 0.00,
  remarks text,
  entered_by uuid references auth.users(id),
  is_sample boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (exam_id, student_id, subject_id)
);

create index if not exists exam_marks_exam_class_sec_idx
  on public.exam_marks (exam_id, class_id, section_id);
create index if not exists exam_marks_student_idx on public.exam_marks (student_id, exam_id);

-- ============================================================================
-- 2. NOTICES & EVENTS (PHASE 6)
-- ============================================================================

create table if not exists public.notices (
  id bigint generated always as identity primary key,
  title text not null,
  body text not null,
  attachment_url text,
  audience text not null default 'all' check (audience in ('all', 'class', 'teachers', 'parents')),
  target_class_id bigint references public.classes(id) on delete set null,
  is_pinned boolean not null default false,
  published_date_ad date not null default current_date,
  expires_at date,
  created_by uuid references auth.users(id),
  author_name text,
  is_sample boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists notices_pinned_created_idx on public.notices (is_pinned desc, created_at desc);

create table if not exists public.notice_reads (
  id bigint generated always as identity primary key,
  notice_id bigint not null references public.notices(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  read_at timestamptz not null default now(),
  unique (notice_id, user_id)
);

create index if not exists notice_reads_user_idx on public.notice_reads (user_id);

create table if not exists public.events (
  id bigint generated always as identity primary key,
  academic_year_id bigint references public.academic_years(id) on delete set null,
  title text not null,
  event_type text not null default 'other' check (event_type in ('holiday', 'exam', 'sports', 'meeting', 'other')),
  event_date_ad date not null,
  end_date_ad date,
  description text,
  created_by uuid references auth.users(id),
  is_sample boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists events_date_idx on public.events (event_date_ad asc);

-- ============================================================================
-- 3. HOMEWORK & SUBMISSIONS (PHASE 6)
-- ============================================================================

create table if not exists public.homework (
  id bigint generated always as identity primary key,
  academic_year_id bigint not null references public.academic_years(id) on delete cascade,
  class_id bigint not null references public.classes(id) on delete cascade,
  section_id bigint not null references public.sections(id) on delete cascade,
  subject_id bigint not null references public.subjects(id) on delete cascade,
  teacher_id bigint references public.staff(id) on delete set null,
  created_by uuid references auth.users(id),
  title text not null,
  description text not null,
  assigned_date_ad date not null default current_date,
  due_date_ad date not null,
  attachment_url text,
  is_sample boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists homework_class_sec_due_idx
  on public.homework (academic_year_id, class_id, section_id, due_date_ad desc);

create table if not exists public.homework_submissions (
  id bigint generated always as identity primary key,
  homework_id bigint not null references public.homework(id) on delete cascade,
  student_id bigint not null references public.students(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'done')),
  confirmed_by_parent boolean not null default false,
  submitted_at timestamptz,
  teacher_remark text,
  is_sample boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (homework_id, student_id)
);

create index if not exists homework_submissions_hw_idx on public.homework_submissions (homework_id);
create index if not exists homework_submissions_student_idx on public.homework_submissions (student_id);

-- ============================================================================
-- 4. LIBRARY (PHASE 6)
-- ============================================================================

create table if not exists public.library_books (
  id bigint generated always as identity primary key,
  book_code text not null unique,
  title text not null,
  author text not null,
  isbn text,
  category text not null default 'General',
  total_copies integer not null default 1 check (total_copies >= 0),
  available_copies integer not null default 1 check (available_copies >= 0),
  shelf_no text,
  is_sample boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.library_issues (
  id bigint generated always as identity primary key,
  book_id bigint not null references public.library_books(id) on delete restrict,
  student_id bigint references public.students(id) on delete set null,
  staff_id bigint references public.staff(id) on delete set null,
  issued_date_ad date not null default current_date,
  due_date_ad date not null,
  returned_date_ad date,
  fine_amount numeric(12,2) not null default 0 check (fine_amount >= 0),
  status text not null default 'issued' check (status in ('issued', 'returned')),
  issued_by uuid references auth.users(id),
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  constraint library_issues_borrower_check check (student_id is not null or staff_id is not null)
);

create index if not exists library_issues_status_idx on public.library_issues (status, due_date_ad);

-- ============================================================================
-- 5. TRANSPORT (PHASE 6 — Linked into Phase 4 Monthly Billing)
-- ============================================================================

create table if not exists public.transport_routes (
  id bigint generated always as identity primary key,
  route_name text not null unique,
  vehicle_no text not null,
  driver_name text not null,
  driver_phone text not null,
  monthly_fee numeric(12,2) not null default 0 check (monthly_fee >= 0),
  stops text,
  is_active boolean not null default true,
  is_sample boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.student_transport (
  id bigint generated always as identity primary key,
  student_id bigint not null unique references public.students(id) on delete cascade,
  route_id bigint not null references public.transport_routes(id) on delete restrict,
  pickup_point text,
  is_active boolean not null default true,
  is_sample boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists student_transport_route_idx on public.student_transport (route_id);

-- ============================================================================
-- 6. ENABLE RLS & CREATE POLICIES ON EVERY NEW TABLE
-- ============================================================================

alter table public.exams enable row level security;
alter table public.exam_routines enable row level security;
alter table public.exam_marks enable row level security;
alter table public.notices enable row level security;
alter table public.notice_reads enable row level security;
alter table public.events enable row level security;
alter table public.homework enable row level security;
alter table public.homework_submissions enable row level security;
alter table public.library_books enable row level security;
alter table public.library_issues enable row level security;
alter table public.transport_routes enable row level security;
alter table public.student_transport enable row level security;

-- exams & exam_routines
create policy "exams_select" on public.exams for select to authenticated using (true);
create policy "exams_insert" on public.exams for insert to authenticated
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'));
create policy "exams_update" on public.exams for update to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'))
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'));
create policy "exams_delete" on public.exams for delete to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'));

create policy "exam_routines_select" on public.exam_routines for select to authenticated using (true);
create policy "exam_routines_insert" on public.exam_routines for insert to authenticated
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'));
create policy "exam_routines_update" on public.exam_routines for update to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'))
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'));
create policy "exam_routines_delete" on public.exam_routines for delete to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'));

-- exam_marks
create policy "exam_marks_select" on public.exam_marks for select to authenticated
  using (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin')
    or (
      ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'teacher'
      and exists (
        select 1 from public.teacher_assignments ta
        join public.staff s on s.id = ta.staff_id
        where ta.class_id = exam_marks.class_id
          and ta.section_id = exam_marks.section_id
          and s.profile_id = (select auth.uid())
      )
    )
    or (
      ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'parent'
      and exists (
        select 1 from public.parent_students ps
        join public.exams ex on ex.id = exam_marks.exam_id
        where ps.student_id = exam_marks.student_id
          and ps.parent_profile_id = (select auth.uid())
          and ex.is_published = true
      )
    )
  );

create policy "exam_marks_insert" on public.exam_marks for insert to authenticated
  with check (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin')
    or (
      ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'teacher'
      and exists (
        select 1 from public.teacher_assignments ta
        join public.staff s on s.id = ta.staff_id
        where ta.class_id = exam_marks.class_id
          and ta.section_id = exam_marks.section_id
          and s.profile_id = (select auth.uid())
      )
    )
  );

create policy "exam_marks_update" on public.exam_marks for update to authenticated
  using (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin')
    or (
      ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'teacher'
      and exists (
        select 1 from public.teacher_assignments ta
        join public.staff s on s.id = ta.staff_id
        where ta.class_id = exam_marks.class_id
          and ta.section_id = exam_marks.section_id
          and s.profile_id = (select auth.uid())
      )
    )
  )
  with check (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin')
    or (
      ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'teacher'
      and exists (
        select 1 from public.teacher_assignments ta
        join public.staff s on s.id = ta.staff_id
        where ta.class_id = exam_marks.class_id
          and ta.section_id = exam_marks.section_id
          and s.profile_id = (select auth.uid())
      )
    )
  );

create policy "exam_marks_delete" on public.exam_marks for delete to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'));

-- notices & notice_reads
create policy "notices_select" on public.notices for select to authenticated
  using (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin')
    or audience = 'all'
    or (audience = 'teachers' and ((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('teacher', 'accountant'))
    or (audience = 'parents' and ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'parent')
    or (
      audience = 'class'
      and (
        ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'teacher'
        or exists (
          select 1 from public.parent_students ps
          join public.student_enrollments se on se.student_id = ps.student_id
          where ps.parent_profile_id = (select auth.uid())
            and se.class_id = notices.target_class_id
        )
      )
    )
  );
create policy "notices_insert" on public.notices for insert to authenticated
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'));
create policy "notices_update" on public.notices for update to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'))
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'));
create policy "notices_delete" on public.notices for delete to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'));

create policy "notice_reads_select" on public.notice_reads for select to authenticated
  using (user_id = (select auth.uid()));
create policy "notice_reads_insert" on public.notice_reads for insert to authenticated
  with check (user_id = (select auth.uid()));

-- events
create policy "events_select" on public.events for select to authenticated using (true);
create policy "events_insert" on public.events for insert to authenticated
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'));
create policy "events_update" on public.events for update to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'))
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'));
create policy "events_delete" on public.events for delete to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'));

-- homework & homework_submissions
create policy "homework_select" on public.homework for select to authenticated
  using (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin')
    or (
      ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'teacher'
      and exists (
        select 1 from public.teacher_assignments ta
        join public.staff s on s.id = ta.staff_id
        where ta.academic_year_id = homework.academic_year_id
          and ta.class_id = homework.class_id
          and ta.section_id = homework.section_id
          and s.profile_id = (select auth.uid())
          and (ta.is_class_teacher = true or ta.subject_id = homework.subject_id or ta.subject_id is null)
      )
    )
    or (
      ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'parent'
      and exists (
        select 1 from public.parent_students ps
        join public.student_enrollments se on se.student_id = ps.student_id
        where ps.parent_profile_id = (select auth.uid())
          and se.academic_year_id = homework.academic_year_id
          and se.class_id = homework.class_id
          and se.section_id = homework.section_id
      )
    )
  );

create policy "homework_insert" on public.homework for insert to authenticated
  with check (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin')
    or (
      ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'teacher'
      and exists (
        select 1 from public.teacher_assignments ta
        join public.staff s on s.id = ta.staff_id
        where ta.academic_year_id = homework.academic_year_id
          and ta.class_id = homework.class_id
          and ta.section_id = homework.section_id
          and s.profile_id = (select auth.uid())
      )
    )
  );

create policy "homework_delete" on public.homework for delete to authenticated
  using (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin')
    or created_by = (select auth.uid())
  );

create policy "homework_submissions_select" on public.homework_submissions for select to authenticated
  using (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin', 'teacher')
    or (
      ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'parent'
      and exists (
        select 1 from public.parent_students ps
        where ps.student_id = homework_submissions.student_id
          and ps.parent_profile_id = (select auth.uid())
      )
    )
  );

create policy "homework_submissions_insert" on public.homework_submissions for insert to authenticated
  with check (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin', 'teacher')
    or (
      ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'parent'
      and exists (
        select 1 from public.parent_students ps
        where ps.student_id = homework_submissions.student_id
          and ps.parent_profile_id = (select auth.uid())
      )
    )
  );

create policy "homework_submissions_update" on public.homework_submissions for update to authenticated
  using (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin', 'teacher')
    or (
      ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'parent'
      and exists (
        select 1 from public.parent_students ps
        where ps.student_id = homework_submissions.student_id
          and ps.parent_profile_id = (select auth.uid())
      )
    )
  )
  with check (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin', 'teacher')
    or (
      ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'parent'
      and exists (
        select 1 from public.parent_students ps
        where ps.student_id = homework_submissions.student_id
          and ps.parent_profile_id = (select auth.uid())
      )
    )
  );

-- library_books & library_issues
create policy "library_books_select" on public.library_books for select to authenticated using (true);
create policy "library_books_insert" on public.library_books for insert to authenticated
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'));
create policy "library_books_update" on public.library_books for update to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'))
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'));
create policy "library_books_delete" on public.library_books for delete to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'));

create policy "library_issues_select" on public.library_issues for select to authenticated
  using (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin')
    or (
      ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'parent'
      and exists (
        select 1 from public.parent_students ps
        where ps.student_id = library_issues.student_id
          and ps.parent_profile_id = (select auth.uid())
      )
    )
  );
create policy "library_issues_insert" on public.library_issues for insert to authenticated
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'));
create policy "library_issues_update" on public.library_issues for update to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'))
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'));

-- transport_routes & student_transport
create policy "transport_routes_select" on public.transport_routes for select to authenticated using (true);
create policy "transport_routes_insert" on public.transport_routes for insert to authenticated
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin', 'accountant'));
create policy "transport_routes_update" on public.transport_routes for update to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin', 'accountant'))
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin', 'accountant'));
create policy "transport_routes_delete" on public.transport_routes for delete to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'));

create policy "student_transport_select" on public.student_transport for select to authenticated
  using (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin', 'accountant')
    or (
      ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'parent'
      and exists (
        select 1 from public.parent_students ps
        where ps.student_id = student_transport.student_id
          and ps.parent_profile_id = (select auth.uid())
      )
    )
  );
create policy "student_transport_insert" on public.student_transport for insert to authenticated
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin', 'accountant'));
create policy "student_transport_update" on public.student_transport for update to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin', 'accountant'))
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin', 'accountant'));
create policy "student_transport_delete" on public.student_transport for delete to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin', 'accountant'));

-- Explicit grants for Supabase Data API
grant select, insert, update, delete on
  public.exams,
  public.exam_routines,
  public.exam_marks,
  public.notices,
  public.notice_reads,
  public.events,
  public.homework,
  public.homework_submissions,
  public.library_books,
  public.library_issues,
  public.transport_routes,
  public.student_transport
  to authenticated;

grant all privileges on
  public.exams,
  public.exam_routines,
  public.exam_marks,
  public.notices,
  public.notice_reads,
  public.events,
  public.homework,
  public.homework_submissions,
  public.library_books,
  public.library_issues,
  public.transport_routes,
  public.student_transport
  to service_role;

grant usage, select on all sequences in schema public to authenticated;
grant all privileges on all sequences in schema public to service_role;
