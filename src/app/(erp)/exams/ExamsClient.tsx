"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  FileSpreadsheet,
  IdCard,
  Plus,
  Printer,
  Save,
  Trash2,
} from "lucide-react";
import { formatDualDate } from "@/lib/bs-date";
import {
  calculateNepalGrade,
  formatOrdinal,
  gpaToOverallGrade,
} from "@/lib/nepal-grading";
import {
  createExamAction,
  deleteExamAction,
  deleteExamRoutineAction,
  saveExamMarksBatchAction,
  saveExamRoutineAction,
  toggleExamPublishedAction,
} from "./actions";

interface ExamRow {
  id: number;
  name: string;
  term_type: string;
  start_date_ad: string;
  end_date_ad: string;
  is_published: boolean;
  is_sample: boolean;
}

interface RoutineRow {
  id: number;
  exam_id: number;
  class_id: number;
  subject_id: number;
  exam_date_ad: string;
  start_time: string;
  end_time: string;
  full_marks: number;
  pass_marks: number;
  class_name: string;
  subject_code: string;
  subject_name: string;
}

interface MarkRow {
  id: number;
  exam_id: number;
  student_id: number;
  class_id: number;
  section_id: number;
  subject_id: number;
  theory_obtained: number;
  practical_obtained: number;
  marks_obtained: number;
  full_marks: number;
  pass_marks: number;
  is_absent: boolean;
  grade: string;
  gpa: number;
  remarks: string;
}

export function ExamsClient({
  academicYearId,
  academicYearBs,
  todayAd,
  canManageExams,
  exams,
  classes,
  sections,
  subjects,
  classSubjects,
  routines,
  enrollments,
  marks,
}: {
  academicYearId: number;
  academicYearBs: string;
  todayAd: string;
  canManageExams: boolean;
  exams: ExamRow[];
  classes: Array<{ id: number; name: string }>;
  sections: Array<{ id: number; class_id: number; name: string }>;
  subjects: Array<{ id: number; code: string; name: string }>;
  classSubjects: Array<{
    class_id: number;
    subject_id: number;
    full_marks: number;
    pass_marks: number;
    theory_marks: number;
    practical_marks: number;
  }>;
  routines: RoutineRow[];
  enrollments: Array<{
    student_id: number;
    class_id: number;
    section_id: number;
    roll_no: number;
    admission_no: string;
    full_name: string;
  }>;
  marks: MarkRow[];
}) {
  const [tab, setTab] = useState<"setup" | "marks" | "results">(
    canManageExams ? "setup" : "marks"
  );
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "error" | "success"; text: string } | null>(null);

  // Create exam form
  const [examName, setExamName] = useState("");
  const [termType, setTermType] = useState<
    "first_term" | "second_term" | "third_term" | "final" | "unit_test"
  >("first_term");
  const [startDate, setStartDate] = useState(todayAd);
  const [endDate, setEndDate] = useState(todayAd);

  // Shared selection for Routine / Marks / Results
  const [selectedExamId, setSelectedExamId] = useState<number>(exams[0]?.id ?? 0);
  const [selectedClassId, setSelectedClassId] = useState<number>(classes[0]?.id ?? 0);
  const classSections = useMemo(
    () => sections.filter((s) => s.class_id === selectedClassId),
    [sections, selectedClassId]
  );
  const [selectedSectionId, setSelectedSectionId] = useState<number>(classSections[0]?.id ?? 0);
  const effectiveSectionId =
    classSections.some((s) => s.id === selectedSectionId)
      ? selectedSectionId
      : classSections[0]?.id ?? 0;

  // Subjects available for the selected class (fallback to all subjects if unmapped)
  const classSubjectList = useMemo(() => {
    const mapped = classSubjects.filter((cs) => cs.class_id === selectedClassId);
    if (mapped.length === 0) {
      return subjects.map((s) => ({
        subject_id: s.id,
        code: s.code,
        name: s.name,
        full_marks: 100,
        pass_marks: 35,
        theory_marks: 75,
        practical_marks: 25,
      }));
    }
    return mapped.map((m) => {
      const sub = subjects.find((s) => s.id === m.subject_id);
      return {
        subject_id: m.subject_id,
        code: sub?.code ?? "",
        name: sub?.name ?? `Subject #${m.subject_id}`,
        full_marks: m.full_marks,
        pass_marks: m.pass_marks,
        theory_marks: m.theory_marks,
        practical_marks: m.practical_marks,
      };
    });
  }, [classSubjects, selectedClassId, subjects]);

  const [selectedSubjectId, setSelectedSubjectId] = useState<number>(
    classSubjectList[0]?.subject_id ?? 0
  );
  const effectiveSubject =
    classSubjectList.find((s) => s.subject_id === selectedSubjectId) ??
    classSubjectList[0] ??
    null;

  // Routine form
  const [rtDate, setRtDate] = useState(todayAd);
  const [rtStart, setRtStart] = useState("10:30");
  const [rtEnd, setRtEnd] = useState("13:30");
  const [rtFull, setRtFull] = useState(100);
  const [rtPass, setRtPass] = useState(35);

  // Students in selected class & section
  const classStudents = useMemo(
    () =>
      enrollments
        .filter((e) => e.class_id === selectedClassId && e.section_id === effectiveSectionId)
        .sort((a, b) => a.roll_no - b.roll_no),
    [enrollments, selectedClassId, effectiveSectionId]
  );

  // Marks entry local map
  const marksKey = `${selectedExamId}-${selectedClassId}-${effectiveSectionId}-${effectiveSubject?.subject_id ?? 0}-${marks.length}`;
  const [lastMarksKey, setLastMarksKey] = useState("");
  const [draftMarks, setDraftMarks] = useState<
    Record<
      number,
      { theory: string; practical: string; is_absent: boolean; remarks: string }
    >
  >({});

  if (marksKey !== lastMarksKey) {
    setLastMarksKey(marksKey);
    const next: typeof draftMarks = {};
    for (const st of classStudents) {
      const existing = marks.find(
        (m) =>
          m.exam_id === selectedExamId &&
          m.student_id === st.student_id &&
          m.subject_id === (effectiveSubject?.subject_id ?? 0)
      );
      next[st.student_id] = {
        theory: existing ? String(existing.theory_obtained) : "",
        practical: existing ? String(existing.practical_obtained) : "",
        is_absent: existing?.is_absent ?? false,
        remarks: existing?.remarks ?? "",
      };
    }
    setDraftMarks(next);
  }

  const theoryInputRefs = useRef<Array<HTMLInputElement | null>>([]);

  // Results ledger calculation (GPA + Nepal Grade + Class Rank)
  const resultSummary = useMemo(() => {
    const examMarksForClass = marks.filter(
      (m) =>
        m.exam_id === selectedExamId &&
        m.class_id === selectedClassId &&
        m.section_id === effectiveSectionId
    );

    const rows = classStudents.map((st) => {
      const stMarks = examMarksForClass.filter((m) => m.student_id === st.student_id);
      const bySub = new Map(stMarks.map((m) => [m.subject_id, m]));
      let totalObt = 0;
      let totalFull = 0;
      let gpaSum = 0;
      let gradedCount = 0;
      let hasNg = false;

      for (const cs of classSubjectList) {
        const m = bySub.get(cs.subject_id);
        if (m) {
          totalObt += m.marks_obtained;
          totalFull += m.full_marks;
          gpaSum += m.gpa;
          gradedCount++;
          if (m.grade === "NG") hasNg = true;
        }
      }

      const pct = totalFull > 0 ? Math.round((totalObt / totalFull) * 10000) / 100 : 0;
      const gpa = gradedCount > 0 ? Math.round((gpaSum / gradedCount) * 100) / 100 : 0;
      const overallGrade =
        gradedCount === 0 ? "—" : gpaToOverallGrade(gpa, hasNg);

      return {
        ...st,
        bySub,
        totalObt,
        totalFull,
        pct,
        gpa,
        overallGrade,
        hasNg: gradedCount === 0 ? true : hasNg,
        gradedCount,
        rank: null as number | null,
      };
    });

    // Assign rank only to passed students with at least 1 graded subject
    const ranked = rows
      .filter((r) => !r.hasNg && r.gradedCount > 0)
      .sort((a, b) => b.totalObt - a.totalObt);

    let prevTotal = -1;
    let currentRank = 0;
    ranked.forEach((r, idx) => {
      if (r.totalObt !== prevTotal) {
        currentRank = idx + 1;
        prevTotal = r.totalObt;
      }
      r.rank = currentRank;
    });

    return rows;
  }, [marks, selectedExamId, selectedClassId, effectiveSectionId, classStudents, classSubjectList]);

  const filteredRoutines = useMemo(
    () =>
      routines.filter(
        (r) => r.exam_id === selectedExamId && r.class_id === selectedClassId
      ),
    [routines, selectedExamId, selectedClassId]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 no-print">
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            Exams &amp; Results — Year {academicYearBs} BS
          </h1>
          <p className="text-xs text-slate-600">
            Term exam setup, routines, fast keyboard marks entry, Nepal NEB grading (A+ to NG), GPA, rank, and A4 Report &amp; Admit Cards.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-slate-200 text-xs font-semibold no-print">
        {canManageExams && (
          <button
            type="button"
            onClick={() => {
              setTab("setup");
              setFeedback(null);
            }}
            className={`px-3 py-2 border-b-2 cursor-pointer ${
              tab === "setup"
                ? "border-[#1B2A4A] text-[#1B2A4A]"
                : "border-transparent text-slate-500 hover:text-slate-900"
            }`}
          >
            Exam Setup &amp; Routine ({exams.length})
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            setTab("marks");
            setFeedback(null);
          }}
          className={`px-3 py-2 border-b-2 cursor-pointer ${
            tab === "marks"
              ? "border-[#1B2A4A] text-[#1B2A4A]"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          Marks Entry
        </button>
        <button
          type="button"
          onClick={() => {
            setTab("results");
            setFeedback(null);
          }}
          className={`px-3 py-2 border-b-2 cursor-pointer ${
            tab === "results"
              ? "border-[#1B2A4A] text-[#1B2A4A]"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          Results, Rank &amp; Cards
        </button>
      </div>

      {feedback && (
        <div
          className={`p-2.5 text-xs rounded border no-print ${
            feedback.type === "error"
              ? "bg-red-50 border-red-300 text-red-800"
              : "bg-emerald-50 border-emerald-300 text-emerald-800"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* TAB 1: EXAM SETUP & ROUTINE */}
      {tab === "setup" && canManageExams && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Create Exam */}
            <div className="erp-card p-4 h-fit">
              <h2 className="text-xs font-bold uppercase text-slate-900 mb-3">
                Create Term Exam
              </h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  startTransition(async () => {
                    const res = await createExamAction({
                      academic_year_id: academicYearId,
                      name: examName,
                      term_type: termType,
                      start_date_ad: startDate,
                      end_date_ad: endDate,
                    });
                    if (res.error) setFeedback({ type: "error", text: res.error });
                    else {
                      setFeedback({ type: "success", text: `Exam "${examName}" created.` });
                      setExamName("");
                    }
                  });
                }}
                className="space-y-2.5"
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Exam Name *
                  </label>
                  <input
                    required
                    value={examName}
                    onChange={(e) => setExamName(e.target.value)}
                    placeholder={`e.g. First Terminal Exam ${academicYearBs}`}
                    className="erp-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Term</label>
                  <select
                    value={termType}
                    onChange={(e) =>
                      setTermType(
                        e.target.value as
                          | "first_term"
                          | "second_term"
                          | "third_term"
                          | "final"
                          | "unit_test"
                      )
                    }
                    className="erp-select"
                  >
                    <option value="first_term">First Term</option>
                    <option value="second_term">Second Term</option>
                    <option value="third_term">Third Term</option>
                    <option value="final">Final Examination</option>
                    <option value="unit_test">Unit Test</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Start Date
                    </label>
                    <input
                      type="date"
                      required
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="erp-input"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      End Date
                    </label>
                    <input
                      type="date"
                      required
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="erp-input"
                    />
                  </div>
                </div>
                <button type="submit" disabled={isPending} className="erp-btn-primary w-full">
                  <Plus className="w-3.5 h-3.5" />
                  Create Exam
                </button>
              </form>
            </div>

            {/* Exams List */}
            <div className="lg:col-span-2 erp-card overflow-x-auto">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th>Exam Name</th>
                    <th>Dates (BS / AD)</th>
                    <th>Portal Visibility</th>
                    <th className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {exams.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="text-center text-slate-500 py-8">
                        No exams created yet.
                      </td>
                    </tr>
                  ) : (
                    exams.map((ex) => (
                      <tr key={ex.id}>
                        <td className="font-semibold text-slate-900">
                          {ex.name}
                          {ex.is_sample && (
                            <span className="ml-1.5 px-1.5 py-0.5 text-[0.6875rem] bg-amber-100 text-amber-800 border border-amber-300 rounded">
                              SAMPLE
                            </span>
                          )}
                        </td>
                        <td>
                          {formatDualDate(ex.start_date_ad)} to {formatDualDate(ex.end_date_ad)}
                        </td>
                        <td>
                          <button
                            type="button"
                            onClick={() =>
                              startTransition(async () => {
                                await toggleExamPublishedAction(ex.id, !ex.is_published);
                              })
                            }
                            className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs rounded border font-semibold cursor-pointer ${
                              ex.is_published
                                ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                                : "bg-slate-100 text-slate-700 border-slate-300"
                            }`}
                          >
                            {ex.is_published ? (
                              <>
                                <Eye className="w-3 h-3" /> Published
                              </>
                            ) : (
                              <>
                                <EyeOff className="w-3 h-3" /> Draft
                              </>
                            )}
                          </button>
                        </td>
                        <td className="text-right">
                          <button
                            type="button"
                            onClick={() => {
                              if (!confirm(`Delete exam "${ex.name}" and all its marks?`)) return;
                              startTransition(async () => {
                                await deleteExamAction(ex.id);
                              });
                            }}
                            className="text-red-700 hover:text-red-900 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Exam Routine Setup */}
          {exams.length > 0 && (
            <div className="erp-card p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                <h2 className="text-xs font-bold uppercase text-slate-900">
                  Exam Routine (Used for Admit Cards)
                </h2>
                <div className="flex gap-2">
                  <select
                    value={selectedExamId}
                    onChange={(e) => setSelectedExamId(Number(e.target.value))}
                    className="erp-select w-56"
                  >
                    {exams.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={selectedClassId}
                    onChange={(e) => setSelectedClassId(Number(e.target.value))}
                    className="erp-select w-40"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!effectiveSubject) return;
                  startTransition(async () => {
                    const res = await saveExamRoutineAction({
                      exam_id: selectedExamId,
                      class_id: selectedClassId,
                      subject_id: effectiveSubject.subject_id,
                      exam_date_ad: rtDate,
                      start_time: rtStart,
                      end_time: rtEnd,
                      full_marks: rtFull,
                      pass_marks: rtPass,
                    });
                    if (res.error) setFeedback({ type: "error", text: res.error });
                    else setFeedback({ type: "success", text: "Exam routine entry saved." });
                  });
                }}
                className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end"
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Subject
                  </label>
                  <select
                    value={effectiveSubject?.subject_id ?? 0}
                    onChange={(e) => setSelectedSubjectId(Number(e.target.value))}
                    className="erp-select"
                  >
                    {classSubjectList.map((s) => (
                      <option key={s.subject_id} value={s.subject_id}>
                        {s.code} — {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Exam Date
                  </label>
                  <input
                    type="date"
                    required
                    value={rtDate}
                    onChange={(e) => setRtDate(e.target.value)}
                    className="erp-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Start
                  </label>
                  <input
                    value={rtStart}
                    onChange={(e) => setRtStart(e.target.value)}
                    className="erp-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">End</label>
                  <input
                    value={rtEnd}
                    onChange={(e) => setRtEnd(e.target.value)}
                    className="erp-input"
                  />
                </div>
                <div className="grid grid-cols-2 gap-1">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      FM
                    </label>
                    <input
                      type="number"
                      value={rtFull}
                      onChange={(e) => setRtFull(Number(e.target.value))}
                      className="erp-input"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      PM
                    </label>
                    <input
                      type="number"
                      value={rtPass}
                      onChange={(e) => setRtPass(Number(e.target.value))}
                      className="erp-input"
                    />
                  </div>
                </div>
                <button type="submit" disabled={isPending} className="erp-btn-accent">
                  <Plus className="w-3.5 h-3.5" />
                  Save Slot
                </button>
              </form>

              <table className="erp-table">
                <thead>
                  <tr>
                    <th>Date (BS / AD)</th>
                    <th>Time</th>
                    <th>Subject</th>
                    <th>FM / PM</th>
                    <th className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRoutines.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center text-slate-500 py-5">
                        No exam routine rows for this class yet.
                      </td>
                    </tr>
                  ) : (
                    filteredRoutines.map((r) => (
                      <tr key={r.id}>
                        <td>{formatDualDate(r.exam_date_ad)}</td>
                        <td>
                          {r.start_time} – {r.end_time}
                        </td>
                        <td className="font-semibold">
                          {r.subject_code} — {r.subject_name}
                        </td>
                        <td>
                          {r.full_marks} / {r.pass_marks}
                        </td>
                        <td className="text-right">
                          <button
                            type="button"
                            onClick={() =>
                              startTransition(async () => {
                                await deleteExamRoutineAction(r.id);
                              })
                            }
                            className="text-red-700 hover:text-red-900 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: FAST KEYBOARD MARKS ENTRY */}
      {tab === "marks" && (
        <div className="space-y-3">
          <div className="erp-card p-3 grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Exam</label>
              <select
                value={selectedExamId}
                onChange={(e) => setSelectedExamId(Number(e.target.value))}
                className="erp-select"
              >
                {exams.length === 0 && <option value={0}>Create an exam first</option>}
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Class</label>
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(Number(e.target.value))}
                className="erp-select"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Section</label>
              <select
                value={effectiveSectionId}
                onChange={(e) => setSelectedSectionId(Number(e.target.value))}
                className="erp-select"
              >
                {classSections.map((s) => (
                  <option key={s.id} value={s.id}>
                    Section {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Subject</label>
              <select
                value={effectiveSubject?.subject_id ?? 0}
                onChange={(e) => setSelectedSubjectId(Number(e.target.value))}
                className="erp-select"
              >
                {classSubjectList.map((s) => (
                  <option key={s.subject_id} value={s.subject_id}>
                    {s.code} — {s.name} (FM {s.full_marks})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {effectiveSubject && selectedExamId > 0 && (
            <div className="erp-card">
              <div className="p-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <strong>{effectiveSubject.name}</strong> &middot; Full Marks:{" "}
                  <strong>{effectiveSubject.full_marks}</strong> (TH {effectiveSubject.theory_marks} /
                  PR {effectiveSubject.practical_marks}) &middot; Pass:{" "}
                  <strong>{effectiveSubject.pass_marks}</strong>
                  <span className="text-slate-500 ml-2">
                    Tip: Press Enter or ArrowDown to jump to next student
                  </span>
                </div>
                <button
                  type="button"
                  disabled={isPending || classStudents.length === 0}
                  onClick={() => {
                    setFeedback(null);
                    const entries = classStudents
                      .filter((st) => {
                        const d = draftMarks[st.student_id];
                        return d && (d.is_absent || d.theory !== "" || d.practical !== "");
                      })
                      .map((st) => {
                        const d = draftMarks[st.student_id];
                        return {
                          student_id: st.student_id,
                          theory_obtained: Number(d.theory || 0),
                          practical_obtained: Number(d.practical || 0),
                          is_absent: d.is_absent,
                          remarks: d.remarks,
                        };
                      });

                    startTransition(async () => {
                      const res = await saveExamMarksBatchAction({
                        exam_id: selectedExamId,
                        class_id: selectedClassId,
                        section_id: effectiveSectionId,
                        subject_id: effectiveSubject.subject_id,
                        full_marks: effectiveSubject.full_marks,
                        pass_marks: effectiveSubject.pass_marks,
                        entries,
                      });
                      if (res.error) setFeedback({ type: "error", text: res.error });
                      else {
                        setFeedback({
                          type: "success",
                          text: `Saved marks for ${res.count} student(s) with automatic Nepal NEB grades.`,
                        });
                      }
                    });
                  }}
                  className="erp-btn-primary"
                >
                  <Save className="w-3.5 h-3.5" />
                  {isPending ? "Saving..." : "Save Marks"}
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="erp-table">
                  <thead>
                    <tr>
                      <th className="w-12">Roll</th>
                      <th>Student Name</th>
                      <th className="w-24">Theory ({effectiveSubject.theory_marks})</th>
                      <th className="w-24">Practical ({effectiveSubject.practical_marks})</th>
                      <th className="w-16">Total</th>
                      <th className="w-20">Grade / GPA</th>
                      <th className="w-16">Absent</th>
                      <th>Remarks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {classStudents.map((st, idx) => {
                      const d = draftMarks[st.student_id] ?? {
                        theory: "",
                        practical: "",
                        is_absent: false,
                        remarks: "",
                      };
                      const total = d.is_absent
                        ? 0
                        : (Number(d.theory) || 0) + (Number(d.practical) || 0);
                      const hasInput = d.is_absent || d.theory !== "" || d.practical !== "";
                      const gradeInfo = hasInput
                        ? calculateNepalGrade(
                            total,
                            effectiveSubject.full_marks,
                            effectiveSubject.pass_marks,
                            d.is_absent
                          )
                        : null;

                      return (
                        <tr key={st.student_id}>
                          <td className="font-bold">{st.roll_no}</td>
                          <td className="font-semibold text-slate-900">{st.full_name}</td>
                          <td>
                            <input
                              ref={(el) => {
                                theoryInputRefs.current[idx] = el;
                              }}
                              type="number"
                              min={0}
                              max={effectiveSubject.full_marks}
                              step="0.5"
                              disabled={d.is_absent}
                              value={d.theory}
                              onChange={(e) =>
                                setDraftMarks((prev) => ({
                                  ...prev,
                                  [st.student_id]: { ...d, theory: e.target.value },
                                }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === "ArrowDown") {
                                  e.preventDefault();
                                  theoryInputRefs.current[idx + 1]?.focus();
                                } else if (e.key === "ArrowUp") {
                                  e.preventDefault();
                                  theoryInputRefs.current[idx - 1]?.focus();
                                }
                              }}
                              className="erp-input py-1"
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              min={0}
                              max={effectiveSubject.full_marks}
                              step="0.5"
                              disabled={d.is_absent}
                              value={d.practical}
                              onChange={(e) =>
                                setDraftMarks((prev) => ({
                                  ...prev,
                                  [st.student_id]: { ...d, practical: e.target.value },
                                }))
                              }
                              className="erp-input py-1"
                            />
                          </td>
                          <td className="font-bold">{hasInput ? total : "—"}</td>
                          <td>
                            {gradeInfo ? (
                              <span
                                className={`px-1.5 py-0.5 text-xs font-bold rounded border ${
                                  gradeInfo.grade === "NG"
                                    ? "bg-red-50 text-red-800 border-red-300"
                                    : "bg-emerald-50 text-emerald-800 border-emerald-300"
                                }`}
                              >
                                {gradeInfo.grade} ({gradeInfo.gpa.toFixed(1)})
                              </span>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td className="text-center">
                            <input
                              type="checkbox"
                              checked={d.is_absent}
                              onChange={(e) =>
                                setDraftMarks((prev) => ({
                                  ...prev,
                                  [st.student_id]: { ...d, is_absent: e.target.checked },
                                }))
                              }
                            />
                          </td>
                          <td>
                            <input
                              value={d.remarks}
                              onChange={(e) =>
                                setDraftMarks((prev) => ({
                                  ...prev,
                                  [st.student_id]: { ...d, remarks: e.target.value },
                                }))
                              }
                              placeholder="Optional"
                              className="erp-input py-1 text-xs"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: RESULTS, RANK & PRINTABLE CARDS */}
      {tab === "results" && (
        <div className="space-y-3">
          <div className="erp-card p-3 flex flex-wrap items-end justify-between gap-2 no-print">
            <div className="flex flex-wrap gap-2">
              <select
                value={selectedExamId}
                onChange={(e) => setSelectedExamId(Number(e.target.value))}
                className="erp-select w-56"
              >
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name}
                  </option>
                ))}
              </select>
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(Number(e.target.value))}
                className="erp-select w-40"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                value={effectiveSectionId}
                onChange={(e) => setSelectedSectionId(Number(e.target.value))}
                className="erp-select w-32"
              >
                {classSections.map((s) => (
                  <option key={s.id} value={s.id}>
                    Section {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap gap-2">
              {selectedExamId > 0 && (
                <Link
                  href={`/exams/admit-cards/${selectedExamId}?classId=${selectedClassId}&sectionId=${effectiveSectionId}`}
                  className="erp-btn-secondary"
                >
                  <IdCard className="w-3.5 h-3.5" />
                  Print All Admit Cards
                </Link>
              )}
              <button type="button" onClick={() => window.print()} className="erp-btn-secondary">
                <Printer className="w-3.5 h-3.5" />
                Print Mark Ledger
              </button>
            </div>
          </div>

          <div className="erp-card overflow-x-auto">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Roll</th>
                  <th>Student Name</th>
                  {classSubjectList.map((cs) => (
                    <th key={cs.subject_id}>{cs.code}</th>
                  ))}
                  <th>Total</th>
                  <th>%</th>
                  <th>GPA</th>
                  <th>Grade</th>
                  <th>Rank</th>
                  <th className="text-right no-print">Print Cards</th>
                </tr>
              </thead>
              <tbody>
                {resultSummary.length === 0 ? (
                  <tr>
                    <td colSpan={classSubjectList.length + 8} className="text-center text-slate-500 py-8">
                      No students in this class/section.
                    </td>
                  </tr>
                ) : (
                  resultSummary.map((r) => (
                    <tr key={r.student_id}>
                      <td className="font-bold">{r.roll_no}</td>
                      <td className="font-semibold text-slate-900 whitespace-nowrap">
                        {r.full_name}
                      </td>
                      {classSubjectList.map((cs) => {
                        const m = r.bySub.get(cs.subject_id);
                        return (
                          <td key={cs.subject_id} className="text-xs whitespace-nowrap">
                            {m ? (
                              <span className={m.grade === "NG" ? "text-red-700 font-bold" : ""}>
                                {m.is_absent ? "AB" : m.marks_obtained} ({m.grade})
                              </span>
                            ) : (
                              "—"
                            )}
                          </td>
                        );
                      })}
                      <td className="font-semibold">
                        {r.totalFull > 0 ? `${r.totalObt}/${r.totalFull}` : "—"}
                      </td>
                      <td>{r.totalFull > 0 ? `${r.pct}%` : "—"}</td>
                      <td className="font-bold">{r.gradedCount > 0 ? r.gpa.toFixed(2) : "—"}</td>
                      <td>
                        <span
                          className={`px-1.5 py-0.5 text-xs font-bold rounded border ${
                            r.overallGrade === "NG"
                              ? "bg-red-50 text-red-800 border-red-300"
                              : r.overallGrade === "—"
                                ? "bg-slate-50 text-slate-500 border-slate-200"
                                : "bg-emerald-50 text-emerald-800 border-emerald-300"
                          }`}
                        >
                          {r.overallGrade}
                        </span>
                      </td>
                      <td className="font-bold text-[#1B2A4A]">{formatOrdinal(r.rank)}</td>
                      <td className="text-right whitespace-nowrap space-x-2 no-print">
                        {selectedExamId > 0 && (
                          <>
                            <Link
                              href={`/exams/report-card/${selectedExamId}/${r.student_id}`}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B2A4A] hover:underline"
                            >
                              <FileSpreadsheet className="w-3.5 h-3.5" />
                              Report Card
                            </Link>
                            <Link
                              href={`/exams/admit-card/${selectedExamId}/${r.student_id}`}
                              className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-slate-900"
                            >
                              <IdCard className="w-3.5 h-3.5" />
                              Admit Card
                            </Link>
                          </>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
