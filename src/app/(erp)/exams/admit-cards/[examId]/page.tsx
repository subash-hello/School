import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, User } from "lucide-react";
import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDualDate } from "@/lib/bs-date";
import { PrintPageButton } from "@/components/PrintPageButton";

export default async function BulkAdmitCardsPage({
  params,
  searchParams,
}: {
  params: Promise<{ examId: string }>;
  searchParams: Promise<{ classId?: string; sectionId?: string }>;
}) {
  const ctx = await requireAuth(["super_admin", "admin", "teacher"]);
  const { examId } = await params;
  const sp = await searchParams;
  const eId = Number(examId);
  if (!Number.isInteger(eId) || eId <= 0) notFound();

  const supabase = await createClient();
  const [examRes, classesRes, sectionsRes] = await Promise.all([
    supabase.from("exams").select("*, academic_years(name_bs)").eq("id", eId).maybeSingle(),
    supabase.from("classes").select("id, name, sort_order").order("sort_order", { ascending: true }),
    supabase.from("sections").select("id, class_id, name").order("name", { ascending: true }),
  ]);
  if (!examRes.data) notFound();

  const exam = examRes.data;
  const examYear = Array.isArray(exam.academic_years)
    ? exam.academic_years[0]
    : exam.academic_years;
  const classes = classesRes.data ?? [];
  const sections = sectionsRes.data ?? [];

  const selectedClassId = Number(sp.classId) || classes[0]?.id || 0;
  const classSections = sections.filter((s) => s.class_id === selectedClassId);
  const selectedSectionId =
    Number(sp.sectionId) && classSections.some((s) => s.id === Number(sp.sectionId))
      ? Number(sp.sectionId)
      : classSections[0]?.id || 0;

  const [enrollsRes, routinesRes] =
    selectedClassId && selectedSectionId
      ? await Promise.all([
          supabase
            .from("student_enrollments")
            .select(
              "roll_no, classes(name), sections(name), students!inner(id, admission_no, full_name, guardian_name, guardian_phone, photo_url, status, archived_at)"
            )
            .eq("academic_year_id", exam.academic_year_id)
            .eq("class_id", selectedClassId)
            .eq("section_id", selectedSectionId)
            .is("students.archived_at", null)
            .eq("students.status", "active")
            .order("roll_no", { ascending: true }),
          supabase
            .from("exam_routines")
            .select("*, subjects(code, name)")
            .eq("exam_id", eId)
            .eq("class_id", selectedClassId)
            .order("exam_date_ad", { ascending: true }),
        ])
      : [{ data: [] }, { data: [] }];

  const settings = ctx.settings;
  const rows = enrollsRes.data ?? [];
  const routines = routinesRes.data ?? [];

  return (
    <div className="space-y-4 max-w-3xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 no-print">
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            Bulk Admit Cards — {exam.name}
          </h1>
          <p className="text-xs text-slate-600">
            Prints every student&apos;s admit card in the section with automatic page breaks.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/exams" className="erp-btn-secondary">
            <ArrowLeft className="w-3.5 h-3.5" />
            Exams
          </Link>
          <PrintPageButton label={`Print ${rows.length} Admit Cards (A4)`} />
        </div>
      </div>

      {rows.map((r) => {
        const st = Array.isArray(r.students) ? r.students[0] : r.students;
        const cl = Array.isArray(r.classes) ? r.classes[0] : r.classes;
        const sc = Array.isArray(r.sections) ? r.sections[0] : r.sections;
        if (!st) return null;

        return (
          <div
            key={st.id}
            className="bg-white border-2 border-slate-900 p-6 text-slate-900 space-y-4 break-after-page"
          >
            <div className="flex items-center justify-between border-b-2 border-slate-900 pb-3">
              <div className="flex items-center gap-3">
                {settings.logo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={settings.logo_url}
                    alt={settings.school_name}
                    className="w-12 h-12 object-contain"
                  />
                ) : (
                  <div className="w-12 h-12 border-2 border-slate-900 flex items-center justify-center font-bold text-xs">
                    {settings.school_short_name.slice(0, 4)}
                  </div>
                )}
                <div>
                  <div className="font-bold text-base uppercase leading-tight">
                    {settings.school_name}
                  </div>
                  <div className="text-xs">
                    {settings.address} &middot; Ph: {settings.phone}
                  </div>
                </div>
              </div>
              <div className="w-16 h-20 border border-slate-900 flex items-center justify-center overflow-hidden">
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
            </div>

            <div className="text-center">
              <div className="inline-block border-2 border-slate-900 px-4 py-0.5 text-sm font-bold uppercase tracking-wider">
                Examination Admit Card — {exam.name} ({examYear?.name_bs ?? "2083"} BS)
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-y-1.5 text-xs border border-slate-900 p-3">
              <div>
                <strong>Student:</strong> {st.full_name}
              </div>
              <div>
                <strong>Class / Sec:</strong> {cl?.name} ({sc?.name})
              </div>
              <div>
                <strong>Roll No:</strong> {r.roll_no}
              </div>
              <div>
                <strong>Adm. No:</strong> {st.admission_no}
              </div>
              <div className="col-span-2">
                <strong>Guardian:</strong> {st.guardian_name} ({st.guardian_phone})
              </div>
            </div>

            <table className="erp-table">
              <thead>
                <tr>
                  <th>Date (BS / AD)</th>
                  <th>Time</th>
                  <th>Subject</th>
                  <th>FM / PM</th>
                </tr>
              </thead>
              <tbody>
                {routines.map((rt) => {
                  const sb = Array.isArray(rt.subjects) ? rt.subjects[0] : rt.subjects;
                  return (
                    <tr key={rt.id}>
                      <td>{formatDualDate(rt.exam_date_ad)}</td>
                      <td>
                        {rt.start_time} – {rt.end_time}
                      </td>
                      <td className="font-semibold">
                        {sb?.code} — {sb?.name}
                      </td>
                      <td>
                        {rt.full_marks} / {rt.pass_marks}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <div className="grid grid-cols-2 gap-8 pt-8 text-xs">
              <div>
                <div className="border-t border-slate-900 inline-block px-5 pt-1 font-semibold">
                  Exam Coordinator
                </div>
              </div>
              <div className="text-right">
                <div className="border-t border-slate-900 inline-block px-5 pt-1 font-semibold">
                  Principal Signature
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
