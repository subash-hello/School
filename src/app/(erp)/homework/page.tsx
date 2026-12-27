import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getNepalToday } from "@/lib/bs-date";
import { HomeworkClient } from "./HomeworkClient";

export default async function HomeworkPage() {
  const ctx = await requireAuth(["super_admin", "admin", "teacher"]);
  const supabase = await createClient();
  const activeYearId = ctx.activeAcademicYear?.id ?? 0;
  const today = getNepalToday();

  const [classesRes, sectionsRes, subjectsRes, hwRes, subsRes, enrollsRes, teacherAssignsRes] =
    await Promise.all([
      supabase.from("classes").select("id, name, sort_order").order("sort_order", { ascending: true }),
      supabase.from("sections").select("id, class_id, name").order("name", { ascending: true }),
      supabase.from("subjects").select("id, code, name").order("code", { ascending: true }),
      activeYearId
        ? supabase
            .from("homework")
            .select(
              "*, classes(name), sections(name), subjects(code, name), staff(full_name)"
            )
            .eq("academic_year_id", activeYearId)
            .order("due_date_ad", { ascending: false })
        : Promise.resolve({ data: [] }),
      supabase.from("homework_submissions").select("*"),
      activeYearId
        ? supabase
            .from("student_enrollments")
            .select("student_id, class_id, section_id, roll_no, students!inner(full_name, status, archived_at)")
            .eq("academic_year_id", activeYearId)
            .is("students.archived_at", null)
            .eq("students.status", "active")
            .order("roll_no", { ascending: true })
        : Promise.resolve({ data: [] }),
      ctx.profile.role === "teacher"
        ? supabase
            .from("teacher_assignments")
            .select("class_id, section_id, subject_id, is_class_teacher, staff!inner(profile_id)")
            .eq("academic_year_id", activeYearId)
            .eq("staff.profile_id", ctx.userId)
        : Promise.resolve({ data: null }),
    ]);

  let classes = classesRes.data ?? [];
  let sections = sectionsRes.data ?? [];
  if (ctx.profile.role === "teacher" && teacherAssignsRes.data) {
    const allowedCls = new Set(teacherAssignsRes.data.map((a) => a.class_id));
    const allowedSec = new Set(teacherAssignsRes.data.map((a) => a.section_id));
    classes = classes.filter((c) => allowedCls.has(c.id));
    sections = sections.filter((s) => allowedSec.has(s.id));
  }

  const homeworkList = (hwRes.data ?? []).map((h) => {
    const cl = Array.isArray(h.classes) ? h.classes[0] : h.classes;
    const sc = Array.isArray(h.sections) ? h.sections[0] : h.sections;
    const sb = Array.isArray(h.subjects) ? h.subjects[0] : h.subjects;
    const st = Array.isArray(h.staff) ? h.staff[0] : h.staff;
    return {
      id: h.id,
      class_id: h.class_id,
      section_id: h.section_id,
      subject_id: h.subject_id,
      class_name: cl?.name ?? "",
      section_name: sc?.name ?? "",
      subject_label: sb ? `${sb.code} — ${sb.name}` : "",
      teacher_name: st?.full_name ?? "Teacher",
      title: h.title,
      description: h.description,
      assigned_date_ad: h.assigned_date_ad,
      due_date_ad: h.due_date_ad,
      attachment_url: h.attachment_url,
    };
  });

  const enrollments = (enrollsRes.data ?? []).map((e) => {
    const st = Array.isArray(e.students) ? e.students[0] : e.students;
    return {
      student_id: e.student_id,
      class_id: e.class_id,
      section_id: e.section_id,
      roll_no: e.roll_no,
      full_name: st?.full_name ?? "",
    };
  });

  return (
    <HomeworkClient
      academicYearId={activeYearId}
      todayAd={today.ad}
      classes={classes}
      sections={sections}
      subjects={subjectsRes.data ?? []}
      homeworkList={homeworkList}
      submissions={subsRes.data ?? []}
      enrollments={enrollments}
    />
  );
}
