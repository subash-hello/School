import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PromoteStudentsClient } from "./PromoteStudentsClient";

export default async function PromoteStudentsPage() {
  const ctx = await requireAuth(["super_admin", "admin"]);
  const supabase = await createClient();

  const [classesRes, sectionsRes, enrollmentsRes] = await Promise.all([
    supabase.from("classes").select("id, name, sort_order").order("sort_order", { ascending: true }),
    supabase.from("sections").select("id, class_id, name").order("name", { ascending: true }),
    supabase
      .from("student_enrollments")
      .select(
        "id, student_id, academic_year_id, class_id, section_id, roll_no, students(id, admission_no, full_name, status, archived_at)"
      )
      .order("roll_no", { ascending: true }),
  ]);

  const enrollments = (enrollmentsRes.data ?? [])
    .map((e) => {
      const st = Array.isArray(e.students) ? e.students[0] : e.students;
      if (!st || st.archived_at || st.status !== "active") return null;
      return {
        student_id: e.student_id,
        academic_year_id: e.academic_year_id,
        class_id: e.class_id,
        section_id: e.section_id,
        roll_no: e.roll_no,
        admission_no: st.admission_no,
        full_name: st.full_name,
      };
    })
    .filter((v): v is NonNullable<typeof v> => v !== null);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Year-End Class Promotion</h1>
          <p className="text-xs text-slate-600">
            Promote students to the next class &amp; academic year (BS) while preserving past enrollment, fee, and result history.
          </p>
        </div>
        <Link href="/students" className="erp-btn-secondary">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Students
        </Link>
      </div>

      <PromoteStudentsClient
        academicYears={ctx.academicYears}
        activeYearId={ctx.activeAcademicYear?.id ?? 0}
        classes={classesRes.data ?? []}
        sections={sectionsRes.data ?? []}
        enrollments={enrollments}
      />
    </div>
  );
}
