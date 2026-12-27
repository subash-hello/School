"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Copy,
  Download,
  MessageSquare,
  Printer,
  Save,
  X,
} from "lucide-react";
import type { SchoolSettings } from "@/lib/auth";
import { formatDualDate } from "@/lib/bs-date";
import { saveAttendanceBatchAction } from "./actions";

interface StudentRow {
  student_id: number;
  roll_no: number;
  admission_no: string;
  full_name: string;
  guardian_name: string;
  guardian_phone: string;
}

interface DailyRec {
  student_id: number;
  status: "present" | "absent" | "late";
  remarks: string | null;
}

interface MonthlyRec {
  student_id: number;
  date_ad: string;
  status: "present" | "absent" | "late";
}

export function AttendanceClient({
  schoolSettings,
  academicYearId,
  academicYearBs,
  classes,
  sections,
  selectedClassId,
  selectedSectionId,
  selectedDate,
  selectedMonth,
  students,
  dailyRecords,
  monthlyRecords,
}: {
  schoolSettings: SchoolSettings;
  academicYearId: number;
  academicYearBs: string;
  classes: Array<{ id: number; name: string }>;
  sections: Array<{ id: number; class_id: number; name: string }>;
  selectedClassId: number;
  selectedSectionId: number;
  selectedDate: string;
  selectedMonth: string;
  students: StudentRow[];
  dailyRecords: DailyRec[];
  monthlyRecords: MonthlyRec[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"daily" | "monthly">("daily");
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "error" | "success"; text: string } | null>(null);
  const [absentModalOpen, setAbsentModalOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const initialMap = useMemo(() => {
    const map: Record<number, { status: "" | "present" | "absent" | "late"; remarks: string }> = {};
    const recMap = new Map(dailyRecords.map((r) => [r.student_id, r]));
    for (const s of students) {
      const existing = recMap.get(s.student_id);
      map[s.student_id] = {
        status: existing?.status ?? "",
        remarks: existing?.remarks ?? "",
      };
    }
    return map;
  }, [students, dailyRecords]);

  const [marks, setMarks] = useState(initialMap);

  // Sync state when server props change (date/class switch)
  const propKey = `${selectedClassId}-${selectedSectionId}-${selectedDate}-${dailyRecords.length}`;
  const [lastKey, setLastKey] = useState(propKey);
  if (propKey !== lastKey) {
    setLastKey(propKey);
    setMarks(initialMap);
  }

  const classSections = sections.filter((s) => s.class_id === selectedClassId);
  const currentClass = classes.find((c) => c.id === selectedClassId);
  const currentSection = sections.find((s) => s.id === selectedSectionId);

  function navigateFilter(next: {
    classId?: number;
    sectionId?: number;
    date?: string;
    month?: string;
  }) {
    const c = next.classId ?? selectedClassId;
    const availSec = sections.filter((s) => s.class_id === c);
    const sec =
      next.sectionId ??
      (availSec.some((s) => s.id === selectedSectionId) ? selectedSectionId : availSec[0]?.id ?? 0);
    const d = next.date ?? selectedDate;
    const m = next.month ?? selectedMonth;
    router.push(`/attendance?classId=${c}&sectionId=${sec}&date=${d}&month=${m}`);
  }

  function markAll(status: "present" | "absent") {
    const next: typeof marks = {};
    for (const s of students) {
      next[s.student_id] = {
        status,
        remarks: marks[s.student_id]?.remarks ?? "",
      };
    }
    setMarks(next);
  }

  function handleSave() {
    setFeedback(null);
    const markedEntries = students
      .map((s) => ({
        student_id: s.student_id,
        status: marks[s.student_id]?.status ?? "",
        remarks: marks[s.student_id]?.remarks ?? "",
      }))
      .filter((e): e is { student_id: number; status: "present" | "absent" | "late"; remarks: string } => e.status !== "");

    if (markedEntries.length === 0) {
      setFeedback({
        type: "error",
        text: "Please mark attendance (P / A / L) for students before saving, or click 'Mark All Present'.",
      });
      return;
    }

    const unmarkedCount = students.length - markedEntries.length;
    if (
      unmarkedCount > 0 &&
      !confirm(
        `${unmarkedCount} student(s) are still unmarked and will not be saved. Save ${markedEntries.length} marked student(s)?`
      )
    ) {
      return;
    }

    startTransition(async () => {
      const res = await saveAttendanceBatchAction({
        academic_year_id: academicYearId,
        class_id: selectedClassId,
        section_id: selectedSectionId,
        date_ad: selectedDate,
        entries: markedEntries,
      });
      if (res.error) setFeedback({ type: "error", text: res.error });
      else {
        setFeedback({
          type: "success",
          text: `Saved attendance: ${res.presentCount} Present, ${res.absentCount} Absent, ${res.lateCount} Late.`,
        });
      }
    });
  }

  const summary = useMemo(() => {
    let p = 0;
    let a = 0;
    let l = 0;
    let u = 0;
    for (const s of students) {
      const st = marks[s.student_id]?.status ?? "";
      if (st === "present") p++;
      else if (st === "absent") a++;
      else if (st === "late") l++;
      else u++;
    }
    return { p, a, l, u, total: students.length };
  }, [students, marks]);

  const absentStudents = useMemo(
    () => students.filter((s) => (marks[s.student_id]?.status ?? "") === "absent"),
    [students, marks]
  );

  const absentTextList = useMemo(() => {
    const dateLabel = formatDualDate(selectedDate);
    const header = `Absent List — ${schoolSettings.school_name}\nClass: ${currentClass?.name ?? ""} (${currentSection?.name ?? ""}) | Date: ${dateLabel}\n\n`;
    const body = absentStudents
      .map(
        (s, i) =>
          `${i + 1}. Roll ${s.roll_no} - ${s.full_name} | Guardian: ${s.guardian_name} | Phone: ${s.guardian_phone}`
      )
      .join("\n");
    return header + (body || "No absent students.");
  }, [absentStudents, selectedDate, schoolSettings.school_name, currentClass, currentSection]);

  function downloadAbsentCsv() {
    const rows = [
      ["Date_AD", "Class", "Section", "Roll", "Student_Name", "Guardian_Name", "Phone", "Message"],
      ...absentStudents.map((s) => [
        selectedDate,
        currentClass?.name ?? "",
        currentSection?.name ?? "",
        String(s.roll_no),
        s.full_name,
        s.guardian_name,
        s.guardian_phone,
        `Namaste ${s.guardian_name}, your child ${s.full_name} (${currentClass?.name ?? ""}-${currentSection?.name ?? ""}) was absent today (${formatDualDate(selectedDate)}). - ${schoolSettings.school_short_name}`,
      ]),
    ];
    const csv = rows
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `absent-list-${selectedDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // Monthly summary per student
  const monthlyStats = useMemo(() => {
    const byStudent = new Map<number, { p: number; a: number; l: number }>();
    const uniqueDates = new Set<string>();
    for (const r of monthlyRecords) {
      uniqueDates.add(r.date_ad);
      const cur = byStudent.get(r.student_id) ?? { p: 0, a: 0, l: 0 };
      if (r.status === "present") cur.p++;
      else if (r.status === "absent") cur.a++;
      else cur.l++;
      byStudent.set(r.student_id, cur);
    }
    return {
      totalMarkedDays: uniqueDates.size,
      rows: students.map((s) => {
        const st = byStudent.get(s.student_id) ?? { p: 0, a: 0, l: 0 };
        const total = st.p + st.a + st.l;
        const pct = total > 0 ? Math.round(((st.p + st.l) / total) * 1000) / 10 : 0;
        return { ...s, ...st, total, pct };
      }),
    };
  }, [students, monthlyRecords]);

  function downloadMonthlyCsv() {
    const rows = [
      ["Roll", "Admission_No", "Student_Name", "Present", "Absent", "Late", "Total_Days", "Attendance_%"],
      ...monthlyStats.rows.map((r) => [
        String(r.roll_no),
        r.admission_no,
        r.full_name,
        String(r.p),
        String(r.a),
        String(r.l),
        String(r.total),
        `${r.pct}%`,
      ]),
    ];
    const csv = rows
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `attendance-${currentClass?.name ?? "class"}-${selectedMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      {/* Print Header */}
      <div className="hidden print-only border-b-2 border-black pb-2 mb-3 text-center">
        <div className="font-bold text-base uppercase">{schoolSettings.school_name}</div>
        <div className="text-xs">{schoolSettings.address} &middot; Ph: {schoolSettings.phone}</div>
        <div className="font-bold text-sm mt-1">
          {tab === "daily"
            ? `Daily Attendance Sheet — ${currentClass?.name ?? ""} (${currentSection?.name ?? ""}) — ${formatDualDate(selectedDate)}`
            : `Monthly Attendance Report (${selectedMonth}) — ${currentClass?.name ?? ""} (${currentSection?.name ?? ""}) — Year ${academicYearBs} BS`}
        </div>
      </div>

      {/* Screen Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 no-print">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Student Attendance</h1>
          <p className="text-xs text-slate-600">
            Mark daily class attendance (mobile-friendly), export absent SMS/WhatsApp list, and print A4 sheets.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => window.print()} className="erp-btn-secondary">
            <Printer className="w-3.5 h-3.5" />
            Print A4 Sheet
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-slate-200 text-xs font-semibold no-print">
        <button
          type="button"
          onClick={() => setTab("daily")}
          className={`px-3 py-2 border-b-2 cursor-pointer ${
            tab === "daily"
              ? "border-[#1B2A4A] text-[#1B2A4A]"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          Daily Attendance
        </button>
        <button
          type="button"
          onClick={() => setTab("monthly")}
          className={`px-3 py-2 border-b-2 cursor-pointer ${
            tab === "monthly"
              ? "border-[#1B2A4A] text-[#1B2A4A]"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          Monthly Report
        </button>
      </div>

      {/* Filter Bar */}
      <div className="erp-card p-3 grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end no-print">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Class</label>
          <select
            value={selectedClassId}
            onChange={(e) => navigateFilter({ classId: Number(e.target.value) })}
            className="erp-select"
          >
            {classes.length === 0 && <option value={0}>No assigned classes</option>}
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
            value={selectedSectionId}
            onChange={(e) => navigateFilter({ sectionId: Number(e.target.value) })}
            className="erp-select"
          >
            {classSections.map((s) => (
              <option key={s.id} value={s.id}>
                Section {s.name}
              </option>
            ))}
          </select>
        </div>
        {tab === "daily" ? (
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Date — {formatDualDate(selectedDate)}
            </label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => navigateFilter({ date: e.target.value })}
              className="erp-input"
            />
          </div>
        ) : (
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Report Month (AD)
            </label>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => navigateFilter({ month: e.target.value })}
              className="erp-input"
            />
          </div>
        )}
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

      {/* TAB 1: DAILY ATTENDANCE */}
      {tab === "daily" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 no-print">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="px-2 py-1 bg-white border border-slate-300 rounded font-semibold">
                Total: {summary.total}
              </span>
              <span className="px-2 py-1 bg-emerald-50 border border-emerald-300 text-emerald-800 rounded font-semibold">
                Present: {summary.p}
              </span>
              <span className="px-2 py-1 bg-red-50 border border-red-300 text-red-800 rounded font-semibold">
                Absent: {summary.a}
              </span>
              <span className="px-2 py-1 bg-amber-50 border border-amber-300 text-amber-800 rounded font-semibold">
                Late: {summary.l}
              </span>
              {summary.u > 0 && (
                <span className="px-2 py-1 bg-slate-100 border border-slate-300 text-slate-700 rounded font-semibold">
                  Unmarked: {summary.u}
                </span>
              )}
              {dailyRecords.length > 0 && (
                <span className="text-emerald-700 inline-flex items-center gap-1 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Already saved for this date
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => markAll("present")}
                className="erp-btn-secondary"
              >
                Mark All Present
              </button>
              <button
                type="button"
                onClick={() => setAbsentModalOpen(true)}
                className="erp-btn-secondary"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                Absent SMS/WhatsApp List ({summary.a})
              </button>
              <button
                type="button"
                disabled={isPending || students.length === 0}
                onClick={handleSave}
                className="erp-btn-primary"
              >
                <Save className="w-3.5 h-3.5" />
                {isPending ? "Saving..." : "Save Attendance"}
              </button>
            </div>
          </div>

          <div className="erp-card overflow-x-auto">
            <table className="erp-table">
              <thead>
                <tr>
                  <th className="w-14">Roll</th>
                  <th>Student Name</th>
                  <th className="hidden sm:table-cell">Guardian Phone</th>
                  <th className="w-48">Status</th>
                  <th className="no-print">Remarks</th>
                </tr>
              </thead>
              <tbody>
                {students.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center text-slate-500 py-8">
                      No active students found in this class/section.
                    </td>
                  </tr>
                ) : (
                  students.map((s) => {
                    const entry = marks[s.student_id] ?? { status: "", remarks: "" };
                    return (
                      <tr key={s.student_id}>
                        <td className="font-bold">{s.roll_no}</td>
                        <td>
                          <div className="font-semibold text-slate-900">{s.full_name}</div>
                          <div className="text-xs text-slate-500 sm:hidden">
                            {s.guardian_phone}
                          </div>
                        </td>
                        <td className="hidden sm:table-cell font-mono">
                          {s.guardian_phone}
                        </td>
                        <td>
                          <div className="inline-flex rounded border border-slate-300 overflow-hidden text-xs font-semibold no-print">
                            {(["present", "absent", "late"] as const).map((st) => {
                              const active = entry.status === st;
                              const activeClass =
                                st === "present"
                                  ? "bg-emerald-700 text-white"
                                  : st === "absent"
                                    ? "bg-red-700 text-white"
                                    : "bg-amber-600 text-white";
                              return (
                                <button
                                  key={st}
                                  type="button"
                                  onClick={() =>
                                    setMarks((prev) => ({
                                      ...prev,
                                      [s.student_id]: { ...entry, status: st },
                                    }))
                                  }
                                  className={`px-2.5 py-1.5 cursor-pointer ${
                                    active
                                      ? activeClass
                                      : "bg-white text-slate-700 hover:bg-slate-100"
                                  }`}
                                >
                                  {st === "present" ? "P" : st === "absent" ? "A" : "L"}
                                </button>
                              );
                            })}
                          </div>
                          <span className="hidden print-only capitalize font-semibold">
                            {entry.status}
                          </span>
                        </td>
                        <td className="no-print">
                          <input
                            value={entry.remarks}
                            onChange={(e) =>
                              setMarks((prev) => ({
                                ...prev,
                                [s.student_id]: { ...entry, remarks: e.target.value },
                              }))
                            }
                            placeholder="Optional note"
                            className="erp-input py-1 text-xs"
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: MONTHLY REPORT */}
      {tab === "monthly" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 no-print">
            <div className="text-xs text-slate-700">
              Total School Days Marked in <strong>{selectedMonth}</strong>:{" "}
              <strong>{monthlyStats.totalMarkedDays}</strong>
            </div>
            <button
              type="button"
              onClick={downloadMonthlyCsv}
              className="erp-btn-secondary"
            >
              <Download className="w-3.5 h-3.5" />
              Export Monthly CSV
            </button>
          </div>

          <div className="erp-card overflow-x-auto">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Roll</th>
                  <th>Adm. No</th>
                  <th>Student Name</th>
                  <th>Present</th>
                  <th>Absent</th>
                  <th>Late</th>
                  <th>Total Marked</th>
                  <th>Attendance %</th>
                </tr>
              </thead>
              <tbody>
                {monthlyStats.rows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center text-slate-500 py-8">
                      No students in this class/section.
                    </td>
                  </tr>
                ) : (
                  monthlyStats.rows.map((r) => (
                    <tr key={r.student_id}>
                      <td className="font-bold">{r.roll_no}</td>
                      <td className="font-mono">{r.admission_no}</td>
                      <td className="font-semibold text-slate-900">{r.full_name}</td>
                      <td className="text-emerald-700 font-semibold">{r.p}</td>
                      <td className="text-red-700 font-semibold">{r.a}</td>
                      <td className="text-amber-700 font-semibold">{r.l}</td>
                      <td>{r.total}</td>
                      <td className="font-bold">
                        {r.total > 0 ? (
                          <span className={r.pct < 75 ? "text-red-700" : "text-slate-900"}>
                            {r.pct}%
                          </span>
                        ) : (
                          "—"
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

      {/* Absent SMS/WhatsApp Export Modal */}
      {absentModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 no-print">
          <div className="bg-white border border-slate-300 rounded w-full max-w-lg p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <h2 className="text-sm font-bold text-slate-900">
                Absent Students SMS / WhatsApp List ({absentStudents.length})
              </h2>
              <button
                type="button"
                onClick={() => setAbsentModalOpen(false)}
                className="text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <textarea
              readOnly
              rows={8}
              value={absentTextList}
              className="erp-textarea font-mono text-xs bg-slate-50"
            />

            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(absentTextList);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
                className="erp-btn-secondary"
              >
                <Copy className="w-3.5 h-3.5" />
                {copied ? "Copied!" : "Copy Text for WhatsApp"}
              </button>
              <button
                type="button"
                onClick={downloadAbsentCsv}
                disabled={absentStudents.length === 0}
                className="erp-btn-primary"
              >
                <Download className="w-3.5 h-3.5" />
                Download SMS CSV
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
