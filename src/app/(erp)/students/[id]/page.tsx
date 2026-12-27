import { notFound } from "next/navigation";
import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { StudentProfileClient } from "./StudentProfileClient";

export default async function StudentProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const ctx = await requireAuth(["super_admin", "admin", "teacher", "accountant"]);
  const { id } = await params;
  const sp = await searchParams;
  const studentId = Number(id);
  if (!Number.isInteger(studentId) || studentId <= 0) notFound();

  const supabase = await createClient();
  const [studentRes, classesRes, sectionsRes, parentsRes] = await Promise.all([
    supabase
      .from("students")
      .select(
        "*, student_enrollments(id, academic_year_id, class_id, section_id, roll_no, academic_years(name_bs), classes(name), sections(name))"
      )
      .eq("id", studentId)
      .maybeSingle(),
    supabase.from("classes").select("id, name, sort_order").order("sort_order", { ascending: true }),
    supabase.from("sections").select("id, class_id, name").order("name", { ascending: true }),
    supabase
      .from("parent_students")
      .select("id, relationship, profiles(id, full_name, phone, email, is_active)")
      .eq("student_id", studentId),
  ]);

  if (!studentRes.data) notFound();

  interface RawEnrollment {
    id: number;
    academic_year_id: number;
    class_id: number;
    section_id: number;
    roll_no: number;
    academic_years: { name_bs: string } | Array<{ name_bs: string }> | null;
    classes: { name: string } | Array<{ name: string }> | null;
    sections: { name: string } | Array<{ name: string }> | null;
  }

  const enrollments = Array.isArray(studentRes.data.student_enrollments)
    ? (studentRes.data.student_enrollments as RawEnrollment[]).map((e) => {
        const yr = Array.isArray(e.academic_years) ? e.academic_years[0] : e.academic_years;
        const cl = Array.isArray(e.classes) ? e.classes[0] : e.classes;
        const sc = Array.isArray(e.sections) ? e.sections[0] : e.sections;
        return {
          id: e.id,
          academic_year_id: e.academic_year_id,
          year_bs: yr?.name_bs ?? "—",
          class_id: e.class_id,
          class_name: cl?.name ?? "—",
          section_id: e.section_id,
          section_name: sc?.name ?? "—",
          roll_no: e.roll_no,
        };
      })
    : [];

  const linkedParents = (parentsRes.data ?? []).map((p) => {
    const prof = Array.isArray(p.profiles) ? p.profiles[0] : p.profiles;
    return {
      id: p.id,
      relationship: p.relationship,
      full_name: prof?.full_name ?? "Parent",
      phone: prof?.phone ?? "—",
      is_active: Boolean(prof?.is_active),
    };
  });

  return (
    <StudentProfileClient
      initialTab={sp.tab === "idcard" ? "idcard" : "profile"}
      student={studentRes.data}
      enrollments={enrollments}
      linkedParents={linkedParents}
      classes={classesRes.data ?? []}
      sections={sectionsRes.data ?? []}
      activeAcademicYear={ctx.activeAcademicYear}
      schoolSettings={ctx.settings}
      canEdit={ctx.profile.role === "super_admin" || ctx.profile.role === "admin"}
      isSuperAdmin={ctx.profile.role === "super_admin"}
    />
  );
}
