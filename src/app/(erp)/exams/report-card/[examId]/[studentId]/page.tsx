import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, User } from "lucide-react";
import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDualDate } from "@/lib/bs-date";
import { formatOrdinal, gpaToOverallGrade } from "@/lib/nepal-grading";
import { PrintPageButton } from "@/components/PrintPageButton";

export default async function ReportCardPage({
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
  const [examRes, studentRes, marksRes, attRes] = await Promise.all([
    supabase.from("exams").select("*, academic_years(name_bs)").eq("id", eId).maybeSingle(),
    supabase
      .from("students")
      .select(
        "*, student_enrollments(academic_year_id, class_id, section_id, roll_no, classes(name), sections(name))"
      )
      .eq("id", sId)
      .maybeSingle(),
    supabase
      .from("exam_marks")
      .select("*, subjects(code, name)")
      .eq("exam_id", eId)
      .eq("student_id", sId)
      .order("subject_id", { ascending: true }),
    supabase.from("attendance").select("status").eq("student_id", sId),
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

  const myMarks = (marksRes.data ?? []).map((m) => {
    const sb = Array.isArray(m.subjects) ? m.subjects[0] : m.subjects;
    return {
      id: m.id,
      code: sb?.code ?? "",
      name: sb?.name ?? `Subject #${m.subject_id}`,
      full_marks: Number(m.full_marks),
      pass_marks: Number(m.pass_marks),
      theory: Number(m.theory_obtained),
      practical: Number(m.practical_obtained),
      total: Number(m.marks_obtained),
      is_absent: Boolean(m.is_absent),
      grade: m.grade,
      gpa: Number(m.gpa),
      remarks: m.remarks ?? "",
    };
  });

  const totalObt = myMarks.reduce((s, m) => s + m.total, 0);
  const totalFull = myMarks.reduce((s, m) => s + m.full_marks, 0);
  const pct = totalFull > 0 ? Math.round((totalObt / totalFull) * 10000) / 100 : 0;
  const hasNg = myMarks.some((m) => m.grade === "NG");
  const gpa =
    myMarks.length > 0
      ? Math.round((myMarks.reduce((s, m) => s + m.gpa, 0) / myMarks.length) * 100) / 100
      : 0;
  const overallGrade = myMarks.length > 0 ? gpaToOverallGrade(gpa, hasNg) : "—";

  // Compute rank within section (only for non-parent or using own section marks if visible)
  let rank: number | null = null;
  if (!hasNg && myMarks.length > 0 && enr) {
    const { data: peerMarks } = await supabase
      .from("exam_marks")
      .select("student_id, marks_obtained, grade")
      .eq("exam_id", eId)
      .eq("class_id", enr.class_id)
      .eq("section_id", enr.section_id);

    if (peerMarks && peerMarks.length > 0) {
      const peerTotals = new Map<number, { total: number; ng: boolean }>();
      for (const pm of peerMarks) {
        const cur = peerTotals.get(pm.student_id) ?? { total: 0, ng: false };
        cur.total += Number(pm.marks_obtained);
        if (pm.grade === "NG") cur.ng = true;
        peerTotals.set(pm.student_id, cur);
      }
      const passedPeers = Array.from(peerTotals.entries())
        .filter(([, v]) => !v.ng)
        .sort((a, b) => b[1].total - a[1].total);

      let prev = -1;
      let curRank = 0;
      passedPeers.forEach(([sid, v], idx) => {
        if (v.total !== prev) {
          curRank = idx + 1;
          prev = v.total;
        }
        if (sid === sId) rank = curRank;
      });
    }
  }

  const attRows = attRes.data ?? [];
  const attTotal = attRows.length;
  const attPresent = attRows.filter((a) => a.status === "present" || a.status === "late").length;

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
        <PrintPageButton label="Print A4 Report Card" />
      </div>

      <div className="bg-white border-2 border-slate-900 p-6 text-slate-900 space-y-4">
        {/* School Header */}
        <div className="flex items-center justify-between border-b-2 border-slate-900 pb-3">
          <div className="flex items-center gap-3">
            {settings.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={settings.logo_url}
                alt={settings.school_name}
                className="w-14 h-14 object-contain"
              />
            ) : (
              <div className="w-14 h-14 border-2 border-slate-900 flex items-center justify-center font-bold text-sm">
                {settings.school_short_name.slice(0, 4)}
              </div>
            )}
            <div>
              <div className="font-bold text-lg uppercase leading-tight">
                {settings.school_name}
              </div>
              <div className="text-xs">{settings.address}</div>
              <div className="text-xs">Phone: {settings.phone} &middot; Email: {settings.email}</div>
            </div>
          </div>

          <div className="w-16 h-20 border border-slate-900 flex items-center justify-center overflow-hidden shrink-0">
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
            Progress Report Card — {exam.name}
          </div>
          <div className="text-xs mt-1">Academic Year: {examYear?.name_bs ?? "2083"} BS</div>
        </div>

        {/* Student Info */}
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
          <div>
            <strong>DOB:</strong> {student.dob_ad ? formatDualDate(student.dob_ad) : "—"}
          </div>
          <div>
            <strong>Attendance:</strong>{" "}
            {attTotal > 0 ? `${attPresent} / ${attTotal} days` : "—"}
          </div>
        </div>

        {/* Marks Table */}
        <table className="erp-table">
          <thead>
            <tr>
              <th>S.N.</th>
              <th>Subject</th>
              <th>Full Marks</th>
              <th>Pass Marks</th>
              <th>Theory</th>
              <th>Practical</th>
              <th>Total</th>
              <th>Grade</th>
              <th>GPA</th>
              <th>Remarks</th>
            </tr>
          </thead>
          <tbody>
            {myMarks.length === 0 ? (
              <tr>
                <td colSpan={10} className="text-center py-6 text-slate-500">
                  Marks have not been entered yet for this exam.
                </td>
              </tr>
            ) : (
              myMarks.map((m, idx) => (
                <tr key={m.id}>
                  <td>{idx + 1}</td>
                  <td className="font-semibold">
                    {m.code} — {m.name}
                  </td>
                  <td>{m.full_marks}</td>
                  <td>{m.pass_marks}</td>
                  <td>{m.is_absent ? "AB" : m.theory}</td>
                  <td>{m.is_absent ? "AB" : m.practical}</td>
                  <td className="font-bold">{m.is_absent ? "AB" : m.total}</td>
                  <td className="font-bold">{m.grade}</td>
                  <td>{m.gpa.toFixed(2)}</td>
                  <td className="text-xs">{m.remarks || "—"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {/* Summary Box */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs border border-slate-900 p-3 font-semibold">
          <div>
            Total Marks: {totalObt} / {totalFull}
          </div>
          <div>Percentage: {pct}%</div>
          <div>
            GPA / Grade: {gpa.toFixed(2)} ({overallGrade})
          </div>
          <div>Position / Rank: {formatOrdinal(rank)}</div>
        </div>

        {/* Nepal NEB Grading Scale */}
        <div className="text-[10px] text-slate-700 border border-slate-400 p-2">
          <strong>Nepal NEB Grading Scale:</strong> A+ (90–100%, 4.0) &middot; A (80–89%, 3.6)
          &middot; B+ (70–79%, 3.2) &middot; B (60–69%, 2.8) &middot; C+ (50–59%, 2.4) &middot; C
          (40–49%, 2.0) &middot; D (35–39%, 1.6) &middot; NG (&lt;35% / Below Pass Marks, 0.0)
        </div>

        {/* Signatures */}
        <div className="grid grid-cols-3 gap-6 pt-12 text-center text-xs">
          <div>
            <div className="border-t border-slate-900 pt-1 font-semibold">Class Teacher</div>
          </div>
          <div>
            <div className="border-t border-slate-900 pt-1 font-semibold">Principal</div>
          </div>
          <div>
            <div className="border-t border-slate-900 pt-1 font-semibold">Parent / Guardian</div>
          </div>
        </div>
      </div>
    </div>
  );
}
