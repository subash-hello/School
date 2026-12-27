-- Phase 1 Core Schema + Academics + Base Students/Staff (for Sample Seed & RBAC)
-- Follows Supabase Postgres Best Practices:
-- - bigint identity primary keys (uuid only for profiles linked to auth.users)
-- - numeric(12,2) for NPR money, timestamptz for timestamps, text + check constraints
-- - RLS enabled on EVERY table in public schema
-- - JWT app_metadata role checks wrapped in (select ...) for initPlan caching
-- - Explicit GRANTs to authenticated role (required after Supabase 2026-04-28 Data API change)

-- ============================================================================
-- 1. CORE TABLES
-- ============================================================================

create table if not exists public.school_settings (
  id bigint generated always as identity primary key,
  school_name text not null default 'Nepalgunj Model Secondary School',
  school_short_name text not null default 'NMSS',
  address text not null default 'Dhamboji, Nepalgunj, Banke, Nepal',
  phone text not null default '081-520000',
  email text not null default 'info@school.local',
  logo_url text,
  primary_color text not null default '#1B2A4A',
  accent_color text not null default '#0F766E',
  late_fee_per_day numeric(12,2) not null default 0,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

create table if not exists public.academic_years (
  id bigint generated always as identity primary key,
  name_bs text not null unique, -- e.g. '2083'
  start_date_ad date not null,
  end_date_ad date not null,
  is_active boolean not null default false,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  constraint academic_years_dates_valid check (end_date_ad > start_date_ad)
);

-- Ensure at most one active academic year at a time
create unique index if not exists academic_years_single_active_idx
  on public.academic_years (is_active)
  where is_active = true;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role text not null check (role in ('super_admin', 'admin', 'teacher', 'accountant', 'parent')),
  phone text,
  email text,
  is_active boolean not null default true,
  must_change_password boolean not null default false,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists profiles_role_idx on public.profiles (role);
create index if not exists profiles_phone_idx on public.profiles (phone);

create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id),
  actor_name text,
  actor_role text,
  action text not null,
  entity_type text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_logs_created_at_idx on public.audit_logs (created_at desc);
create index if not exists audit_logs_entity_idx on public.audit_logs (entity_type, entity_id);

-- ============================================================================
-- 2. ACADEMIC STRUCTURE TABLES
-- ============================================================================

create table if not exists public.classes (
  id bigint generated always as identity primary key,
  name text not null unique, -- e.g. 'Nursery', 'LKG', 'UKG', 'Class 1' .. 'Class 10'
  sort_order integer not null default 0,
  is_sample boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists classes_sort_order_idx on public.classes (sort_order);

create table if not exists public.sections (
  id bigint generated always as identity primary key,
  class_id bigint not null references public.classes(id) on delete cascade,
  name text not null, -- 'A', 'B', 'C'
  capacity integer not null default 40 check (capacity > 0),
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  unique (class_id, name)
);

create index if not exists sections_class_id_idx on public.sections (class_id);

create table if not exists public.subjects (
  id bigint generated always as identity primary key,
  code text not null unique,
  name text not null,
  is_optional boolean not null default false,
  is_sample boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.class_subjects (
  id bigint generated always as identity primary key,
  class_id bigint not null references public.classes(id) on delete cascade,
  subject_id bigint not null references public.subjects(id) on delete cascade,
  full_marks numeric(5,2) not null default 100 check (full_marks > 0),
  pass_marks numeric(5,2) not null default 35 check (pass_marks >= 0 and pass_marks <= full_marks),
  theory_marks numeric(5,2) not null default 75 check (theory_marks >= 0),
  practical_marks numeric(5,2) not null default 25 check (practical_marks >= 0),
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  unique (class_id, subject_id)
);

create index if not exists class_subjects_class_id_idx on public.class_subjects (class_id);
create index if not exists class_subjects_subject_id_idx on public.class_subjects (subject_id);

create table if not exists public.fee_heads (
  id bigint generated always as identity primary key,
  name text not null unique,
  frequency text not null check (frequency in ('one_time', 'monthly', 'term', 'annual')),
  is_active boolean not null default true,
  is_sample boolean not null default false,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 3. BASE STAFF & STUDENTS TABLES (Used by Sample Seed in Phase 1 + Expanded in Phase 2)
-- ============================================================================

create table if not exists public.staff (
  id bigint generated always as identity primary key,
  profile_id uuid unique references public.profiles(id) on delete set null,
  employee_code text not null unique,
  full_name text not null,
  role_type text not null check (role_type in ('teacher', 'admin', 'accountant', 'support')),
  designation text not null,
  primary_subject text,
  phone text not null,
  email text,
  address text,
  joining_date_ad date,
  monthly_salary numeric(12,2) not null default 0 check (monthly_salary >= 0),
  photo_url text,
  status text not null default 'active' check (status in ('active', 'on_leave', 'resigned')),
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists staff_profile_id_idx on public.staff (profile_id);
create index if not exists staff_status_idx on public.staff (status);

create table if not exists public.teacher_assignments (
  id bigint generated always as identity primary key,
  staff_id bigint not null references public.staff(id) on delete cascade,
  academic_year_id bigint not null references public.academic_years(id) on delete cascade,
  class_id bigint not null references public.classes(id) on delete cascade,
  section_id bigint not null references public.sections(id) on delete cascade,
  subject_id bigint references public.subjects(id) on delete set null,
  is_class_teacher boolean not null default false,
  is_sample boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists teacher_assignments_staff_idx on public.teacher_assignments (staff_id);
create index if not exists teacher_assignments_class_sec_idx on public.teacher_assignments (academic_year_id, class_id, section_id);

create table if not exists public.students (
  id bigint generated always as identity primary key,
  admission_no text not null unique,
  full_name text not null,
  dob_ad date,
  gender text not null check (gender in ('male', 'female', 'other')),
  guardian_name text not null,
  guardian_phone text not null,
  guardian_relation text not null default 'Father',
  address text,
  previous_school text,
  photo_url text,
  status text not null default 'active' check (status in ('active', 'transferred', 'left', 'graduated')),
  archived_at timestamptz,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists students_status_idx on public.students (status) where archived_at is null;
create index if not exists students_guardian_phone_idx on public.students (guardian_phone);

create table if not exists public.student_enrollments (
  id bigint generated always as identity primary key,
  student_id bigint not null references public.students(id) on delete restrict,
  academic_year_id bigint not null references public.academic_years(id) on delete restrict,
  class_id bigint not null references public.classes(id) on delete restrict,
  section_id bigint not null references public.sections(id) on delete restrict,
  roll_no integer not null check (roll_no > 0),
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  unique (student_id, academic_year_id),
  unique (academic_year_id, class_id, section_id, roll_no)
);

create index if not exists student_enrollments_lookup_idx
  on public.student_enrollments (academic_year_id, class_id, section_id);
create index if not exists student_enrollments_student_idx
  on public.student_enrollments (student_id);

create table if not exists public.parent_students (
  id bigint generated always as identity primary key,
  parent_profile_id uuid not null references public.profiles(id) on delete cascade,
  student_id bigint not null references public.students(id) on delete cascade,
  relationship text not null default 'Guardian',
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  unique (parent_profile_id, student_id)
);

create index if not exists parent_students_parent_idx on public.parent_students (parent_profile_id);
create index if not exists parent_students_student_idx on public.parent_students (student_id);

-- ============================================================================
-- 4. ENABLE RLS ON ALL PUBLIC TABLES
-- ============================================================================

alter table public.school_settings enable row level security;
alter table public.academic_years enable row level security;
alter table public.profiles enable row level security;
alter table public.audit_logs enable row level security;
alter table public.classes enable row level security;
alter table public.sections enable row level security;
alter table public.subjects enable row level security;
alter table public.class_subjects enable row level security;
alter table public.fee_heads enable row level security;
alter table public.staff enable row level security;
alter table public.teacher_assignments enable row level security;
alter table public.students enable row level security;
alter table public.student_enrollments enable row level security;
alter table public.parent_students enable row level security;

-- ============================================================================
-- 5. RLS POLICIES (Using JWT app_metadata.role wrapped in SELECT for initPlan)
-- ============================================================================

-- school_settings: everyone authenticated can read; super_admin can write
create policy "school_settings_select_authenticated"
  on public.school_settings for select to authenticated
  using (true);

create policy "school_settings_select_anon_branding"
  on public.school_settings for select to anon
  using (true);

create policy "school_settings_write_super_admin"
  on public.school_settings for all to authenticated
  using ((select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'super_admin')
  with check ((select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'super_admin');

-- academic_years: authenticated read; super_admin & admin manage
create policy "academic_years_select_authenticated"
  on public.academic_years for select to authenticated
  using (true);

create policy "academic_years_write_admin"
  on public.academic_years for all to authenticated
  using ((select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('super_admin', 'admin'))
  with check ((select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('super_admin', 'admin'));

-- profiles: users read own profile; super_admin & admin read all; super_admin writes all
create policy "profiles_select_self_or_admin"
  on public.profiles for select to authenticated
  using (
    id = (select auth.uid())
    or (select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('super_admin', 'admin')
  );

create policy "profiles_update_self_limited"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "profiles_write_super_admin"
  on public.profiles for all to authenticated
  using ((select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'super_admin')
  with check ((select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'super_admin');

-- audit_logs: super_admin & admin read; any authenticated staff can insert own log
create policy "audit_logs_select_admin"
  on public.audit_logs for select to authenticated
  using ((select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('super_admin', 'admin'));

create policy "audit_logs_insert_authenticated"
  on public.audit_logs for insert to authenticated
  with check (actor_id = (select auth.uid()));

-- classes, sections, subjects, class_subjects: all authenticated read; super_admin & admin write
create policy "classes_select_authenticated"
  on public.classes for select to authenticated using (true);
create policy "classes_write_admin"
  on public.classes for all to authenticated
  using ((select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('super_admin', 'admin'))
  with check ((select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('super_admin', 'admin'));

create policy "sections_select_authenticated"
  on public.sections for select to authenticated using (true);
create policy "sections_write_admin"
  on public.sections for all to authenticated
  using ((select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('super_admin', 'admin'))
  with check ((select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('super_admin', 'admin'));

create policy "subjects_select_authenticated"
  on public.subjects for select to authenticated using (true);
create policy "subjects_write_admin"
  on public.subjects for all to authenticated
  using ((select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('super_admin', 'admin'))
  with check ((select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('super_admin', 'admin'));

create policy "class_subjects_select_authenticated"
  on public.class_subjects for select to authenticated using (true);
create policy "class_subjects_write_admin"
  on public.class_subjects for all to authenticated
  using ((select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('super_admin', 'admin'))
  with check ((select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('super_admin', 'admin'));

-- fee_heads: authenticated read; super_admin & accountant write
create policy "fee_heads_select_authenticated"
  on public.fee_heads for select to authenticated using (true);
create policy "fee_heads_write_finance"
  on public.fee_heads for all to authenticated
  using ((select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('super_admin', 'accountant'))
  with check ((select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('super_admin', 'accountant'));

-- staff: staff roles can read; super_admin & admin write; teachers read self
create policy "staff_select_authorized"
  on public.staff for select to authenticated
  using (
    (select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('super_admin', 'admin', 'accountant')
    or profile_id = (select auth.uid())
  );

create policy "staff_write_admin"
  on public.staff for all to authenticated
  using ((select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('super_admin', 'admin'))
  with check ((select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('super_admin', 'admin'));

-- teacher_assignments: authenticated read (needed for timetable/homework/marks); admin write
create policy "teacher_assignments_select_authenticated"
  on public.teacher_assignments for select to authenticated using (true);

create policy "teacher_assignments_write_admin"
  on public.teacher_assignments for all to authenticated
  using ((select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('super_admin', 'admin'))
  with check ((select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('super_admin', 'admin'));

-- students: admin/super_admin/accountant read all; teacher reads assigned classes; parent reads linked child
create policy "students_select_by_role"
  on public.students for select to authenticated
  using (
    (select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('super_admin', 'admin', 'accountant')
    or (
      (select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'teacher'
      and exists (
        select 1
        from public.student_enrollments se
        join public.teacher_assignments ta
          on ta.academic_year_id = se.academic_year_id
          and ta.class_id = se.class_id
          and ta.section_id = se.section_id
        join public.staff s on s.id = ta.staff_id
        where se.student_id = students.id
          and s.profile_id = (select auth.uid())
      )
    )
    or (
      (select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'parent'
      and exists (
        select 1 from public.parent_students ps
        where ps.student_id = students.id
          and ps.parent_profile_id = (select auth.uid())
      )
    )
  );

create policy "students_write_admin"
  on public.students for all to authenticated
  using ((select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('super_admin', 'admin'))
  with check ((select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('super_admin', 'admin'));

-- student_enrollments: same role visibility
create policy "student_enrollments_select_by_role"
  on public.student_enrollments for select to authenticated
  using (
    (select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('super_admin', 'admin', 'accountant')
    or (
      (select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'teacher'
      and exists (
        select 1
        from public.teacher_assignments ta
        join public.staff s on s.id = ta.staff_id
        where ta.academic_year_id = student_enrollments.academic_year_id
          and ta.class_id = student_enrollments.class_id
          and ta.section_id = student_enrollments.section_id
          and s.profile_id = (select auth.uid())
      )
    )
    or (
      (select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'parent'
      and exists (
        select 1 from public.parent_students ps
        where ps.student_id = student_enrollments.student_id
          and ps.parent_profile_id = (select auth.uid())
      )
    )
  );

create policy "student_enrollments_write_admin"
  on public.student_enrollments for all to authenticated
  using ((select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('super_admin', 'admin'))
  with check ((select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('super_admin', 'admin'));

-- parent_students: parent sees own links; admin manages
create policy "parent_students_select_self_or_admin"
  on public.parent_students for select to authenticated
  using (
    parent_profile_id = (select auth.uid())
    or (select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('super_admin', 'admin')
  );

create policy "parent_students_write_admin"
  on public.parent_students for all to authenticated
  using ((select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('super_admin', 'admin'))
  with check ((select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('super_admin', 'admin'));

-- ============================================================================
-- 6. EXPLICIT GRANTS FOR SUPABASE DATA API (2026-04-28 Breaking Change Safe)
-- ============================================================================

grant usage on schema public to anon, authenticated;
grant select on public.school_settings to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Default school settings row (real config, editable in Settings)
insert into public.school_settings (school_name, school_short_name, address, phone, email)
select
  'Nepalgunj Model Secondary School',
  'NMSS',
  'Dhamboji, Nepalgunj, Banke, Nepal',
  '081-520000',
  'info@school.local'
where not exists (select 1 from public.school_settings);
