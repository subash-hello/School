"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  Archive,
  ArrowLeft,
  IdCard,
  KeyRound,
  Printer,
  RotateCcw,
  Save,
  User,
} from "lucide-react";
import type { AcademicYear, SchoolSettings } from "@/lib/auth";
import { formatDualDate } from "@/lib/bs-date";
import { PhotoUploader } from "@/components/PhotoUploader";
import {
  archiveStudentAction,
  createParentLoginForStudentAction,
  restoreStudentAction,
  updateStudentAction,
} from "../actions";

interface StudentRecord {
  id: number;
  admission_no: string;
  full_name: string;
  dob_ad: string | null;
  gender: "male" | "female" | "other";
  guardian_name: string;
  guardian_relation: string;
  guardian_phone: string;
  address: string | null;
  previous_school: string | null;
  photo_url: string | null;
  status: string;
  archived_at: string | null;
  is_sample: boolean;
}

interface EnrollmentRow {
  id: number;
  academic_year_id: number;
  year_bs: string;
  class_id: number;
  class_name: string;
  section_id: number;
  section_name: string;
  roll_no: number;
}

export function StudentProfileClient({
  initialTab,
  student,
  enrollments,
  linkedParents,
  classes,
  sections,
  activeAcademicYear,
  schoolSettings,
  canEdit,
  isSuperAdmin,
}: {
  initialTab: "profile" | "idcard";
  student: StudentRecord;
  enrollments: EnrollmentRow[];
  linkedParents: Array<{
    id: number;
    relationship: string;
    full_name: string;
    phone: string;
    is_active: boolean;
  }>;
  classes: Array<{ id: number; name: string }>;
  sections: Array<{ id: number; class_id: number; name: string }>;
  activeAcademicYear: AcademicYear | null;
  schoolSettings: SchoolSettings;
  canEdit: boolean;
  isSuperAdmin: boolean;
}) {
  const [tab, setTab] = useState<"profile" | "idcard">(initialTab);
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "error" | "success"; text: string } | null>(null);

  const currentEnroll =
    enrollments.find((e) => e.academic_year_id === activeAcademicYear?.id) ??
    enrollments[0] ??
    null;

  const [admissionNo, setAdmissionNo] = useState(student.admission_no);
  const [fullName, setFullName] = useState(student.full_name);
  const [dobAd, setDobAd] = useState(student.dob_ad ?? "");
  const [gender, setGender] = useState<"male" | "female" | "other">(student.gender);
  const [guardianName, setGuardianName] = useState(student.guardian_name);
  const [guardianRelation, setGuardianRelation] = useState(student.guardian_relation);
  const [guardianPhone, setGuardianPhone] = useState(student.guardian_phone);
  const [address, setAddress] = useState(student.address ?? "");
  const [previousSchool, setPreviousSchool] = useState(student.previous_school ?? "");
  const [photoUrl, setPhotoUrl] = useState<string | null>(student.photo_url);

  const [classId, setClassId] = useState<number>(currentEnroll?.class_id ?? classes[0]?.id ?? 0);
  const availableSections = useMemo(
    () => sections.filter((s) => s.class_id === classId),
    [sections, classId]
  );
  const [sectionId, setSectionId] = useState<number>(
    currentEnroll?.section_id ?? availableSections[0]?.id ?? 0
  );
  const [rollNo, setRollNo] = useState<number>(currentEnroll?.roll_no ?? 1);

  const [parentPwd, setParentPwd] = useState("");
  const [archiveReason, setArchiveReason] = useState<"transferred" | "left" | "graduated">(
    "transferred"
  );

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await updateStudentAction(student.id, {
        admission_no: admissionNo,
        full_name: fullName,
        dob_ad: dobAd || null,
        gender,
        guardian_name: guardianName,
        guardian_relation: guardianRelation,
        guardian_phone: guardianPhone,
        address,
        previous_school: previousSchool,
        photo_url: photoUrl,
        academic_year_id: activeAcademicYear?.id ?? null,
        class_id: classId || null,
        section_id: sectionId || availableSections[0]?.id || null,
        roll_no: rollNo || null,
      });
      if (res.error) setFeedback({ type: "error", text: res.error });
      else setFeedback({ type: "success", text: "Student profile updated." });
    });
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 no-print">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold text-slate-900">{student.full_name}</h1>
            <span className="font-mono text-xs px-2 py-0.5 bg-slate-100 border border-slate-300 rounded">
              {student.admission_no}
            </span>
            {student.archived_at && (
              <span className="text-xs font-semibold px-2 py-0.5 bg-red-50 text-red-800 border border-red-300 rounded uppercase">
                Archived ({student.status})
              </span>
            )}
          </div>
          <p className="text-xs text-slate-600 mt-0.5">
            {currentEnroll
              ? `${currentEnroll.class_name} (${currentEnroll.section_name}) · Roll No: ${currentEnroll.roll_no} · Year ${currentEnroll.year_bs} BS`
              : "No active enrollment"}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab(tab === "idcard" ? "profile" : "idcard")}
            className="erp-btn-secondary"
          >
            <IdCard className="w-3.5 h-3.5" />
            {tab === "idcard" ? "Back to Profile" : "Student ID Card"}
          </button>
          <Link href="/students" className="erp-btn-secondary">
            <ArrowLeft className="w-3.5 h-3.5" />
            All Students
          </Link>
        </div>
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

      {/* TAB: ID CARD PRINT VIEW */}
      {tab === "idcard" && (
        <div className="space-y-4">
          <div className="flex justify-end no-print">
            <button type="button" onClick={() => window.print()} className="erp-btn-primary">
              <Printer className="w-3.5 h-3.5" />
              Print A4 Student ID Card
            </button>
          </div>

          <div className="flex justify-center">
            <div className="w-[340px] bg-white border-2 border-slate-900 p-4 text-slate-900">
              {/* School Header */}
              <div className="flex items-center gap-2.5 border-b-2 border-slate-900 pb-2 mb-3">
                {schoolSettings.logo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={schoolSettings.logo_url}
                    alt={schoolSettings.school_name}
                    className="w-10 h-10 object-contain"
                  />
                ) : (
                  <div className="w-10 h-10 border border-slate-900 flex items-center justify-center font-bold text-xs">
                    {schoolSettings.school_short_name.slice(0, 4)}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="font-bold text-xs uppercase leading-tight">
                    {schoolSettings.school_name}
                  </div>
                  <div className="text-[0.6875rem] leading-tight">{schoolSettings.address}</div>
                  <div className="text-[0.6875rem]">Ph: {schoolSettings.phone}</div>
                </div>
              </div>

              <div className="text-center text-xs font-bold uppercase tracking-wider border border-slate-900 py-0.5 mb-3">
                Student Identity Card — {activeAcademicYear?.name_bs ?? "2083"} BS
              </div>

              <div className="flex gap-3">
                <div className="w-20 h-24 border border-slate-900 flex items-center justify-center overflow-hidden shrink-0">
                  {photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={photoUrl}
                      alt={student.full_name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User className="w-8 h-8 text-slate-400" />
                  )}
                </div>
                <div className="text-xs space-y-1 min-w-0">
                  <div className="font-bold text-xs uppercase">{student.full_name}</div>
                  <div>
                    <strong>Class:</strong> {currentEnroll?.class_name ?? "—"} (
                    {currentEnroll?.section_name ?? "—"})
                  </div>
                  <div>
                    <strong>Roll No:</strong> {currentEnroll?.roll_no ?? "—"} &middot;{" "}
                    <strong>Adm:</strong> {student.admission_no}
                  </div>
                  <div>
                    <strong>DOB:</strong> {student.dob_ad ? formatDualDate(student.dob_ad) : "—"}
                  </div>
                  <div>
                    <strong>Guardian:</strong> {student.guardian_name}
                  </div>
                  <div>
                    <strong>Contact:</strong> {student.guardian_phone}
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-400 flex items-end justify-between text-[0.6875rem]">
                <div className="max-w-[180px] truncate">{student.address ?? "Nepalgunj, Nepal"}</div>
                <div className="text-center">
                  <div className="border-t border-slate-900 px-3 pt-0.5 font-semibold">
                    Principal Signature
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: PROFILE & EDIT */}
      {tab === "profile" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 no-print">
          <form onSubmit={handleSave} className="lg:col-span-2 erp-card p-4 space-y-4">
            <h2 className="text-xs font-bold uppercase text-slate-900 border-b border-slate-200 pb-2">
              Student Information
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                {canEdit ? (
                  <PhotoUploader
                    value={photoUrl}
                    onChange={setPhotoUrl}
                    bucket="student-photos"
                    folder="students"
                    label="Student Photo"
                  />
                ) : (
                  <div className="w-20 h-20 border border-slate-300 rounded overflow-hidden flex items-center justify-center bg-slate-100">
                    {photoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={photoUrl} alt={fullName} className="w-full h-full object-cover" />
                    ) : (
                      <User className="w-8 h-8 text-slate-400" />
                    )}
                  </div>
                )}
              </div>

              <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Admission No
                  </label>
                  <input
                    required
                    disabled={!canEdit}
                    value={admissionNo}
                    onChange={(e) => setAdmissionNo(e.target.value)}
                    className="erp-input font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Full Name
                  </label>
                  <input
                    required
                    disabled={!canEdit}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="erp-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    DOB (AD) — {dobAd ? formatDualDate(dobAd) : "Not set"}
                  </label>
                  <input
                    type="date"
                    disabled={!canEdit}
                    value={dobAd}
                    onChange={(e) => setDobAd(e.target.value)}
                    className="erp-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Gender</label>
                  <select
                    disabled={!canEdit}
                    value={gender}
                    onChange={(e) => setGender(e.target.value as "male" | "female" | "other")}
                    className="erp-select"
                  >
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-slate-200 pt-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Class</label>
                <select
                  disabled={!canEdit}
                  value={classId}
                  onChange={(e) => {
                    const nextCid = Number(e.target.value);
                    setClassId(nextCid);
                    const firstSec = sections.find((s) => s.class_id === nextCid);
                    setSectionId(firstSec?.id ?? 0);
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
                  disabled={!canEdit}
                  value={sectionId || availableSections[0]?.id || ""}
                  onChange={(e) => setSectionId(Number(e.target.value))}
                  className="erp-select"
                >
                  {availableSections.map((s) => (
                    <option key={s.id} value={s.id}>
                      Section {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Roll No</label>
                <input
                  type="number"
                  min={1}
                  disabled={!canEdit}
                  value={rollNo}
                  onChange={(e) => setRollNo(Number(e.target.value))}
                  className="erp-input"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-slate-200 pt-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Guardian Name
                </label>
                <input
                  required
                  disabled={!canEdit}
                  value={guardianName}
                  onChange={(e) => setGuardianName(e.target.value)}
                  className="erp-input"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Relation</label>
                <input
                  disabled={!canEdit}
                  value={guardianRelation}
                  onChange={(e) => setGuardianRelation(e.target.value)}
                  className="erp-input"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Guardian Phone
                </label>
                <input
                  required
                  disabled={!canEdit}
                  value={guardianPhone}
                  onChange={(e) => setGuardianPhone(e.target.value)}
                  className="erp-input font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
                <input
                  disabled={!canEdit}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="erp-input"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Previous School
                </label>
                <input
                  disabled={!canEdit}
                  value={previousSchool}
                  onChange={(e) => setPreviousSchool(e.target.value)}
                  className="erp-input"
                />
              </div>
            </div>

            {canEdit && (
              <div className="pt-2 border-t border-slate-200 flex justify-end">
                <button type="submit" disabled={isPending} className="erp-btn-primary">
                  <Save className="w-3.5 h-3.5" />
                  Save Changes
                </button>
              </div>
            )}
          </form>

          {/* Side Column: Parent Portal, History, Archive */}
          <div className="space-y-4">
            {/* Linked Parent Portal Accounts */}
            <div className="erp-card p-4 space-y-3">
              <h2 className="text-xs font-bold uppercase text-slate-900">Parent Portal Access</h2>
              {linkedParents.length === 0 ? (
                <p className="text-xs text-slate-500">No parent login linked yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {linkedParents.map((p) => (
                    <div
                      key={p.id}
                      className="p-2 bg-slate-50 border border-slate-200 rounded text-xs"
                    >
                      <div className="font-semibold text-slate-900">{p.full_name}</div>
                      <div className="text-slate-600 font-mono">Login Phone: {p.phone}</div>
                    </div>
                  ))}
                </div>
              )}

              {canEdit && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    startTransition(async () => {
                      const res = await createParentLoginForStudentAction({
                        studentId: student.id,
                        guardianName,
                        guardianPhone,
                        guardianRelation,
                        password: parentPwd,
                      });
                      if (res.error) setFeedback({ type: "error", text: res.error });
                      else {
                        setFeedback({ type: "success", text: res.message ?? "Parent login linked." });
                        setParentPwd("");
                      }
                    });
                  }}
                  className="space-y-2 border-t border-slate-200 pt-2.5"
                >
                  <label className="block text-xs font-semibold text-slate-600">
                    Create / Link Login for {guardianPhone}
                  </label>
                  <input
                    type="text"
                    required
                    minLength={8}
                    value={parentPwd}
                    onChange={(e) => setParentPwd(e.target.value)}
                    placeholder="Initial password (min 8 chars)"
                    className="erp-input"
                  />
                  <button type="submit" disabled={isPending} className="erp-btn-accent w-full">
                    <KeyRound className="w-3.5 h-3.5" />
                    Enable Parent Login
                  </button>
                </form>
              )}
            </div>

            {/* Enrollment History */}
            <div className="erp-card p-4">
              <h2 className="text-xs font-bold uppercase text-slate-900 mb-2">
                Enrollment History
              </h2>
              <table className="erp-table">
                <thead>
                  <tr>
                    <th>Year (BS)</th>
                    <th>Class</th>
                    <th>Roll</th>
                  </tr>
                </thead>
                <tbody>
                  {enrollments.map((e) => (
                    <tr key={e.id}>
                      <td className="font-semibold">{e.year_bs}</td>
                      <td>
                        {e.class_name} ({e.section_name})
                      </td>
                      <td>{e.roll_no}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Transfer / Leave / Archive (Soft Delete) */}
            {canEdit && (
              <div className="erp-card p-4 space-y-2.5">
                <h2 className="text-xs font-bold uppercase text-slate-900">
                  Transfer / Leave / Archive
                </h2>
                <p className="text-xs text-slate-600">
                  Students are soft-archived so fee receipts and exam history are never lost.
                </p>

                {student.archived_at ? (
                  isSuperAdmin && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        if (!confirm(`Restore ${student.full_name} to active status?`)) return;
                        startTransition(async () => {
                          const res = await restoreStudentAction(student.id);
                          if (res.error) setFeedback({ type: "error", text: res.error });
                          else setFeedback({ type: "success", text: "Student restored to active." });
                        });
                      }}
                      className="erp-btn-secondary w-full"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Restore Active Student
                    </button>
                  )
                ) : (
                  <div className="space-y-2">
                    <select
                      value={archiveReason}
                      onChange={(e) =>
                        setArchiveReason(e.target.value as "transferred" | "left" | "graduated")
                      }
                      className="erp-select"
                    >
                      <option value="transferred">Transferred Out (TC Issued)</option>
                      <option value="left">Left School</option>
                      <option value="graduated">Graduated (Class 10 Passed)</option>
                    </select>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        if (
                          !confirm(
                            `Archive ${student.full_name} as "${archiveReason}"? Their history will remain preserved.`
                          )
                        )
                          return;
                        startTransition(async () => {
                          const res = await archiveStudentAction(student.id, archiveReason);
                          if (res.error) setFeedback({ type: "error", text: res.error });
                          else setFeedback({ type: "success", text: "Student archived safely." });
                        });
                      }}
                      className="erp-btn-danger w-full"
                    >
                      <Archive className="w-3.5 h-3.5" />
                      Archive Student
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
