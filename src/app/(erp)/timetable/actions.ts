"use server";

import { revalidatePath } from "next/cache";
import { requireAuth, writeAuditLog } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function saveTimetableSlotAction(input: {
  academic_year_id: number;
  class_id: number;
  section_id: number;
  day_of_week: "Sunday" | "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday";
  period_no: number;
  start_time: string;
  end_time: string;
  subject_id: number | null;
  staff_id: number | null;
  room?: string;
}) {
  await requireAuth(["super_admin", "admin"]);
  const supabase = await createClient();

  // Check teacher double-booking in another class/section on same day & period
  if (input.staff_id) {
    const { data: clash } = await supabase
      .from("timetable_slots")
      .select("id, class_id, section_id, classes(name), sections(name)")
      .eq("academic_year_id", input.academic_year_id)
      .eq("day_of_week", input.day_of_week)
      .eq("period_no", input.period_no)
      .eq("staff_id", input.staff_id)
      .maybeSingle();

    if (clash && (clash.class_id !== input.class_id || clash.section_id !== input.section_id)) {
      const cl = Array.isArray(clash.classes) ? clash.classes[0] : clash.classes;
      const sc = Array.isArray(clash.sections) ? clash.sections[0] : clash.sections;
      return {
        error: `Teacher conflict: already scheduled for ${cl?.name ?? ""} (${sc?.name ?? ""}) on ${input.day_of_week} Period ${input.period_no}.`,
      };
    }
  }

  const { error } = await supabase.from("timetable_slots").upsert(
    {
      academic_year_id: input.academic_year_id,
      class_id: input.class_id,
      section_id: input.section_id,
      day_of_week: input.day_of_week,
      period_no: input.period_no,
      start_time: input.start_time,
      end_time: input.end_time,
      subject_id: input.subject_id || null,
      staff_id: input.staff_id || null,
      room: input.room?.trim() || null,
    },
    { onConflict: "academic_year_id,class_id,section_id,day_of_week,period_no" }
  );

  if (error) return { error: error.message };

  await writeAuditLog({
    action: `Saved timetable slot (${input.day_of_week} P${input.period_no})`,
    entityType: "timetable_slots",
  });
  revalidatePath("/timetable");
  return { success: true };
}

export async function deleteTimetableSlotAction(slotId: number) {
  await requireAuth(["super_admin", "admin"]);
  const supabase = await createClient();
  const { error } = await supabase.from("timetable_slots").delete().eq("id", slotId);
  if (error) return { error: error.message };
  revalidatePath("/timetable");
  return { success: true };
}
