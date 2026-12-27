import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getNepalToday } from "@/lib/bs-date";
import { CertificatesClient } from "./CertificatesClient";

export default async function CertificatesPage() {
  const ctx = await requireAuth(["super_admin", "admin"]);
  const supabase = await createClient();
  const today = getNepalToday();

  const [certsRes, studentsRes] = await Promise.all([
    supabase
      .from("certificates")
      .select("*, students(admission_no, full_name, status)")
      .order("created_at", { ascending: false }),
    supabase
      .from("students")
      .select("id, admission_no, full_name, status")
      .order("full_name", { ascending: true }),
  ]);

  const certs = (certsRes.data ?? []).map((c) => {
    const st = Array.isArray(c.students) ? c.students[0] : c.students;
    return {
      id: c.id,
      certificate_no: c.certificate_no,
      certificate_type: c.certificate_type,
      issue_date_ad: c.issue_date_ad,
      conduct: c.conduct,
      reason_for_leaving: c.reason_for_leaving,
      student_name: st?.full_name ?? "",
      admission_no: st?.admission_no ?? "",
    };
  });

  return (
    <CertificatesClient
      academicYearId={ctx.activeAcademicYear?.id ?? null}
      todayAd={today.ad}
      isSuperAdmin={ctx.profile.role === "super_admin"}
      certificates={certs}
      students={studentsRes.data ?? []}
    />
  );
}
