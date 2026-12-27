"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Plus, Save, Trash2, X } from "lucide-react";
import type { AcademicYear } from "@/lib/auth";
import { BS_MONTHS, formatDualDate, formatNpr } from "@/lib/bs-date";
import { PhotoUploader } from "@/components/PhotoUploader";
import {
  addStaffLeaveAction,
  addTeacherAssignmentAction,
  recordSalaryPaymentAction,
  removeTeacherAssignmentAction,
  updateLeaveStatusAction,
  updateStaffAction,
} from "../actions";

interface StaffData {
  id: number;
  employee_code: string;
  full_name: string;
  role_type: "teacher" | "admin" | "accountant" | "support";
  designation: string;
  primary_subject: string | null;
  phone: string;
  email: string | null;
  address: string | null;
  joining_date_ad: string | null;
  monthly_salary: number;
  photo_url: string | null;
  status: "active" | "on_leave" | "resigned";
}

export function StaffProfileClient({
  staff,
  assignments,
  salaries,
  leaves,
  classes,
  sections,
  subjects,
  activeAcademicYear,
  canManageStaff,
  canPaySalary,
}: {
  staff: StaffData;
  assignments: Array<{
    id: number;
    is_class_teacher: boolean;
    year_bs: string;
    class_name: string;
    section_name: string;
    subject_label: string;
  }>;
  salaries: Array<{
    id: number;
    year_bs: string;
    month_bs: string;
    basic_salary: number;
    allowances: number;
    deductions: number;
    net_paid: number;
    payment_date_ad: string;
    payment_mode: string;
    remarks: string | null;
  }>;
  leaves: Array<{
    id: number;
    leave_type: string;
    start_date_ad: string;
    end_date_ad: string;
    days: number;
    reason: string;
    status: string;
  }>;
  classes: Array<{ id: number; name: string }>;
  sections: Array<{ id: number; class_id: number; name: string }>;
  subjects: Array<{ id: number; code: string; name: string }>;
  activeAcademicYear: AcademicYear | null;
  canManageStaff: boolean;
  canPaySalary: boolean;
}) {
  const [tab, setTab] = useState<"profile" | "assignments" | "salary" | "leaves">("profile");
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "error" | "success"; text: string } | null>(null);

  // Profile fields
  const [empCode, setEmpCode] = useState(staff.employee_code);
  const [fullName, setFullName] = useState(staff.full_name);
  const [roleType, setRoleType] = useState(staff.role_type);
  const [designation, setDesignation] = useState(staff.designation);
  const [primarySubject, setPrimarySubject] = useState(staff.primary_subject ?? "");
  const [phone, setPhone] = useState(staff.phone);
  const [email, setEmail] = useState(staff.email ?? "");
  const [address, setAddress] = useState(staff.address ?? "");
  const [joiningDate, setJoiningDate] = useState(staff.joining_date_ad ?? "");
  const [monthlySalary, setMonthlySalary] = useState(staff.monthly_salary);
  const [photoUrl, setPhotoUrl] = useState<string | null>(staff.photo_url);
  const [status, setStatus] = useState(staff.status);

  // Assignment form
  const [aClassId, setAClassId] = useState<number>(classes[0]?.id ?? 0);
  const aSections = useMemo(
    () => sections.filter((s) => s.class_id === aClassId),
    [sections, aClassId]
  );
  const [aSectionId, setASectionId] = useState<number>(aSections[0]?.id ?? 0);
  const [aSubjectId, setASubjectId] = useState<number>(0);
  const [isClassTeacher, setIsClassTeacher] = useState(false);

  // Salary form
  const [monthBs, setMonthBs] = useState<string>(BS_MONTHS[0]);
  const [basicSalary, setBasicSalary] = useState(staff.monthly_salary);
  const [allowances, setAllowances] = useState(0);
  const [deductions, setDeductions] = useState(0);
  const [payDate, setPayDate] = useState(new Date().toISOString().slice(0, 10));
  const [payMode, setPayMode] = useState<"cash" | "bank" | "esewa" | "khalti" | "cheque">("bank");
  const [payRemarks, setPayRemarks] = useState("");

  // Leave form
  const [leaveType, setLeaveType] = useState<"sick" | "casual" | "earned" | "unpaid" | "other">("casual");
  const [leaveStart, setLeaveStart] = useState(new Date().toISOString().slice(0, 10));
  const [leaveEnd, setLeaveEnd] = useState(new Date().toISOString().slice(0, 10));
  const [leaveReason, setLeaveReason] = useState("");

  function notify(res: { error?: string; success?: boolean }, okMsg: string) {
    if (res.error) setFeedback({ type: "error", text: res.error });
    else setFeedback({ type: "success", text: okMsg });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            {staff.full_name}{" "}
            <span className="font-mono text-xs font-normal text-slate-500">
              ({staff.employee_code})
            </span>
          </h1>
          <p className="text-xs text-slate-600">
            {staff.designation} &middot; Base Salary: {formatNpr(staff.monthly_salary)}
          </p>
        </div>
        <Link href="/staff" className="erp-btn-secondary">
          <ArrowLeft className="w-3.5 h-3.5" />
          All Staff
        </Link>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-slate-200 text-xs font-semibold">
        {(
          [
            ["profile", "Profile"],
            ["assignments", `Class Assignments (${assignments.length})`],
            ["salary", `Salary Records (${salaries.length})`],
            ["leaves", `Leave Records (${leaves.length})`],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => {
              setTab(k);
              setFeedback(null);
            }}
            className={`px-3 py-2 border-b-2 cursor-pointer ${
              tab === k
                ? "border-[#1B2A4A] text-[#1B2A4A]"
                : "border-transparent text-slate-500 hover:text-slate-900"
            }`}
          >
            {label}
          </button>
        ))}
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

      {/* TAB 1: Profile */}
      {tab === "profile" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            startTransition(async () => {
              const res = await updateStaffAction(staff.id, {
                employee_code: empCode,
                full_name: fullName,
                role_type: roleType,
                designation,
                primary_subject: primarySubject,
                phone,
                email,
                address,
                joining_date_ad: joiningDate || null,
                monthly_salary: monthlySalary,
                photo_url: photoUrl,
                status,
              });
              notify(res, "Staff profile updated.");
            });
          }}
          className="erp-card p-5 max-w-3xl space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <PhotoUploader
              value={photoUrl}
              onChange={setPhotoUrl}
              bucket="student-photos"
              folder="staff"
              label="Staff Photo"
            />
            <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Employee Code
                </label>
                <input
                  required
                  disabled={!canManageStaff}
                  value={empCode}
                  onChange={(e) => setEmpCode(e.target.value)}
                  className="erp-input font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                <input
                  required
                  disabled={!canManageStaff}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="erp-input"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                <select
                  disabled={!canManageStaff}
                  value={roleType}
                  onChange={(e) =>
                    setRoleType(e.target.value as "teacher" | "admin" | "accountant" | "support")
                  }
                  className="erp-select"
                >
                  <option value="teacher">Teacher</option>
                  <option value="admin">Admin / Office</option>
                  <option value="accountant">Accountant</option>
                  <option value="support">Support</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Designation
                </label>
                <input
                  required
                  disabled={!canManageStaff}
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  className="erp-input"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-slate-200 pt-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Primary Subject
              </label>
              <input
                disabled={!canManageStaff}
                value={primarySubject}
                onChange={(e) => setPrimarySubject(e.target.value)}
                className="erp-input"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
              <input
                required
                disabled={!canManageStaff}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="erp-input font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                disabled={!canManageStaff}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="erp-input"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Monthly Salary (NPR)
              </label>
              <input
                type="number"
                min={0}
                disabled={!canManageStaff}
                value={monthlySalary}
                onChange={(e) => setMonthlySalary(Number(e.target.value))}
                className="erp-input"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Joining Date (AD)
              </label>
              <input
                type="date"
                disabled={!canManageStaff}
                value={joiningDate}
                onChange={(e) => setJoiningDate(e.target.value)}
                className="erp-input"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
              <select
                disabled={!canManageStaff}
                value={status}
                onChange={(e) => setStatus(e.target.value as "active" | "on_leave" | "resigned")}
                className="erp-select"
              >
                <option value="active">Active</option>
                <option value="on_leave">On Leave</option>
                <option value="resigned">Resigned</option>
              </select>
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
              <input
                disabled={!canManageStaff}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="erp-input"
              />
            </div>
          </div>

          {canManageStaff && (
            <div className="flex justify-end pt-2 border-t border-slate-200">
              <button type="submit" disabled={isPending} className="erp-btn-primary">
                <Save className="w-3.5 h-3.5" />
                Save Changes
              </button>
            </div>
          )}
        </form>
      )}

      {/* TAB 2: Class & Subject Assignments */}
      {tab === "assignments" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {canManageStaff && activeAcademicYear && (
            <div className="erp-card p-4 h-fit">
              <h2 className="text-xs font-bold uppercase text-slate-900 mb-3">
                Assign Class / Subject ({activeAcademicYear.name_bs} BS)
              </h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const effSec = aSectionId || aSections[0]?.id || 0;
                  if (!aClassId || !effSec) return;
                  startTransition(async () => {
                    const res = await addTeacherAssignmentAction({
                      staff_id: staff.id,
                      academic_year_id: activeAcademicYear.id,
                      class_id: aClassId,
                      section_id: effSec,
                      subject_id: aSubjectId || null,
                      is_class_teacher: isClassTeacher,
                    });
                    notify(res, "Class assignment added.");
                  });
                }}
                className="space-y-2.5"
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Class</label>
                  <select
                    value={aClassId}
                    onChange={(e) => {
                      const cid = Number(e.target.value);
                      setAClassId(cid);
                      setASectionId(sections.find((s) => s.class_id === cid)?.id ?? 0);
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
                    value={aSectionId || aSections[0]?.id || ""}
                    onChange={(e) => setASectionId(Number(e.target.value))}
                    className="erp-select"
                  >
                    {aSections.map((s) => (
                      <option key={s.id} value={s.id}>
                        Section {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
                  <select
                    value={aSubjectId}
                    onChange={(e) => setASubjectId(Number(e.target.value))}
                    className="erp-select"
                  >
                    <option value={0}>Class Teacher Only (No specific subject)</option>
                    {subjects.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {sub.code} — {sub.name}
                      </option>
                    ))}
                  </select>
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isClassTeacher}
                    onChange={(e) => setIsClassTeacher(e.target.checked)}
                  />
                  Mark as Class Teacher for this Section
                </label>
                <button type="submit" disabled={isPending} className="erp-btn-primary w-full">
                  <Plus className="w-3.5 h-3.5" />
                  Add Assignment
                </button>
              </form>
            </div>
          )}

          <div className={`${canManageStaff ? "lg:col-span-2" : "lg:col-span-3"} erp-card overflow-x-auto`}>
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Year (BS)</th>
                  <th>Class &amp; Section</th>
                  <th>Subject</th>
                  <th>Role</th>
                  {canManageStaff && <th className="text-right">Action</th>}
                </tr>
              </thead>
              <tbody>
                {assignments.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center text-slate-500 py-8">
                      No class assignments yet.
                    </td>
                  </tr>
                ) : (
                  assignments.map((a) => (
                    <tr key={a.id}>
                      <td className="font-semibold">{a.year_bs}</td>
                      <td>
                        {a.class_name} ({a.section_name})
                      </td>
                      <td>{a.subject_label}</td>
                      <td>
                        {a.is_class_teacher ? (
                          <span className="px-1.5 py-0.5 text-xs bg-emerald-50 text-emerald-800 border border-emerald-300 rounded font-semibold">
                            Class Teacher
                          </span>
                        ) : (
                          "Subject Teacher"
                        )}
                      </td>
                      {canManageStaff && (
                        <td className="text-right">
                          <button
                            type="button"
                            onClick={() => {
                              if (!confirm("Remove this assignment?")) return;
                              startTransition(async () => {
                                const res = await removeTeacherAssignmentAction(a.id, staff.id);
                                notify(res, "Assignment removed.");
                              });
                            }}
                            className="text-red-700 hover:text-red-900 text-xs inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Remove
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Salary Records */}
      {tab === "salary" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {canPaySalary && activeAcademicYear && (
            <div className="erp-card p-4 h-fit">
              <h2 className="text-xs font-bold uppercase text-slate-900 mb-3">
                Record Salary Payment ({activeAcademicYear.name_bs} BS)
              </h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  startTransition(async () => {
                    const res = await recordSalaryPaymentAction({
                      staff_id: staff.id,
                      academic_year_id: activeAcademicYear.id,
                      month_bs: monthBs,
                      basic_salary: basicSalary,
                      allowances,
                      deductions,
                      payment_date_ad: payDate,
                      payment_mode: payMode,
                      remarks: payRemarks,
                    });
                    notify(res, `Salary for ${monthBs} recorded.`);
                    if (!res.error) setPayRemarks("");
                  });
                }}
                className="space-y-2.5"
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nepali Month (BS)
                  </label>
                  <select
                    value={monthBs}
                    onChange={(e) => setMonthBs(e.target.value)}
                    className="erp-select"
                  >
                    {BS_MONTHS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Basic
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={basicSalary}
                      onChange={(e) => setBasicSalary(Number(e.target.value))}
                      className="erp-input"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Allow.
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={allowances}
                      onChange={(e) => setAllowances(Number(e.target.value))}
                      className="erp-input"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Deduct
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={deductions}
                      onChange={(e) => setDeductions(Number(e.target.value))}
                      className="erp-input"
                    />
                  </div>
                </div>
                <div className="p-2 bg-slate-50 border border-slate-200 rounded text-xs font-semibold text-slate-900">
                  Net Payable: {formatNpr(Math.max(0, basicSalary + allowances - deductions))}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Payment Date
                    </label>
                    <input
                      type="date"
                      value={payDate}
                      onChange={(e) => setPayDate(e.target.value)}
                      className="erp-input"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Mode</label>
                    <select
                      value={payMode}
                      onChange={(e) =>
                        setPayMode(e.target.value as "cash" | "bank" | "esewa" | "khalti" | "cheque")
                      }
                      className="erp-select"
                    >
                      <option value="bank">Bank Transfer</option>
                      <option value="cash">Cash</option>
                      <option value="cheque">Cheque</option>
                      <option value="esewa">eSewa</option>
                      <option value="khalti">Khalti</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Remarks</label>
                  <input
                    value={payRemarks}
                    onChange={(e) => setPayRemarks(e.target.value)}
                    placeholder="Optional voucher/bank ref"
                    className="erp-input"
                  />
                </div>
                <button type="submit" disabled={isPending} className="erp-btn-primary w-full">
                  <Plus className="w-3.5 h-3.5" />
                  Record Salary Payment
                </button>
              </form>
            </div>
          )}

          <div className={`${canPaySalary ? "lg:col-span-2" : "lg:col-span-3"} erp-card overflow-x-auto`}>
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Year / Month</th>
                  <th>Basic</th>
                  <th>Allow. / Ded.</th>
                  <th>Net Paid</th>
                  <th>Paid Date</th>
                  <th>Mode</th>
                </tr>
              </thead>
              <tbody>
                {salaries.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center text-slate-500 py-8">
                      No salary payments recorded yet.
                    </td>
                  </tr>
                ) : (
                  salaries.map((s) => (
                    <tr key={s.id}>
                      <td className="font-semibold">
                        {s.month_bs} {s.year_bs} BS
                      </td>
                      <td>{formatNpr(s.basic_salary)}</td>
                      <td>
                        +{formatNpr(s.allowances)} / -{formatNpr(s.deductions)}
                      </td>
                      <td className="font-bold text-slate-900">{formatNpr(s.net_paid)}</td>
                      <td className="whitespace-nowrap text-xs">{formatDualDate(s.payment_date_ad)}</td>
                      <td className="capitalize">{s.payment_mode}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: Leave Records */}
      {tab === "leaves" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {canManageStaff && (
            <div className="erp-card p-4 h-fit">
              <h2 className="text-xs font-bold uppercase text-slate-900 mb-3">Record Staff Leave</h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  startTransition(async () => {
                    const res = await addStaffLeaveAction({
                      staff_id: staff.id,
                      leave_type: leaveType,
                      start_date_ad: leaveStart,
                      end_date_ad: leaveEnd,
                      reason: leaveReason,
                    });
                    notify(res, "Leave entry recorded.");
                    if (!res.error) setLeaveReason("");
                  });
                }}
                className="space-y-2.5"
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Leave Type
                  </label>
                  <select
                    value={leaveType}
                    onChange={(e) =>
                      setLeaveType(e.target.value as "sick" | "casual" | "earned" | "unpaid" | "other")
                    }
                    className="erp-select"
                  >
                    <option value="casual">Casual Leave</option>
                    <option value="sick">Sick Leave</option>
                    <option value="earned">Earned Leave</option>
                    <option value="unpaid">Unpaid Leave</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">From</label>
                    <input
                      type="date"
                      required
                      value={leaveStart}
                      onChange={(e) => setLeaveStart(e.target.value)}
                      className="erp-input"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">To</label>
                    <input
                      type="date"
                      required
                      value={leaveEnd}
                      onChange={(e) => setLeaveEnd(e.target.value)}
                      className="erp-input"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Reason *</label>
                  <textarea
                    required
                    rows={2}
                    value={leaveReason}
                    onChange={(e) => setLeaveReason(e.target.value)}
                    className="erp-textarea"
                  />
                </div>
                <button type="submit" disabled={isPending} className="erp-btn-primary w-full">
                  <Plus className="w-3.5 h-3.5" />
                  Add Leave Record
                </button>
              </form>
            </div>
          )}

          <div className={`${canManageStaff ? "lg:col-span-2" : "lg:col-span-3"} erp-card overflow-x-auto`}>
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Period</th>
                  <th>Days</th>
                  <th>Reason</th>
                  <th>Status</th>
                  {canManageStaff && <th className="text-right">Action</th>}
                </tr>
              </thead>
              <tbody>
                {leaves.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center text-slate-500 py-8">
                      No leave records yet.
                    </td>
                  </tr>
                ) : (
                  leaves.map((l) => (
                    <tr key={l.id}>
                      <td className="capitalize font-medium">{l.leave_type}</td>
                      <td className="whitespace-nowrap">
                        {formatDualDate(l.start_date_ad)} to {formatDualDate(l.end_date_ad)}
                      </td>
                      <td className="font-semibold">{l.days}</td>
                      <td>{l.reason}</td>
                      <td>
                        <span
                          className={`px-1.5 py-0.5 text-xs font-semibold rounded border capitalize ${
                            l.status === "approved"
                              ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                              : l.status === "rejected"
                                ? "bg-red-50 text-red-800 border-red-300"
                                : "bg-amber-50 text-amber-800 border-amber-300"
                          }`}
                        >
                          {l.status}
                        </span>
                      </td>
                      {canManageStaff && (
                        <td className="text-right whitespace-nowrap space-x-1">
                          {l.status === "pending" && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  startTransition(async () => {
                                    const res = await updateLeaveStatusAction(
                                      l.id,
                                      staff.id,
                                      "approved"
                                    );
                                    notify(res, "Leave approved.");
                                  })
                                }
                                className="erp-btn-accent py-0.5 px-2 text-xs"
                              >
                                <Check className="w-3 h-3" />
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  startTransition(async () => {
                                    const res = await updateLeaveStatusAction(
                                      l.id,
                                      staff.id,
                                      "rejected"
                                    );
                                    notify(res, "Leave rejected.");
                                  })
                                }
                                className="erp-btn-secondary py-0.5 px-2 text-xs"
                              >
                                <X className="w-3 h-3" />
                                Reject
                              </button>
                            </>
                          )}
                        </td>
                      )}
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
