import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getNepalToday } from "@/lib/bs-date";
import { FeesClient } from "./FeesClient";

export default async function FeesPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const ctx = await requireAuth(["super_admin", "accountant"]);
  const sp = await searchParams;
  const supabase = await createClient();
  const today = getNepalToday();
  const activeYearId = ctx.activeAcademicYear?.id ?? 0;

  const [
    classesRes,
    feeHeadsRes,
    structuresRes,
    studentsRes,
    discountsRes,
    invoicesRes,
    paymentsRes,
    expensesRes,
    salariesRes,
  ] = await Promise.all([
    supabase.from("classes").select("id, name, sort_order").order("sort_order", { ascending: true }),
    supabase.from("fee_heads").select("id, name, frequency").order("id", { ascending: true }),
    activeYearId
      ? supabase
          .from("fee_structures")
          .select("id, class_id, fee_head_id, amount, classes(name), fee_heads(name, frequency)")
          .eq("academic_year_id", activeYearId)
          .order("class_id", { ascending: true })
      : Promise.resolve({ data: [] }),
    activeYearId
      ? supabase
          .from("student_enrollments")
          .select(
            "student_id, class_id, section_id, roll_no, classes(name), sections(name), students!inner(id, admission_no, full_name, guardian_name, guardian_phone, status, archived_at)"
          )
          .eq("academic_year_id", activeYearId)
          .is("students.archived_at", null)
          .eq("students.status", "active")
          .order("class_id", { ascending: true })
      : Promise.resolve({ data: [] }),
    activeYearId
      ? supabase
          .from("student_discounts")
          .select("id, student_id, title, discount_type, value, is_active, students(admission_no, full_name)")
          .eq("academic_year_id", activeYearId)
      : Promise.resolve({ data: [] }),
    activeYearId
      ? supabase
          .from("fee_invoices")
          .select(
            "id, bill_no, student_id, class_id, section_id, month_bs, due_date_ad, subtotal, discount_amount, fine_amount, total_amount, paid_amount, status, classes(name), sections(name), students(admission_no, full_name, guardian_phone), fee_invoice_items(fee_head_name, amount)"
          )
          .eq("academic_year_id", activeYearId)
          .order("id", { ascending: false })
      : Promise.resolve({ data: [] }),
    activeYearId
      ? supabase
          .from("fee_payments")
          .select(
            "id, receipt_no, invoice_id, student_id, amount_paid, fine_paid, payment_mode, reference_no, collector_name, paid_at, students(admission_no, full_name), fee_invoices(bill_no, month_bs)"
          )
          .eq("academic_year_id", activeYearId)
          .order("paid_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    supabase.from("expenses").select("*").order("expense_date_ad", { ascending: false }),
    activeYearId
      ? supabase
          .from("staff_salary_payments")
          .select("net_paid")
          .eq("academic_year_id", activeYearId)
      : Promise.resolve({ data: [] }),
  ]);

  const students = (studentsRes.data ?? []).map((e) => {
    const st = Array.isArray(e.students) ? e.students[0] : e.students;
    const cl = Array.isArray(e.classes) ? e.classes[0] : e.classes;
    const sc = Array.isArray(e.sections) ? e.sections[0] : e.sections;
    return {
      id: e.student_id,
      admission_no: st?.admission_no ?? "",
      full_name: st?.full_name ?? "",
      guardian_name: st?.guardian_name ?? "",
      guardian_phone: st?.guardian_phone ?? "",
      class_id: e.class_id,
      class_name: cl?.name ?? "",
      section_name: sc?.name ?? "",
      roll_no: e.roll_no,
    };
  });

  const structures = (structuresRes.data ?? []).map((s) => {
    const cl = Array.isArray(s.classes) ? s.classes[0] : s.classes;
    const fh = Array.isArray(s.fee_heads) ? s.fee_heads[0] : s.fee_heads;
    return {
      id: s.id,
      class_id: s.class_id,
      fee_head_id: s.fee_head_id,
      amount: Number(s.amount),
      class_name: cl?.name ?? "",
      fee_head_name: fh?.name ?? "",
      frequency: fh?.frequency ?? "monthly",
    };
  });

  const discounts = (discountsRes.data ?? []).map((d) => {
    const st = Array.isArray(d.students) ? d.students[0] : d.students;
    return {
      id: d.id,
      student_id: d.student_id,
      title: d.title,
      discount_type: d.discount_type as "fixed" | "percent",
      value: Number(d.value),
      student_name: st?.full_name ?? "",
      admission_no: st?.admission_no ?? "",
    };
  });

  const invoices = (invoicesRes.data ?? []).map((inv) => {
    const cl = Array.isArray(inv.classes) ? inv.classes[0] : inv.classes;
    const sc = Array.isArray(inv.sections) ? inv.sections[0] : inv.sections;
    const st = Array.isArray(inv.students) ? inv.students[0] : inv.students;
    const items = Array.isArray(inv.fee_invoice_items)
      ? inv.fee_invoice_items.map((it) => ({
          fee_head_name: it.fee_head_name,
          amount: Number(it.amount),
        }))
      : [];
    return {
      id: inv.id,
      bill_no: inv.bill_no,
      student_id: inv.student_id,
      class_id: inv.class_id,
      class_name: cl?.name ?? "",
      section_name: sc?.name ?? "",
      student_name: st?.full_name ?? "",
      admission_no: st?.admission_no ?? "",
      guardian_phone: st?.guardian_phone ?? "",
      month_bs: inv.month_bs,
      due_date_ad: inv.due_date_ad,
      subtotal: Number(inv.subtotal),
      discount_amount: Number(inv.discount_amount),
      fine_amount: Number(inv.fine_amount),
      total_amount: Number(inv.total_amount),
      paid_amount: Number(inv.paid_amount),
      status: inv.status,
      items,
    };
  });

  const payments = (paymentsRes.data ?? []).map((p) => {
    const st = Array.isArray(p.students) ? p.students[0] : p.students;
    const inv = Array.isArray(p.fee_invoices) ? p.fee_invoices[0] : p.fee_invoices;
    return {
      id: p.id,
      receipt_no: p.receipt_no,
      invoice_id: p.invoice_id,
      student_id: p.student_id,
      student_name: st?.full_name ?? "",
      admission_no: st?.admission_no ?? "",
      bill_no: inv?.bill_no ?? "",
      month_bs: inv?.month_bs ?? "",
      amount_paid: Number(p.amount_paid),
      fine_paid: Number(p.fine_paid),
      payment_mode: p.payment_mode,
      reference_no: p.reference_no,
      collector_name: p.collector_name ?? "",
      paid_at: p.paid_at,
    };
  });

  const expenses = (expensesRes.data ?? []).map((ex) => ({
    id: ex.id,
    voucher_no: ex.voucher_no,
    category: ex.category,
    title: ex.title,
    amount: Number(ex.amount),
    expense_date_ad: ex.expense_date_ad,
    payment_mode: ex.payment_mode,
    remarks: ex.remarks,
  }));

  const totalSalariesPaid = (salariesRes.data ?? []).reduce(
    (sum, r) => sum + Number(r.net_paid ?? 0),
    0
  );

  return (
    <FeesClient
      initialTab={sp.tab}
      isSuperAdmin={ctx.profile.role === "super_admin"}
      academicYearId={activeYearId}
      academicYearBs={ctx.activeAcademicYear?.name_bs ?? "2083"}
      todayAd={today.ad}
      currentBsMonth={today.bs.monthName}
      lateFeePerDay={ctx.settings.late_fee_per_day}
      classes={classesRes.data ?? []}
      feeHeads={feeHeadsRes.data ?? []}
      structures={structures}
      students={students}
      discounts={discounts}
      invoices={invoices}
      payments={payments}
      expenses={expenses}
      totalSalariesPaid={totalSalariesPaid}
    />
  );
}
