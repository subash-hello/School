"use client";

import { useMemo, useState, useTransition } from "react";
import { ArrowRight, CheckSquare } from "lucide-react";
import type { AcademicYear } from "@/lib/auth";
import { promoteStudentsAction } from "../actions";

interface EnrollmentItem {
  student_id: number;
  academic_year_id: number;
  class_id: number;
  section_id: number;
  roll_no: number;
  admission_no: string;
  full_name: string;
}

export function PromoteStudentsClient({
  academicYears,
  activeYearId,
  classes,
  sections,
  enrollments,
}: {
  academicYears: AcademicYear[];
  activeYearId: number;
  classes: Array<{ id: number; name: string }>;
  sections: Array<{ id: number; class_id: number; name: string }>;
  enrollments: EnrollmentItem[];
}) {
  const [isPending, startTransition] = useTransition();
  const [fromYearId, setFromYearId] = useState<number>(activeYearId || academicYears[0]?.id || 0);
  const [fromClassId, setFromClassId] = useState<number>(classes[0]?.id ?? 0);
  const fromSections = useMemo(
    () => sections.filter((s) => s.class_id === fromClassId),
    [sections, fromClassId]
  );
  const [fromSectionId, setFromSectionId] = useState<number>(fromSections[0]?.id ?? 0);

  const [toYearId, setToYearId] = useState<number>(academicYears[0]?.id ?? activeYearId);
  const [toClassId, setToClassId] = useState<number>(classes[1]?.id ?? classes[0]?.id ?? 0);
  const toSections = useMemo(
    () => sections.filter((s) => s.class_id === toClassId),
    [sections, toClassId]
  );
  const [toSectionId, setToSectionId] = useState<number>(toSections[0]?.id ?? 0);
  const [markGraduated, setMarkGraduated] = useState(false);

  const sourceList = useMemo(() => {
    const effFromSec = fromSectionId || fromSections[0]?.id || 0;
    return enrollments.filter(
      (e) =>
        e.academic_year_id === fromYearId &&
        e.class_id === fromClassId &&
        (!effFromSec || e.section_id === effFromSec)
    );
  }, [enrollments, fromYearId, fromClassId, fromSectionId, fromSections]);

  const [selectedIds, setSelectedIds] = useState<Record<number, boolean>>({});
  const [newRolls, setNewRolls] = useState<Record<number, number>>({});
  const [feedback, setFeedback] = useState<{ type: "error" | "success"; text: string } | null>(null);

  function toggleAll(checked: boolean) {
    const next: Record<number, boolean> = {};
    sourceList.forEach((s) => {
      next[s.student_id] = checked;
    });
    setSelectedIds(next);
  }

  function handlePromote() {
    setFeedback(null);
    const chosen = sourceList.filter((s) => selectedIds[s.student_id]);
    if (chosen.length === 0) {
      setFeedback({ type: "error", text: "Select at least one student to promote." });
      return;
    }

    const effToSec = toSectionId || toSections[0]?.id || 0;
    if (!markGraduated && fromYearId === toYearId && fromClassId === toClassId && fromSectionId === effToSec) {
      setFeedback({
        type: "error",
        text: "Target academic year / class must differ from source (add the next BS academic year in Settings first).",
      });
      return;
    }

    if (
      !confirm(
        markGraduated
          ? `Mark ${chosen.length} student(s) as Graduated?`
          : `Promote ${chosen.length} student(s) to the selected target class & academic year?`
      )
    ) {
      return;
    }

    startTransition(async () => {
      const res = await promoteStudentsAction({
        target_academic_year_id: toYearId,
        target_class_id: markGraduated ? null : toClassId,
        target_section_id: markGraduated ? null : effToSec,
        mark_graduated: markGraduated,
        items: chosen.map((s, idx) => ({
          student_id: s.student_id,
          new_roll_no: newRolls[s.student_id] ?? idx + 1,
        })),
      });
      if (res.error) setFeedback({ type: "error", text: res.error });
      else {
        setFeedback({
          type: "success",
          text: `Processed ${res.processed} student(s).${
            res.errors && res.errors.length > 0 ? ` Errors: ${res.errors.join("; ")}` : ""
          }`,
        });
        setSelectedIds({});
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Source */}
        <div className="erp-card p-4 space-y-3">
          <h2 className="text-xs font-bold uppercase text-slate-900">1. Select Source Class</h2>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                From Year (BS)
              </label>
              <select
                value={fromYearId}
                onChange={(e) => setFromYearId(Number(e.target.value))}
                className="erp-select"
              >
                {academicYears.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.name_bs} BS
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Class</label>
              <select
                value={fromClassId}
                onChange={(e) => {
                  const cid = Number(e.target.value);
                  setFromClassId(cid);
                  setFromSectionId(sections.find((s) => s.class_id === cid)?.id ?? 0);
                }}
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
                value={fromSectionId || fromSections[0]?.id || ""}
                onChange={(e) => setFromSectionId(Number(e.target.value))}
                className="erp-select"
              >
                {fromSections.map((s) => (
                  <option key={s.id} value={s.id}>
                    Sec {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Target */}
        <div className="erp-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase text-slate-900">
              2. Target Class / Graduation
            </h2>
            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={markGraduated}
                onChange={(e) => setMarkGraduated(e.target.checked)}
              />
              Mark as Graduated (Class 10)
            </label>
          </div>
          {!markGraduated && (
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  To Year (BS)
                </label>
                <select
                  value={toYearId}
                  onChange={(e) => setToYearId(Number(e.target.value))}
                  className="erp-select"
                >
                  {academicYears.map((y) => (
                    <option key={y.id} value={y.id}>
                      {y.name_bs} BS
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Target Class
                </label>
                <select
                  value={toClassId}
                  onChange={(e) => {
                    const cid = Number(e.target.value);
                    setToClassId(cid);
                    setToSectionId(sections.find((s) => s.class_id === cid)?.id ?? 0);
                  }}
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
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Target Section
                </label>
                <select
                  value={toSectionId || toSections[0]?.id || ""}
                  onChange={(e) => setToSectionId(Number(e.target.value))}
                  className="erp-select"
                >
                  {toSections.map((s) => (
                    <option key={s.id} value={s.id}>
                      Sec {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`p-2.5 text-xs rounded border ${
            feedback.type === "error"
              ? "bg-red-50 border-red-300 text-red-800"
              : "bg-emerald-50 border-emerald-300 text-emerald-800"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Student Selection Table */}
      <div className="erp-card">
        <div className="p-3 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-3 text-xs">
            <button
              type="button"
              onClick={() => toggleAll(true)}
              className="erp-btn-secondary py-1 px-2 text-xs"
            >
              <CheckSquare className="w-3.5 h-3.5" />
              Select All ({sourceList.length})
            </button>
            <button
              type="button"
              onClick={() => toggleAll(false)}
              className="text-slate-600 hover:underline cursor-pointer"
            >
              Clear
            </button>
          </div>
          <button
            type="button"
            disabled={isPending || sourceList.length === 0}
            onClick={handlePromote}
            className="erp-btn-primary"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            {isPending
              ? "Processing..."
              : markGraduated
                ? "Graduate Selected"
                : "Promote Selected Students"}
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="erp-table">
            <thead>
              <tr>
                <th className="w-10">Pick</th>
                <th>Adm. No</th>
                <th>Current Roll</th>
                <th>Student Name</th>
                {!markGraduated && <th className="w-28">New Roll No</th>}
              </tr>
            </thead>
            <tbody>
              {sourceList.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center text-slate-500 py-8">
                    No active students enrolled in this source class/section.
                  </td>
                </tr>
              ) : (
                sourceList.map((s, idx) => (
                  <tr key={s.student_id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={Boolean(selectedIds[s.student_id])}
                        onChange={(e) =>
                          setSelectedIds((prev) => ({
                            ...prev,
                            [s.student_id]: e.target.checked,
                          }))
                        }
                      />
                    </td>
                    <td className="font-mono">{s.admission_no}</td>
                    <td>{s.roll_no}</td>
                    <td className="font-semibold text-slate-900">{s.full_name}</td>
                    {!markGraduated && (
                      <td>
                        <input
                          type="number"
                          min={1}
                          value={newRolls[s.student_id] ?? idx + 1}
                          onChange={(e) =>
                            setNewRolls((prev) => ({
                              ...prev,
                              [s.student_id]: Number(e.target.value),
                            }))
                          }
                          className="erp-input py-1"
                        />
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
