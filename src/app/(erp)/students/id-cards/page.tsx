import Link from "next/link";
import { ArrowLeft, User } from "lucide-react";
import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDualDate } from "@/lib/bs-date";
import { PrintPageButton } from "@/components/PrintPageButton";

export default async function BulkStudentIdCardsPage({
  searchParams,
}: {
  searchParams: Promise<{ classId?: string; sectionId?: string }>;
}) {
  const ctx = await requireAuth(["super_admin", "admin"]);
  const sp = await searchParams;
  const supabase = await createClient();
  const activeYearId = ctx.activeAcademicYear?.id ?? 0;

  const [classesRes, sectionsRes] = await Promise.all([
    supabase.from("classes").select("id, name, sort_order").order("sort_order", { ascending: true }),
    supabase.from("sections").select("id, class_id, name").order("name", { ascending: true }),
  ]);

  const classes = classesRes.data ?? [];
  const sections = sectionsRes.data ?? [];
  const selectedClassId = Number(sp.classId) || classes[0]?.id || 0;
  const classSections = sections.filter((s) => s.class_id === selectedClassId);
  const selectedSectionId =
    Number(sp.sectionId) && classSections.some((s) => s.id === Number(sp.sectionId))
      ? Number(sp.sectionId)
      : classSections[0]?.id || 0;

  const { data: rows } =
    activeYearId && selectedClassId && selectedSectionId
      ? await supabase
          .from("student_enrollments")
          .select(
            "roll_no, classes(name), sections(name), students!inner(id, admission_no, full_name, dob_ad, guardian_name, guardian_phone, address, photo_url, status, archived_at)"
          )
          .eq("academic_year_id", activeYearId)
          .eq("class_id", selectedClassId)
          .eq("section_id", selectedSectionId)
          .is("students.archived_at", null)
          .eq("students.status", "active")
          .order("roll_no", { ascending: true })
      : { data: [] };

  const settings = ctx.settings;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 no-print">
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            Bulk Student ID Cards (A4 Print)
          </h1>
          <p className="text-xs text-slate-600">
            Print all active student ID cards of a class/section in a ready-to-cut 2-column A4 grid.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/students" className="erp-btn-secondary">
            <ArrowLeft className="w-3.5 h-3.5" />
            Students
          </Link>
          <PrintPageButton label={`Print ${(rows ?? []).length} ID Cards (A4)`} />
        </div>
      </div>

      {/* Class/Section Selector */}
      <form className="erp-card p-3 flex flex-wrap items-end gap-2 no-print" method="GET">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Class</label>
          <select name="classId" defaultValue={selectedClassId} className="erp-select w-44">
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Section</label>
          <select name="sectionId" defaultValue={selectedSectionId} className="erp-select w-36">
            {classSections.map((s) => (
              <option key={s.id} value={s.id}>
                Section {s.name}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="erp-btn-primary">
          Load Cards
        </button>
      </form>

      {(rows ?? []).length === 0 ? (
        <div className="erp-card p-6 text-center text-xs text-slate-500">
          No active students in this class/section.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 print:grid-cols-2">
          {(rows ?? []).map((r) => {
            const st = Array.isArray(r.students) ? r.students[0] : r.students;
            const cl = Array.isArray(r.classes) ? r.classes[0] : r.classes;
            const sc = Array.isArray(r.sections) ? r.sections[0] : r.sections;
            if (!st) return null;
            return (
              <div
                key={st.id}
                className="bg-white border-2 border-slate-900 p-3.5 text-slate-900 break-inside-avoid"
              >
                <div className="flex items-center gap-2 border-b-2 border-slate-900 pb-2 mb-2.5">
                  {settings.logo_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={settings.logo_url}
                      alt={settings.school_name}
                      className="w-9 h-9 object-contain"
                    />
                  ) : (
                    <div className="w-9 h-9 border border-slate-900 flex items-center justify-center font-bold text-xs">
                      {settings.school_short_name.slice(0, 4)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="font-bold text-xs uppercase leading-tight truncate">
                      {settings.school_name}
                    </div>
                    <div className="text-[10px] truncate">{settings.address}</div>
                    <div className="text-[10px]">Ph: {settings.phone}</div>
                  </div>
                </div>

                <div className="text-center text-[10px] font-bold uppercase tracking-wider border border-slate-900 py-0.5 mb-2.5">
                  Student ID Card — {ctx.activeAcademicYear?.name_bs ?? "2083"} BS
                </div>

                <div className="flex gap-2.5">
                  <div className="w-16 h-20 border border-slate-900 flex items-center justify-center overflow-hidden shrink-0">
                    {st.photo_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={st.photo_url}
                        alt={st.full_name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <User className="w-7 h-7 text-slate-400" />
                    )}
                  </div>
                  <div className="text-[11px] space-y-0.5 min-w-0">
                    <div className="font-bold uppercase truncate">{st.full_name}</div>
                    <div>
                      <strong>Class:</strong> {cl?.name} ({sc?.name}) · <strong>Roll:</strong>{" "}
                      {r.roll_no}
                    </div>
                    <div>
                      <strong>Adm:</strong> {st.admission_no}
                    </div>
                    <div>
                      <strong>DOB:</strong> {st.dob_ad ? formatDualDate(st.dob_ad) : "—"}
                    </div>
                    <div className="truncate">
                      <strong>Guardian:</strong> {st.guardian_name} ({st.guardian_phone})
                    </div>
                  </div>
                </div>

                <div className="mt-3 pt-2 border-t border-slate-400 flex items-end justify-between text-[10px]">
                  <span className="truncate max-w-[160px]">{st.address ?? "Nepalgunj"}</span>
                  <span className="border-t border-slate-900 px-2 pt-0.5 font-semibold">
                    Principal
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
