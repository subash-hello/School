"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { LogOut, Plus, UserPlus } from "lucide-react";
import { formatDualDate } from "@/lib/bs-date";
import {
  addInquiryAction,
  addVisitorAction,
  checkOutVisitorAction,
  updateInquiryStatusAction,
} from "./actions";

export function FrontDeskClient({
  todayAd,
  visitors,
  inquiries,
  classes,
}: {
  todayAd: string;
  visitors: Array<{
    id: number;
    visitor_name: string;
    phone: string;
    purpose: string;
    meeting_with: string;
    id_note: string | null;
    check_in_at: string;
    check_out_at: string | null;
  }>;
  inquiries: Array<{
    id: number;
    student_name: string;
    applying_class: string;
    guardian_name: string;
    guardian_phone: string;
    previous_school: string | null;
    follow_up_date_ad: string | null;
    notes: string | null;
    status: string;
    created_at: string;
  }>;
  classes: Array<{ id: number; name: string }>;
}) {
  const [tab, setTab] = useState<"inquiries" | "visitors">("inquiries");
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "error" | "success"; text: string } | null>(null);

  // Visitor form
  const [vName, setVName] = useState("");
  const [vPhone, setVPhone] = useState("");
  const [vPurpose, setVPurpose] = useState("Parent Meeting");
  const [vMeet, setVMeet] = useState("Principal");
  const [vNote, setVNote] = useState("");

  // Inquiry form
  const [iStudent, setIStudent] = useState("");
  const [iClass, setIClass] = useState(classes[0]?.name ?? "Nursery");
  const [iGuardian, setIGuardian] = useState("");
  const [iPhone, setIPhone] = useState("");
  const [iPrevSchool, setIPrevSchool] = useState("");
  const [iFollowUp, setIFollowUp] = useState(todayAd);
  const [iNotes, setINotes] = useState("");

  return (
    <div className="space-y-4">
      <div className="border-b border-slate-200 pb-3">
        <h1 className="text-lg font-bold text-slate-900">
          Front Desk — Admission Inquiries &amp; Visitor Log
        </h1>
        <p className="text-xs text-slate-600">
          Track prospective parent inquiries with follow-up dates and maintain a daily school gate visitor register.
        </p>
      </div>

      <div className="flex gap-1 border-b border-slate-200 text-xs font-semibold">
        <button
          type="button"
          onClick={() => setTab("inquiries")}
          className={`px-3 py-2 border-b-2 cursor-pointer ${
            tab === "inquiries"
              ? "border-[#1B2A4A] text-[#1B2A4A]"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          Admission Inquiries ({inquiries.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("visitors")}
          className={`px-3 py-2 border-b-2 cursor-pointer ${
            tab === "visitors"
              ? "border-[#1B2A4A] text-[#1B2A4A]"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          Visitor Register ({visitors.filter((v) => !v.check_out_at).length} Inside)
        </button>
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

      {tab === "inquiries" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="erp-card p-4 h-fit">
            <h2 className="text-xs font-bold uppercase text-slate-900 mb-3">
              New Admission Inquiry
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                  const res = await addInquiryAction({
                    student_name: iStudent,
                    applying_class: iClass,
                    guardian_name: iGuardian,
                    guardian_phone: iPhone,
                    previous_school: iPrevSchool,
                    follow_up_date_ad: iFollowUp,
                    notes: iNotes,
                  });
                  if (res.error) setFeedback({ type: "error", text: res.error });
                  else {
                    setFeedback({ type: "success", text: "Admission inquiry recorded." });
                    setIStudent("");
                    setIGuardian("");
                    setIPhone("");
                    setIPrevSchool("");
                    setINotes("");
                  }
                });
              }}
              className="space-y-2.5"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Prospective Student Name *
                </label>
                <input
                  required
                  value={iStudent}
                  onChange={(e) => setIStudent(e.target.value)}
                  className="erp-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Applying Class *
                  </label>
                  <input
                    required
                    value={iClass}
                    onChange={(e) => setIClass(e.target.value)}
                    placeholder="e.g. Nursery / Class 6"
                    className="erp-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Follow-Up Date
                  </label>
                  <input
                    type="date"
                    value={iFollowUp}
                    onChange={(e) => setIFollowUp(e.target.value)}
                    className="erp-input"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Guardian Name *
                </label>
                <input
                  required
                  value={iGuardian}
                  onChange={(e) => setIGuardian(e.target.value)}
                  className="erp-input"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Guardian Phone (Nepal) *
                </label>
                <input
                  required
                  value={iPhone}
                  onChange={(e) => setIPhone(e.target.value)}
                  placeholder="9848000000"
                  className="erp-input font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Previous School
                </label>
                <input
                  value={iPrevSchool}
                  onChange={(e) => setIPrevSchool(e.target.value)}
                  className="erp-input"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={iNotes}
                  onChange={(e) => setINotes(e.target.value)}
                  className="erp-textarea"
                />
              </div>
              <button type="submit" disabled={isPending} className="erp-btn-primary w-full">
                <Plus className="w-3.5 h-3.5" />
                Save Inquiry
              </button>
            </form>
          </div>

          <div className="lg:col-span-2 erp-card overflow-x-auto">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Student &amp; Class</th>
                  <th>Guardian &amp; Phone</th>
                  <th>Follow-Up</th>
                  <th>Status</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {inquiries.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center text-slate-500 py-8">
                      No admission inquiries logged yet.
                    </td>
                  </tr>
                ) : (
                  inquiries.map((inq) => (
                    <tr key={inq.id}>
                      <td>
                        <div className="font-semibold text-slate-900">{inq.student_name}</div>
                        <div className="text-xs text-slate-500">Applying: {inq.applying_class}</div>
                      </td>
                      <td>
                        <div>{inq.guardian_name}</div>
                        <div className="font-mono text-xs text-slate-500">
                          {inq.guardian_phone}
                        </div>
                      </td>
                      <td className="whitespace-nowrap">
                        {inq.follow_up_date_ad ? formatDualDate(inq.follow_up_date_ad) : "—"}
                      </td>
                      <td>
                        <select
                          value={inq.status}
                          onChange={(e) =>
                            startTransition(async () => {
                              await updateInquiryStatusAction(
                                inq.id,
                                e.target.value as "new" | "follow_up" | "admitted" | "closed"
                              );
                            })
                          }
                          className="erp-select py-1 text-xs w-28"
                        >
                          <option value="new">New</option>
                          <option value="follow_up">Follow Up</option>
                          <option value="admitted">Admitted</option>
                          <option value="closed">Closed</option>
                        </select>
                      </td>
                      <td className="text-right">
                        <Link
                          href="/students/new"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B2A4A] hover:underline"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          Admit
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "visitors" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="erp-card p-4 h-fit">
            <h2 className="text-xs font-bold uppercase text-slate-900 mb-3">
              Check-In Visitor
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                  const res = await addVisitorAction({
                    visitor_name: vName,
                    phone: vPhone,
                    purpose: vPurpose,
                    meeting_with: vMeet,
                    id_note: vNote,
                  });
                  if (res.error) setFeedback({ type: "error", text: res.error });
                  else {
                    setFeedback({ type: "success", text: `Visitor "${vName}" checked in.` });
                    setVName("");
                    setVPhone("");
                    setVNote("");
                  }
                });
              }}
              className="space-y-2.5"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Visitor Name *
                </label>
                <input
                  required
                  value={vName}
                  onChange={(e) => setVName(e.target.value)}
                  className="erp-input"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Phone (Nepal) *
                </label>
                <input
                  required
                  value={vPhone}
                  onChange={(e) => setVPhone(e.target.value)}
                  placeholder="9848000000"
                  className="erp-input font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Purpose *</label>
                <input
                  required
                  value={vPurpose}
                  onChange={(e) => setVPurpose(e.target.value)}
                  placeholder="Parent Meeting / Fee / Delivery"
                  className="erp-input"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Whom to Meet *
                </label>
                <input
                  required
                  value={vMeet}
                  onChange={(e) => setVMeet(e.target.value)}
                  placeholder="Principal / Accounts / Class Teacher"
                  className="erp-input"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ID / Gate Pass Note
                </label>
                <input
                  value={vNote}
                  onChange={(e) => setVNote(e.target.value)}
                  placeholder="Optional"
                  className="erp-input"
                />
              </div>
              <button type="submit" disabled={isPending} className="erp-btn-primary w-full">
                <Plus className="w-3.5 h-3.5" />
                Check In Visitor
              </button>
            </form>
          </div>

          <div className="lg:col-span-2 erp-card overflow-x-auto">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Visitor</th>
                  <th>Purpose / Meeting</th>
                  <th>Check-In</th>
                  <th>Status</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {visitors.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center text-slate-500 py-8">
                      No visitors logged yet.
                    </td>
                  </tr>
                ) : (
                  visitors.map((v) => (
                    <tr key={v.id}>
                      <td>
                        <div className="font-semibold text-slate-900">{v.visitor_name}</div>
                        <div className="font-mono text-xs text-slate-500">{v.phone}</div>
                      </td>
                      <td>
                        <div>{v.purpose}</div>
                        <div className="text-xs text-slate-500">Meet: {v.meeting_with}</div>
                      </td>
                      <td className="whitespace-nowrap">{formatDualDate(v.check_in_at)}</td>
                      <td>
                        {v.check_out_at ? (
                          <span className="text-xs text-slate-500">Checked Out</span>
                        ) : (
                          <span className="px-1.5 py-0.5 text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-300 rounded">
                            Inside
                          </span>
                        )}
                      </td>
                      <td className="text-right">
                        {!v.check_out_at && (
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() =>
                              startTransition(async () => {
                                await checkOutVisitorAction(v.id);
                              })
                            }
                            className="erp-btn-secondary py-1 px-2 text-xs"
                          >
                            <LogOut className="w-3 h-3" />
                            Check Out
                          </button>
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
