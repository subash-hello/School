"use server";

import { revalidatePath } from "next/cache";
import { requireAuth, writeAuditLog } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function createHomeworkAction(input: {
  academic_year_id: number;
  class_id: number;
  section_id: number;
  subject_id: number;
  title: string;
  description: string;
  due_date_ad: string;
  attachment_url?: string | null;
}) {
  const ctx = await requireAuth(["super_admin", "admin", "teacher"]);
  const supabase = await createClient();

  const { data: myStaff } = await supabase
    .from("staff")
    .select("id")
    .eq("profile_id", ctx.userId)
    .maybeSingle();

  const { data, error } = await supabase
    .from("homework")
    .insert({
      academic_year_id: input.academic_year_id,
      class_id: input.class_id,
      section_id: input.section_id,
      subject_id: input.subject_id,
      teacher_id: myStaff?.id ?? null,
      created_by: ctx.userId,
      title: input.title.trim(),
      description: input.description.trim(),
      due_date_ad: input.due_date_ad,
      attachment_url: input.attachment_url || null,
    })
    .select("id, title")
    .single();
  if (error) return { error: error.message };

  await writeAuditLog({
    action: `Assigned homework "${data.title}" (due ${input.due_date_ad})`,
    entityType: "homework",
    entityId: data.id,
  });

  revalidatePath("/homework");
  revalidatePath("/portal");
  return { success: true };
}

export async function deleteHomeworkAction(homeworkId: number) {
  await requireAuth(["super_admin", "admin", "teacher"]);
  const supabase = await createClient();
  const { error } = await supabase.from("homework").delete().eq("id", homeworkId);
  if (error) return { error: error.message };
  revalidatePath("/homework");
  revalidatePath("/portal");
  return { success: true };
}

export async function saveTeacherHomeworkRemarkAction(input: {
  homework_id: number;
  student_id: number;
  teacher_remark: string;
  status?: "pending" | "done";
}) {
  await requireAuth(["super_admin", "admin", "teacher"]);
  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("homework_submissions")
    .select("status")
    .eq("homework_id", input.homework_id)
    .eq("student_id", input.student_id)
    .maybeSingle();

  const { error } = await supabase.from("homework_submissions").upsert(
    {
      homework_id: input.homework_id,
      student_id: input.student_id,
      status: input.status ?? existing?.status ?? "pending",
      teacher_remark: input.teacher_remark.trim() || null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "homework_id,student_id" }
  );
  if (error) return { error: error.message };
  revalidatePath("/homework");
  revalidatePath("/portal");
  return { success: true };
}

export async function markHomeworkDoneByParentAction(input: {
  homework_id: number;
  student_id: number;
  done: boolean;
  confirmed_by_parent: boolean;
}) {
  await requireAuth(["parent", "super_admin"]);
  const supabase = await createClient();
  const { error } = await supabase.from("homework_submissions").upsert(
    {
      homework_id: input.homework_id,
      student_id: input.student_id,
      status: input.done ? "done" : "pending",
      confirmed_by_parent: input.confirmed_by_parent,
      submitted_at: input.done ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "homework_id,student_id" }
  );
  if (error) return { error: error.message };
  revalidatePath("/portal");
  revalidatePath("/homework");
  return { success: true };
}
