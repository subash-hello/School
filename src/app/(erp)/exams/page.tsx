import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getNepalToday } from "@/lib/bs-date";
import { ExamsClient } from "./ExamsClient";

export default async function ExamsPage() {
  const ctx = await requireAuth(["super_admin", "admin", "teacher"]);
  const supabase = await createClient();
  const activeYearId = ctx.activeAcademicYear?.id ?? 0;
  const today = getNepalToday();

  const [
    examsRes,
    classesRes,
    sectionsRes,
    subjectsRes,
    classSubjectsRes,
    routinesRes,
    enrollmentsRes,
    marksRes,
    teacherAssignsRes,
  ] = await Promise.all([
    activeYearId
      ? supabase
          .from("exams")
          .select("*")
          .eq("academic_year_id", activeYearId)
          .order("start_date_ad", { ascending: false })
      : Promise.resolve({ data: [] }),
    supabase.from("classes").select("id, name, sort_order").order("sort_order", { ascending: true }),
    supabase.from("sections").select("id, class_id, name").order("name", { ascending: true }),
    supabase.from("subjects").select("id, code, name").order("code", { ascending: true }),
    supabase
      .from("class_subjects")
      .select("class_id, subject_id, full_marks, pass_marks, theory_marks, practical_marks"),
    supabase
      .from("exam_routines")
      .select("*, classes(name), subjects(code, name)")
      .order("exam_date_ad", { ascending: true }),
    activeYearId
      ? supabase
          .from("student_enrollments")
          .select(
            "student_id, class_id, section_id, roll_no, students!inner(id, admission_no, full_name, status, archived_at)"
          )
          .eq("academic_year_id", activeYearId)
          .is("students.archived_at", null)
          .eq("students.status", "active")
          .order("roll_no", { ascending: true })
      : Promise.resolve({ data: [] }),
    supabase.from("exam_marks").select("*"),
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

  const routines = (routinesRes.data ?? []).map((r) => {
    const cl = Array.isArray(r.classes) ? r.classes[0] : r.classes;
    const sb = Array.isArray(r.subjects) ? r.subjects[0] : r.subjects;
    return {
      id: r.id,
      exam_id: r.exam_id,
      class_id: r.class_id,
      subject_id: r.subject_id,
      exam_date_ad: r.exam_date_ad,
      start_time: r.start_time,
      end_time: r.end_time,
      full_marks: Number(r.full_marks),
      pass_marks: Number(r.pass_marks),
      class_name: cl?.name ?? "",
      subject_code: sb?.code ?? "",
      subject_name: sb?.name ?? "",
    };
  });

  const enrollments = (enrollmentsRes.data ?? []).map((e) => {
    const st = Array.isArray(e.students) ? e.students[0] : e.students;
    return {
      student_id: e.student_id,
      class_id: e.class_id,
      section_id: e.section_id,
      roll_no: e.roll_no,
      admission_no: st?.admission_no ?? "",
      full_name: st?.full_name ?? "",
    };
  });

  const marks = (marksRes.data ?? []).map((m) => ({
    id: m.id,
    exam_id: m.exam_id,
    student_id: m.student_id,
    class_id: m.class_id,
    section_id: m.section_id,
    subject_id: m.subject_id,
    theory_obtained: Number(m.theory_obtained),
    practical_obtained: Number(m.practical_obtained),
    marks_obtained: Number(m.marks_obtained),
    full_marks: Number(m.full_marks),
    pass_marks: Number(m.pass_marks),
    is_absent: Boolean(m.is_absent),
    grade: m.grade,
    gpa: Number(m.gpa),
    remarks: m.remarks ?? "",
  }));

  return (
    <ExamsClient
      academicYearId={activeYearId}
      academicYearBs={ctx.activeAcademicYear?.name_bs ?? "2083"}
      todayAd={today.ad}
      canManageExams={ctx.profile.role === "super_admin" || ctx.profile.role === "admin"}
      exams={examsRes.data ?? []}
      classes={classes}
      sections={sections}
      subjects={subjectsRes.data ?? []}
      classSubjects={(classSubjectsRes.data ?? []).map((cs) => ({
        class_id: cs.class_id,
        subject_id: cs.subject_id,
        full_marks: Number(cs.full_marks),
        pass_marks: Number(cs.pass_marks),
        theory_marks: Number(cs.theory_marks),
        practical_marks: Number(cs.practical_marks),
      }))}
      routines={routines}
      enrollments={enrollments}
      marks={marks}
    />
  );
}
