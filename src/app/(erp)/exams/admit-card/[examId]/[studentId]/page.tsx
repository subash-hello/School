import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, User } from "lucide-react";
import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDualDate } from "@/lib/bs-date";
import { PrintPageButton } from "@/components/PrintPageButton";

export default async function AdmitCardPage({
  params,
}: {
  params: Promise<{ examId: string; studentId: string }>;
}) {
  const ctx = await requireAuth(["super_admin", "admin", "teacher", "parent"]);
  const { examId, studentId } = await params;
  const eId = Number(examId);
  const sId = Number(studentId);
  if (!Number.isInteger(eId) || !Number.isInteger(sId)) notFound();

  const supabase = await createClient();
  const [examRes, studentRes] = await Promise.all([
    supabase.from("exams").select("*, academic_years(name_bs)").eq("id", eId).maybeSingle(),
    supabase
      .from("students")
      .select(
        "*, student_enrollments(academic_year_id, class_id, section_id, roll_no, classes(name), sections(name))"
      )
      .eq("id", sId)
      .maybeSingle(),
  ]);

  if (!examRes.data || !studentRes.data) notFound();
  const exam = examRes.data;
  const student = studentRes.data;
  const examYear = Array.isArray(exam.academic_years)
    ? exam.academic_years[0]
    : exam.academic_years;

  interface Enr {
    academic_year_id: number;
    class_id: number;
    section_id: number;
    roll_no: number;
    classes: { name: string } | Array<{ name: string }> | null;
    sections: { name: string } | Array<{ name: string }> | null;
  }
  const enrolls = (Array.isArray(student.student_enrollments)
    ? student.student_enrollments
    : []) as Enr[];
  const enr = enrolls.find((x) => x.academic_year_id === exam.academic_year_id) ?? enrolls[0];
  const cls = enr?.classes ? (Array.isArray(enr.classes) ? enr.classes[0] : enr.classes) : null;
  const sec = enr?.sections ? (Array.isArray(enr.sections) ? enr.sections[0] : enr.sections) : null;

  const { data: routines } = enr
    ? await supabase
        .from("exam_routines")
        .select("*, subjects(code, name)")
        .eq("exam_id", eId)
        .eq("class_id", enr.class_id)
        .order("exam_date_ad", { ascending: true })
    : { data: [] };

  const settings = ctx.settings;

  return (
    <div className="space-y-4 max-w-3xl mx-auto">
      <div className="flex items-center justify-between no-print">
        <Link
          href={ctx.profile.role === "parent" ? "/portal" : "/exams"}
          className="erp-btn-secondary"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back
        </Link>
        <PrintPageButton label="Print A4 Admit Card" />
      </div>

      <div className="bg-white border-2 border-slate-900 p-6 text-slate-900 space-y-4">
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
              <div className="text-xs">{settings.address} &middot; Ph: {settings.phone}</div>
            </div>
          </div>
          <div className="w-16 h-20 border border-slate-900 flex items-center justify-center overflow-hidden">
            {student.photo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={student.photo_url}
                alt={student.full_name}
                className="w-full h-full object-cover"
              />
            ) : (
              <User className="w-7 h-7 text-slate-400" />
            )}
          </div>
        </div>

        <div className="text-center">
          <div className="inline-block border-2 border-slate-900 px-4 py-0.5 text-sm font-bold uppercase tracking-wider">
            Examination Admit Card — {exam.name}
          </div>
          <div className="text-xs mt-1">Academic Year: {examYear?.name_bs ?? "2083"} BS</div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-y-1.5 text-xs border border-slate-900 p-3">
          <div>
            <strong>Student Name:</strong> {student.full_name}
          </div>
          <div>
            <strong>Class / Sec:</strong> {cls?.name ?? "—"} ({sec?.name ?? "—"})
          </div>
          <div>
            <strong>Roll No:</strong> {enr?.roll_no ?? "—"}
          </div>
          <div>
            <strong>Admission No:</strong> {student.admission_no}
          </div>
          <div className="col-span-2">
            <strong>Guardian:</strong> {student.guardian_name} ({student.guardian_phone})
          </div>
        </div>

        <div>
          <div className="text-xs font-bold uppercase mb-1.5">Examination Routine</div>
          <table className="erp-table">
            <thead>
              <tr>
                <th>Date (BS / AD)</th>
                <th>Time</th>
                <th>Subject</th>
                <th>Full / Pass Marks</th>
              </tr>
            </thead>
            <tbody>
              {(routines ?? []).length === 0 ? (
                <tr>
                  <td colSpan={4} className="text-center py-5 text-slate-500">
                    Exam routine has not been added for this class yet.
                  </td>
                </tr>
              ) : (
                (routines ?? []).map((r) => {
                  const sb = Array.isArray(r.subjects) ? r.subjects[0] : r.subjects;
                  return (
                    <tr key={r.id}>
                      <td>{formatDualDate(r.exam_date_ad)}</td>
                      <td>
                        {r.start_time} – {r.end_time}
                      </td>
                      <td className="font-semibold">
                        {sb?.code} — {sb?.name}
                      </td>
                      <td>
                        {r.full_marks} / {r.pass_marks}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="text-[11px] space-y-0.5 border border-slate-400 p-2.5">
          <div className="font-bold">Rules for Examinees:</div>
          <div>1. Student must carry this Admit Card to every examination session.</div>
          <div>2. Arrive at the exam hall at least 15 minutes before the scheduled time.</div>
          <div>3. Electronic devices and unfair means are strictly prohibited.</div>
        </div>

        <div className="grid grid-cols-2 gap-8 pt-10 text-xs">
          <div>
            <div className="border-t border-slate-900 inline-block px-5 pt-1 font-semibold">
              Exam Coordinator
            </div>
          </div>
          <div className="text-right">
            <div className="border-t border-slate-900 inline-block px-5 pt-1 font-semibold">
              Principal Signature &amp; Stamp
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
