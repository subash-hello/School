"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { requireAuth, writeAuditLog } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  nepaliPhoneSchema,
  normalizeNepaliPhone,
  phoneToInternalEmail,
} from "@/lib/validation";

const schoolSettingsSchema = z.object({
  id: z.coerce.number().int().positive(),
  school_name: z.string().trim().min(2, "School name is required").max(120),
  school_short_name: z.string().trim().min(2).max(20),
  address: z.string().trim().min(2).max(200),
  phone: nepaliPhoneSchema,
  email: z.string().trim().email("Enter a valid school email"),
  logo_url: z.string().trim().optional().nullable(),
  primary_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Invalid hex color"),
  accent_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Invalid hex color"),
  late_fee_per_day: z.coerce.number().min(0),
});

export async function updateSchoolSettingsAction(input: {
  id: number;
  school_name: string;
  school_short_name: string;
  address: string;
  phone: string;
  email: string;
  logo_url?: string | null;
  primary_color: string;
  accent_color: string;
  late_fee_per_day: number;
}) {
  const ctx = await requireAuth(["super_admin"]);
  const parsed = schoolSettingsSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid settings" };

  const supabase = await createClient();
  const { id, ...fields } = parsed.data;
  const { error } = await supabase
    .from("school_settings")
    .update({
      ...fields,
      logo_url: fields.logo_url || null,
      updated_by: ctx.userId,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) return { error: error.message };
  await writeAuditLog({
    action: "Updated school profile & branding settings",
    entityType: "school_settings",
    entityId: id,
  });
  updateTag("school-settings");
  revalidatePath("/", "layout");
  return { success: true };
}

const academicYearSchema = z.object({
  name_bs: z.string().trim().regex(/^20\d{2}$/, "Enter BS year like 2083"),
  start_date_ad: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Valid AD start date required"),
  end_date_ad: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Valid AD end date required"),
  set_active: z.boolean().default(false),
});

export async function createAcademicYearAction(input: {
  name_bs: string;
  start_date_ad: string;
  end_date_ad: string;
  set_active: boolean;
}) {
  await requireAuth(["super_admin", "admin"]);
  const parsed = academicYearSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid year" };
  if (parsed.data.end_date_ad <= parsed.data.start_date_ad) {
    return { error: "End date must be after start date." };
  }

  const supabase = await createClient();
  if (parsed.data.set_active) {
    await supabase.from("academic_years").update({ is_active: false }).eq("is_active", true);
  }

  const { data, error } = await supabase
    .from("academic_years")
    .insert({
      name_bs: parsed.data.name_bs,
      start_date_ad: parsed.data.start_date_ad,
      end_date_ad: parsed.data.end_date_ad,
      is_active: parsed.data.set_active,
    })
    .select("id, name_bs")
    .single();

  if (error) return { error: error.message };
  await writeAuditLog({
    action: `Created academic year ${data.name_bs} BS`,
    entityType: "academic_years",
    entityId: data.id,
  });
  updateTag("academic-years");
  revalidatePath("/", "layout");
  return { success: true };
}

export async function setActiveAcademicYearAction(id: number) {
  await requireAuth(["super_admin", "admin"]);
  const supabase = await createClient();
  const { error: resetErr } = await supabase
    .from("academic_years")
    .update({ is_active: false })
    .eq("is_active", true);
  if (resetErr) return { error: resetErr.message };

  const { error } = await supabase
    .from("academic_years")
    .update({ is_active: true })
    .eq("id", id);
  if (error) return { error: error.message };

  await writeAuditLog({
    action: `Activated academic year #${id}`,
    entityType: "academic_years",
    entityId: id,
  });
  updateTag("academic-years");
  revalidatePath("/", "layout");
  return { success: true };
}

const feeHeadSchema = z.object({
  name: z.string().trim().min(2, "Fee head name required").max(80),
  frequency: z.enum(["one_time", "monthly", "term", "annual"]),
});

export async function createFeeHeadAction(input: {
  name: string;
  frequency: "one_time" | "monthly" | "term" | "annual";
}) {
  await requireAuth(["super_admin", "accountant"]);
  const parsed = feeHeadSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid fee head" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("fee_heads")
    .insert(parsed.data)
    .select("id, name")
    .single();
  if (error) return { error: error.message };

  await writeAuditLog({
    action: `Created fee head "${data.name}"`,
    entityType: "fee_heads",
    entityId: data.id,
  });
  revalidatePath("/settings");
  return { success: true };
}

export async function deleteFeeHeadAction(id: number) {
  await requireAuth(["super_admin", "accountant"]);
  const supabase = await createClient();
  const { error } = await supabase.from("fee_heads").delete().eq("id", id);
  if (error) return { error: error.message };

  await writeAuditLog({
    action: `Deleted fee head #${id}`,
    entityType: "fee_heads",
    entityId: id,
  });
  revalidatePath("/settings");
  return { success: true };
}

const createUserSchema = z.object({
  full_name: z.string().trim().min(2, "Full name required").max(100),
  role: z.enum(["super_admin", "admin", "teacher", "accountant", "parent"]),
  email: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  password: z.string().min(8, "Temporary password must be at least 8 characters"),
});

export async function createUserAccountAction(input: {
  full_name: string;
  role: "super_admin" | "admin" | "teacher" | "accountant" | "parent";
  email?: string;
  phone?: string;
  password: string;
}) {
  await requireAuth(["super_admin"]);
  const parsed = createUserSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid user details" };

  let authEmail = "";
  let normalizedPhone: string | null = null;

  if (parsed.data.role === "parent") {
    try {
      normalizedPhone = normalizeNepaliPhone(parsed.data.phone ?? "");
      authEmail = phoneToInternalEmail(normalizedPhone);
    } catch (err) {
      return { error: err instanceof Error ? err.message : "Valid Nepali mobile required for parent login." };
    }
  } else {
    const emailCheck = z.string().email().safeParse(parsed.data.email ?? "");
    if (!emailCheck.success) {
      return { error: "Valid email address is required for staff/admin accounts." };
    }
    authEmail = emailCheck.data.toLowerCase();
    if (parsed.data.phone) {
      const phoneCheck = nepaliPhoneSchema.safeParse(parsed.data.phone);
      if (!phoneCheck.success) return { error: phoneCheck.error.issues[0]?.message ?? "Invalid phone" };
      normalizedPhone = normalizeNepaliPhone(parsed.data.phone);
    }
  }

  const admin = createAdminClient();
  const { data: created, error: authErr } = await admin.auth.admin.createUser({
    email: authEmail,
    password: parsed.data.password,
    email_confirm: true,
    app_metadata: { role: parsed.data.role },
    user_metadata: { full_name: parsed.data.full_name },
  });

  if (authErr || !created.user) {
    return { error: authErr?.message ?? "Failed to create auth user." };
  }

  const { error: profErr } = await admin.from("profiles").insert({
    id: created.user.id,
    full_name: parsed.data.full_name,
    role: parsed.data.role,
    phone: normalizedPhone,
    email: authEmail,
    is_active: true,
    must_change_password: true,
  });

  if (profErr) {
    await admin.auth.admin.deleteUser(created.user.id);
    return { error: profErr.message };
  }

  await writeAuditLog({
    action: `Created ${parsed.data.role} login for ${parsed.data.full_name}`,
    entityType: "profiles",
    entityId: created.user.id,
    details: { login_email: authEmail, phone: normalizedPhone, role: parsed.data.role },
  });

  revalidatePath("/settings");
  return {
    success: true,
    loginIdentifier: parsed.data.role === "parent" ? normalizedPhone : authEmail,
  };
}

export async function toggleUserActiveAction(profileId: string, nextActive: boolean) {
  const ctx = await requireAuth(["super_admin"]);
  if (profileId === ctx.userId && !nextActive) {
    return { error: "You cannot deactivate your own Super Admin account." };
  }
  const admin = createAdminClient();
  const { error } = await admin
    .from("profiles")
    .update({ is_active: nextActive, updated_at: new Date().toISOString() })
    .eq("id", profileId);

  if (error) return { error: error.message };
  await writeAuditLog({
    action: `${nextActive ? "Activated" : "Deactivated"} user account`,
    entityType: "profiles",
    entityId: profileId,
  });
  revalidatePath("/settings");
  return { success: true };
}

/**
 * One-click deletion of all rows marked is_sample = true across all tables
 * plus any sample Auth users. Never touches real school records.
 */
export async function deleteAllSampleDataAction() {
  await requireAuth(["super_admin"]);
  const admin = createAdminClient();

  // Delete in FK-safe child-to-parent order
  const orderedTables = [
    "certificates",
    "visitors",
    "admission_inquiries",
    "exam_marks",
    "exam_routines",
    "exams",
    "notice_reads",
    "notices",
    "events",
    "homework_submissions",
    "homework",
    "library_issues",
    "library_books",
    "student_transport",
    "transport_routes",
    "fee_payments",
    "fee_invoice_items",
    "fee_invoices",
    "student_discounts",
    "fee_structures",
    "expenses",
    "attendance",
    "timetable_slots",
    "parent_students",
    "student_enrollments",
    "teacher_assignments",
    "staff_salary_payments",
    "staff_leaves",
    "students",
    "staff",
    "class_subjects",
    "sections",
    "classes",
    "subjects",
    "fee_heads",
  ] as const;

  const deletedCounts: Record<string, number> = {};

  for (const table of orderedTables) {
    const { data, error } = await admin
      .from(table)
      .delete()
      .eq("is_sample", true)
      .select("id");
    if (error) return { error: `Failed cleaning ${table}: ${error.message}` };
    deletedCounts[table] = data?.length ?? 0;
  }

  // Delete sample Auth users (cascades to profiles)
  const { data: sampleProfiles } = await admin
    .from("profiles")
    .select("id")
    .eq("is_sample", true);

  let removedAuthUsers = 0;
  for (const p of sampleProfiles ?? []) {
    const { error } = await admin.auth.admin.deleteUser(p.id);
    if (!error) removedAuthUsers += 1;
  }
  deletedCounts["sample_users"] = removedAuthUsers;

  await writeAuditLog({
    action: "Deleted all SAMPLE seed data in one click",
    entityType: "system",
    details: deletedCounts,
  });

  revalidatePath("/", "layout");
  return { success: true, deletedCounts };
}
