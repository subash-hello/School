"use server";

import { revalidatePath } from "next/cache";
import { requireAuth, writeAuditLog } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function saveFeeStructureAction(input: {
  academic_year_id: number;
  class_id: number;
  fee_head_id: number;
  amount: number;
}) {
  await requireAuth(["super_admin", "accountant"]);
  if (input.amount < 0) return { error: "Amount cannot be negative." };

  const supabase = await createClient();
  const { error } = await supabase.from("fee_structures").upsert(
    {
      academic_year_id: input.academic_year_id,
      class_id: input.class_id,
      fee_head_id: input.fee_head_id,
      amount: input.amount,
    },
    { onConflict: "academic_year_id,class_id,fee_head_id" }
  );
  if (error) return { error: error.message };

  await writeAuditLog({
    action: `Updated class #${input.class_id} fee structure (Head #${input.fee_head_id}: Rs. ${input.amount})`,
    entityType: "fee_structures",
  });
  revalidatePath("/fees");
  return { success: true };
}

export async function deleteFeeStructureAction(id: number) {
  await requireAuth(["super_admin", "accountant"]);
  const supabase = await createClient();
  const { error } = await supabase.from("fee_structures").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/fees");
  return { success: true };
}

export async function saveStudentDiscountAction(input: {
  student_id: number;
  academic_year_id: number;
  title: string;
  discount_type: "fixed" | "percent";
  value: number;
}) {
  await requireAuth(["super_admin", "accountant"]);
  if (input.discount_type === "percent" && input.value > 100) {
    return { error: "Percentage discount cannot exceed 100%." };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("student_discounts").upsert(
    {
      student_id: input.student_id,
      academic_year_id: input.academic_year_id,
      title: input.title.trim(),
      discount_type: input.discount_type,
      value: input.value,
      is_active: true,
    },
    { onConflict: "student_id,academic_year_id" }
  );
  if (error) return { error: error.message };

  await writeAuditLog({
    action: `Set discount "${input.title}" (${input.value}${input.discount_type === "percent" ? "%" : " NPR"}) for student #${input.student_id}`,
    entityType: "student_discounts",
    entityId: input.student_id,
  });
  revalidatePath("/fees");
  return { success: true };
}

export async function deleteStudentDiscountAction(id: number) {
  await requireAuth(["super_admin", "accountant"]);
  const supabase = await createClient();
  const { error } = await supabase.from("student_discounts").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/fees");
  return { success: true };
}

/**
 * One-Click Monthly Bill Generation for all active enrolled students (or one specific class).
 * Idempotent: skips students who already have a bill for that academic year + BS month.
 */
export async function generateMonthlyBillsAction(input: {
  academic_year_id: number;
  month_bs: string;
  due_date_ad: string;
  class_id: number | null; // null = all classes
  include_frequencies: Array<"monthly" | "one_time" | "term" | "annual">;
}) {
  const ctx = await requireAuth(["super_admin", "accountant"]);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.due_date_ad)) {
    return { error: "Valid due date is required." };
  }
  if (input.include_frequencies.length === 0) {
    return { error: "Select at least one fee frequency (e.g. Monthly)." };
  }

  const supabase = await createClient();

  // 1. Load active enrolled students
  let enrollQuery = supabase
    .from("student_enrollments")
    .select(
      "student_id, class_id, section_id, students!inner(id, status, archived_at)"
    )
    .eq("academic_year_id", input.academic_year_id)
    .is("students.archived_at", null)
    .eq("students.status", "active");

  if (input.class_id) {
    enrollQuery = enrollQuery.eq("class_id", input.class_id);
  }

  const [enrollRes, structRes, discountRes, existingRes] = await Promise.all([
    enrollQuery,
    supabase
      .from("fee_structures")
      .select("class_id, amount, fee_heads!inner(id, name, frequency)")
      .eq("academic_year_id", input.academic_year_id),
    supabase
      .from("student_discounts")
      .select("student_id, title, discount_type, value")
      .eq("academic_year_id", input.academic_year_id)
      .eq("is_active", true),
    supabase
      .from("fee_invoices")
      .select("student_id")
      .eq("academic_year_id", input.academic_year_id)
      .eq("month_bs", input.month_bs),
  ]);

  if (enrollRes.error) return { error: enrollRes.error.message };
  const enrollments = enrollRes.data ?? [];
  if (enrollments.length === 0) {
    return { error: "No active enrolled students found for billing." };
  }

  // Optional transport fees (table added in Phase 6 — safe fallback if not yet created)
  const transportMap = new Map<number, { routeName: string; fee: number }>();
  const { data: transportRows, error: trErr } = await supabase
    .from("student_transport")
    .select("student_id, transport_routes(route_name, monthly_fee)")
    .eq("is_active", true);
  if (!trErr && transportRows) {
    for (const tr of transportRows) {
      const route = Array.isArray(tr.transport_routes)
        ? tr.transport_routes[0]
        : tr.transport_routes;
      if (route && Number(route.monthly_fee) > 0) {
        transportMap.set(tr.student_id, {
          routeName: route.route_name,
          fee: Number(route.monthly_fee),
        });
      }
    }
  }

  const alreadyBilled = new Set((existingRes.data ?? []).map((r) => r.student_id));
  const discountMap = new Map(
    (discountRes.data ?? []).map((d) => [d.student_id, d])
  );

  // Group fee structures by class_id
  const classFeeMap = new Map<number, Array<{ name: string; amount: number }>>();
  for (const s of structRes.data ?? []) {
    const fh = Array.isArray(s.fee_heads) ? s.fee_heads[0] : s.fee_heads;
    if (!fh) continue;
    if (
      !input.include_frequencies.includes(
        fh.frequency as "monthly" | "one_time" | "term" | "annual"
      )
    ) {
      continue;
    }
    const amt = Number(s.amount);
    if (amt <= 0) continue;
    const list = classFeeMap.get(s.class_id) ?? [];
    list.push({ name: fh.name, amount: amt });
    classFeeMap.set(s.class_id, list);
  }

  let created = 0;
  let skippedExisting = 0;
  let skippedNoStructure = 0;

  for (const enr of enrollments) {
    if (alreadyBilled.has(enr.student_id)) {
      skippedExisting++;
      continue;
    }

    const items = [...(classFeeMap.get(enr.class_id) ?? [])];
    // Add linked transport fee if applicable
    const tr = transportMap.get(enr.student_id);
    if (tr && input.include_frequencies.includes("monthly")) {
      items.push({ name: `Transport (${tr.routeName})`, amount: tr.fee });
    }

    if (items.length === 0) {
      skippedNoStructure++;
      continue;
    }

    const subtotal = items.reduce((acc, it) => acc + it.amount, 0);
    const disc = discountMap.get(enr.student_id);
    let discountAmount = 0;
    if (disc) {
      discountAmount =
        disc.discount_type === "percent"
          ? Math.round((subtotal * Number(disc.value)) / 100)
          : Math.min(subtotal, Number(disc.value));
    }
    const totalAmount = Math.max(0, subtotal - discountAmount);

    const { data: inv, error: invErr } = await supabase
      .from("fee_invoices")
      .insert({
        student_id: enr.student_id,
        academic_year_id: input.academic_year_id,
        class_id: enr.class_id,
        section_id: enr.section_id,
        month_bs: input.month_bs,
        due_date_ad: input.due_date_ad,
        subtotal,
        discount_amount: discountAmount,
        fine_amount: 0,
        total_amount: totalAmount,
        paid_amount: 0,
        status: totalAmount === 0 ? "paid" : "unpaid",
        created_by: ctx.userId,
      })
      .select("id")
      .single();

    if (invErr || !inv) continue;

    await supabase.from("fee_invoice_items").insert(
      items.map((it) => ({
        invoice_id: inv.id,
        fee_head_name: it.name,
        amount: it.amount,
      }))
    );

    created++;
  }

  await writeAuditLog({
    action: `Generated ${created} monthly bills for ${input.month_bs}`,
    entityType: "fee_invoices",
    details: {
      month_bs: input.month_bs,
      created,
      skipped_existing: skippedExisting,
      skipped_no_structure: skippedNoStructure,
    },
  });

  revalidatePath("/fees");
  revalidatePath("/dashboard");
  revalidatePath("/portal");
  return {
    success: true,
    created,
    skippedExisting,
    skippedNoStructure,
  };
}

export async function collectFeePaymentAction(input: {
  invoice_id: number;
  amount_paid: number;
  fine_paid: number;
  payment_mode: "cash" | "bank" | "esewa" | "khalti" | "cheque";
  reference_no?: string;
  remarks?: string;
}) {
  const ctx = await requireAuth(["super_admin", "accountant"]);
  if (input.amount_paid <= 0) {
    return { error: "Payment amount must be greater than Rs. 0." };
  }
  if (input.fine_paid < 0) {
    return { error: "Fine cannot be negative." };
  }

  const supabase = await createClient();
  const { data: inv, error: fetchErr } = await supabase
    .from("fee_invoices")
    .select("*")
    .eq("id", input.invoice_id)
    .single();

  if (fetchErr || !inv) return { error: "Invoice not found." };
  if (inv.status === "cancelled") return { error: "Cannot collect on a cancelled invoice." };

  const prevFine = Number(inv.fine_amount ?? 0);
  const newFineTotal = prevFine + input.fine_paid;
  const baseTotal = Number(inv.subtotal) - Number(inv.discount_amount);
  const newTotalAmount = Math.max(0, baseTotal + newFineTotal);
  const prevPaid = Number(inv.paid_amount ?? 0);
  const remainingBefore = Math.max(0, newTotalAmount - prevPaid);

  if (input.amount_paid > remainingBefore + 0.01) {
    return {
      error: `Payment Rs. ${input.amount_paid} exceeds remaining due Rs. ${remainingBefore.toFixed(2)}.`,
    };
  }

  const newPaid = prevPaid + input.amount_paid;
  const newStatus = newPaid >= newTotalAmount - 0.01 ? "paid" : "partial";

  const { data: payment, error: payErr } = await supabase
    .from("fee_payments")
    .insert({
      invoice_id: inv.id,
      student_id: inv.student_id,
      academic_year_id: inv.academic_year_id,
      amount_paid: input.amount_paid,
      fine_paid: input.fine_paid,
      payment_mode: input.payment_mode,
      reference_no: input.reference_no?.trim() || null,
      remarks: input.remarks?.trim() || null,
      collected_by: ctx.userId,
      collector_name: ctx.profile.full_name,
    })
    .select("id, receipt_no")
    .single();

  if (payErr || !payment) return { error: payErr?.message ?? "Failed to save payment." };

  const { error: upErr } = await supabase
    .from("fee_invoices")
    .update({
      fine_amount: newFineTotal,
      total_amount: newTotalAmount,
      paid_amount: newPaid,
      status: newStatus,
      updated_at: new Date().toISOString(),
    })
    .eq("id", inv.id);

  if (upErr) return { error: upErr.message };

  await writeAuditLog({
    action: `Collected fee Rs. ${input.amount_paid} (${payment.receipt_no}) via ${input.payment_mode}`,
    entityType: "fee_payments",
    entityId: payment.id,
    details: {
      receipt_no: payment.receipt_no,
      invoice_id: inv.id,
      student_id: inv.student_id,
      amount_paid: input.amount_paid,
      fine_paid: input.fine_paid,
    },
  });

  revalidatePath("/fees");
  revalidatePath("/dashboard");
  revalidatePath("/portal");
  return { success: true, paymentId: payment.id, receiptNo: payment.receipt_no };
}

export async function createExpenseAction(input: {
  voucher_no?: string;
  category:
    | "salary"
    | "rent"
    | "electricity"
    | "water"
    | "maintenance"
    | "stationery"
    | "transport"
    | "misc";
  title: string;
  amount: number;
  expense_date_ad: string;
  payment_mode: "cash" | "bank" | "esewa" | "khalti" | "cheque";
  remarks?: string;
}) {
  const ctx = await requireAuth(["super_admin", "accountant"]);
  if (input.amount <= 0) return { error: "Amount must be greater than Rs. 0." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("expenses")
    .insert({
      voucher_no: input.voucher_no?.trim() || null,
      category: input.category,
      title: input.title.trim(),
      amount: input.amount,
      expense_date_ad: input.expense_date_ad,
      payment_mode: input.payment_mode,
      remarks: input.remarks?.trim() || null,
      recorded_by: ctx.userId,
    })
    .select("id")
    .single();

  if (error) return { error: error.message };

  await writeAuditLog({
    action: `Recorded expense "${input.title}" Rs. ${input.amount} (${input.category})`,
    entityType: "expenses",
    entityId: data.id,
  });

  revalidatePath("/fees");
  return { success: true };
}

export async function deleteExpenseAction(id: number) {
  await requireAuth(["super_admin"]);
  const supabase = await createClient();
  const { error } = await supabase.from("expenses").delete().eq("id", id);
  if (error) return { error: error.message };
  await writeAuditLog({ action: `Deleted expense #${id}`, entityType: "expenses", entityId: id });
  revalidatePath("/fees");
  return { success: true };
}
