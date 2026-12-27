"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { Plus, Search, User, X } from "lucide-react";
import { formatNpr } from "@/lib/bs-date";
import { PhotoUploader } from "@/components/PhotoUploader";
import { createStaffAction } from "./actions";

interface StaffRow {
  id: number;
  employee_code: string;
  full_name: string;
  role_type: string;
  designation: string;
  primary_subject: string | null;
  phone: string;
  email: string | null;
  monthly_salary: number;
  photo_url: string | null;
  status: string;
  is_sample: boolean;
  has_login: boolean;
  class_teacher_of: string;
}

export function StaffListClient({
  staffList,
  canManage,
}: {
  staffList: StaffRow[];
  canManage: boolean;
}) {
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // New staff form
  const [empCode, setEmpCode] = useState(`EMP-${String(staffList.length + 1).padStart(3, "0")}`);
  const [fullName, setFullName] = useState("");
  const [roleType, setRoleType] = useState<"teacher" | "admin" | "accountant" | "support">("teacher");
  const [designation, setDesignation] = useState("Subject Teacher");
  const [primarySubject, setPrimarySubject] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [joiningDate, setJoiningDate] = useState("");
  const [salary, setSalary] = useState(25000);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [createLogin, setCreateLogin] = useState(false);
  const [loginPassword, setLoginPassword] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staffList.filter((s) => {
      if (roleFilter !== "all" && s.role_type !== roleFilter) return false;
      if (!q) return true;
      return (
        s.full_name.toLowerCase().includes(q) ||
        s.employee_code.toLowerCase().includes(q) ||
        s.phone.includes(q) ||
        (s.primary_subject ?? "").toLowerCase().includes(q)
      );
    });
  }, [staffList, search, roleFilter]);

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await createStaffAction({
        employee_code: empCode,
        full_name: fullName,
        role_type: roleType,
        designation,
        primary_subject: primarySubject,
        phone,
        email,
        address,
        joining_date_ad: joiningDate || null,
        monthly_salary: salary,
        photo_url: photoUrl,
        status: "active",
        create_login: createLogin,
        login_password: loginPassword,
      });
      if (res.error) setError(res.error);
      else {
        setModalOpen(false);
        setFullName("");
        setPhone("");
        setEmail("");
        setLoginPassword("");
        setPhotoUrl(null);
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            Teachers &amp; Staff ({filtered.length})
          </h1>
          <p className="text-xs text-slate-600">
            Manage teacher profiles, class teacher &amp; subject assignments, monthly salaries (NPR), and leave records.
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => {
              setError(null);
              setModalOpen(true);
            }}
            className="erp-btn-primary"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Teacher / Staff
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="erp-card p-3 grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Search Name / Employee Code / Subject / Phone
          </label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search staff..."
              className="erp-input pl-8"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Category</label>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="erp-select"
          >
            <option value="all">All Staff</option>
            <option value="teacher">Teachers</option>
            <option value="admin">Admin / Office</option>
            <option value="accountant">Accountants</option>
            <option value="support">Support Staff</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="erp-card overflow-x-auto">
        <table className="erp-table">
          <thead>
            <tr>
              <th className="w-12">Photo</th>
              <th>Code</th>
              <th>Name</th>
              <th>Role / Designation</th>
              <th>Subject / Class Teacher</th>
              <th>Phone</th>
              <th>Salary (NPR)</th>
              <th>Status</th>
              <th className="text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={9} className="text-center text-slate-500 py-8">
                  No staff records found.
                </td>
              </tr>
            ) : (
              filtered.map((s) => (
                <tr key={s.id}>
                  <td>
                    <div className="w-8 h-8 rounded border border-slate-300 bg-slate-100 flex items-center justify-center overflow-hidden">
                      {s.photo_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={s.photo_url}
                          alt={s.full_name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-4 h-4 text-slate-400" />
                      )}
                    </div>
                  </td>
                  <td className="font-mono">{s.employee_code}</td>
                  <td className="font-semibold text-slate-900">
                    <Link href={`/staff/${s.id}`} className="hover:underline">
                      {s.full_name}
                    </Link>
                    {s.is_sample && (
                      <span className="ml-1.5 px-1.5 py-0.5 text-[0.6875rem] bg-amber-100 text-amber-800 border border-amber-300 rounded">
                        SAMPLE
                      </span>
                    )}
                  </td>
                  <td>
                    <div className="font-medium">{s.designation}</div>
                    <div className="text-xs text-slate-500 capitalize">{s.role_type}</div>
                  </td>
                  <td>
                    <div>{s.primary_subject ?? "—"}</div>
                    {s.class_teacher_of && (
                      <div className="text-xs text-emerald-700 font-medium">
                        CT: {s.class_teacher_of}
                      </div>
                    )}
                  </td>
                  <td className="font-mono">{s.phone}</td>
                  <td className="font-medium whitespace-nowrap">{formatNpr(s.monthly_salary)}</td>
                  <td>
                    <span
                      className={`px-1.5 py-0.5 text-xs font-semibold rounded border capitalize ${
                        s.status === "active"
                          ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                          : "bg-slate-100 text-slate-700 border-slate-300"
                      }`}
                    >
                      {s.status.replace("_", " ")}
                    </span>
                  </td>
                  <td className="text-right">
                    <Link
                      href={`/staff/${s.id}`}
                      className="text-xs font-semibold text-[#1B2A4A] hover:underline"
                    >
                      Manage
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Add Staff Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-300 rounded w-full max-w-2xl p-5 my-8">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5 mb-4">
              <h2 className="text-sm font-bold text-slate-900">Add New Teacher / Staff</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {error && (
              <div className="mb-3 p-2.5 text-xs bg-red-50 border border-red-300 text-red-800 rounded">
                {error}
              </div>
            )}

            <form onSubmit={handleCreate} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <PhotoUploader
                  value={photoUrl}
                  onChange={setPhotoUrl}
                  bucket="student-photos"
                  folder="staff"
                  label="Staff Photo"
                />
                <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Employee Code *
                    </label>
                    <input
                      required
                      value={empCode}
                      onChange={(e) => setEmpCode(e.target.value)}
                      className="erp-input font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Full Name *
                    </label>
                    <input
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="erp-input"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Staff Category *
                    </label>
                    <select
                      value={roleType}
                      onChange={(e) =>
                        setRoleType(e.target.value as "teacher" | "admin" | "accountant" | "support")
                      }
                      className="erp-select"
                    >
                      <option value="teacher">Teacher</option>
                      <option value="admin">Admin / Office</option>
                      <option value="accountant">Accountant</option>
                      <option value="support">Support Staff</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Designation *
                    </label>
                    <input
                      required
                      value={designation}
                      onChange={(e) => setDesignation(e.target.value)}
                      placeholder="e.g. Senior Math Teacher"
                      className="erp-input"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Primary Subject
                  </label>
                  <input
                    value={primarySubject}
                    onChange={(e) => setPrimarySubject(e.target.value)}
                    placeholder="e.g. Science"
                    className="erp-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Phone (Nepal) *
                  </label>
                  <input
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="9848000000"
                    className="erp-input font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Monthly Salary (NPR)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={salary}
                    onChange={(e) => setSalary(Number(e.target.value))}
                    className="erp-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    required={createLogin}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="teacher@school.local"
                    className="erp-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Joining Date (AD)
                  </label>
                  <input
                    type="date"
                    value={joiningDate}
                    onChange={(e) => setJoiningDate(e.target.value)}
                    className="erp-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Address
                  </label>
                  <input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Nepalgunj"
                    className="erp-input"
                  />
                </div>
              </div>

              {roleType !== "support" && (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded space-y-2">
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={createLogin}
                      onChange={(e) => setCreateLogin(e.target.checked)}
                    />
                    Also create ERP Login Account for this staff member
                  </label>
                  {createLogin && (
                    <div className="max-w-xs">
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Temporary Password (min 8 chars)
                      </label>
                      <input
                        type="text"
                        required
                        minLength={8}
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="e.g. Teacher@2083"
                        className="erp-input"
                      />
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="erp-btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={isPending} className="erp-btn-primary">
                  {isPending ? "Saving..." : "Save Staff Member"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
