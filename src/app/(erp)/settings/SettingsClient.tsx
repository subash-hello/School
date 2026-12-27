"use client";

import { useState, useTransition } from "react";
import { Check, Plus, Save, ShieldAlert, Trash2, UserPlus } from "lucide-react";
import type { AcademicYear, SchoolSettings } from "@/lib/auth";
import { formatDualDate } from "@/lib/bs-date";
import { ROLE_LABELS, type UserRole } from "@/lib/validation";
import {
  createAcademicYearAction,
  createFeeHeadAction,
  createUserAccountAction,
  deleteAllSampleDataAction,
  deleteFeeHeadAction,
  setActiveAcademicYearAction,
  toggleUserActiveAction,
  updateSchoolSettingsAction,
} from "./actions";

interface FeeHeadRow {
  id: number;
  name: string;
  frequency: string;
  is_active: boolean;
  is_sample: boolean;
}

interface ProfileRow {
  id: string;
  full_name: string;
  role: string;
  phone: string | null;
  email: string | null;
  is_active: boolean;
  is_sample: boolean;
}

interface AuditRow {
  id: number;
  actor_name: string | null;
  actor_role: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  created_at: string;
}

type TabKey = "school" | "years" | "fees" | "users" | "sample" | "audit";

export function SettingsClient({
  initialTab,
  isSuperAdmin,
  currentUserId,
  settings,
  academicYears,
  feeHeads,
  profiles,
  auditLogs,
  sampleSummary,
}: {
  initialTab?: string;
  isSuperAdmin: boolean;
  currentUserId: string;
  settings: SchoolSettings;
  academicYears: AcademicYear[];
  feeHeads: FeeHeadRow[];
  profiles: ProfileRow[];
  auditLogs: AuditRow[];
  sampleSummary: { classes: number; students: number; staff: number };
}) {
  const validTabs: TabKey[] = ["school", "years", "fees", "users", "sample", "audit"];
  const startTab: TabKey = validTabs.includes(initialTab as TabKey)
    ? (initialTab as TabKey)
    : "school";

  const [tab, setTab] = useState<TabKey>(startTab);
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "error" | "success"; text: string } | null>(null);

  // School form state
  const [schoolName, setSchoolName] = useState(settings.school_name);
  const [shortName, setShortName] = useState(settings.school_short_name);
  const [address, setAddress] = useState(settings.address);
  const [phone, setPhone] = useState(settings.phone);
  const [email, setEmail] = useState(settings.email);
  const [logoUrl, setLogoUrl] = useState(settings.logo_url ?? "");
  const [primaryColor, setPrimaryColor] = useState(settings.primary_color);
  const [accentColor, setAccentColor] = useState(settings.accent_color);
  const [lateFeePerDay, setLateFeePerDay] = useState(settings.late_fee_per_day);

  // Academic Year form
  const [yearBs, setYearBs] = useState("2084");
  const [startAd, setStartAd] = useState("2027-04-14");
  const [endAd, setEndAd] = useState("2028-04-12");
  const [setActive, setSetActive] = useState(false);

  // Fee Head form
  const [feeHeadName, setFeeHeadName] = useState("");
  const [feeFreq, setFeeFreq] = useState<"one_time" | "monthly" | "term" | "annual">("monthly");

  // User creation form
  const [uName, setUName] = useState("");
  const [uRole, setURole] = useState<UserRole>("teacher");
  const [uEmail, setUEmail] = useState("");
  const [uPhone, setUPhone] = useState("");
  const [uPassword, setUPassword] = useState("");

  function notify(res: { error?: string; success?: boolean }, okMsg: string) {
    if (res.error) setFeedback({ type: "error", text: res.error });
    else setFeedback({ type: "success", text: okMsg });
  }

  const totalSampleItems =
    sampleSummary.classes + sampleSummary.students + sampleSummary.staff;

  return (
    <div className="space-y-4">
      <div className="border-b border-slate-200 pb-3">
        <h1 className="text-lg font-bold text-slate-900">School Settings &amp; Administration</h1>
        <p className="text-xs text-slate-600">
          Configure school branding, academic years (BS), fee heads, user logins, sample data, and audit logs.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-slate-200 text-xs font-semibold">
        {(
          [
            ["school", "School Profile"],
            ["years", `Academic Years (${academicYears.length})`],
            ["fees", `Fee Heads (${feeHeads.length})`],
            ["users", `Users (${profiles.length})`],
            ["sample", `Sample Data (${totalSampleItems})`],
            ["audit", "Audit Log"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setTab(key);
              setFeedback(null);
            }}
            className={`px-3 py-2 border-b-2 cursor-pointer ${
              tab === key
                ? "border-[#1B2A4A] text-[#1B2A4A]"
                : "border-transparent text-slate-500 hover:text-slate-800"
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

      {/* TAB 1: School Profile */}
      {tab === "school" && (
        <div className="erp-card p-4 max-w-2xl">
          <h2 className="text-xs font-bold uppercase text-slate-900 mb-3">
            School Identity &amp; Branding
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              startTransition(async () => {
                const res = await updateSchoolSettingsAction({
                  id: settings.id,
                  school_name: schoolName,
                  school_short_name: shortName,
                  address,
                  phone,
                  email,
                  logo_url: logoUrl || null,
                  primary_color: primaryColor,
                  accent_color: accentColor,
                  late_fee_per_day: lateFeePerDay,
                });
                notify(res, "School settings saved.");
              });
            }}
            className="space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  School Full Name
                </label>
                <input
                  required
                  disabled={!isSuperAdmin}
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  className="erp-input"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Short Name
                </label>
                <input
                  required
                  disabled={!isSuperAdmin}
                  value={shortName}
                  onChange={(e) => setShortName(e.target.value)}
                  className="erp-input"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
              <input
                required
                disabled={!isSuperAdmin}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="erp-input"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Phone Number (Nepal)
                </label>
                <input
                  required
                  disabled={!isSuperAdmin}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="081-520000 or 9848000000"
                  className="erp-input"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Official Email
                </label>
                <input
                  type="email"
                  required
                  disabled={!isSuperAdmin}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="erp-input"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                School Logo URL (optional)
              </label>
              <input
                disabled={!isSuperAdmin}
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                placeholder="https://..."
                className="erp-input"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Primary Color (Navy)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    disabled={!isSuperAdmin}
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="h-8 w-10 border border-slate-300 rounded cursor-pointer"
                  />
                  <input
                    disabled={!isSuperAdmin}
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="erp-input font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Accent Color
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    disabled={!isSuperAdmin}
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="h-8 w-10 border border-slate-300 rounded cursor-pointer"
                  />
                  <input
                    disabled={!isSuperAdmin}
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="erp-input font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Late Fee Fine / Day (NPR)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  disabled={!isSuperAdmin}
                  value={lateFeePerDay}
                  onChange={(e) => setLateFeePerDay(Number(e.target.value))}
                  className="erp-input"
                />
              </div>
            </div>

            {isSuperAdmin ? (
              <button type="submit" disabled={isPending} className="erp-btn-primary">
                <Save className="w-3.5 h-3.5" />
                Save School Settings
              </button>
            ) : (
              <p className="text-xs text-slate-500">
                Only Super Admin (Principal) can modify school branding settings.
              </p>
            )}
          </form>
        </div>
      )}

      {/* TAB 2: Academic Years */}
      {tab === "years" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="erp-card p-4 h-fit">
            <h2 className="text-xs font-bold uppercase text-slate-900 mb-3">
              Add Academic Year (BS)
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                  const res = await createAcademicYearAction({
                    name_bs: yearBs,
                    start_date_ad: startAd,
                    end_date_ad: endAd,
                    set_active: setActive,
                  });
                  notify(res, `Academic year ${yearBs} BS created.`);
                });
              }}
              className="space-y-2.5"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Academic Year (BS)
                </label>
                <input
                  required
                  value={yearBs}
                  onChange={(e) => setYearBs(e.target.value)}
                  placeholder="2083"
                  className="erp-input"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Start Date (AD — Baisakh 1)
                </label>
                <input
                  type="date"
                  required
                  value={startAd}
                  onChange={(e) => setStartAd(e.target.value)}
                  className="erp-input"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  End Date (AD — Chaitra end)
                </label>
                <input
                  type="date"
                  required
                  value={endAd}
                  onChange={(e) => setEndAd(e.target.value)}
                  className="erp-input"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={setActive}
                  onChange={(e) => setSetActive(e.target.checked)}
                />
                Set as Active Academic Year
              </label>
              <button type="submit" disabled={isPending} className="erp-btn-primary w-full">
                <Plus className="w-3.5 h-3.5" />
                Add Year
              </button>
            </form>
          </div>

          <div className="lg:col-span-2 erp-card overflow-x-auto">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Year (BS)</th>
                  <th>Start Date</th>
                  <th>End Date</th>
                  <th>Status</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {academicYears.map((y) => (
                  <tr key={y.id}>
                    <td className="font-bold text-slate-900">{y.name_bs} BS</td>
                    <td>{formatDualDate(y.start_date_ad)}</td>
                    <td>{formatDualDate(y.end_date_ad)}</td>
                    <td>
                      {y.is_active ? (
                        <span className="px-2 py-0.5 text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-300 rounded">
                          Active
                        </span>
                      ) : (
                        <span className="text-slate-500">Inactive</span>
                      )}
                    </td>
                    <td className="text-right">
                      {!y.is_active && (
                        <button
                          type="button"
                          onClick={() => {
                            startTransition(async () => {
                              const res = await setActiveAcademicYearAction(y.id);
                              notify(res, `Activated academic year ${y.name_bs} BS.`);
                            });
                          }}
                          className="erp-btn-secondary py-1 px-2 text-xs"
                        >
                          <Check className="w-3 h-3" />
                          Set Active
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Fee Heads */}
      {tab === "fees" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="erp-card p-4 h-fit">
            <h2 className="text-xs font-bold uppercase text-slate-900 mb-3">Add Fee Head</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                  const res = await createFeeHeadAction({
                    name: feeHeadName,
                    frequency: feeFreq,
                  });
                  notify(res, `Fee head "${feeHeadName}" added.`);
                  if (!res.error) setFeeHeadName("");
                });
              }}
              className="space-y-2.5"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Fee Head Name
                </label>
                <input
                  required
                  value={feeHeadName}
                  onChange={(e) => setFeeHeadName(e.target.value)}
                  placeholder="e.g. Monthly Tuition, Admission, Exam, Computer"
                  className="erp-input"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Billing Frequency
                </label>
                <select
                  value={feeFreq}
                  onChange={(e) =>
                    setFeeFreq(e.target.value as "one_time" | "monthly" | "term" | "annual")
                  }
                  className="erp-select"
                >
                  <option value="monthly">Monthly</option>
                  <option value="one_time">One-Time (Admission)</option>
                  <option value="term">Term (Exam)</option>
                  <option value="annual">Annual</option>
                </select>
              </div>
              <button type="submit" disabled={isPending} className="erp-btn-primary w-full">
                <Plus className="w-3.5 h-3.5" />
                Add Fee Head
              </button>
            </form>
          </div>

          <div className="lg:col-span-2 erp-card overflow-x-auto">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Fee Head</th>
                  <th>Frequency</th>
                  <th className="w-24 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {feeHeads.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="text-center text-slate-500 py-8">
                      No fee heads configured yet.
                    </td>
                  </tr>
                ) : (
                  feeHeads.map((fh) => (
                    <tr key={fh.id}>
                      <td className="font-medium text-slate-900">{fh.name}</td>
                      <td className="capitalize">{fh.frequency.replace("_", " ")}</td>
                      <td className="text-right">
                        <button
                          type="button"
                          onClick={() => {
                            if (!confirm(`Delete fee head "${fh.name}"?`)) return;
                            startTransition(async () => {
                              const res = await deleteFeeHeadAction(fh.id);
                              notify(res, "Fee head deleted.");
                            });
                          }}
                          className="text-red-700 hover:text-red-900 inline-flex items-center gap-1 text-xs cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: User Management */}
      {tab === "users" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {isSuperAdmin && (
            <div className="erp-card p-4 h-fit">
              <h2 className="text-xs font-bold uppercase text-slate-900 mb-3">
                Create User Login
              </h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  startTransition(async () => {
                    const res = await createUserAccountAction({
                      full_name: uName,
                      role: uRole,
                      email: uEmail,
                      phone: uPhone,
                      password: uPassword,
                    });
                    notify(
                      res,
                      `Account created. Login username: ${res.loginIdentifier ?? uEmail}`
                    );
                    if (!res.error) {
                      setUName("");
                      setUEmail("");
                      setUPhone("");
                      setUPassword("");
                    }
                  });
                }}
                className="space-y-2.5"
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Full Name
                  </label>
                  <input
                    required
                    value={uName}
                    onChange={(e) => setUName(e.target.value)}
                    placeholder="e.g. Hari Bahadur Thapa"
                    className="erp-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Role</label>
                  <select
                    value={uRole}
                    onChange={(e) => setURole(e.target.value as UserRole)}
                    className="erp-select"
                  >
                    <option value="teacher">Teacher</option>
                    <option value="accountant">Accountant</option>
                    <option value="admin">Admin / Office</option>
                    <option value="parent">Parent / Student (Phone Login)</option>
                    <option value="super_admin">Super Admin (Principal)</option>
                  </select>
                </div>

                {uRole === "parent" ? (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Nepali Mobile Number (Login Username)
                    </label>
                    <input
                      required
                      type="tel"
                      value={uPhone}
                      onChange={(e) => setUPhone(e.target.value)}
                      placeholder="9848000001"
                      className="erp-input"
                    />
                    <p className="text-xs text-slate-500 mt-1">
                      Mapped internally to {uPhone ? `${uPhone.replace(/\D/g, "")}@school.local` : "<phone>@school.local"}. Parent types only phone + password.
                    </p>
                  </div>
                ) : (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Staff Email Address
                      </label>
                      <input
                        required
                        type="email"
                        value={uEmail}
                        onChange={(e) => setUEmail(e.target.value)}
                        placeholder="teacher@school.local"
                        className="erp-input"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Phone Number (optional)
                      </label>
                      <input
                        type="tel"
                        value={uPhone}
                        onChange={(e) => setUPhone(e.target.value)}
                        placeholder="9848000000"
                        className="erp-input"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Temporary Password (min 8 chars)
                  </label>
                  <input
                    required
                    minLength={8}
                    type="text"
                    value={uPassword}
                    onChange={(e) => setUPassword(e.target.value)}
                    placeholder="e.g. School@2083"
                    className="erp-input"
                  />
                </div>
                <button type="submit" disabled={isPending} className="erp-btn-primary w-full">
                  <UserPlus className="w-3.5 h-3.5" />
                  Create Login Account
                </button>
              </form>
            </div>
          )}

          <div className={`${isSuperAdmin ? "lg:col-span-2" : "lg:col-span-3"} erp-card overflow-x-auto`}>
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Role</th>
                  <th>Login / Contact</th>
                  <th>Status</th>
                  {isSuperAdmin && <th className="text-right">Action</th>}
                </tr>
              </thead>
              <tbody>
                {profiles.map((p) => (
                  <tr key={p.id}>
                    <td className="font-medium text-slate-900">
                      {p.full_name}
                      {p.is_sample && (
                        <span className="ml-2 px-1.5 py-0.5 text-[0.6875rem] font-semibold bg-amber-100 text-amber-800 border border-amber-300 rounded">
                          SAMPLE
                        </span>
                      )}
                    </td>
                    <td>{ROLE_LABELS[p.role] ?? p.role}</td>
                    <td>
                      {p.role === "parent" ? (
                        <span>Phone: {p.phone}</span>
                      ) : (
                        <span>{p.email}</span>
                      )}
                    </td>
                    <td>
                      {p.is_active ? (
                        <span className="text-emerald-700 font-semibold">Active</span>
                      ) : (
                        <span className="text-red-700 font-semibold">Disabled</span>
                      )}
                    </td>
                    {isSuperAdmin && (
                      <td className="text-right">
                        {p.id !== currentUserId && (
                          <button
                            type="button"
                            onClick={() => {
                              startTransition(async () => {
                                const res = await toggleUserActiveAction(p.id, !p.is_active);
                                notify(res, "User status updated.");
                              });
                            }}
                            className="erp-btn-secondary py-1 px-2 text-xs"
                          >
                            {p.is_active ? "Disable" : "Enable"}
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: Sample Data Management */}
      {tab === "sample" && (
        <div className="erp-card p-5 max-w-xl space-y-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">Sample Data Cleanup</h2>
              <p className="text-xs text-slate-600 mt-1">
                Seeded sample records are flagged in the database as <code className="font-mono">is_sample = true</code>.
                Deleting sample data removes only those test rows (and sample logins) without affecting your Super Admin account, real school settings, or real entries.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded">
              <div className="text-lg font-bold text-slate-900">{sampleSummary.classes}</div>
              <div className="text-xs text-slate-600">Sample Classes</div>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded">
              <div className="text-lg font-bold text-slate-900">{sampleSummary.students}</div>
              <div className="text-xs text-slate-600">Sample Students</div>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded">
              <div className="text-lg font-bold text-slate-900">{sampleSummary.staff}</div>
              <div className="text-xs text-slate-600">Sample Teachers</div>
            </div>
          </div>

          {isSuperAdmin ? (
            <button
              type="button"
              disabled={isPending || totalSampleItems === 0}
              onClick={() => {
                if (
                  !confirm(
                    "Delete ALL sample classes, students, teachers, and sample logins? Real school records will NOT be touched."
                  )
                ) {
                  return;
                }
                startTransition(async () => {
                  const res = await deleteAllSampleDataAction();
                  notify(res, "All sample data has been permanently deleted.");
                });
              }}
              className="erp-btn-danger"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {totalSampleItems === 0
                ? "No Sample Data Remaining"
                : "Delete All Sample Data (One Click)"}
            </button>
          ) : (
            <p className="text-xs text-slate-500">
              Only Super Admin (Principal) can delete sample data.
            </p>
          )}
        </div>
      )}

      {/* TAB 6: Audit Log */}
      {tab === "audit" && (
        <div className="erp-card overflow-x-auto">
          <table className="erp-table">
            <thead>
              <tr>
                <th>Date (BS / AD)</th>
                <th>User</th>
                <th>Role</th>
                <th>Action</th>
                <th>Entity</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center text-slate-500 py-8">
                    No audit entries yet.
                  </td>
                </tr>
              ) : (
                auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="whitespace-nowrap">{formatDualDate(log.created_at)}</td>
                    <td className="font-medium text-slate-900">{log.actor_name}</td>
                    <td className="capitalize">{log.actor_role?.replace("_", " ")}</td>
                    <td>{log.action}</td>
                    <td className="font-mono">
                      {log.entity_type}
                      {log.entity_id ? ` #${log.entity_id}` : ""}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
