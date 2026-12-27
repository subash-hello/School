"use server";

import { revalidatePath } from "next/cache";
import { requireAuth, writeAuditLog } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { calculateNepalGrade } from "@/lib/nepal-grading";

export async function createExamAction(input: {
  academic_year_id: number;
  name: string;
  term_type: "first_term" | "second_term" | "third_term" | "final" | "unit_test";
  start_date_ad: string;
  end_date_ad: string;
}) {
  await requireAuth(["super_admin", "admin"]);
  if (input.end_date_ad < input.start_date_ad) {
    return { error: "End date cannot be before start date." };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("exams")
    .insert({
      academic_year_id: input.academic_year_id,
      name: input.name.trim(),
      term_type: input.term_type,
      start_date_ad: input.start_date_ad,
      end_date_ad: input.end_date_ad,
      is_published: false,
    })
    .select("id, name")
    .single();
  if (error) return { error: error.message };

  await writeAuditLog({
    action: `Created exam "${data.name}"`,
    entityType: "exams",
    entityId: data.id,
  });
  revalidatePath("/exams");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function toggleExamPublishedAction(examId: number, published: boolean) {
  await requireAuth(["super_admin", "admin"]);
  const supabase = await createClient();
  const { error } = await supabase
    .from("exams")
    .update({ is_published: published })
    .eq("id", examId);
  if (error) return { error: error.message };

  await writeAuditLog({
    action: `${published ? "Published" : "Unpublished"} exam #${examId} results`,
    entityType: "exams",
    entityId: examId,
  });
  revalidatePath("/exams");
  revalidatePath("/portal");
  return { success: true };
}

export async function deleteExamAction(examId: number) {
  await requireAuth(["super_admin", "admin"]);
  const supabase = await createClient();
  const { error } = await supabase.from("exams").delete().eq("id", examId);
  if (error) return { error: error.message };
  await writeAuditLog({ action: `Deleted exam #${examId}`, entityType: "exams", entityId: examId });
  revalidatePath("/exams");
  return { success: true };
}

export async function saveExamRoutineAction(input: {
  exam_id: number;
  class_id: number;
  subject_id: number;
  exam_date_ad: string;
  start_time: string;
  end_time: string;
  full_marks: number;
  pass_marks: number;
}) {
  await requireAuth(["super_admin", "admin"]);
  if (input.pass_marks > input.full_marks) {
    return { error: "Pass marks cannot exceed full marks." };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("exam_routines").upsert(
    {
      exam_id: input.exam_id,
      class_id: input.class_id,
      subject_id: input.subject_id,
      exam_date_ad: input.exam_date_ad,
      start_time: input.start_time,
      end_time: input.end_time,
      full_marks: input.full_marks,
      pass_marks: input.pass_marks,
    },
    { onConflict: "exam_id,class_id,subject_id" }
  );
  if (error) return { error: error.message };

  await writeAuditLog({
    action: `Saved exam routine for exam #${input.exam_id} class #${input.class_id} subject #${input.subject_id}`,
    entityType: "exam_routines",
  });
  revalidatePath("/exams");
  return { success: true };
}

export async function deleteExamRoutineAction(id: number) {
  await requireAuth(["super_admin", "admin"]);
  const supabase = await createClient();
  const { error } = await supabase.from("exam_routines").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/exams");
  return { success: true };
}

export async function saveExamMarksBatchAction(input: {
  exam_id: number;
  class_id: number;
  section_id: number;
  subject_id: number;
  full_marks: number;
  pass_marks: number;
  entries: Array<{
    student_id: number;
    theory_obtained: number;
    practical_obtained: number;
    is_absent: boolean;
    remarks?: string;
  }>;
}) {
  const ctx = await requireAuth(["super_admin", "admin", "teacher"]);
  if (input.entries.length === 0) return { error: "No marks to save." };

  const payload = [];
  for (const e of input.entries) {
    const th = e.is_absent ? 0 : Math.max(0, Number(e.theory_obtained) || 0);
    const pr = e.is_absent ? 0 : Math.max(0, Number(e.practical_obtained) || 0);
    const total = Number((th + pr).toFixed(2));
    if (!e.is_absent && total > input.full_marks) {
      return {
        error: `Student #${e.student_id}: Total marks (${total}) exceed Full Marks (${input.full_marks}).`,
      };
    }
    const g = calculateNepalGrade(total, input.full_marks, input.pass_marks, e.is_absent);
    payload.push({
      exam_id: input.exam_id,
      student_id: e.student_id,
      class_id: input.class_id,
      section_id: input.section_id,
      subject_id: input.subject_id,
      theory_obtained: th,
      practical_obtained: pr,
      marks_obtained: total,
      full_marks: input.full_marks,
      pass_marks: input.pass_marks,
      is_absent: e.is_absent,
      grade: g.grade,
      gpa: g.gpa,
      remarks: e.remarks?.trim() || null,
      entered_by: ctx.userId,
      updated_at: new Date().toISOString(),
    });
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("exam_marks")
    .upsert(payload, { onConflict: "exam_id,student_id,subject_id" });
  if (error) return { error: error.message };

  await writeAuditLog({
    action: `Entered/updated marks for ${payload.length} student(s) (Exam #${input.exam_id}, Subject #${input.subject_id})`,
    entityType: "exam_marks",
    details: {
      exam_id: input.exam_id,
      class_id: input.class_id,
      section_id: input.section_id,
      subject_id: input.subject_id,
      count: payload.length,
    },
  });

  revalidatePath("/exams");
  revalidatePath("/portal");
  return { success: true, count: payload.length };
}
