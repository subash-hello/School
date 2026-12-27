import { notFound } from "next/navigation";
import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { StaffProfileClient } from "./StaffProfileClient";

export default async function StaffProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requireAuth(["super_admin", "admin", "accountant"]);
  const { id } = await params;
  const staffId = Number(id);
  if (!Number.isInteger(staffId) || staffId <= 0) notFound();

  const supabase = await createClient();
  const [staffRes, assignsRes, salaryRes, leavesRes, classesRes, sectionsRes, subjectsRes] =
    await Promise.all([
      supabase.from("staff").select("*").eq("id", staffId).maybeSingle(),
      supabase
        .from("teacher_assignments")
        .select("id, is_class_teacher, academic_years(name_bs), classes(name), sections(name), subjects(code, name)")
        .eq("staff_id", staffId)
        .order("id", { ascending: false }),
      supabase
        .from("staff_salary_payments")
        .select("*, academic_years(name_bs)")
        .eq("staff_id", staffId)
        .order("payment_date_ad", { ascending: false }),
      supabase
        .from("staff_leaves")
        .select("*")
        .eq("staff_id", staffId)
        .order("start_date_ad", { ascending: false }),
      supabase.from("classes").select("id, name, sort_order").order("sort_order", { ascending: true }),
      supabase.from("sections").select("id, class_id, name").order("name", { ascending: true }),
      supabase.from("subjects").select("id, code, name").order("code", { ascending: true }),
    ]);

  if (!staffRes.data) notFound();

  const assignments = (assignsRes.data ?? []).map((a) => {
    const yr = Array.isArray(a.academic_years) ? a.academic_years[0] : a.academic_years;
    const cl = Array.isArray(a.classes) ? a.classes[0] : a.classes;
    const sc = Array.isArray(a.sections) ? a.sections[0] : a.sections;
    const sb = Array.isArray(a.subjects) ? a.subjects[0] : a.subjects;
    return {
      id: a.id,
      is_class_teacher: a.is_class_teacher,
      year_bs: yr?.name_bs ?? "—",
      class_name: cl?.name ?? "—",
      section_name: sc?.name ?? "—",
      subject_label: sb ? `${sb.code} — ${sb.name}` : "Class Teacher Only",
    };
  });

  const salaries = (salaryRes.data ?? []).map((s) => {
    const yr = Array.isArray(s.academic_years) ? s.academic_years[0] : s.academic_years;
    return {
      id: s.id,
      year_bs: yr?.name_bs ?? "—",
      month_bs: s.month_bs,
      basic_salary: Number(s.basic_salary),
      allowances: Number(s.allowances),
      deductions: Number(s.deductions),
      net_paid: Number(s.net_paid),
      payment_date_ad: s.payment_date_ad,
      payment_mode: s.payment_mode,
      remarks: s.remarks,
    };
  });

  return (
    <StaffProfileClient
      staff={{
        ...staffRes.data,
        monthly_salary: Number(staffRes.data.monthly_salary ?? 0),
      }}
      assignments={assignments}
      salaries={salaries}
      leaves={leavesRes.data ?? []}
      classes={classesRes.data ?? []}
      sections={sectionsRes.data ?? []}
      subjects={subjectsRes.data ?? []}
      activeAcademicYear={ctx.activeAcademicYear}
      canManageStaff={ctx.profile.role === "super_admin" || ctx.profile.role === "admin"}
      canPaySalary={ctx.profile.role === "super_admin" || ctx.profile.role === "accountant"}
    />
  );
}
