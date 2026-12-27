import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { StaffListClient } from "./StaffListClient";

export default async function StaffPage() {
  const ctx = await requireAuth(["super_admin", "admin", "accountant"]);
  const supabase = await createClient();

  const { data: staffRows } = await supabase
    .from("staff")
    .select(
      "id, employee_code, full_name, role_type, designation, primary_subject, phone, email, monthly_salary, photo_url, status, is_sample, profile_id, teacher_assignments(id, is_class_teacher, classes(name), sections(name))"
    )
    .order("id", { ascending: true });

  const formatted = (staffRows ?? []).map((s) => {
    const assigns = Array.isArray(s.teacher_assignments) ? s.teacher_assignments : [];
    const classTeacherOf = assigns
      .filter((a) => a.is_class_teacher)
      .map((a) => {
        const cl = Array.isArray(a.classes) ? a.classes[0] : a.classes;
        const sc = Array.isArray(a.sections) ? a.sections[0] : a.sections;
        return cl ? `${cl.name} (${sc?.name ?? ""})` : "";
      })
      .filter(Boolean);

    return {
      id: s.id,
      employee_code: s.employee_code,
      full_name: s.full_name,
      role_type: s.role_type,
      designation: s.designation,
      primary_subject: s.primary_subject,
      phone: s.phone,
      email: s.email,
      monthly_salary: Number(s.monthly_salary ?? 0),
      photo_url: s.photo_url,
      status: s.status,
      is_sample: s.is_sample,
      has_login: Boolean(s.profile_id),
      class_teacher_of: classTeacherOf.join(", "),
    };
  });

  return (
    <StaffListClient
      staffList={formatted}
      canManage={ctx.profile.role === "super_admin" || ctx.profile.role === "admin"}
    />
  );
}
