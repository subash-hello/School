-- Phase 7: Certificates (TC / Character) + Front Desk (Visitors & Admission Inquiries)

create sequence if not exists public.certificate_no_seq start 101;

-- ============================================================================
-- 1. ISSUED CERTIFICATES (Transfer Certificate & Character Certificate)
-- ============================================================================

create table if not exists public.certificates (
  id bigint generated always as identity primary key,
  certificate_no text not null unique default ('CERT-' || nextval('public.certificate_no_seq')::text),
  student_id bigint not null references public.students(id) on delete restrict,
  academic_year_id bigint references public.academic_years(id) on delete set null,
  certificate_type text not null check (certificate_type in ('transfer', 'character', 'bonafide')),
  issue_date_ad date not null default current_date,
  conduct text not null default 'Good',
  reason_for_leaving text,
  remarks text,
  issued_by uuid references auth.users(id),
  is_sample boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists certificates_student_idx on public.certificates (student_id);

-- ============================================================================
-- 2. FRONT DESK — VISITOR LOG
-- ============================================================================

create table if not exists public.visitors (
  id bigint generated always as identity primary key,
  visitor_name text not null,
  phone text not null,
  purpose text not null,
  meeting_with text not null,
  id_note text,
  check_in_at timestamptz not null default now(),
  check_out_at timestamptz,
  recorded_by uuid references auth.users(id),
  is_sample boolean not null default false
);

create index if not exists visitors_checkin_idx on public.visitors (check_in_at desc);

-- ============================================================================
-- 3. FRONT DESK — ADMISSION INQUIRIES
-- ============================================================================

create table if not exists public.admission_inquiries (
  id bigint generated always as identity primary key,
  student_name text not null,
  applying_class text not null,
  guardian_name text not null,
  guardian_phone text not null,
  previous_school text,
  notes text,
  follow_up_date_ad date,
  status text not null default 'new' check (status in ('new', 'follow_up', 'admitted', 'closed')),
  recorded_by uuid references auth.users(id),
  is_sample boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists admission_inquiries_status_idx on public.admission_inquiries (status, created_at desc);

-- ============================================================================
-- 4. RLS POLICIES & GRANTS
-- ============================================================================

alter table public.certificates enable row level security;
alter table public.visitors enable row level security;
alter table public.admission_inquiries enable row level security;

create policy "certificates_select" on public.certificates for select to authenticated
  using (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin')
    or (
      ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'parent'
      and exists (
        select 1 from public.parent_students ps
        where ps.student_id = certificates.student_id
          and ps.parent_profile_id = (select auth.uid())
      )
    )
  );
create policy "certificates_insert" on public.certificates for insert to authenticated
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'));
create policy "certificates_delete" on public.certificates for delete to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'super_admin');

create policy "visitors_select" on public.visitors for select to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'));
create policy "visitors_insert" on public.visitors for insert to authenticated
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'));
create policy "visitors_update" on public.visitors for update to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'))
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'));
create policy "visitors_delete" on public.visitors for delete to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'super_admin');

create policy "inquiries_select" on public.admission_inquiries for select to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'));
create policy "inquiries_insert" on public.admission_inquiries for insert to authenticated
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'));
create policy "inquiries_update" on public.admission_inquiries for update to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'))
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'));
create policy "inquiries_delete" on public.admission_inquiries for delete to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'super_admin');

grant select, insert, update, delete on
  public.certificates,
  public.visitors,
  public.admission_inquiries
  to authenticated;
grant all privileges on
  public.certificates,
  public.visitors,
  public.admission_inquiries
  to service_role;
grant usage, select on all sequences in schema public to authenticated;
grant all privileges on all sequences in schema public to service_role;
