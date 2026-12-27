import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getNepalToday } from "@/lib/bs-date";
import { AttendanceClient } from "./AttendanceClient";

export default async function AttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ classId?: string; sectionId?: string; date?: string; month?: string }>;
}) {
  const ctx = await requireAuth(["super_admin", "admin", "teacher"]);
  const sp = await searchParams;
  const supabase = await createClient();
  const today = getNepalToday();
  const activeYearId = ctx.activeAcademicYear?.id ?? 0;

  const [classesRes, sectionsRes, teacherAssignsRes] = await Promise.all([
    supabase.from("classes").select("id, name, sort_order").order("sort_order", { ascending: true }),
    supabase.from("sections").select("id, class_id, name").order("name", { ascending: true }),
    ctx.profile.role === "teacher"
      ? supabase
          .from("teacher_assignments")
          .select("class_id, section_id, staff!inner(profile_id)")
          .eq("academic_year_id", activeYearId)
          .eq("staff.profile_id", ctx.userId)
      : Promise.resolve({ data: null }),
  ]);

  let classes = classesRes.data ?? [];
  let sections = sectionsRes.data ?? [];

  if (ctx.profile.role === "teacher" && teacherAssignsRes.data) {
    const allowedSectionIds = new Set(teacherAssignsRes.data.map((a) => a.section_id));
    const allowedClassIds = new Set(teacherAssignsRes.data.map((a) => a.class_id));
    classes = classes.filter((c) => allowedClassIds.has(c.id));
    sections = sections.filter((s) => allowedSectionIds.has(s.id));
  }

  const selectedClassId = Number(sp.classId) || classes[0]?.id || 0;
  const classSections = sections.filter((s) => s.class_id === selectedClassId);
  const selectedSectionId =
    Number(sp.sectionId) && classSections.some((s) => s.id === Number(sp.sectionId))
      ? Number(sp.sectionId)
      : classSections[0]?.id || 0;

  const selectedDate =
    sp.date && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : today.ad;
  const selectedMonth =
    sp.month && /^\d{4}-\d{2}$/.test(sp.month) ? sp.month : selectedDate.slice(0, 7);

  const monthStart = `${selectedMonth}-01`;
  const [yrNum, moNum] = selectedMonth.split("-").map(Number);
  const lastDay = new Date(yrNum, moNum, 0).getDate();
  const monthEnd = `${selectedMonth}-${String(lastDay).padStart(2, "0")}`;

  const [enrollmentsRes, dayAttRes, monthAttRes] =
    activeYearId && selectedClassId && selectedSectionId
      ? await Promise.all([
          supabase
            .from("student_enrollments")
            .select(
              "roll_no, student_id, students!inner(id, admission_no, full_name, guardian_name, guardian_phone, status, archived_at)"
            )
            .eq("academic_year_id", activeYearId)
            .eq("class_id", selectedClassId)
            .eq("section_id", selectedSectionId)
            .is("students.archived_at", null)
            .eq("students.status", "active")
            .order("roll_no", { ascending: true }),
          supabase
            .from("attendance")
            .select("student_id, status, remarks")
            .eq("academic_year_id", activeYearId)
            .eq("class_id", selectedClassId)
            .eq("section_id", selectedSectionId)
            .eq("date_ad", selectedDate),
          supabase
            .from("attendance")
            .select("student_id, date_ad, status")
            .eq("academic_year_id", activeYearId)
            .eq("class_id", selectedClassId)
            .eq("section_id", selectedSectionId)
            .gte("date_ad", monthStart)
            .lte("date_ad", monthEnd),
        ])
      : [{ data: [] }, { data: [] }, { data: [] }];

  const students = (enrollmentsRes.data ?? []).map((e) => {
    const st = Array.isArray(e.students) ? e.students[0] : e.students;
    return {
      student_id: e.student_id,
      roll_no: e.roll_no,
      admission_no: st?.admission_no ?? "",
      full_name: st?.full_name ?? "",
      guardian_name: st?.guardian_name ?? "",
      guardian_phone: st?.guardian_phone ?? "",
    };
  });

  return (
    <AttendanceClient
      schoolSettings={ctx.settings}
      academicYearId={activeYearId}
      academicYearBs={ctx.activeAcademicYear?.name_bs ?? "2083"}
      classes={classes}
      sections={sections}
      selectedClassId={selectedClassId}
      selectedSectionId={selectedSectionId}
      selectedDate={selectedDate}
      selectedMonth={selectedMonth}
      students={students}
      dailyRecords={dayAttRes.data ?? []}
      monthlyRecords={monthAttRes.data ?? []}
    />
  );
}
