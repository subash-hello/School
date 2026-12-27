import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { TimetableClient } from "./TimetableClient";

export default async function TimetablePage() {
  const ctx = await requireAuth(["super_admin", "admin", "teacher"]);
  const supabase = await createClient();
  const activeYearId = ctx.activeAcademicYear?.id ?? 0;

  const [classesRes, sectionsRes, subjectsRes, teachersRes, slotsRes, myStaffRes] =
    await Promise.all([
      supabase.from("classes").select("id, name, sort_order").order("sort_order", { ascending: true }),
      supabase.from("sections").select("id, class_id, name").order("name", { ascending: true }),
      supabase.from("subjects").select("id, code, name").order("code", { ascending: true }),
      supabase
        .from("staff")
        .select("id, full_name, designation")
        .eq("role_type", "teacher")
        .eq("status", "active")
        .order("full_name", { ascending: true }),
      activeYearId
        ? supabase
            .from("timetable_slots")
            .select(
              "id, class_id, section_id, day_of_week, period_no, start_time, end_time, subject_id, staff_id, room, classes(name), sections(name), subjects(code, name), staff(full_name)"
            )
            .eq("academic_year_id", activeYearId)
        : Promise.resolve({ data: [] }),
      ctx.profile.role === "teacher"
        ? supabase.from("staff").select("id").eq("profile_id", ctx.userId).maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

  const slots = (slotsRes.data ?? []).map((s) => {
    const cl = Array.isArray(s.classes) ? s.classes[0] : s.classes;
    const sc = Array.isArray(s.sections) ? s.sections[0] : s.sections;
    const sb = Array.isArray(s.subjects) ? s.subjects[0] : s.subjects;
    const st = Array.isArray(s.staff) ? s.staff[0] : s.staff;
    return {
      id: s.id,
      class_id: s.class_id,
      section_id: s.section_id,
      day_of_week: s.day_of_week,
      period_no: s.period_no,
      start_time: s.start_time,
      end_time: s.end_time,
      subject_id: s.subject_id,
      staff_id: s.staff_id,
      room: s.room,
      class_name: cl?.name ?? "",
      section_name: sc?.name ?? "",
      subject_code: sb?.code ?? "",
      subject_name: sb?.name ?? "",
      teacher_name: st?.full_name ?? "",
    };
  });

  return (
    <TimetableClient
      schoolSettings={ctx.settings}
      academicYearId={activeYearId}
      academicYearBs={ctx.activeAcademicYear?.name_bs ?? "2083"}
      classes={classesRes.data ?? []}
      sections={sectionsRes.data ?? []}
      subjects={subjectsRes.data ?? []}
      teachers={teachersRes.data ?? []}
      slots={slots}
      canEdit={ctx.profile.role === "super_admin" || ctx.profile.role === "admin"}
      defaultTeacherId={myStaffRes.data?.id ?? null}
    />
  );
}
