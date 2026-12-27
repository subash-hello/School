"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAuth, writeAuditLog } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  isValidNepaliMobile,
  nepaliPhoneSchema,
  normalizeNepaliPhone,
  phoneToInternalEmail,
} from "@/lib/validation";

const studentFormSchema = z.object({
  admission_no: z.string().trim().min(2, "Admission number is required").max(40),
  full_name: z.string().trim().min(2, "Student full name is required").max(120),
  dob_ad: z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), "Invalid DOB format (YYYY-MM-DD)"),
  gender: z.enum(["male", "female", "other"]),
  class_id: z.coerce.number().int().positive("Select a class"),
  section_id: z.coerce.number().int().positive("Select a section"),
  roll_no: z.coerce.number().int().positive("Roll number must be positive"),
  academic_year_id: z.coerce.number().int().positive("Active academic year required"),
  guardian_name: z.string().trim().min(2, "Guardian name is required").max(120),
  guardian_relation: z.string().trim().min(2).max(40).default("Father"),
  guardian_phone: nepaliPhoneSchema,
  address: z.string().trim().max(250).optional().nullable(),
  previous_school: z.string().trim().max(150).optional().nullable(),
  photo_url: z.string().trim().optional().nullable(),
  create_parent_login: z.boolean().default(false),
  parent_password: z.string().optional(),
});

async function ensureParentAccountAndLink(params: {
  guardianName: string;
  guardianPhone: string;
  guardianRelation: string;
  studentId: number;
  password: string;
}): Promise<{ loginPhone: string; createdNew: boolean }> {
  const normalizedPhone = normalizeNepaliPhone(params.guardianPhone);
  if (!isValidNepaliMobile(normalizedPhone)) {
    throw new Error("Parent portal login requires a 10-digit Nepali mobile number (98/97/96XXXXXXXX).");
  }
  const authEmail = phoneToInternalEmail(normalizedPhone);
  const admin = createAdminClient();

  // Check if profile already exists for this phone/email
  const { data: existingProfile } = await admin
    .from("profiles")
    .select("id")
    .eq("email", authEmail)
    .maybeSingle();

  let parentProfileId: string;
  let createdNew = false;

  if (existingProfile) {
    parentProfileId = existingProfile.id;
  } else {
    if (!params.password || params.password.length < 8) {
      throw new Error("Parent temporary password must be at least 8 characters.");
    }
    const { data: created, error: authErr } = await admin.auth.admin.createUser({
      email: authEmail,
      password: params.password,
      email_confirm: true,
      app_metadata: { role: "parent" },
      user_metadata: { full_name: params.guardianName },
    });
    if (authErr || !created.user) {
      throw new Error(authErr?.message ?? "Failed to create parent login.");
    }
    parentProfileId = created.user.id;
    createdNew = true;

    const { error: profErr } = await admin.from("profiles").insert({
      id: parentProfileId,
      full_name: params.guardianName,
      role: "parent",
      phone: normalizedPhone,
      email: authEmail,
      is_active: true,
      must_change_password: true,
    });
    if (profErr) {
      await admin.auth.admin.deleteUser(parentProfileId);
      throw new Error(profErr.message);
    }
  }

  const { error: linkErr } = await admin.from("parent_students").upsert(
    {
      parent_profile_id: parentProfileId,
      student_id: params.studentId,
      relationship: params.guardianRelation || "Guardian",
    },
    { onConflict: "parent_profile_id,student_id" }
  );
  if (linkErr) throw new Error(linkErr.message);

  return { loginPhone: normalizedPhone, createdNew };
}

export async function createStudentAction(input: z.input<typeof studentFormSchema>) {
  await requireAuth(["super_admin", "admin"]);
  const parsed = studentFormSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid student data" };
  }

  const d = parsed.data;
  const supabase = await createClient();

  // Duplicate roll number check
  const { data: dupRoll } = await supabase
    .from("student_enrollments")
    .select("id, students(full_name)")
    .eq("academic_year_id", d.academic_year_id)
    .eq("class_id", d.class_id)
    .eq("section_id", d.section_id)
    .eq("roll_no", d.roll_no)
    .maybeSingle();

  if (dupRoll) {
    return {
      error: `Roll No ${d.roll_no} is already assigned in this class/section for this academic year.`,
    };
  }

  // Insert student
  const { data: student, error: studentErr } = await supabase
    .from("students")
    .insert({
      admission_no: d.admission_no,
      full_name: d.full_name,
      dob_ad: d.dob_ad || null,
      gender: d.gender,
      guardian_name: d.guardian_name,
      guardian_relation: d.guardian_relation,
      guardian_phone: normalizeNepaliPhone(d.guardian_phone),
      address: d.address || null,
      previous_school: d.previous_school || null,
      photo_url: d.photo_url || null,
      status: "active",
    })
    .select("id, admission_no, full_name")
    .single();

  if (studentErr) {
    if (studentErr.code === "23505") {
      return { error: `Admission No "${d.admission_no}" already exists.` };
    }
    return { error: studentErr.message };
  }

  // Insert enrollment
  const { error: enrollErr } = await supabase.from("student_enrollments").insert({
    student_id: student.id,
    academic_year_id: d.academic_year_id,
    class_id: d.class_id,
    section_id: d.section_id,
    roll_no: d.roll_no,
  });

  if (enrollErr) {
    await supabase.from("students").delete().eq("id", student.id);
    return { error: enrollErr.message };
  }

  let parentMsg = "";
  if (d.create_parent_login) {
    try {
      const res = await ensureParentAccountAndLink({
        guardianName: d.guardian_name,
        guardianPhone: d.guardian_phone,
        guardianRelation: d.guardian_relation,
        studentId: student.id,
        password: d.parent_password ?? "",
      });
      parentMsg = res.createdNew
        ? ` Parent login created for mobile ${res.loginPhone}.`
        : ` Linked to existing parent account (${res.loginPhone}).`;
    } catch (err) {
      parentMsg = ` (Student saved, but parent login skipped: ${err instanceof Error ? err.message : "error"})`;
    }
  }

  await writeAuditLog({
    action: `Admitted student ${student.full_name} (${student.admission_no})`,
    entityType: "students",
    entityId: student.id,
    details: { class_id: d.class_id, section_id: d.section_id, roll_no: d.roll_no },
  });

  revalidatePath("/students");
  revalidatePath("/dashboard");
  return { success: true, studentId: student.id, message: `Student admitted successfully.${parentMsg}` };
}

export async function updateStudentAction(
  studentId: number,
  input: {
    admission_no: string;
    full_name: string;
    dob_ad?: string | null;
    gender: "male" | "female" | "other";
    guardian_name: string;
    guardian_relation: string;
    guardian_phone: string;
    address?: string | null;
    previous_school?: string | null;
    photo_url?: string | null;
    enrollment_id?: number | null;
    academic_year_id?: number | null;
    class_id?: number | null;
    section_id?: number | null;
    roll_no?: number | null;
  }
) {
  await requireAuth(["super_admin", "admin"]);
  const phoneCheck = nepaliPhoneSchema.safeParse(input.guardian_phone);
  if (!phoneCheck.success) return { error: phoneCheck.error.issues[0]?.message ?? "Invalid phone" };

  const supabase = await createClient();

  // Check duplicate roll if enrollment is being updated
  if (input.academic_year_id && input.class_id && input.section_id && input.roll_no) {
    const { data: dup } = await supabase
      .from("student_enrollments")
      .select("id")
      .eq("academic_year_id", input.academic_year_id)
      .eq("class_id", input.class_id)
      .eq("section_id", input.section_id)
      .eq("roll_no", input.roll_no)
      .neq("student_id", studentId)
      .maybeSingle();
    if (dup) {
      return { error: `Roll No ${input.roll_no} is already taken in this class/section.` };
    }
  }

  const { error: upErr } = await supabase
    .from("students")
    .update({
      admission_no: input.admission_no.trim(),
      full_name: input.full_name.trim(),
      dob_ad: input.dob_ad || null,
      gender: input.gender,
      guardian_name: input.guardian_name.trim(),
      guardian_relation: input.guardian_relation.trim() || "Father",
      guardian_phone: normalizeNepaliPhone(input.guardian_phone),
      address: input.address?.trim() || null,
      previous_school: input.previous_school?.trim() || null,
      photo_url: input.photo_url || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", studentId);

  if (upErr) return { error: upErr.message };

  if (input.academic_year_id && input.class_id && input.section_id && input.roll_no) {
    const { error: enrollErr } = await supabase.from("student_enrollments").upsert(
      {
        student_id: studentId,
        academic_year_id: input.academic_year_id,
        class_id: input.class_id,
        section_id: input.section_id,
        roll_no: input.roll_no,
      },
      { onConflict: "student_id,academic_year_id" }
    );
    if (enrollErr) return { error: enrollErr.message };
  }

  await writeAuditLog({
    action: `Updated student profile #${studentId} (${input.full_name})`,
    entityType: "students",
    entityId: studentId,
  });

  revalidatePath(`/students/${studentId}`);
  revalidatePath("/students");
  return { success: true };
}

export async function archiveStudentAction(
  studentId: number,
  reasonStatus: "transferred" | "left" | "graduated"
) {
  await requireAuth(["super_admin", "admin"]);
  const supabase = await createClient();
  const { error } = await supabase
    .from("students")
    .update({
      status: reasonStatus,
      archived_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", studentId);

  if (error) return { error: error.message };
  await writeAuditLog({
    action: `Archived student #${studentId} as ${reasonStatus}`,
    entityType: "students",
    entityId: studentId,
  });
  revalidatePath(`/students/${studentId}`);
  revalidatePath("/students");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function restoreStudentAction(studentId: number) {
  await requireAuth(["super_admin"]);
  const supabase = await createClient();
  const { error } = await supabase
    .from("students")
    .update({
      status: "active",
      archived_at: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", studentId);

  if (error) return { error: error.message };
  await writeAuditLog({
    action: `Restored archived student #${studentId}`,
    entityType: "students",
    entityId: studentId,
  });
  revalidatePath(`/students/${studentId}`);
  revalidatePath("/students");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function createParentLoginForStudentAction(params: {
  studentId: number;
  guardianName: string;
  guardianPhone: string;
  guardianRelation: string;
  password: string;
}) {
  await requireAuth(["super_admin", "admin"]);
  try {
    const res = await ensureParentAccountAndLink(params);
    await writeAuditLog({
      action: `Linked parent portal login (${res.loginPhone}) to student #${params.studentId}`,
      entityType: "parent_students",
      entityId: params.studentId,
    });
    revalidatePath(`/students/${params.studentId}`);
    return {
      success: true,
      message: res.createdNew
        ? `Parent login created for phone ${res.loginPhone}.`
        : `Linked existing parent account (${res.loginPhone}).`,
    };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to link parent login" };
  }
}

export interface BulkStudentRowInput {
  admission_no: string;
  full_name: string;
  dob_ad?: string;
  gender: "male" | "female" | "other";
  class_id: number;
  section_id: number;
  roll_no: number;
  guardian_name: string;
  guardian_relation: string;
  guardian_phone: string;
  address?: string;
  previous_school?: string;
}

export async function bulkImportStudentsAction(
  academicYearId: number,
  rows: BulkStudentRowInput[]
) {
  await requireAuth(["super_admin", "admin"]);
  if (rows.length === 0) return { error: "No valid rows to import." };

  const supabase = await createClient();
  let imported = 0;
  const failures: string[] = [];

  for (const r of rows) {
    const phoneCheck = nepaliPhoneSchema.safeParse(r.guardian_phone);
    if (!phoneCheck.success) {
      failures.push(`${r.admission_no}: Invalid phone "${r.guardian_phone}"`);
      continue;
    }

    const { data: student, error: sErr } = await supabase
      .from("students")
      .insert({
        admission_no: r.admission_no.trim(),
        full_name: r.full_name.trim(),
        dob_ad: r.dob_ad || null,
        gender: r.gender,
        guardian_name: r.guardian_name.trim(),
        guardian_relation: r.guardian_relation.trim() || "Father",
        guardian_phone: normalizeNepaliPhone(r.guardian_phone),
        address: r.address?.trim() || null,
        previous_school: r.previous_school?.trim() || null,
        status: "active",
      })
      .select("id")
      .single();

    if (sErr) {
      failures.push(`${r.admission_no} (${r.full_name}): ${sErr.message}`);
      continue;
    }

    const { error: eErr } = await supabase.from("student_enrollments").insert({
      student_id: student.id,
      academic_year_id: academicYearId,
      class_id: r.class_id,
      section_id: r.section_id,
      roll_no: r.roll_no,
    });

    if (eErr) {
      await supabase.from("students").delete().eq("id", student.id);
      failures.push(`${r.admission_no} (${r.full_name}): ${eErr.message}`);
      continue;
    }

    imported += 1;
  }

  await writeAuditLog({
    action: `Bulk imported ${imported} students (${failures.length} failed)`,
    entityType: "students",
    details: { imported, failed: failures.length, academic_year_id: academicYearId },
  });

  revalidatePath("/students");
  revalidatePath("/dashboard");
  return { success: true, imported, failures };
}

export async function promoteStudentsAction(input: {
  target_academic_year_id: number;
  target_class_id: number | null; // null when graduating
  target_section_id: number | null;
  mark_graduated: boolean;
  items: Array<{ student_id: number; new_roll_no: number }>;
}) {
  await requireAuth(["super_admin", "admin"]);
  if (input.items.length === 0) return { error: "Select at least one student." };

  const supabase = await createClient();
  let processed = 0;
  const errors: string[] = [];

  for (const item of input.items) {
    if (input.mark_graduated) {
      const { error } = await supabase
        .from("students")
        .update({
          status: "graduated",
          archived_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", item.student_id);
      if (error) errors.push(`Student #${item.student_id}: ${error.message}`);
      else processed += 1;
    } else {
      if (!input.target_class_id || !input.target_section_id) {
        return { error: "Select target class and section." };
      }
      const { error } = await supabase.from("student_enrollments").upsert(
        {
          student_id: item.student_id,
          academic_year_id: input.target_academic_year_id,
          class_id: input.target_class_id,
          section_id: input.target_section_id,
          roll_no: item.new_roll_no,
        },
        { onConflict: "student_id,academic_year_id" }
      );
      if (error) errors.push(`Student #${item.student_id}: ${error.message}`);
      else processed += 1;
    }
  }

  await writeAuditLog({
    action: input.mark_graduated
      ? `Graduated ${processed} students`
      : `Promoted ${processed} students to year #${input.target_academic_year_id}`,
    entityType: "student_enrollments",
    details: { processed, errors_count: errors.length },
  });

  revalidatePath("/students");
  revalidatePath("/dashboard");
  return { success: true, processed, errors };
}
