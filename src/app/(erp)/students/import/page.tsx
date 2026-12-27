import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAuth } from "@/lib/auth";
import { ImportStudentsClient } from "./ImportStudentsClient";

export default async function ImportStudentsPage() {
  const ctx = await requireAuth(["super_admin", "admin"]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            Bulk Import Students (Excel / CSV)
          </h1>
          <p className="text-xs text-slate-600">
            Academic Year {ctx.activeAcademicYear?.name_bs ?? "—"} BS &middot; Download template, upload file, review validation, and import.
          </p>
        </div>
        <Link href="/students" className="erp-btn-secondary">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Students
        </Link>
      </div>

      {!ctx.activeAcademicYear ? (
        <div className="p-4 bg-red-50 border border-red-300 text-xs text-red-800 rounded">
          Configure an Active Academic Year in Settings first.
        </div>
      ) : (
        <ImportStudentsClient academicYearId={ctx.activeAcademicYear.id} />
      )}
    </div>
  );
}
