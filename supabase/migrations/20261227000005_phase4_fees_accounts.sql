-- Phase 4: Fees & Accounts (Structures, Discounts, Monthly Billing, Payments/Receipts, Expenses)

create sequence if not exists public.fee_bill_seq start 1001;
create sequence if not exists public.fee_receipt_seq start 1001;

-- ============================================================================
-- 1. FEE STRUCTURES (Per Class + Academic Year)
-- ============================================================================

create table if not exists public.fee_structures (
  id bigint generated always as identity primary key,
  academic_year_id bigint not null references public.academic_years(id) on delete cascade,
  class_id bigint not null references public.classes(id) on delete cascade,
  fee_head_id bigint not null references public.fee_heads(id) on delete cascade,
  amount numeric(12,2) not null check (amount >= 0),
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  unique (academic_year_id, class_id, fee_head_id)
);

create index if not exists fee_structures_year_class_idx
  on public.fee_structures (academic_year_id, class_id);

-- ============================================================================
-- 2. STUDENT DISCOUNTS / SCHOLARSHIPS
-- ============================================================================

create table if not exists public.student_discounts (
  id bigint generated always as identity primary key,
  student_id bigint not null references public.students(id) on delete cascade,
  academic_year_id bigint not null references public.academic_years(id) on delete cascade,
  title text not null, -- e.g. 'Merit Scholarship', 'Sibling Discount'
  discount_type text not null check (discount_type in ('fixed', 'percent')),
  value numeric(12,2) not null check (value >= 0),
  is_active boolean not null default true,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  unique (student_id, academic_year_id)
);

create index if not exists student_discounts_student_idx
  on public.student_discounts (student_id, academic_year_id);

-- ============================================================================
-- 3. FEE INVOICES (Monthly / Term Bills)
-- ============================================================================

create table if not exists public.fee_invoices (
  id bigint generated always as identity primary key,
  bill_no text not null unique default ('BILL-' || nextval('public.fee_bill_seq')::text),
  student_id bigint not null references public.students(id) on delete restrict,
  academic_year_id bigint not null references public.academic_years(id) on delete restrict,
  class_id bigint not null references public.classes(id) on delete restrict,
  section_id bigint not null references public.sections(id) on delete restrict,
  month_bs text not null, -- e.g. 'Baisakh', 'Jestha', ..., 'Chaitra'
  due_date_ad date not null,
  subtotal numeric(12,2) not null default 0 check (subtotal >= 0),
  discount_amount numeric(12,2) not null default 0 check (discount_amount >= 0),
  fine_amount numeric(12,2) not null default 0 check (fine_amount >= 0),
  total_amount numeric(12,2) not null default 0 check (total_amount >= 0),
  paid_amount numeric(12,2) not null default 0 check (paid_amount >= 0),
  status text not null default 'unpaid' check (status in ('unpaid', 'partial', 'paid', 'cancelled')),
  created_by uuid references auth.users(id),
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, academic_year_id, month_bs)
);

create index if not exists fee_invoices_student_idx on public.fee_invoices (student_id, academic_year_id);
create index if not exists fee_invoices_status_idx on public.fee_invoices (academic_year_id, status);
create index if not exists fee_invoices_class_idx on public.fee_invoices (academic_year_id, class_id, section_id);

create table if not exists public.fee_invoice_items (
  id bigint generated always as identity primary key,
  invoice_id bigint not null references public.fee_invoices(id) on delete cascade,
  fee_head_name text not null,
  amount numeric(12,2) not null check (amount >= 0),
  is_sample boolean not null default false
);

create index if not exists fee_invoice_items_invoice_idx on public.fee_invoice_items (invoice_id);

-- ============================================================================
-- 4. FEE PAYMENTS / RECEIPTS
-- ============================================================================

create table if not exists public.fee_payments (
  id bigint generated always as identity primary key,
  receipt_no text not null unique default ('RCPT-' || nextval('public.fee_receipt_seq')::text),
  invoice_id bigint not null references public.fee_invoices(id) on delete restrict,
  student_id bigint not null references public.students(id) on delete restrict,
  academic_year_id bigint not null references public.academic_years(id) on delete restrict,
  amount_paid numeric(12,2) not null check (amount_paid > 0),
  fine_paid numeric(12,2) not null default 0 check (fine_paid >= 0),
  payment_mode text not null check (payment_mode in ('cash', 'bank', 'esewa', 'khalti', 'cheque')),
  reference_no text,
  remarks text,
  collected_by uuid references auth.users(id),
  collector_name text,
  paid_at timestamptz not null default now(),
  is_sample boolean not null default false
);

create index if not exists fee_payments_invoice_idx on public.fee_payments (invoice_id);
create index if not exists fee_payments_student_idx on public.fee_payments (student_id);
create index if not exists fee_payments_paid_at_idx on public.fee_payments (paid_at desc);

-- ============================================================================
-- 5. SCHOOL EXPENSES LEDGER
-- ============================================================================

create table if not exists public.expenses (
  id bigint generated always as identity primary key,
  voucher_no text,
  category text not null check (category in ('salary', 'rent', 'electricity', 'water', 'maintenance', 'stationery', 'transport', 'misc')),
  title text not null,
  amount numeric(12,2) not null check (amount > 0),
  expense_date_ad date not null default current_date,
  payment_mode text not null default 'cash' check (payment_mode in ('cash', 'bank', 'esewa', 'khalti', 'cheque')),
  remarks text,
  recorded_by uuid references auth.users(id),
  is_sample boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists expenses_date_idx on public.expenses (expense_date_ad desc);
create index if not exists expenses_category_idx on public.expenses (category);

-- ============================================================================
-- 6. RLS POLICIES
-- ============================================================================

alter table public.fee_structures enable row level security;
alter table public.student_discounts enable row level security;
alter table public.fee_invoices enable row level security;
alter table public.fee_invoice_items enable row level security;
alter table public.fee_payments enable row level security;
alter table public.expenses enable row level security;

-- fee_structures
create policy "fee_structures_select"
  on public.fee_structures for select to authenticated using (true);
create policy "fee_structures_insert"
  on public.fee_structures for insert to authenticated
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'accountant'));
create policy "fee_structures_update"
  on public.fee_structures for update to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'accountant'))
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'accountant'));
create policy "fee_structures_delete"
  on public.fee_structures for delete to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'accountant'));

-- student_discounts
create policy "student_discounts_select"
  on public.student_discounts for select to authenticated
  using (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'accountant', 'admin')
    or (
      ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'parent'
      and exists (
        select 1 from public.parent_students ps
        where ps.student_id = student_discounts.student_id
          and ps.parent_profile_id = (select auth.uid())
      )
    )
  );
create policy "student_discounts_insert"
  on public.student_discounts for insert to authenticated
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'accountant'));
create policy "student_discounts_update"
  on public.student_discounts for update to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'accountant'))
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'accountant'));
create policy "student_discounts_delete"
  on public.student_discounts for delete to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'accountant'));

-- fee_invoices
create policy "fee_invoices_select"
  on public.fee_invoices for select to authenticated
  using (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'accountant', 'admin')
    or (
      ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'parent'
      and exists (
        select 1 from public.parent_students ps
        where ps.student_id = fee_invoices.student_id
          and ps.parent_profile_id = (select auth.uid())
      )
    )
  );
create policy "fee_invoices_insert"
  on public.fee_invoices for insert to authenticated
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'accountant'));
create policy "fee_invoices_update"
  on public.fee_invoices for update to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'accountant'))
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'accountant'));
create policy "fee_invoices_delete"
  on public.fee_invoices for delete to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'super_admin');

-- fee_invoice_items
create policy "fee_invoice_items_select"
  on public.fee_invoice_items for select to authenticated
  using (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'accountant', 'admin')
    or (
      ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'parent'
      and exists (
        select 1
        from public.fee_invoices fi
        join public.parent_students ps on ps.student_id = fi.student_id
        where fi.id = fee_invoice_items.invoice_id
          and ps.parent_profile_id = (select auth.uid())
      )
    )
  );
create policy "fee_invoice_items_insert"
  on public.fee_invoice_items for insert to authenticated
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'accountant'));
create policy "fee_invoice_items_delete"
  on public.fee_invoice_items for delete to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'super_admin');

-- fee_payments
create policy "fee_payments_select"
  on public.fee_payments for select to authenticated
  using (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'accountant', 'admin')
    or (
      ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'parent'
      and exists (
        select 1 from public.parent_students ps
        where ps.student_id = fee_payments.student_id
          and ps.parent_profile_id = (select auth.uid())
      )
    )
  );
create policy "fee_payments_insert"
  on public.fee_payments for insert to authenticated
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'accountant'));

-- expenses
create policy "expenses_select"
  on public.expenses for select to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'accountant', 'admin'));
create policy "expenses_insert"
  on public.expenses for insert to authenticated
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'accountant'));
create policy "expenses_update"
  on public.expenses for update to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'accountant'))
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('super_admin', 'accountant'));
create policy "expenses_delete"
  on public.expenses for delete to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'super_admin');

-- Explicit grants
grant select, insert, update, delete on
  public.fee_structures,
  public.student_discounts,
  public.fee_invoices,
  public.fee_invoice_items,
  public.fee_payments,
  public.expenses
  to authenticated;
grant all privileges on
  public.fee_structures,
  public.student_discounts,
  public.fee_invoices,
  public.fee_invoice_items,
  public.fee_payments,
  public.expenses
  to service_role;
grant usage, select on all sequences in schema public to authenticated;
grant all privileges on all sequences in schema public to service_role;
