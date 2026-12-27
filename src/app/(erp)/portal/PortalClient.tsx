"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  Bus,
  Check,
  CheckCircle2,
  FileSpreadsheet,
  IdCard,
  Paperclip,
  Pin,
  Printer,
} from "lucide-react";
import { formatDualDate, formatNpr } from "@/lib/bs-date";
import { markNoticeReadAction } from "@/app/(erp)/notices/actions";
import { markHomeworkDoneByParentAction } from "@/app/(erp)/homework/actions";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"] as const;

interface ChildInfo {
  student_id: number;
  admission_no: string;
  full_name: string;
  status: string;
  is_sample: boolean;
  relationship: string;
  class_id: number;
  section_id: number;
  class_name: string;
  class_sort_order: number;
  section_name: string;
  roll_no: number;
}

export function PortalClient({
  parentName,
  parentContact,
  academicYearBs,
  todayAd,
  childrenList,
  notices,
  events,
  attendance,
  invoices,
  payments,
  exams,
  marks,
  homework,
  submissions,
  timetable,
  transport,
}: {
  parentName: string;
  parentContact: string;
  academicYearBs: string;
  todayAd: string;
  childrenList: ChildInfo[];
  notices: Array<{
    id: number;
    title: string;
    body: string;
    attachment_url: string | null;
    is_pinned: boolean;
    published_date_ad: string;
    author_name: string | null;
    is_read: boolean;
  }>;
  events: Array<{
    id: number;
    title: string;
    event_type: string;
    event_date_ad: string;
    description: string | null;
  }>;
  attendance: Array<{
    student_id: number;
    date_ad: string;
    status: string;
    remarks: string | null;
  }>;
  invoices: Array<{
    id: number;
    student_id: number;
    bill_no: string;
    month_bs: string;
    due_date_ad: string;
    total_amount: number;
    paid_amount: number;
    status: string;
  }>;
  payments: Array<{
    id: number;
    student_id: number;
    receipt_no: string;
    amount_paid: number;
    payment_mode: string;
    paid_at: string;
  }>;
  exams: Array<{
    id: number;
    name: string;
    start_date_ad: string;
    end_date_ad: string;
    is_published: boolean;
  }>;
  marks: Array<{
    exam_id: number;
    student_id: number;
    subject_name: string;
    marks_obtained: number;
    full_marks: number;
    grade: string;
    gpa: number;
    is_absent: boolean;
  }>;
  homework: Array<{
    id: number;
    class_id: number;
    section_id: number;
    title: string;
    description: string;
    due_date_ad: string;
    assigned_date_ad: string;
    attachment_url: string | null;
    subject_name: string;
    teacher_name: string;
  }>;
  submissions: Array<{
    homework_id: number;
    student_id: number;
    status: string;
    confirmed_by_parent: boolean;
    teacher_remark: string | null;
  }>;
  timetable: Array<{
    class_id: number;
    section_id: number;
    day_of_week: string;
    period_no: number;
    start_time: string;
    end_time: string;
    room: string | null;
    subject_name: string;
    teacher_name: string;
  }>;
  transport: Array<{
    student_id: number;
    pickup_point: string | null;
    route_name: string;
    vehicle_no: string;
    driver_name: string;
    driver_phone: string;
    monthly_fee: number;
  }>;
}) {
  const [selectedChildId, setSelectedChildId] = useState<number>(
    childrenList[0]?.student_id ?? 0
  );
  const [tab, setTab] = useState<
    "overview" | "homework" | "attendance" | "fees" | "results" | "timetable"
  >("overview");
  const [hwSubjectFilter, setHwSubjectFilter] = useState("all");
  const [isPending, startTransition] = useTransition();

  const child = childrenList.find((c) => c.student_id === selectedChildId) ?? childrenList[0] ?? null;

  const childAtt = useMemo(
    () => attendance.filter((a) => a.student_id === child?.student_id),
    [attendance, child]
  );
  const attSummary = useMemo(() => {
    const p = childAtt.filter((a) => a.status === "present").length;
    const l = childAtt.filter((a) => a.status === "late").length;
    const a = childAtt.filter((a) => a.status === "absent").length;
    const total = childAtt.length;
    const pct = total > 0 ? Math.round(((p + l) / total) * 1000) / 10 : null;
    return { p, l, a, total, pct };
  }, [childAtt]);

  const childInvoices = useMemo(
    () => invoices.filter((i) => i.student_id === child?.student_id),
    [invoices, child]
  );
  const childPayments = useMemo(
    () => payments.filter((p) => p.student_id === child?.student_id),
    [payments, child]
  );
  const childDueTotal = useMemo(
    () =>
      childInvoices
        .filter((i) => i.status === "unpaid" || i.status === "partial")
        .reduce((s, i) => s + Math.max(0, i.total_amount - i.paid_amount), 0),
    [childInvoices]
  );

  const childHomework = useMemo(() => {
    if (!child) return [];
    return homework.filter(
      (h) =>
        h.class_id === child.class_id &&
        h.section_id === child.section_id &&
        (hwSubjectFilter === "all" || h.subject_name === hwSubjectFilter)
    );
  }, [homework, child, hwSubjectFilter]);

  const hwSubjects = useMemo(() => {
    if (!child) return [];
    return Array.from(
      new Set(
        homework
          .filter((h) => h.class_id === child.class_id && h.section_id === child.section_id)
          .map((h) => h.subject_name)
      )
    );
  }, [homework, child]);

  const childTimetable = useMemo(() => {
    if (!child) return new Map<string, (typeof timetable)[number]>();
    const map = new Map<string, (typeof timetable)[number]>();
    for (const t of timetable) {
      if (t.class_id === child.class_id && t.section_id === child.section_id) {
        map.set(`${t.day_of_week}:${t.period_no}`, t);
      }
    }
    return map;
  }, [timetable, child]);

  const childTransport = transport.find((t) => t.student_id === child?.student_id) ?? null;
  const unreadNoticeCount = notices.filter((n) => !n.is_read).length;

  return (
    <div className="space-y-4">
      {/* Header + Child Selector */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Parent / Student Portal</h1>
          <p className="text-xs text-slate-600">
            {parentName} ({parentContact}) &middot; Academic Year {academicYearBs} BS
          </p>
        </div>

        {childrenList.length > 1 && (
          <select
            value={selectedChildId}
            onChange={(e) => setSelectedChildId(Number(e.target.value))}
            className="erp-select w-60"
          >
            {childrenList.map((c) => (
              <option key={c.student_id} value={c.student_id}>
                {c.full_name} — {c.class_name} ({c.section_name})
              </option>
            ))}
          </select>
        )}
      </div>

      {!child ? (
        <div className="erp-card p-6 text-xs text-slate-600">
          No students are linked to this account yet. Please contact the school office.
        </div>
      ) : (
        <>
          {/* Student Summary Strip */}
          <div className="erp-card p-3.5 grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div>
              <div className="text-slate-500">Student</div>
              <div className="font-bold text-slate-900 mt-0.5">{child.full_name}</div>
              <div className="text-xs text-slate-600">
                {child.class_name} ({child.section_name}) · Roll {child.roll_no}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Attendance</div>
              <div className="text-base font-bold text-slate-900 mt-0.5">
                {attSummary.pct !== null ? `${attSummary.pct}%` : "—"}
              </div>
              <div className="text-xs text-slate-600">
                {attSummary.p}P / {attSummary.a}A / {attSummary.l}L
              </div>
            </div>
            <div>
              <div className="text-slate-500">Pending Fee Dues</div>
              <div
                className={`text-base font-bold mt-0.5 ${
                  childDueTotal > 0 ? "text-red-700" : "text-emerald-700"
                }`}
              >
                {formatNpr(childDueTotal)}
              </div>
              <div className="text-xs text-slate-600">
                {childDueTotal > 0 ? "Please clear at school office" : "All dues cleared"}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Unread Notices</div>
              <div className="text-base font-bold text-slate-900 mt-0.5">{unreadNoticeCount}</div>
              <div className="text-xs text-slate-600">{notices.length} total active</div>
            </div>
          </div>

          {/* Portal Tabs */}
          <div className="flex flex-wrap gap-1 border-b border-slate-200 text-xs font-semibold">
            {(
              [
                ["overview", `Notices & Events${unreadNoticeCount > 0 ? ` (${unreadNoticeCount} New)` : ""}`],
                ["homework", `Homework (${childHomework.length})`],
                ["attendance", "Attendance"],
                ["fees", "Fees & Receipts"],
                ["results", "Exams & Results"],
                ["timetable", "Timetable & Bus"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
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

          {/* TAB 1: NOTICES & EVENTS */}
          {tab === "overview" && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 space-y-2.5">
                <h2 className="text-xs font-bold uppercase text-slate-900">School Notices</h2>
                {notices.length === 0 ? (
                  <div className="erp-card p-5 text-xs text-slate-500">No active notices.</div>
                ) : (
                  notices.map((n) => (
                    <div
                      key={n.id}
                      className={`erp-card p-4 space-y-2 ${
                        n.is_pinned ? "border-l-4 border-l-[#1B2A4A]" : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {n.is_pinned && <Pin className="w-3.5 h-3.5 text-[#1B2A4A]" />}
                            <span className="font-bold text-sm text-slate-900">{n.title}</span>
                            {!n.is_read && (
                              <span className="px-1.5 py-0.5 text-[0.6875rem] font-bold bg-red-600 text-white rounded">
                                NEW
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500">
                            {formatDualDate(n.published_date_ad)}
                          </div>
                        </div>
                        {!n.is_read && (
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() =>
                              startTransition(async () => {
                                await markNoticeReadAction(n.id);
                              })
                            }
                            className="erp-btn-secondary py-1 px-2 text-xs"
                          >
                            <Check className="w-3 h-3" />
                            Mark Read
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-slate-700 whitespace-pre-wrap">{n.body}</p>
                      {n.attachment_url && (
                        <a
                          href={n.attachment_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B2A4A] hover:underline"
                        >
                          <Paperclip className="w-3.5 h-3.5" />
                          View Attachment
                        </a>
                      )}
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-2.5">
                <h2 className="text-xs font-bold uppercase text-slate-900">
                  Upcoming Holidays &amp; Events
                </h2>
                <div className="erp-card divide-y divide-slate-200">
                  {events.length === 0 ? (
                    <div className="p-4 text-xs text-slate-500">No upcoming events scheduled.</div>
                  ) : (
                    events.map((ev) => (
                      <div key={ev.id} className="p-3 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900">{ev.title}</span>
                          <span className="px-1.5 py-0.5 text-[0.6875rem] bg-slate-100 border border-slate-300 rounded capitalize">
                            {ev.event_type}
                          </span>
                        </div>
                        <div className="text-xs text-slate-600 mt-0.5">
                          {formatDualDate(ev.event_date_ad)}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: HOMEWORK */}
          {tab === "homework" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs text-slate-600">
                  Showing homework for <strong>{child.class_name} ({child.section_name})</strong>
                </div>
                <select
                  value={hwSubjectFilter}
                  onChange={(e) => setHwSubjectFilter(e.target.value)}
                  className="erp-select w-48"
                >
                  <option value="all">All Subjects</option>
                  {hwSubjects.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              {childHomework.length === 0 ? (
                <div className="erp-card p-6 text-center text-xs text-slate-500">
                  No homework assigned yet.
                </div>
              ) : (
                childHomework.map((hw) => {
                  const sub = submissions.find(
                    (s) => s.homework_id === hw.id && s.student_id === child.student_id
                  );
                  const isDone = sub?.status === "done";
                  const isOverdue = !isDone && hw.due_date_ad < todayAd;
                  const isToday = hw.due_date_ad === todayAd;
                  const isJuniorClass = child.class_sort_order <= 8;

                  return (
                    <div
                      key={hw.id}
                      className={`erp-card p-4 space-y-2 ${
                        isOverdue ? "border-l-4 border-l-red-600" : ""
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-1.5 py-0.5 text-[0.6875rem] font-semibold bg-slate-100 border border-slate-300 rounded">
                              {hw.subject_name}
                            </span>
                            <span className="font-bold text-sm text-slate-900">{hw.title}</span>
                            {isOverdue && (
                              <span className="px-1.5 py-0.5 text-[0.6875rem] font-bold bg-red-600 text-white rounded">
                                OVERDUE
                              </span>
                            )}
                            {isToday && !isDone && (
                              <span className="px-1.5 py-0.5 text-[0.6875rem] font-bold bg-amber-600 text-white rounded">
                                DUE TODAY
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            Due: <strong>{formatDualDate(hw.due_date_ad)}</strong> &middot; Teacher:{" "}
                            {hw.teacher_name}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () => {
                              await markHomeworkDoneByParentAction({
                                homework_id: hw.id,
                                student_id: child.student_id,
                                done: !isDone,
                                confirmed_by_parent: !isDone && isJuniorClass,
                              });
                            })
                          }
                          className={isDone ? "erp-btn-secondary" : "erp-btn-accent"}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {isDone
                            ? "Completed (Undo)"
                            : isJuniorClass
                              ? "Mark Done (Parent Confirm)"
                              : "Mark as Done"}
                        </button>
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
                          Download Worksheet
                        </a>
                      )}
                      {sub?.teacher_remark && (
                        <div className="p-2 bg-slate-50 border border-slate-200 rounded text-xs">
                          <strong>Teacher Remark:</strong> {sub.teacher_remark}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 3: ATTENDANCE */}
          {tab === "attendance" && (
            <div className="erp-card overflow-x-auto">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th>Date (BS / AD)</th>
                    <th>Status</th>
                    <th>Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {childAtt.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="text-center text-slate-500 py-8">
                        No attendance recorded yet.
                      </td>
                    </tr>
                  ) : (
                    childAtt.map((a, idx) => (
                      <tr key={idx}>
                        <td>{formatDualDate(a.date_ad)}</td>
                        <td>
                          <span
                            className={`px-1.5 py-0.5 text-xs font-semibold rounded border capitalize ${
                              a.status === "present"
                                ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                                : a.status === "absent"
                                  ? "bg-red-50 text-red-800 border-red-300"
                                  : "bg-amber-50 text-amber-800 border-amber-300"
                            }`}
                          >
                            {a.status}
                          </span>
                        </td>
                        <td>{a.remarks ?? "—"}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 4: FEES & RECEIPTS */}
          {tab === "fees" && (
            <div className="space-y-4">
              <div className="erp-card overflow-x-auto">
                <div className="px-3.5 py-2 border-b border-slate-200 text-xs font-bold uppercase text-slate-900">
                  Fee Bills ({childInvoices.length})
                </div>
                <table className="erp-table">
                  <thead>
                    <tr>
                      <th>Bill No</th>
                      <th>Month (BS)</th>
                      <th>Due Date</th>
                      <th>Total</th>
                      <th>Paid</th>
                      <th>Due</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {childInvoices.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-center text-slate-500 py-6">
                          No fee bills issued yet.
                        </td>
                      </tr>
                    ) : (
                      childInvoices.map((inv) => (
                        <tr key={inv.id}>
                          <td className="font-mono">{inv.bill_no}</td>
                          <td className="font-semibold">{inv.month_bs}</td>
                          <td>{formatDualDate(inv.due_date_ad)}</td>
                          <td>{formatNpr(inv.total_amount)}</td>
                          <td className="text-emerald-700">{formatNpr(inv.paid_amount)}</td>
                          <td className="font-bold text-red-700">
                            {formatNpr(Math.max(0, inv.total_amount - inv.paid_amount))}
                          </td>
                          <td className="capitalize font-semibold">{inv.status}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="erp-card overflow-x-auto">
                <div className="px-3.5 py-2 border-b border-slate-200 text-xs font-bold uppercase text-slate-900">
                  Payment Receipts ({childPayments.length})
                </div>
                <table className="erp-table">
                  <thead>
                    <tr>
                      <th>Receipt No</th>
                      <th>Date (BS / AD)</th>
                      <th>Mode</th>
                      <th>Amount Paid</th>
                      <th className="text-right">Print</th>
                    </tr>
                  </thead>
                  <tbody>
                    {childPayments.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="text-center text-slate-500 py-6">
                          No payments recorded yet.
                        </td>
                      </tr>
                    ) : (
                      childPayments.map((p) => (
                        <tr key={p.id}>
                          <td className="font-mono font-semibold">{p.receipt_no}</td>
                          <td>{formatDualDate(p.paid_at)}</td>
                          <td className="capitalize">{p.payment_mode}</td>
                          <td className="font-bold text-emerald-800">
                            {formatNpr(p.amount_paid)}
                          </td>
                          <td className="text-right">
                            <Link
                              href={`/fees/receipt/${p.id}`}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B2A4A] hover:underline"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              Receipt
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

          {/* TAB 5: EXAMS & RESULTS */}
          {tab === "results" && (
            <div className="space-y-3">
              {exams.length === 0 ? (
                <div className="erp-card p-6 text-center text-xs text-slate-500">
                  No examinations scheduled yet.
                </div>
              ) : (
                exams.map((ex) => {
                  const exMarks = marks.filter(
                    (m) => m.exam_id === ex.id && m.student_id === child.student_id
                  );
                  return (
                    <div key={ex.id} className="erp-card p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                        <div>
                          <div className="font-bold text-sm text-slate-900">{ex.name}</div>
                          <div className="text-xs text-slate-500">
                            {formatDualDate(ex.start_date_ad)} to {formatDualDate(ex.end_date_ad)}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Link
                            href={`/exams/admit-card/${ex.id}/${child.student_id}`}
                            className="erp-btn-secondary py-1 px-2.5 text-xs"
                          >
                            <IdCard className="w-3.5 h-3.5" />
                            Admit Card
                          </Link>
                          {ex.is_published && exMarks.length > 0 && (
                            <Link
                              href={`/exams/report-card/${ex.id}/${child.student_id}`}
                              className="erp-btn-primary py-1 px-2.5 text-xs"
                            >
                              <FileSpreadsheet className="w-3.5 h-3.5" />
                              Report Card
                            </Link>
                          )}
                        </div>
                      </div>

                      {!ex.is_published ? (
                        <p className="text-xs text-slate-500">
                          Results not published yet. Admit card is available above.
                        </p>
                      ) : exMarks.length === 0 ? (
                        <p className="text-xs text-slate-500">No marks recorded for this exam.</p>
                      ) : (
                        <table className="erp-table">
                          <thead>
                            <tr>
                              <th>Subject</th>
                              <th>Marks</th>
                              <th>Grade</th>
                              <th>GPA</th>
                            </tr>
                          </thead>
                          <tbody>
                            {exMarks.map((m, i) => (
                              <tr key={i}>
                                <td className="font-medium">{m.subject_name}</td>
                                <td>
                                  {m.is_absent ? "Absent" : `${m.marks_obtained} / ${m.full_marks}`}
                                </td>
                                <td className="font-bold">{m.grade}</td>
                                <td>{m.gpa.toFixed(2)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 6: TIMETABLE & TRANSPORT */}
          {tab === "timetable" && (
            <div className="space-y-4">
              {childTransport && (
                <div className="erp-card p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-3">
                    <Bus className="w-5 h-5 text-[#1B2A4A]" />
                    <div>
                      <div className="font-bold text-slate-900">
                        School Bus Route: {childTransport.route_name} ({childTransport.vehicle_no})
                      </div>
                      <div className="text-slate-600">
                        Driver: {childTransport.driver_name} ({childTransport.driver_phone})
                        {childTransport.pickup_point
                          ? ` · Stop: ${childTransport.pickup_point}`
                          : ""}
                      </div>
                    </div>
                  </div>
                  <div className="font-bold text-slate-900">
                    {formatNpr(childTransport.monthly_fee)} / month
                  </div>
                </div>
              )}

              <div className="erp-card overflow-x-auto">
                <table className="erp-table">
                  <thead>
                    <tr>
                      <th>Day</th>
                      {[1, 2, 3, 4, 5, 6, 7].map((p) => (
                        <th key={p}>Period {p}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {DAYS.map((day) => (
                      <tr key={day}>
                        <td className="font-bold bg-slate-50">{day}</td>
                        {[1, 2, 3, 4, 5, 6, 7].map((p) => {
                          const slot = childTimetable.get(`${day}:${p}`);
                          return (
                            <td key={p} className="text-xs">
                              {slot ? (
                                <>
                                  <div className="font-semibold text-slate-900">
                                    {slot.subject_name}
                                  </div>
                                  <div className="text-xs text-slate-600">
                                    {slot.teacher_name}
                                  </div>
                                  <div className="text-[0.6875rem] text-slate-500">
                                    {slot.start_time}–{slot.end_time}
                                  </div>
                                </>
                              ) : (
                                "—"
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
