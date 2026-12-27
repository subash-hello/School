import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { NewStudentForm } from "./NewStudentForm";

export default async function NewStudentPage() {
  const ctx = await requireAuth(["super_admin", "admin"]);
  const supabase = await createClient();

  const activeYearId = ctx.activeAcademicYear?.id ?? 0;

  const [classesRes, sectionsRes, countRes, enrollRollsRes] = await Promise.all([
    supabase.from("classes").select("id, name, sort_order").order("sort_order", { ascending: true }),
    supabase.from("sections").select("id, class_id, name").order("name", { ascending: true }),
    supabase.from("students").select("id", { count: "exact", head: true }),
    activeYearId
      ? supabase
          .from("student_enrollments")
          .select("section_id, roll_no")
          .eq("academic_year_id", activeYearId)
      : Promise.resolve({ data: [] }),
  ]);

  const nextRollBySection: Record<number, number> = {};
  for (const row of enrollRollsRes.data ?? []) {
    const curMax = nextRollBySection[row.section_id] ?? 0;
    if (row.roll_no >= curMax) {
      nextRollBySection[row.section_id] = row.roll_no + 1;
    }
  }

  const yearBs = ctx.activeAcademicYear?.name_bs ?? "2083";
  const nextSeq = String((countRes.count ?? 0) + 1).padStart(3, "0");
  const suggestedAdmissionNo = `${yearBs}-${nextSeq}`;

  return (
    <div className="space-y-4 max-w-3xl">
      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">New Student Admission</h1>
          <p className="text-xs text-slate-600">
            Academic Year {yearBs} BS &middot; Admission details, roll number, guardian info, and photo.
          </p>
        </div>
        <Link href="/students" className="erp-btn-secondary">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to List
        </Link>
      </div>

      {!ctx.activeAcademicYear ? (
        <div className="p-4 bg-red-50 border border-red-300 text-xs text-red-800 rounded">
          Please configure an Active Academic Year in Settings before admitting students.
        </div>
      ) : (
        <NewStudentForm
          academicYearId={ctx.activeAcademicYear.id}
          classes={classesRes.data ?? []}
          sections={sectionsRes.data ?? []}
          suggestedAdmissionNo={suggestedAdmissionNo}
          nextRollBySection={nextRollBySection}
        />
      )}
    </div>
  );
}
