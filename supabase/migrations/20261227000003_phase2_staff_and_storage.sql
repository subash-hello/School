-- Phase 2: Staff Salary & Leave Tables + Supabase Storage Buckets & Policies
-- Uses initPlan-safe (select auth.jwt()) and split action policies for clean performance.

-- ============================================================================
-- 1. STAFF SALARY PAYMENTS
-- ============================================================================

create table if not exists public.staff_salary_payments (
  id bigint generated always as identity primary key,
  staff_id bigint not null references public.staff(id) on delete cascade,
  academic_year_id bigint not null references public.academic_years(id) on delete restrict,
  month_bs text not null, -- e.g. 'Baisakh', 'Jestha', ...
  basic_salary numeric(12,2) not null default 0 check (basic_salary >= 0),
  allowances numeric(12,2) not null default 0 check (allowances >= 0),
  deductions numeric(12,2) not null default 0 check (deductions >= 0),
  net_paid numeric(12,2) not null check (net_paid >= 0),
  payment_date_ad date not null default current_date,
  payment_mode text not null default 'cash' check (payment_mode in ('cash', 'bank', 'esewa', 'khalti', 'cheque')),
  remarks text,
  paid_by uuid references auth.users(id),
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  unique (staff_id, academic_year_id, month_bs)
);

create index if not exists staff_salary_staff_idx on public.staff_salary_payments (staff_id);
create index if not exists staff_salary_year_idx on public.staff_salary_payments (academic_year_id);

-- ============================================================================
-- 2. STAFF LEAVES
-- ============================================================================

create table if not exists public.staff_leaves (
  id bigint generated always as identity primary key,
  staff_id bigint not null references public.staff(id) on delete cascade,
  leave_type text not null check (leave_type in ('sick', 'casual', 'earned', 'unpaid', 'other')),
  start_date_ad date not null,
  end_date_ad date not null,
  days integer not null check (days > 0),
  reason text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  approved_by uuid references auth.users(id),
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  constraint staff_leaves_dates_valid check (end_date_ad >= start_date_ad)
);

create index if not exists staff_leaves_staff_idx on public.staff_leaves (staff_id);
create index if not exists staff_leaves_status_idx on public.staff_leaves (status);

-- ============================================================================
-- 3. RLS POLICIES
-- ============================================================================

alter table public.staff_salary_payments enable row level security;
alter table public.staff_leaves enable row level security;

create policy "staff_salary_select"
  on public.staff_salary_payments for select to authenticated
  using (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin', 'accountant')
    or exists (
      select 1 from public.staff s
      where s.id = staff_salary_payments.staff_id
        and s.profile_id = (select auth.uid())
    )
  );

create policy "staff_salary_insert"
  on public.staff_salary_payments for insert to authenticated
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'accountant'));

create policy "staff_salary_update"
  on public.staff_salary_payments for update to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'accountant'))
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'accountant'));

create policy "staff_salary_delete"
  on public.staff_salary_payments for delete to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'accountant'));

create policy "staff_leaves_select"
  on public.staff_leaves for select to authenticated
  using (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin', 'accountant')
    or exists (
      select 1 from public.staff s
      where s.id = staff_leaves.staff_id
        and s.profile_id = (select auth.uid())
    )
  );

create policy "staff_leaves_insert"
  on public.staff_leaves for insert to authenticated
  with check (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin')
    or exists (
      select 1 from public.staff s
      where s.id = staff_leaves.staff_id
        and s.profile_id = (select auth.uid())
    )
  );

create policy "staff_leaves_update"
  on public.staff_leaves for update to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'))
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'));

create policy "staff_leaves_delete"
  on public.staff_leaves for delete to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin'));

-- Explicit grants (also covered by default privileges, repeated for certainty)
grant select, insert, update, delete on public.staff_salary_payments to authenticated;
grant select, insert, update, delete on public.staff_leaves to authenticated;
grant all privileges on public.staff_salary_payments to service_role;
grant all privileges on public.staff_leaves to service_role;
grant usage, select on all sequences in schema public to authenticated;
grant all privileges on all sequences in schema public to service_role;

-- ============================================================================
-- 4. STORAGE BUCKETS (Student/Staff Photos, School Assets, Attachments)
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('student-photos', 'student-photos', true, 2097152, array['image/jpeg', 'image/png', 'image/webp']),
  ('school-assets', 'school-assets', true, 2097152, array['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']),
  ('attachments', 'attachments', true, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

-- Storage RLS policies
do $$
begin
  if not exists (
    select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'public_read_school_buckets'
  ) then
    create policy "public_read_school_buckets"
      on storage.objects for select to public
      using (bucket_id in ('student-photos', 'school-assets', 'attachments'));
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'staff_upload_school_buckets'
  ) then
    create policy "staff_upload_school_buckets"
      on storage.objects for insert to authenticated
      with check (
        bucket_id in ('student-photos', 'school-assets', 'attachments')
        and ((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin', 'teacher', 'accountant')
      );
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'staff_update_school_buckets'
  ) then
    create policy "staff_update_school_buckets"
      on storage.objects for update to authenticated
      using (
        bucket_id in ('student-photos', 'school-assets', 'attachments')
        and ((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin', 'teacher', 'accountant')
      );
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'admin_delete_school_buckets'
  ) then
    create policy "admin_delete_school_buckets"
      on storage.objects for delete to authenticated
      using (
        bucket_id in ('student-photos', 'school-assets', 'attachments')
        and ((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'admin')
      );
  end if;
end $$;
