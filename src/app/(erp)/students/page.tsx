import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { StudentsListClient } from "./StudentsListClient";

export default async function StudentsPage() {
  const ctx = await requireAuth(["super_admin", "admin", "teacher", "accountant"]);
  const supabase = await createClient();

  const [studentsRes, classesRes, sectionsRes] = await Promise.all([
    supabase
      .from("students")
      .select(
        "id, admission_no, full_name, dob_ad, gender, guardian_name, guardian_phone, address, photo_url, status, archived_at, is_sample, student_enrollments(id, academic_year_id, class_id, section_id, roll_no, classes(name), sections(name))"
      )
      .order("id", { ascending: false }),
    supabase.from("classes").select("id, name, sort_order").order("sort_order", { ascending: true }),
    supabase.from("sections").select("id, class_id, name").order("name", { ascending: true }),
  ]);

  const activeYearId = ctx.activeAcademicYear?.id ?? null;

  const formatted = (studentsRes.data ?? []).map((st) => {
    const enrollments = Array.isArray(st.student_enrollments) ? st.student_enrollments : [];
    const current =
      enrollments.find((e) => e.academic_year_id === activeYearId) ?? enrollments[0] ?? null;
    const cls = current?.classes
      ? Array.isArray(current.classes)
        ? current.classes[0]
        : current.classes
      : null;
    const sec = current?.sections
      ? Array.isArray(current.sections)
        ? current.sections[0]
        : current.sections
      : null;

    return {
      id: st.id,
      admission_no: st.admission_no,
      full_name: st.full_name,
      gender: st.gender,
      guardian_name: st.guardian_name,
      guardian_phone: st.guardian_phone,
      photo_url: st.photo_url,
      status: st.status,
      archived_at: st.archived_at,
      is_sample: st.is_sample,
      class_id: current?.class_id ?? null,
      section_id: current?.section_id ?? null,
      class_name: cls?.name ?? "Unassigned",
      section_name: sec?.name ?? "—",
      roll_no: current?.roll_no ?? null,
    };
  });

  return (
    <StudentsListClient
      students={formatted}
      classes={classesRes.data ?? []}
      sections={sectionsRes.data ?? []}
      canManage={ctx.profile.role === "super_admin" || ctx.profile.role === "admin"}
      activeYearName={ctx.activeAcademicYear?.name_bs ?? "—"}
    />
  );
}
