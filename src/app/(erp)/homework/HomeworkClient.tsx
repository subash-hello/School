"use client";

import { useMemo, useState, useTransition } from "react";
import { CheckCircle2, Paperclip, Plus, Trash2, Upload } from "lucide-react";
import { formatDualDate } from "@/lib/bs-date";
import {
  createHomeworkAction,
  deleteHomeworkAction,
  saveTeacherHomeworkRemarkAction,
} from "./actions";

interface HomeworkRow {
  id: number;
  class_id: number;
  section_id: number;
  subject_id: number;
  class_name: string;
  section_name: string;
  subject_label: string;
  teacher_name: string;
  title: string;
  description: string;
  assigned_date_ad: string;
  due_date_ad: string;
  attachment_url: string | null;
}

interface SubmissionRow {
  homework_id: number;
  student_id: number;
  status: string;
  confirmed_by_parent: boolean;
  teacher_remark: string | null;
}

export function HomeworkClient({
  academicYearId,
  todayAd,
  classes,
  sections,
  subjects,
  homeworkList,
  submissions,
  enrollments,
}: {
  academicYearId: number;
  todayAd: string;
  classes: Array<{ id: number; name: string }>;
  sections: Array<{ id: number; class_id: number; name: string }>;
  subjects: Array<{ id: number; code: string; name: string }>;
  homeworkList: HomeworkRow[];
  submissions: SubmissionRow[];
  enrollments: Array<{
    student_id: number;
    class_id: number;
    section_id: number;
    roll_no: number;
    full_name: string;
  }>;
}) {
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "error" | "success"; text: string } | null>(null);

  const [classId, setClassId] = useState<number>(classes[0]?.id ?? 0);
  const availSecs = useMemo(
    () => sections.filter((s) => s.class_id === classId),
    [sections, classId]
  );
  const [sectionId, setSectionId] = useState<number>(availSecs[0]?.id ?? 0);
  const [subjectId, setSubjectId] = useState<number>(subjects[0]?.id ?? 0);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState(todayAd);
  const [attachmentUrl, setAttachmentUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const [filterClassId, setFilterClassId] = useState<number>(0);
  const [expandedHwId, setExpandedHwId] = useState<number | null>(homeworkList[0]?.id ?? null);
  const [remarkDrafts, setRemarkDrafts] = useState<Record<string, string>>({});

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("bucket", "attachments");
      fd.append("folder", "homework");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) setFeedback({ type: "error", text: data.error ?? "Upload failed" });
      else setAttachmentUrl(data.url);
    } finally {
      setUploading(false);
    }
  }

  const visibleHomework = useMemo(
    () =>
      homeworkList.filter((h) => !filterClassId || h.class_id === filterClassId),
    [homeworkList, filterClassId]
  );

  return (
    <div className="space-y-4">
      <div className="border-b border-slate-200 pb-3">
        <h1 className="text-lg font-bold text-slate-900">Homework Management</h1>
        <p className="text-xs text-slate-600">
          Assign class/section/subject homework with worksheets, track student/parent completion, and add teacher remarks.
        </p>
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Create Homework Form */}
        <div className="erp-card p-4 h-fit">
          <h2 className="text-xs font-bold uppercase text-slate-900 mb-3">Assign Homework</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const effSec = sectionId || availSecs[0]?.id || 0;
              if (!classId || !effSec || !subjectId) return;
              startTransition(async () => {
                const res = await createHomeworkAction({
                  academic_year_id: academicYearId,
                  class_id: classId,
                  section_id: effSec,
                  subject_id: subjectId,
                  title,
                  description,
                  due_date_ad: dueDate,
                  attachment_url: attachmentUrl,
                });
                if (res.error) setFeedback({ type: "error", text: res.error });
                else {
                  setFeedback({ type: "success", text: "Homework assigned." });
                  setTitle("");
                  setDescription("");
                  setAttachmentUrl(null);
                }
              });
            }}
            className="space-y-2.5"
          >
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Class</label>
                <select
                  value={classId}
                  onChange={(e) => {
                    const cid = Number(e.target.value);
                    setClassId(cid);
                    setSectionId(sections.find((s) => s.class_id === cid)?.id ?? 0);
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
                <label className="block text-xs font-semibold text-slate-700 mb-1">Section</label>
                <select
                  value={sectionId || availSecs[0]?.id || ""}
                  onChange={(e) => setSectionId(Number(e.target.value))}
                  className="erp-select"
                >
                  {availSecs.map((s) => (
                    <option key={s.id} value={s.id}>
                      Section {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
                <select
                  value={subjectId}
                  onChange={(e) => setSubjectId(Number(e.target.value))}
                  className="erp-select"
                >
                  {subjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.code} — {sub.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Due Date *
                </label>
                <input
                  type="date"
                  required
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="erp-input"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Title *</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Chapter 4 Exercise 4.2"
                className="erp-input"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Instructions *
              </label>
              <textarea
                required
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Write homework questions or page numbers..."
                className="erp-textarea"
              />
            </div>

            <div>
              <label className="erp-btn-secondary cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                {uploading
                  ? "Uploading..."
                  : attachmentUrl
                    ? "Change Worksheet"
                    : "Attach Worksheet (PDF / Photo)"}
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={handleFileUpload}
                  disabled={uploading}
                  className="hidden"
                />
              </label>
              {attachmentUrl && (
                <div className="text-xs text-emerald-700 mt-1">Worksheet attached.</div>
              )}
            </div>

            <button type="submit" disabled={isPending} className="erp-btn-primary w-full">
              <Plus className="w-3.5 h-3.5" />
              Post Homework
            </button>
          </form>
        </div>

        {/* Homework List & Submission Tracker */}
        <div className="lg:col-span-2 space-y-3">
          <div className="erp-card p-3 flex items-center justify-between gap-2">
            <div className="text-xs font-bold text-slate-900">
              Homework History ({visibleHomework.length})
            </div>
            <select
              value={filterClassId}
              onChange={(e) => setFilterClassId(Number(e.target.value))}
              className="erp-select w-44"
            >
              <option value={0}>All Classes</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {visibleHomework.length === 0 ? (
            <div className="erp-card p-6 text-center text-xs text-slate-500">
              No homework posted yet.
            </div>
          ) : (
            visibleHomework.map((hw) => {
              const hwStudents = enrollments.filter(
                (e) => e.class_id === hw.class_id && e.section_id === hw.section_id
              );
              const hwSubs = submissions.filter((s) => s.homework_id === hw.id);
              const doneCount = hwSubs.filter((s) => s.status === "done").length;
              const isExpanded = expandedHwId === hw.id;

              return (
                <div key={hw.id} className="erp-card p-4 space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-1.5 py-0.5 text-[0.6875rem] font-bold bg-[#1B2A4A] text-white rounded">
                          {hw.class_name} ({hw.section_name})
                        </span>
                        <span className="px-1.5 py-0.5 text-[0.6875rem] font-semibold bg-slate-100 border border-slate-300 rounded">
                          {hw.subject_label}
                        </span>
                        <h3 className="text-sm font-bold text-slate-900">{hw.title}</h3>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        Due: <strong>{formatDualDate(hw.due_date_ad)}</strong> &middot; By{" "}
                        {hw.teacher_name} &middot; Completed:{" "}
                        <strong className="text-emerald-700">
                          {doneCount} / {hwStudents.length}
                        </strong>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setExpandedHwId(isExpanded ? null : hw.id)}
                        className="erp-btn-secondary py-1 px-2 text-xs"
                      >
                        {isExpanded ? "Hide Submissions" : "Track Submissions"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!confirm(`Delete homework "${hw.title}"?`)) return;
                          startTransition(async () => {
                            await deleteHomeworkAction(hw.id);
                          });
                        }}
                        className="text-red-700 hover:text-red-900 p-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-slate-700 whitespace-pre-wrap">{hw.description}</p>
                  {hw.attachment_url && (
                    <a
                      href={hw.attachment_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B2A4A] hover:underline"
                    >
                      <Paperclip className="w-3.5 h-3.5" />
                      Download Worksheet Attachment
                    </a>
                  )}

                  {isExpanded && (
                    <div className="border-t border-slate-200 pt-2.5 overflow-x-auto">
                      <table className="erp-table">
                        <thead>
                          <tr>
                            <th>Roll</th>
                            <th>Student</th>
                            <th>Status</th>
                            <th>Teacher Remark</th>
                            <th className="text-right">Save</th>
                          </tr>
                        </thead>
                        <tbody>
                          {hwStudents.map((st) => {
                            const sub = hwSubs.find((s) => s.student_id === st.student_id);
                            const key = `${hw.id}:${st.student_id}`;
                            const remarkVal =
                              remarkDrafts[key] ?? sub?.teacher_remark ?? "";
                            return (
                              <tr key={st.student_id}>
                                <td className="font-bold">{st.roll_no}</td>
                                <td className="font-medium">{st.full_name}</td>
                                <td>
                                  {sub?.status === "done" ? (
                                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      Done{sub.confirmed_by_parent ? " (Parent Verified)" : ""}
                                    </span>
                                  ) : (
                                    <span className="text-xs text-slate-500">Not Done</span>
                                  )}
                                </td>
                                <td>
                                  <input
                                    value={remarkVal}
                                    onChange={(e) =>
                                      setRemarkDrafts((prev) => ({
                                        ...prev,
                                        [key]: e.target.value,
                                      }))
                                    }
                                    placeholder="Good work / Needs neatness"
                                    className="erp-input py-1 text-xs"
                                  />
                                </td>
                                <td className="text-right">
                                  <button
                                    type="button"
                                    disabled={isPending}
                                    onClick={() =>
                                      startTransition(async () => {
                                        const res = await saveTeacherHomeworkRemarkAction({
                                          homework_id: hw.id,
                                          student_id: st.student_id,
                                          teacher_remark: remarkVal,
                                        });
                                        if (res.error)
                                          setFeedback({ type: "error", text: res.error });
                                        else
                                          setFeedback({
                                            type: "success",
                                            text: `Remark saved for ${st.full_name}.`,
                                          });
                                      })
                                    }
                                    className="erp-btn-secondary py-1 px-2 text-xs"
                                  >
                                    Save
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
