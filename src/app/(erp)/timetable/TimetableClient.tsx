"use client";

import { useMemo, useState, useTransition } from "react";
import { Printer, Trash2, X } from "lucide-react";
import type { SchoolSettings } from "@/lib/auth";
import { deleteTimetableSlotAction, saveTimetableSlotAction } from "./actions";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"] as const;
const PERIODS = [
  { no: 1, defaultStart: "10:00", defaultEnd: "10:45" },
  { no: 2, defaultStart: "10:45", defaultEnd: "11:30" },
  { no: 3, defaultStart: "11:30", defaultEnd: "12:15" },
  { no: 4, defaultStart: "12:15", defaultEnd: "13:00" },
  { no: 5, defaultStart: "13:30", defaultEnd: "14:15" },
  { no: 6, defaultStart: "14:15", defaultEnd: "15:00" },
  { no: 7, defaultStart: "15:00", defaultEnd: "15:45" },
] as const;

interface SlotRow {
  id: number;
  class_id: number;
  section_id: number;
  day_of_week: string;
  period_no: number;
  start_time: string;
  end_time: string;
  subject_id: number | null;
  staff_id: number | null;
  room: string | null;
  class_name: string;
  section_name: string;
  subject_code: string;
  subject_name: string;
  teacher_name: string;
}

export function TimetableClient({
  schoolSettings,
  academicYearId,
  academicYearBs,
  classes,
  sections,
  subjects,
  teachers,
  slots,
  canEdit,
  defaultTeacherId,
}: {
  schoolSettings: SchoolSettings;
  academicYearId: number;
  academicYearBs: string;
  classes: Array<{ id: number; name: string }>;
  sections: Array<{ id: number; class_id: number; name: string }>;
  subjects: Array<{ id: number; code: string; name: string }>;
  teachers: Array<{ id: number; full_name: string; designation: string }>;
  slots: SlotRow[];
  canEdit: boolean;
  defaultTeacherId: number | null;
}) {
  const [mode, setMode] = useState<"class" | "teacher">(defaultTeacherId ? "teacher" : "class");
  const [classId, setClassId] = useState<number>(classes[0]?.id ?? 0);
  const classSections = useMemo(
    () => sections.filter((s) => s.class_id === classId),
    [sections, classId]
  );
  const [sectionId, setSectionId] = useState<number>(classSections[0]?.id ?? 0);
  const [teacherId, setTeacherId] = useState<number>(defaultTeacherId ?? teachers[0]?.id ?? 0);

  const [editing, setEditing] = useState<{
    day: (typeof DAYS)[number];
    periodNo: number;
    existing: SlotRow | null;
  } | null>(null);
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("10:45");
  const [subjectId, setSubjectId] = useState<number>(0);
  const [staffId, setStaffId] = useState<number>(0);
  const [room, setRoom] = useState("");
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const effectiveSectionId = sectionId || classSections[0]?.id || 0;
  const currentClass = classes.find((c) => c.id === classId);
  const currentSection = sections.find((s) => s.id === effectiveSectionId);
  const currentTeacher = teachers.find((t) => t.id === teacherId);

  const classGrid = useMemo(() => {
    const map = new Map<string, SlotRow>();
    for (const s of slots) {
      if (s.class_id === classId && s.section_id === effectiveSectionId) {
        map.set(`${s.day_of_week}:${s.period_no}`, s);
      }
    }
    return map;
  }, [slots, classId, effectiveSectionId]);

  const teacherGrid = useMemo(() => {
    const map = new Map<string, SlotRow>();
    for (const s of slots) {
      if (s.staff_id === teacherId) {
        map.set(`${s.day_of_week}:${s.period_no}`, s);
      }
    }
    return map;
  }, [slots, teacherId]);

  function openEditor(day: (typeof DAYS)[number], periodNo: number) {
    if (!canEdit) return;
    const existing = classGrid.get(`${day}:${periodNo}`) ?? null;
    const pDef = PERIODS.find((p) => p.no === periodNo);
    setStartTime(existing?.start_time ?? pDef?.defaultStart ?? "10:00");
    setEndTime(existing?.end_time ?? pDef?.defaultEnd ?? "10:45");
    setSubjectId(existing?.subject_id ?? subjects[0]?.id ?? 0);
    setStaffId(existing?.staff_id ?? 0);
    setRoom(existing?.room ?? "");
    setError(null);
    setEditing({ day, periodNo, existing });
  }

  function handleSaveSlot(e: React.FormEvent) {
    e.preventDefault();
    if (!editing || !academicYearId) return;
    setError(null);
    startTransition(async () => {
      const res = await saveTimetableSlotAction({
        academic_year_id: academicYearId,
        class_id: classId,
        section_id: effectiveSectionId,
        day_of_week: editing.day,
        period_no: editing.periodNo,
        start_time: startTime,
        end_time: endTime,
        subject_id: subjectId || null,
        staff_id: staffId || null,
        room,
      });
      if (res.error) setError(res.error);
      else setEditing(null);
    });
  }

  return (
    <div className="space-y-4">
      {/* A4 Print Header */}
      <div className="hidden print-only border-b-2 border-black pb-2 mb-3 text-center">
        <div className="font-bold text-base uppercase">{schoolSettings.school_name}</div>
        <div className="text-xs">{schoolSettings.address}</div>
        <div className="font-bold text-sm mt-1">
          {mode === "class"
            ? `Weekly Class Timetable (${academicYearBs} BS) — ${currentClass?.name ?? ""} (${currentSection?.name ?? ""})`
            : `Teacher Timetable (${academicYearBs} BS) — ${currentTeacher?.full_name ?? ""}`}
        </div>
      </div>

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 no-print">
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            Weekly Timetable ({academicYearBs} BS)
          </h1>
          <p className="text-xs text-slate-600">
            Nepal school week (Sunday – Friday).{" "}
            {canEdit ? "Click any period cell in Class View to assign subject & teacher." : "Read-only schedule."}
          </p>
        </div>
        <button type="button" onClick={() => window.print()} className="erp-btn-secondary">
          <Printer className="w-3.5 h-3.5" />
          Print A4 Timetable
        </button>
      </div>

      {/* Mode Switch + Selectors */}
      <div className="erp-card p-3 flex flex-wrap items-end justify-between gap-3 no-print">
        <div className="flex rounded border border-slate-300 overflow-hidden text-xs font-semibold">
          <button
            type="button"
            onClick={() => setMode("class")}
            className={`px-3 py-1.5 cursor-pointer ${
              mode === "class" ? "bg-[#1B2A4A] text-white" : "bg-white text-slate-700"
            }`}
          >
            Class-Wise View
          </button>
          <button
            type="button"
            onClick={() => setMode("teacher")}
            className={`px-3 py-1.5 cursor-pointer ${
              mode === "teacher" ? "bg-[#1B2A4A] text-white" : "bg-white text-slate-700"
            }`}
          >
            Teacher-Wise View
          </button>
        </div>

        {mode === "class" ? (
          <div className="flex flex-wrap gap-2">
            <select
              value={classId}
              onChange={(e) => {
                const cid = Number(e.target.value);
                setClassId(cid);
                setSectionId(sections.find((s) => s.class_id === cid)?.id ?? 0);
              }}
              className="erp-select w-44"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={effectiveSectionId}
              onChange={(e) => setSectionId(Number(e.target.value))}
              className="erp-select w-32"
            >
              {classSections.map((s) => (
                <option key={s.id} value={s.id}>
                  Section {s.name}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <select
            value={teacherId}
            onChange={(e) => setTeacherId(Number(e.target.value))}
            className="erp-select w-64"
          >
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.full_name}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Timetable Grid */}
      <div className="erp-card overflow-x-auto">
        <table className="erp-table">
          <thead>
            <tr>
              <th className="w-24">Day</th>
              {PERIODS.map((p) => (
                <th key={p.no} className="min-w-[125px]">
                  <div>Period {p.no}</div>
                  <div className="text-[0.6875rem] font-normal text-slate-500">
                    {p.defaultStart}–{p.defaultEnd}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {DAYS.map((day) => (
              <tr key={day}>
                <td className="font-bold text-slate-900 bg-slate-50">{day}</td>
                {PERIODS.map((p) => {
                  const slot =
                    mode === "class"
                      ? classGrid.get(`${day}:${p.no}`)
                      : teacherGrid.get(`${day}:${p.no}`);
                  return (
                    <td
                      key={p.no}
                      onClick={() => mode === "class" && openEditor(day, p.no)}
                      className={`align-top ${
                        mode === "class" && canEdit
                          ? "cursor-pointer hover:bg-slate-100"
                          : ""
                      }`}
                    >
                      {slot ? (
                        <div className="space-y-0.5">
                          <div className="font-bold text-slate-900 text-xs">
                            {slot.subject_name || "Activity"}
                          </div>
                          <div className="text-xs text-slate-600">
                            {mode === "class"
                              ? slot.teacher_name || "Unassigned"
                              : `${slot.class_name} (${slot.section_name})`}
                          </div>
                          <div className="text-[0.6875rem] text-slate-500">
                            {slot.start_time}–{slot.end_time}
                            {slot.room ? ` · Rm ${slot.room}` : ""}
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400 no-print">
                          {mode === "class" && canEdit ? "+ Set" : "—"}
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Slot Editor Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 no-print">
          <div className="bg-white border border-slate-300 rounded w-full max-w-sm p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <h2 className="text-sm font-bold text-slate-900">
                {editing.day} — Period {editing.periodNo}
              </h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {error && (
              <div className="p-2 text-xs bg-red-50 border border-red-300 text-red-800 rounded">
                {error}
              </div>
            )}

            <form onSubmit={handleSaveSlot} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
                <select
                  value={subjectId}
                  onChange={(e) => setSubjectId(Number(e.target.value))}
                  className="erp-select"
                >
                  <option value={0}>— Select Subject —</option>
                  {subjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.code} — {sub.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Teacher</label>
                <select
                  value={staffId}
                  onChange={(e) => setStaffId(Number(e.target.value))}
                  className="erp-select"
                >
                  <option value={0}>— Unassigned —</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.full_name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Start</label>
                  <input
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="erp-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">End</label>
                  <input
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="erp-input"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Room (optional)
                </label>
                <input
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  placeholder="e.g. 201"
                  className="erp-input"
                />
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                {editing.existing ? (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => {
                      startTransition(async () => {
                        await deleteTimetableSlotAction(editing.existing!.id);
                        setEditing(null);
                      });
                    }}
                    className="text-xs text-red-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Clear Slot
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditing(null)}
                    className="erp-btn-secondary"
                  >
                    Cancel
                  </button>
                  <button type="submit" disabled={isPending} className="erp-btn-primary">
                    {isPending ? "Saving..." : "Save Slot"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
