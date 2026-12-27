"use server";

import { revalidatePath } from "next/cache";
import { requireAuth, writeAuditLog } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function saveAttendanceBatchAction(input: {
  academic_year_id: number;
  class_id: number;
  section_id: number;
  date_ad: string;
  entries: Array<{
    student_id: number;
    status: "present" | "absent" | "late";
    remarks?: string;
  }>;
}) {
  const ctx = await requireAuth(["super_admin", "admin", "teacher"]);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date_ad)) {
    return { error: "Invalid date format." };
  }
  if (input.entries.length === 0) {
    return { error: "No students to mark attendance for." };
  }

  const supabase = await createClient();
  const payload = input.entries.map((e) => ({
    student_id: e.student_id,
    academic_year_id: input.academic_year_id,
    class_id: input.class_id,
    section_id: input.section_id,
    date_ad: input.date_ad,
    status: e.status,
    remarks: e.remarks?.trim() || null,
    marked_by: ctx.userId,
    updated_at: new Date().toISOString(),
  }));

  const { error } = await supabase
    .from("attendance")
    .upsert(payload, { onConflict: "student_id,date_ad" });

  if (error) return { error: error.message };

  const presentCount = payload.filter((p) => p.status === "present").length;
  const absentCount = payload.filter((p) => p.status === "absent").length;
  const lateCount = payload.filter((p) => p.status === "late").length;

  await writeAuditLog({
    action: `Marked attendance (${input.date_ad}): ${presentCount}P / ${absentCount}A / ${lateCount}L`,
    entityType: "attendance",
    details: {
      class_id: input.class_id,
      section_id: input.section_id,
      date_ad: input.date_ad,
      present: presentCount,
      absent: absentCount,
      late: lateCount,
    },
  });

  revalidatePath("/attendance");
  revalidatePath("/dashboard");
  revalidatePath("/portal");
  return { success: true, presentCount, absentCount, lateCount };
}
