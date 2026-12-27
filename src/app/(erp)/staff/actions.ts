"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAuth, writeAuditLog } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { nepaliPhoneSchema, normalizeNepaliPhone } from "@/lib/validation";

const staffSchema = z.object({
  employee_code: z.string().trim().min(2, "Employee code is required").max(30),
  full_name: z.string().trim().min(2, "Full name is required").max(120),
  role_type: z.enum(["teacher", "admin", "accountant", "support"]),
  designation: z.string().trim().min(2, "Designation is required").max(80),
  primary_subject: z.string().trim().max(80).optional().nullable(),
  phone: nepaliPhoneSchema,
  email: z.string().trim().optional().nullable(),
  address: z.string().trim().max(200).optional().nullable(),
  joining_date_ad: z.string().trim().optional().nullable(),
  monthly_salary: z.coerce.number().min(0),
  photo_url: z.string().trim().optional().nullable(),
  status: z.enum(["active", "on_leave", "resigned"]).default("active"),
  create_login: z.boolean().default(false),
  login_password: z.string().optional(),
});

export async function createStaffAction(input: z.input<typeof staffSchema>) {
  await requireAuth(["super_admin", "admin"]);
  const parsed = staffSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid staff data" };

  const d = parsed.data;
  let profileId: string | null = null;

  if (d.create_login) {
    if (d.role_type === "support") {
      return { error: "Support staff do not have a system login role." };
    }
    const emailCheck = z.string().email().safeParse(d.email ?? "");
    if (!emailCheck.success) {
      return { error: "A valid email address is required to create a login account." };
    }
    if (!d.login_password || d.login_password.length < 8) {
      return { error: "Temporary password must be at least 8 characters." };
    }

    const admin = createAdminClient();
    const authEmail = emailCheck.data.toLowerCase();
    const { data: created, error: authErr } = await admin.auth.admin.createUser({
      email: authEmail,
      password: d.login_password,
      email_confirm: true,
      app_metadata: { role: d.role_type },
      user_metadata: { full_name: d.full_name },
    });
    if (authErr || !created.user) {
      return { error: authErr?.message ?? "Failed to create login user." };
    }
    profileId = created.user.id;

    const { error: profErr } = await admin.from("profiles").insert({
      id: profileId,
      full_name: d.full_name,
      role: d.role_type,
      phone: normalizeNepaliPhone(d.phone),
      email: authEmail,
      is_active: true,
      must_change_password: true,
    });
    if (profErr) {
      await admin.auth.admin.deleteUser(profileId);
      return { error: profErr.message };
    }
  }

  const supabase = await createClient();
  const { data: staff, error } = await supabase
    .from("staff")
    .insert({
      profile_id: profileId,
      employee_code: d.employee_code.toUpperCase(),
      full_name: d.full_name,
      role_type: d.role_type,
      designation: d.designation,
      primary_subject: d.primary_subject || null,
      phone: normalizeNepaliPhone(d.phone),
      email: d.email?.trim().toLowerCase() || null,
      address: d.address || null,
      joining_date_ad: d.joining_date_ad || null,
      monthly_salary: d.monthly_salary,
      photo_url: d.photo_url || null,
      status: d.status,
    })
    .select("id, full_name")
    .single();

  if (error) {
    if (profileId) {
      const admin = createAdminClient();
      await admin.auth.admin.deleteUser(profileId);
    }
    return { error: error.message };
  }

  await writeAuditLog({
    action: `Added staff ${staff.full_name} (${d.employee_code.toUpperCase()})`,
    entityType: "staff",
    entityId: staff.id,
  });

  revalidatePath("/staff");
  revalidatePath("/dashboard");
  return { success: true, staffId: staff.id };
}

export async function updateStaffAction(
  staffId: number,
  input: {
    employee_code: string;
    full_name: string;
    role_type: "teacher" | "admin" | "accountant" | "support";
    designation: string;
    primary_subject?: string | null;
    phone: string;
    email?: string | null;
    address?: string | null;
    joining_date_ad?: string | null;
    monthly_salary: number;
    photo_url?: string | null;
    status: "active" | "on_leave" | "resigned";
  }
) {
  await requireAuth(["super_admin", "admin"]);
  const phoneCheck = nepaliPhoneSchema.safeParse(input.phone);
  if (!phoneCheck.success) return { error: phoneCheck.error.issues[0]?.message ?? "Invalid phone" };

  const supabase = await createClient();
  const { error } = await supabase
    .from("staff")
    .update({
      employee_code: input.employee_code.trim().toUpperCase(),
      full_name: input.full_name.trim(),
      role_type: input.role_type,
      designation: input.designation.trim(),
      primary_subject: input.primary_subject?.trim() || null,
      phone: normalizeNepaliPhone(input.phone),
      email: input.email?.trim().toLowerCase() || null,
      address: input.address?.trim() || null,
      joining_date_ad: input.joining_date_ad || null,
      monthly_salary: input.monthly_salary,
      photo_url: input.photo_url || null,
      status: input.status,
      updated_at: new Date().toISOString(),
    })
    .eq("id", staffId);

  if (error) return { error: error.message };

  await writeAuditLog({
    action: `Updated staff profile #${staffId} (${input.full_name})`,
    entityType: "staff",
    entityId: staffId,
  });

  revalidatePath(`/staff/${staffId}`);
  revalidatePath("/staff");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function addTeacherAssignmentAction(input: {
  staff_id: number;
  academic_year_id: number;
  class_id: number;
  section_id: number;
  subject_id: number | null;
  is_class_teacher: boolean;
}) {
  await requireAuth(["super_admin", "admin"]);
  const supabase = await createClient();
  const { error } = await supabase.from("teacher_assignments").insert({
    staff_id: input.staff_id,
    academic_year_id: input.academic_year_id,
    class_id: input.class_id,
    section_id: input.section_id,
    subject_id: input.subject_id || null,
    is_class_teacher: input.is_class_teacher,
  });

  if (error) return { error: error.message };
  await writeAuditLog({
    action: `Assigned staff #${input.staff_id} to class #${input.class_id} section #${input.section_id}`,
    entityType: "teacher_assignments",
    entityId: input.staff_id,
  });
  revalidatePath(`/staff/${input.staff_id}`);
  return { success: true };
}

export async function removeTeacherAssignmentAction(assignmentId: number, staffId: number) {
  await requireAuth(["super_admin", "admin"]);
  const supabase = await createClient();
  const { error } = await supabase.from("teacher_assignments").delete().eq("id", assignmentId);
  if (error) return { error: error.message };
  await writeAuditLog({
    action: `Removed teacher assignment #${assignmentId}`,
    entityType: "teacher_assignments",
    entityId: assignmentId,
  });
  revalidatePath(`/staff/${staffId}`);
  return { success: true };
}

export async function recordSalaryPaymentAction(input: {
  staff_id: number;
  academic_year_id: number;
  month_bs: string;
  basic_salary: number;
  allowances: number;
  deductions: number;
  payment_date_ad: string;
  payment_mode: "cash" | "bank" | "esewa" | "khalti" | "cheque";
  remarks?: string;
}) {
  const ctx = await requireAuth(["super_admin", "accountant"]);
  const netPaid = Math.max(0, input.basic_salary + input.allowances - input.deductions);

  const supabase = await createClient();
  const { error } = await supabase.from("staff_salary_payments").insert({
    staff_id: input.staff_id,
    academic_year_id: input.academic_year_id,
    month_bs: input.month_bs,
    basic_salary: input.basic_salary,
    allowances: input.allowances,
    deductions: input.deductions,
    net_paid: netPaid,
    payment_date_ad: input.payment_date_ad,
    payment_mode: input.payment_mode,
    remarks: input.remarks?.trim() || null,
    paid_by: ctx.userId,
  });

  if (error) {
    if (error.code === "23505") {
      return { error: `Salary for ${input.month_bs} is already recorded for this staff member.` };
    }
    return { error: error.message };
  }

  await writeAuditLog({
    action: `Recorded salary Rs. ${netPaid} for staff #${input.staff_id} (${input.month_bs})`,
    entityType: "staff_salary_payments",
    entityId: input.staff_id,
  });
  revalidatePath(`/staff/${input.staff_id}`);
  return { success: true };
}

export async function addStaffLeaveAction(input: {
  staff_id: number;
  leave_type: "sick" | "casual" | "earned" | "unpaid" | "other";
  start_date_ad: string;
  end_date_ad: string;
  reason: string;
}) {
  await requireAuth(["super_admin", "admin"]);
  if (input.end_date_ad < input.start_date_ad) {
    return { error: "End date cannot be before start date." };
  }
  const d1 = new Date(input.start_date_ad);
  const d2 = new Date(input.end_date_ad);
  const days = Math.max(1, Math.round((d2.getTime() - d1.getTime()) / 86400000) + 1);

  const supabase = await createClient();
  const { error } = await supabase.from("staff_leaves").insert({
    staff_id: input.staff_id,
    leave_type: input.leave_type,
    start_date_ad: input.start_date_ad,
    end_date_ad: input.end_date_ad,
    days,
    reason: input.reason.trim(),
    status: "pending",
  });

  if (error) return { error: error.message };
  await writeAuditLog({
    action: `Recorded ${days}-day ${input.leave_type} leave for staff #${input.staff_id}`,
    entityType: "staff_leaves",
    entityId: input.staff_id,
  });
  revalidatePath(`/staff/${input.staff_id}`);
  return { success: true };
}

export async function updateLeaveStatusAction(
  leaveId: number,
  staffId: number,
  status: "approved" | "rejected"
) {
  const ctx = await requireAuth(["super_admin", "admin"]);
  const supabase = await createClient();
  const { error } = await supabase
    .from("staff_leaves")
    .update({ status, approved_by: ctx.userId })
    .eq("id", leaveId);
  if (error) return { error: error.message };

  await writeAuditLog({
    action: `Marked staff leave #${leaveId} as ${status}`,
    entityType: "staff_leaves",
    entityId: leaveId,
  });
  revalidatePath(`/staff/${staffId}`);
  return { success: true };
}
