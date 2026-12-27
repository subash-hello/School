"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Download,
  Plus,
  Printer,
  Receipt,
  Search,
  Trash2,
  Zap,
} from "lucide-react";
import { BS_MONTHS, formatDualDate, formatNpr } from "@/lib/bs-date";
import {
  collectFeePaymentAction,
  createExpenseAction,
  deleteExpenseAction,
  deleteFeeStructureAction,
  deleteStudentDiscountAction,
  generateMonthlyBillsAction,
  saveFeeStructureAction,
  saveStudentDiscountAction,
} from "./actions";

type FeeTab = "collect" | "billing" | "structures" | "dues" | "collections" | "expenses";

interface StudentOption {
  id: number;
  admission_no: string;
  full_name: string;
  guardian_name: string;
  guardian_phone: string;
  class_id: number;
  class_name: string;
  section_name: string;
  roll_no: number;
}

interface StructureRow {
  id: number;
  class_id: number;
  fee_head_id: number;
  amount: number;
  class_name: string;
  fee_head_name: string;
  frequency: string;
}

interface DiscountRow {
  id: number;
  student_id: number;
  title: string;
  discount_type: "fixed" | "percent";
  value: number;
  student_name: string;
  admission_no: string;
}

interface InvoiceRow {
  id: number;
  bill_no: string;
  student_id: number;
  class_id: number;
  class_name: string;
  section_name: string;
  student_name: string;
  admission_no: string;
  guardian_phone: string;
  month_bs: string;
  due_date_ad: string;
  subtotal: number;
  discount_amount: number;
  fine_amount: number;
  total_amount: number;
  paid_amount: number;
  status: string;
  items: Array<{ fee_head_name: string; amount: number }>;
}

interface PaymentRow {
  id: number;
  receipt_no: string;
  invoice_id: number;
  student_id: number;
  student_name: string;
  admission_no: string;
  bill_no: string;
  month_bs: string;
  amount_paid: number;
  fine_paid: number;
  payment_mode: string;
  reference_no: string | null;
  collector_name: string;
  paid_at: string;
}

interface ExpenseRow {
  id: number;
  voucher_no: string | null;
  category: string;
  title: string;
  amount: number;
  expense_date_ad: string;
  payment_mode: string;
  remarks: string | null;
}

export function FeesClient({
  initialTab,
  isSuperAdmin,
  academicYearId,
  academicYearBs,
  todayAd,
  currentBsMonth,
  lateFeePerDay,
  classes,
  feeHeads,
  structures,
  students,
  discounts,
  invoices,
  payments,
  expenses,
  totalSalariesPaid,
}: {
  initialTab?: string;
  isSuperAdmin: boolean;
  academicYearId: number;
  academicYearBs: string;
  todayAd: string;
  currentBsMonth: string;
  lateFeePerDay: number;
  classes: Array<{ id: number; name: string }>;
  feeHeads: Array<{ id: number; name: string; frequency: string }>;
  structures: StructureRow[];
  students: StudentOption[];
  discounts: DiscountRow[];
  invoices: InvoiceRow[];
  payments: PaymentRow[];
  expenses: ExpenseRow[];
  totalSalariesPaid: number;
}) {
  const validTabs: FeeTab[] = [
    "collect",
    "billing",
    "structures",
    "dues",
    "collections",
    "expenses",
  ];
  const [tab, setTab] = useState<FeeTab>(
    validTabs.includes(initialTab as FeeTab) ? (initialTab as FeeTab) : "collect"
  );
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    text: string;
    receiptId?: number;
  } | null>(null);

  // Collect Fee state
  const [studentQuery, setStudentQuery] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState<number>(students[0]?.id ?? 0);
  const [activeInvoiceId, setActiveInvoiceId] = useState<number>(0);
  const [payAmount, setPayAmount] = useState<number>(0);
  const [fineAmount, setFineAmount] = useState<number>(0);
  const [payMode, setPayMode] = useState<"cash" | "bank" | "esewa" | "khalti" | "cheque">("cash");
  const [payRef, setPayRef] = useState("");
  const [payRemarks, setPayRemarks] = useState("");

  // Billing state
  const [billMonth, setBillMonth] = useState<string>(currentBsMonth || BS_MONTHS[0]);
  const [billClassId, setBillClassId] = useState<number>(0); // 0 = all classes
  const [billDueDate, setBillDueDate] = useState<string>(todayAd);
  const [incMonthly, setIncMonthly] = useState(true);
  const [incOneTime, setIncOneTime] = useState(false);
  const [incTerm, setIncTerm] = useState(false);
  const [incAnnual, setIncAnnual] = useState(false);

  // Structure & Discount state
  const [stClassId, setStClassId] = useState<number>(classes[0]?.id ?? 0);
  const [stHeadId, setStHeadId] = useState<number>(feeHeads[0]?.id ?? 0);
  const [stAmount, setStAmount] = useState<number>(2500);

  const [discStudentId, setDiscStudentId] = useState<number>(students[0]?.id ?? 0);
  const [discTitle, setDiscTitle] = useState("Merit Scholarship");
  const [discType, setDiscType] = useState<"fixed" | "percent">("percent");
  const [discValue, setDiscValue] = useState<number>(25);

  // Dues filter
  const [duesClassId, setDuesClassId] = useState<number>(0);
  const [duesMonth, setDuesMonth] = useState<string>("all");

  // Collection report filter
  const [colFrom, setColFrom] = useState<string>(todayAd.slice(0, 7) + "-01");
  const [colTo, setColTo] = useState<string>(todayAd);

  // Expense form
  const [exVoucher, setExVoucher] = useState("");
  const [exCat, setExCat] = useState<
    "salary" | "rent" | "electricity" | "water" | "maintenance" | "stationery" | "transport" | "misc"
  >("electricity");
  const [exTitle, setExTitle] = useState("");
  const [exAmount, setExAmount] = useState<number>(0);
  const [exDate, setExDate] = useState<string>(todayAd);
  const [exMode, setExMode] = useState<"cash" | "bank" | "esewa" | "khalti" | "cheque">("cash");
  const [exRemarks, setExRemarks] = useState("");

  // KPI calculations
  const totalCollectedAll = useMemo(
    () => payments.reduce((sum, p) => sum + p.amount_paid, 0),
    [payments]
  );
  const totalDuesAll = useMemo(
    () =>
      invoices
        .filter((i) => i.status === "unpaid" || i.status === "partial")
        .reduce((sum, i) => sum + Math.max(0, i.total_amount - i.paid_amount), 0),
    [invoices]
  );
  const totalExpensesAll = useMemo(
    () => expenses.reduce((sum, e) => sum + e.amount, 0),
    [expenses]
  );

  // Filtered students for collector search
  const matchedStudents = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    if (!q) return students.slice(0, 40);
    return students.filter(
      (s) =>
        s.full_name.toLowerCase().includes(q) ||
        s.admission_no.toLowerCase().includes(q) ||
        s.guardian_phone.includes(q) ||
        String(s.roll_no).includes(q)
    );
  }, [students, studentQuery]);

  const selectedStudent = students.find((s) => s.id === selectedStudentId) ?? null;
  const studentInvoices = useMemo(
    () => invoices.filter((i) => i.student_id === selectedStudentId),
    [invoices, selectedStudentId]
  );

  function selectInvoiceForPayment(inv: InvoiceRow) {
    const due = Math.max(0, inv.total_amount - inv.paid_amount);
    // Calculate overdue late fine automatically if past due date
    let autoFine = 0;
    if (lateFeePerDay > 0 && inv.due_date_ad < todayAd && inv.fine_amount === 0) {
      const d1 = new Date(inv.due_date_ad);
      const d2 = new Date(todayAd);
      const daysOverdue = Math.max(0, Math.floor((d2.getTime() - d1.getTime()) / 86400000));
      autoFine = daysOverdue * lateFeePerDay;
    }
    setActiveInvoiceId(inv.id);
    setFineAmount(autoFine);
    setPayAmount(Number((due + autoFine).toFixed(2)));
    setFeedback(null);
  }

  const activeInvoice = studentInvoices.find((i) => i.id === activeInvoiceId) ?? null;

  // Dues computations
  const unpaidInvoices = useMemo(
    () =>
      invoices.filter((i) => {
        if (i.status !== "unpaid" && i.status !== "partial") return false;
        if (duesClassId && i.class_id !== duesClassId) return false;
        if (duesMonth !== "all" && i.month_bs !== duesMonth) return false;
        return true;
      }),
    [invoices, duesClassId, duesMonth]
  );

  const classDuesSummary = useMemo(() => {
    const map = new Map<
      number,
      { class_name: string; bills: number; billed: number; paid: number; due: number }
    >();
    for (const inv of unpaidInvoices) {
      const cur = map.get(inv.class_id) ?? {
        class_name: inv.class_name,
        bills: 0,
        billed: 0,
        paid: 0,
        due: 0,
      };
      cur.bills++;
      cur.billed += inv.total_amount;
      cur.paid += inv.paid_amount;
      cur.due += Math.max(0, inv.total_amount - inv.paid_amount);
      map.set(inv.class_id, cur);
    }
    return Array.from(map.values());
  }, [unpaidInvoices]);

  // Collection Report filtered
  const filteredPayments = useMemo(
    () =>
      payments.filter((p) => {
        const d = p.paid_at.slice(0, 10);
        if (colFrom && d < colFrom) return false;
        if (colTo && d > colTo) return false;
        return true;
      }),
    [payments, colFrom, colTo]
  );

  const filteredCollectionTotal = useMemo(
    () => filteredPayments.reduce((s, p) => s + p.amount_paid, 0),
    [filteredPayments]
  );

  return (
    <div className="space-y-4">
      {/* Header + Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 no-print">
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            Fees &amp; Accounts — Year {academicYearBs} BS
          </h1>
          <p className="text-xs text-slate-600">
            Fee structures, 1-click monthly billing, fee collection &amp; receipts, dues reports, and expense ledger (all in NPR).
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <div className="px-2.5 py-1 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded">
            Collected: <strong>{formatNpr(totalCollectedAll)}</strong>
          </div>
          <div className="px-2.5 py-1 bg-red-50 border border-red-300 text-red-900 rounded">
            Pending Dues: <strong>{formatNpr(totalDuesAll)}</strong>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-slate-200 text-xs font-semibold no-print">
        {(
          [
            ["collect", "Collect Fee"],
            ["billing", "Monthly Billing"],
            ["structures", "Fee Structure & Discounts"],
            ["dues", `Dues Report (${invoices.filter((i) => i.status === "unpaid" || i.status === "partial").length})`],
            ["collections", "Collection Report"],
            ["expenses", "Expenses & P&L"],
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
                : "border-transparent text-slate-500 hover:text-slate-900"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {feedback && (
        <div
          className={`p-3 text-xs rounded border flex flex-wrap items-center justify-between gap-2 no-print ${
            feedback.type === "error"
              ? "bg-red-50 border-red-300 text-red-800"
              : "bg-emerald-50 border-emerald-300 text-emerald-900"
          }`}
        >
          <span>{feedback.text}</span>
          {feedback.receiptId && (
            <Link
              href={`/fees/receipt/${feedback.receiptId}`}
              className="erp-btn-primary py-1 px-2.5 text-xs"
            >
              <Printer className="w-3.5 h-3.5" />
              Print A4 Receipt
            </Link>
          )}
        </div>
      )}

      {/* TAB 1: COLLECT FEE */}
      {tab === "collect" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Student Picker */}
          <div className="erp-card p-3 space-y-2.5 h-fit">
            <h2 className="text-xs font-bold uppercase text-slate-900">1. Select Student</h2>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={studentQuery}
                onChange={(e) => setStudentQuery(e.target.value)}
                placeholder="Search name, adm no, roll, phone..."
                className="erp-input pl-8"
              />
            </div>
            <div className="max-h-96 overflow-y-auto divide-y divide-slate-200 border border-slate-200 rounded">
              {matchedStudents.map((s) => {
                const stDue = invoices
                  .filter(
                    (i) =>
                      i.student_id === s.id &&
                      (i.status === "unpaid" || i.status === "partial")
                  )
                  .reduce((acc, i) => acc + Math.max(0, i.total_amount - i.paid_amount), 0);
                const selected = s.id === selectedStudentId;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setSelectedStudentId(s.id);
                      setActiveInvoiceId(0);
                    }}
                    className={`w-full text-left p-2.5 text-xs flex items-center justify-between gap-2 cursor-pointer ${
                      selected ? "bg-[#1B2A4A] text-white" : "hover:bg-slate-50 text-slate-900"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{s.full_name}</div>
                      <div className={`text-xs ${selected ? "text-slate-300" : "text-slate-500"}`}>
                        {s.class_name} ({s.section_name}) · Roll {s.roll_no}
                      </div>
                    </div>
                    <div
                      className={`text-xs font-bold whitespace-nowrap ${
                        stDue > 0
                          ? selected
                            ? "text-amber-300"
                            : "text-red-700"
                          : selected
                            ? "text-emerald-300"
                            : "text-emerald-700"
                      }`}
                    >
                      {stDue > 0 ? formatNpr(stDue) : "Clear"}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Student Dues & Payment Form */}
          <div className="lg:col-span-2 space-y-4">
            {!selectedStudent ? (
              <div className="erp-card p-6 text-xs text-slate-500">
                Select a student on the left to view dues and collect fees.
              </div>
            ) : (
              <>
                <div className="erp-card p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5 mb-3">
                    <div>
                      <div className="font-bold text-sm text-slate-900">
                        {selectedStudent.full_name} ({selectedStudent.admission_no})
                      </div>
                      <div className="text-xs text-slate-600">
                        {selectedStudent.class_name} ({selectedStudent.section_name}) · Roll{" "}
                        {selectedStudent.roll_no} · Guardian: {selectedStudent.guardian_name} (
                        {selectedStudent.guardian_phone})
                      </div>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="erp-table">
                      <thead>
                        <tr>
                          <th>Bill No</th>
                          <th>Month (BS)</th>
                          <th>Total</th>
                          <th>Paid</th>
                          <th>Due</th>
                          <th>Status</th>
                          <th className="text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {studentInvoices.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="text-center text-slate-500 py-6">
                              No bills generated for this student yet. Go to{" "}
                              <strong>Monthly Billing</strong> to generate bills.
                            </td>
                          </tr>
                        ) : (
                          studentInvoices.map((inv) => {
                            const due = Math.max(0, inv.total_amount - inv.paid_amount);
                            const isSelected = inv.id === activeInvoiceId;
                            return (
                              <tr
                                key={inv.id}
                                className={isSelected ? "bg-slate-100" : ""}
                              >
                                <td className="font-mono">{inv.bill_no}</td>
                                <td className="font-semibold">{inv.month_bs}</td>
                                <td>{formatNpr(inv.total_amount)}</td>
                                <td className="text-emerald-700">{formatNpr(inv.paid_amount)}</td>
                                <td className="font-bold text-red-700">{formatNpr(due)}</td>
                                <td className="capitalize font-semibold">{inv.status}</td>
                                <td className="text-right">
                                  {due > 0 ? (
                                    <button
                                      type="button"
                                      onClick={() => selectInvoiceForPayment(inv)}
                                      className="erp-btn-accent py-1 px-2 text-xs"
                                    >
                                      <Receipt className="w-3 h-3" />
                                      Collect
                                    </button>
                                  ) : (
                                    <span className="text-emerald-700 inline-flex items-center gap-1 text-xs">
                                      <CheckCircle2 className="w-3.5 h-3.5" /> Paid
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Payment Entry Card */}
                {activeInvoice && (
                  <div className="erp-card p-4 border-2 border-[#1B2A4A] space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                      <h3 className="text-xs font-bold uppercase text-slate-900">
                        Collect Payment — {activeInvoice.bill_no} ({activeInvoice.month_bs} BS)
                      </h3>
                      <span className="text-xs text-slate-600">
                        Due Date: {formatDualDate(activeInvoice.due_date_ad)}
                      </span>
                    </div>

                    <div className="text-xs bg-slate-50 border border-slate-200 rounded p-2.5 space-y-1">
                      {activeInvoice.items.map((it, idx) => (
                        <div key={idx} className="flex justify-between">
                          <span>{it.fee_head_name}</span>
                          <span>{formatNpr(it.amount)}</span>
                        </div>
                      ))}
                      {activeInvoice.discount_amount > 0 && (
                        <div className="flex justify-between text-emerald-700">
                          <span>Scholarship / Discount</span>
                          <span>-{formatNpr(activeInvoice.discount_amount)}</span>
                        </div>
                      )}
                      <div className="flex justify-between font-bold border-t border-slate-300 pt-1">
                        <span>Remaining Balance (before new fine)</span>
                        <span>
                          {formatNpr(
                            Math.max(0, activeInvoice.total_amount - activeInvoice.paid_amount)
                          )}
                        </span>
                      </div>
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        startTransition(async () => {
                          const res = await collectFeePaymentAction({
                            invoice_id: activeInvoice.id,
                            amount_paid: payAmount,
                            fine_paid: fineAmount,
                            payment_mode: payMode,
                            reference_no: payRef,
                            remarks: payRemarks,
                          });
                          if (res.error) {
                            setFeedback({ type: "error", text: res.error });
                          } else {
                            setFeedback({
                              type: "success",
                              text: `Fee collected! Receipt ${res.receiptNo} generated.`,
                              receiptId: res.paymentId,
                            });
                            setActiveInvoiceId(0);
                            setPayRef("");
                            setPayRemarks("");
                          }
                        });
                      }}
                      className="grid grid-cols-1 sm:grid-cols-3 gap-3"
                    >
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Late Fine (NPR)
                        </label>
                        <input
                          type="number"
                          min={0}
                          step="0.5"
                          value={fineAmount}
                          onChange={(e) => {
                            const f = Number(e.target.value);
                            setFineAmount(f);
                            const baseDue = Math.max(
                              0,
                              activeInvoice.total_amount - activeInvoice.paid_amount
                            );
                            setPayAmount(Number((baseDue + f).toFixed(2)));
                          }}
                          className="erp-input"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Amount Receiving Now (NPR) *
                        </label>
                        <input
                          type="number"
                          required
                          min={1}
                          step="0.5"
                          value={payAmount}
                          onChange={(e) => setPayAmount(Number(e.target.value))}
                          className="erp-input font-bold"
                        />
                        <div className="text-[0.6875rem] text-slate-500 mt-0.5">
                          Partial payment allowed
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Payment Mode *
                        </label>
                        <select
                          value={payMode}
                          onChange={(e) =>
                            setPayMode(
                              e.target.value as "cash" | "bank" | "esewa" | "khalti" | "cheque"
                            )
                          }
                          className="erp-select"
                        >
                          <option value="cash">Cash</option>
                          <option value="esewa">eSewa</option>
                          <option value="khalti">Khalti</option>
                          <option value="bank">Bank / ConnectIPS</option>
                          <option value="cheque">Cheque</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Ref / Txn No (optional)
                        </label>
                        <input
                          value={payRef}
                          onChange={(e) => setPayRef(e.target.value)}
                          placeholder="eSewa / Bank Ref"
                          className="erp-input"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Remarks
                        </label>
                        <input
                          value={payRemarks}
                          onChange={(e) => setPayRemarks(e.target.value)}
                          placeholder="Optional note"
                          className="erp-input"
                        />
                      </div>
                      <div className="sm:col-span-3 flex justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setActiveInvoiceId(0)}
                          className="erp-btn-secondary"
                        >
                          Cancel
                        </button>
                        <button type="submit" disabled={isPending} className="erp-btn-primary">
                          <Receipt className="w-3.5 h-3.5" />
                          {isPending ? "Recording..." : "Receive Fee & Generate Receipt"}
                        </button>
                      </div>
                    </form>
                  </div>
                )}

                {/* Student Receipt History */}
                <div className="erp-card overflow-x-auto">
                  <div className="px-3.5 py-2 border-b border-slate-200 text-xs font-bold text-slate-900 uppercase">
                    Recent Receipts for {selectedStudent.full_name}
                  </div>
                  <table className="erp-table">
                    <thead>
                      <tr>
                        <th>Receipt No</th>
                        <th>Date (BS / AD)</th>
                        <th>Month</th>
                        <th>Mode</th>
                        <th>Amount</th>
                        <th className="text-right">Print</th>
                      </tr>
                    </thead>
                    <tbody>
                      {payments.filter((p) => p.student_id === selectedStudent.id).length === 0 ? (
                        <tr>
                          <td colSpan={6} className="text-center text-slate-500 py-5">
                            No payments collected yet for this student.
                          </td>
                        </tr>
                      ) : (
                        payments
                          .filter((p) => p.student_id === selectedStudent.id)
                          .map((p) => (
                            <tr key={p.id}>
                              <td className="font-mono font-semibold">{p.receipt_no}</td>
                              <td>{formatDualDate(p.paid_at)}</td>
                              <td>{p.month_bs}</td>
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
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: ONE-CLICK MONTHLY BILLING */}
      {tab === "billing" && (
        <div className="space-y-4">
          <div className="erp-card p-4 max-w-2xl space-y-3">
            <h2 className="text-xs font-bold uppercase text-slate-900">
              One-Click Monthly Bill Generation ({academicYearBs} BS)
            </h2>
            <p className="text-xs text-slate-600">
              Automatically applies each class&apos;s fee structure, student scholarships/discounts, and linked transport routes. Already-billed students for the chosen BS month are safely skipped.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const freqs: Array<"monthly" | "one_time" | "term" | "annual"> = [];
                if (incMonthly) freqs.push("monthly");
                if (incOneTime) freqs.push("one_time");
                if (incTerm) freqs.push("term");
                if (incAnnual) freqs.push("annual");

                startTransition(async () => {
                  const res = await generateMonthlyBillsAction({
                    academic_year_id: academicYearId,
                    month_bs: billMonth,
                    due_date_ad: billDueDate,
                    class_id: billClassId || null,
                    include_frequencies: freqs,
                  });
                  if (res.error) setFeedback({ type: "error", text: res.error });
                  else {
                    setFeedback({
                      type: "success",
                      text: `Generated ${res.created} bill(s) for ${billMonth} ${academicYearBs} BS. Skipped: ${res.skippedExisting} already billed, ${res.skippedNoStructure} missing class fee structure.`,
                    });
                  }
                });
              }}
              className="space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nepali Month (BS)
                  </label>
                  <select
                    value={billMonth}
                    onChange={(e) => setBillMonth(e.target.value)}
                    className="erp-select"
                  >
                    {BS_MONTHS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Target Class
                  </label>
                  <select
                    value={billClassId}
                    onChange={(e) => setBillClassId(Number(e.target.value))}
                    className="erp-select"
                  >
                    <option value={0}>All Classes</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Due Date (AD) — {formatDualDate(billDueDate)}
                  </label>
                  <input
                    type="date"
                    required
                    value={billDueDate}
                    onChange={(e) => setBillDueDate(e.target.value)}
                    className="erp-input"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-4 text-xs text-slate-700 pt-1">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={incMonthly}
                    onChange={(e) => setIncMonthly(e.target.checked)}
                  />
                  Monthly Fees (Tuition / Computer / Transport)
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={incOneTime}
                    onChange={(e) => setIncOneTime(e.target.checked)}
                  />
                  Admission / One-Time
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={incTerm}
                    onChange={(e) => setIncTerm(e.target.checked)}
                  />
                  Term / Exam
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={incAnnual}
                    onChange={(e) => setIncAnnual(e.target.checked)}
                  />
                  Annual
                </label>
              </div>

              <button type="submit" disabled={isPending} className="erp-btn-primary">
                <Zap className="w-3.5 h-3.5" />
                {isPending ? "Generating Bills..." : `Generate ${billMonth} Bills in One Click`}
              </button>
            </form>
          </div>

          <div className="erp-card overflow-x-auto">
            <div className="px-3.5 py-2 border-b border-slate-200 text-xs font-bold uppercase text-slate-900">
              Generated Invoices ({invoices.length})
            </div>
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Bill No</th>
                  <th>Month (BS)</th>
                  <th>Student</th>
                  <th>Class</th>
                  <th>Subtotal</th>
                  <th>Discount</th>
                  <th>Total</th>
                  <th>Paid</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {invoices.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="text-center text-slate-500 py-8">
                      No bills generated yet. Set up a Class Fee Structure first, then generate monthly bills above.
                    </td>
                  </tr>
                ) : (
                  invoices.slice(0, 50).map((inv) => (
                    <tr key={inv.id}>
                      <td className="font-mono">{inv.bill_no}</td>
                      <td className="font-semibold">{inv.month_bs}</td>
                      <td>
                        <div className="font-medium text-slate-900">{inv.student_name}</div>
                        <div className="text-xs text-slate-500">{inv.admission_no}</div>
                      </td>
                      <td>
                        {inv.class_name} ({inv.section_name})
                      </td>
                      <td>{formatNpr(inv.subtotal)}</td>
                      <td className="text-emerald-700">{formatNpr(inv.discount_amount)}</td>
                      <td className="font-semibold">{formatNpr(inv.total_amount)}</td>
                      <td>{formatNpr(inv.paid_amount)}</td>
                      <td className="capitalize font-semibold">{inv.status}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: FEE STRUCTURE & DISCOUNTS */}
      {tab === "structures" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Class Fee Structures */}
          <div className="space-y-3">
            <div className="erp-card p-4">
              <h2 className="text-xs font-bold uppercase text-slate-900 mb-3">
                Set Class Fee Structure ({academicYearBs} BS)
              </h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  startTransition(async () => {
                    const res = await saveFeeStructureAction({
                      academic_year_id: academicYearId,
                      class_id: stClassId || classes[0]?.id || 0,
                      fee_head_id: stHeadId || feeHeads[0]?.id || 0,
                      amount: stAmount,
                    });
                    if (res.error) setFeedback({ type: "error", text: res.error });
                    else setFeedback({ type: "success", text: "Fee structure saved." });
                  });
                }}
                className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end"
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Class
                  </label>
                  <select
                    value={stClassId}
                    onChange={(e) => setStClassId(Number(e.target.value))}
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
                    Fee Head
                  </label>
                  <select
                    value={stHeadId}
                    onChange={(e) => setStHeadId(Number(e.target.value))}
                    className="erp-select"
                  >
                    {feeHeads.map((fh) => (
                      <option key={fh.id} value={fh.id}>
                        {fh.name} ({fh.frequency})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Amount (NPR)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={stAmount}
                    onChange={(e) => setStAmount(Number(e.target.value))}
                    className="erp-input"
                  />
                </div>
                <div className="sm:col-span-3">
                  <button type="submit" disabled={isPending} className="erp-btn-primary">
                    <Plus className="w-3.5 h-3.5" />
                    Save Fee Amount
                  </button>
                </div>
              </form>
            </div>

            <div className="erp-card overflow-x-auto">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th>Class</th>
                    <th>Fee Head</th>
                    <th>Freq.</th>
                    <th>Amount (NPR)</th>
                    <th className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {structures.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center text-slate-500 py-6">
                        No class fee structures configured yet.
                      </td>
                    </tr>
                  ) : (
                    structures.map((s) => (
                      <tr key={s.id}>
                        <td className="font-semibold">{s.class_name}</td>
                        <td>{s.fee_head_name}</td>
                        <td className="capitalize text-xs">{s.frequency.replace("_", " ")}</td>
                        <td className="font-bold">{formatNpr(s.amount)}</td>
                        <td className="text-right">
                          <button
                            type="button"
                            onClick={() => {
                              if (!confirm("Remove this fee item?")) return;
                              startTransition(async () => {
                                await deleteFeeStructureAction(s.id);
                              });
                            }}
                            className="text-red-700 hover:text-red-900 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Student Scholarships / Discounts */}
          <div className="space-y-3">
            <div className="erp-card p-4">
              <h2 className="text-xs font-bold uppercase text-slate-900 mb-3">
                Student Scholarship / Discount ({academicYearBs} BS)
              </h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  startTransition(async () => {
                    const res = await saveStudentDiscountAction({
                      student_id: discStudentId || students[0]?.id || 0,
                      academic_year_id: academicYearId,
                      title: discTitle,
                      discount_type: discType,
                      value: discValue,
                    });
                    if (res.error) setFeedback({ type: "error", text: res.error });
                    else setFeedback({ type: "success", text: "Student discount saved." });
                  });
                }}
                className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
              >
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Student
                  </label>
                  <select
                    value={discStudentId}
                    onChange={(e) => setDiscStudentId(Number(e.target.value))}
                    className="erp-select"
                  >
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.full_name} — {s.class_name} ({s.section_name}) Roll {s.roll_no}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Scholarship / Discount Name
                  </label>
                  <input
                    required
                    value={discTitle}
                    onChange={(e) => setDiscTitle(e.target.value)}
                    className="erp-input"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Type
                    </label>
                    <select
                      value={discType}
                      onChange={(e) => setDiscType(e.target.value as "fixed" | "percent")}
                      className="erp-select"
                    >
                      <option value="percent">Percent (%)</option>
                      <option value="fixed">Fixed (NPR)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Value
                    </label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={discValue}
                      onChange={(e) => setDiscValue(Number(e.target.value))}
                      className="erp-input"
                    />
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <button type="submit" disabled={isPending} className="erp-btn-accent">
                    <Plus className="w-3.5 h-3.5" />
                    Save Student Discount
                  </button>
                </div>
              </form>
            </div>

            <div className="erp-card overflow-x-auto">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Scholarship</th>
                    <th>Discount</th>
                    <th className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {discounts.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="text-center text-slate-500 py-6">
                        No student discounts assigned yet.
                      </td>
                    </tr>
                  ) : (
                    discounts.map((d) => (
                      <tr key={d.id}>
                        <td>
                          <div className="font-semibold">{d.student_name}</div>
                          <div className="text-xs text-slate-500">{d.admission_no}</div>
                        </td>
                        <td>{d.title}</td>
                        <td className="font-bold text-emerald-700">
                          {d.discount_type === "percent" ? `${d.value}%` : formatNpr(d.value)}
                        </td>
                        <td className="text-right">
                          <button
                            type="button"
                            onClick={() => {
                              if (!confirm("Remove this student discount?")) return;
                              startTransition(async () => {
                                await deleteStudentDiscountAction(d.id);
                              });
                            }}
                            className="text-red-700 hover:text-red-900 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: DUES REPORT */}
      {tab === "dues" && (
        <div className="space-y-4">
          <div className="erp-card p-3 flex flex-wrap items-end justify-between gap-2 no-print">
            <div className="flex flex-wrap gap-2">
              <select
                value={duesClassId}
                onChange={(e) => setDuesClassId(Number(e.target.value))}
                className="erp-select w-44"
              >
                <option value={0}>All Classes</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                value={duesMonth}
                onChange={(e) => setDuesMonth(e.target.value)}
                className="erp-select w-40"
              >
                <option value="all">All BS Months</option>
                {BS_MONTHS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex gap-2">
              <a href="/api/fees/export?type=dues" className="erp-btn-secondary">
                <Download className="w-3.5 h-3.5" />
                Export Dues Excel
              </a>
              <button type="button" onClick={() => window.print()} className="erp-btn-secondary">
                <Printer className="w-3.5 h-3.5" />
                Print A4
              </button>
            </div>
          </div>

          {/* Class-wise Summary */}
          {classDuesSummary.length > 0 && (
            <div className="erp-card overflow-x-auto">
              <div className="px-3.5 py-2 border-b border-slate-200 text-xs font-bold uppercase text-slate-900">
                Class-Wise Dues Summary
              </div>
              <table className="erp-table">
                <thead>
                  <tr>
                    <th>Class</th>
                    <th>Unpaid Bills</th>
                    <th>Total Billed</th>
                    <th>Paid</th>
                    <th>Total Due (NPR)</th>
                  </tr>
                </thead>
                <tbody>
                  {classDuesSummary.map((c) => (
                    <tr key={c.class_name}>
                      <td className="font-semibold">{c.class_name}</td>
                      <td>{c.bills}</td>
                      <td>{formatNpr(c.billed)}</td>
                      <td className="text-emerald-700">{formatNpr(c.paid)}</td>
                      <td className="font-bold text-red-700">{formatNpr(c.due)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Student-wise Dues */}
          <div className="erp-card overflow-x-auto">
            <div className="px-3.5 py-2 border-b border-slate-200 text-xs font-bold uppercase text-slate-900">
              Student-Wise Pending Dues ({unpaidInvoices.length})
            </div>
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Bill No</th>
                  <th>Month</th>
                  <th>Student</th>
                  <th>Class</th>
                  <th>Guardian Phone</th>
                  <th>Total</th>
                  <th>Paid</th>
                  <th>Due (NPR)</th>
                </tr>
              </thead>
              <tbody>
                {unpaidInvoices.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center text-slate-500 py-8">
                      No pending dues for this filter.
                    </td>
                  </tr>
                ) : (
                  unpaidInvoices.map((inv) => (
                    <tr key={inv.id}>
                      <td className="font-mono">{inv.bill_no}</td>
                      <td>{inv.month_bs}</td>
                      <td className="font-semibold text-slate-900">{inv.student_name}</td>
                      <td>
                        {inv.class_name} ({inv.section_name})
                      </td>
                      <td className="font-mono">{inv.guardian_phone}</td>
                      <td>{formatNpr(inv.total_amount)}</td>
                      <td className="text-emerald-700">{formatNpr(inv.paid_amount)}</td>
                      <td className="font-bold text-red-700">
                        {formatNpr(Math.max(0, inv.total_amount - inv.paid_amount))}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: COLLECTION REPORT */}
      {tab === "collections" && (
        <div className="space-y-3">
          <div className="erp-card p-3 flex flex-wrap items-end justify-between gap-2 no-print">
            <div className="flex flex-wrap items-end gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">From</label>
                <input
                  type="date"
                  value={colFrom}
                  onChange={(e) => setColFrom(e.target.value)}
                  className="erp-input"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">To</label>
                <input
                  type="date"
                  value={colTo}
                  onChange={(e) => setColTo(e.target.value)}
                  className="erp-input"
                />
              </div>
              <div className="px-3 py-1.5 bg-emerald-50 border border-emerald-300 rounded text-xs font-bold text-emerald-900">
                Period Total: {formatNpr(filteredCollectionTotal)}
              </div>
            </div>

            <div className="flex gap-2">
              <a
                href={`/api/fees/export?type=collections&from=${colFrom}&to=${colTo}`}
                className="erp-btn-secondary"
              >
                <Download className="w-3.5 h-3.5" />
                Export Excel
              </a>
              <button type="button" onClick={() => window.print()} className="erp-btn-secondary">
                <Printer className="w-3.5 h-3.5" />
                Print A4
              </button>
            </div>
          </div>

          <div className="erp-card overflow-x-auto">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Receipt No</th>
                  <th>Date (BS / AD)</th>
                  <th>Student</th>
                  <th>Month</th>
                  <th>Mode</th>
                  <th>Collected By</th>
                  <th>Amount (NPR)</th>
                  <th className="text-right no-print">Print</th>
                </tr>
              </thead>
              <tbody>
                {filteredPayments.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center text-slate-500 py-8">
                      No collections in this date range.
                    </td>
                  </tr>
                ) : (
                  filteredPayments.map((p) => (
                    <tr key={p.id}>
                      <td className="font-mono font-semibold">{p.receipt_no}</td>
                      <td className="whitespace-nowrap">{formatDualDate(p.paid_at)}</td>
                      <td className="font-medium text-slate-900">{p.student_name}</td>
                      <td>{p.month_bs}</td>
                      <td className="capitalize">{p.payment_mode}</td>
                      <td>{p.collector_name}</td>
                      <td className="font-bold text-emerald-800">{formatNpr(p.amount_paid)}</td>
                      <td className="text-right no-print">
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

      {/* TAB 6: EXPENSES & INCOME-EXPENSE SUMMARY */}
      {tab === "expenses" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="erp-card p-3.5">
              <div className="text-xs text-slate-500">Total Fee Income ({academicYearBs} BS)</div>
              <div className="text-xl font-bold text-emerald-800 mt-1">
                {formatNpr(totalCollectedAll)}
              </div>
            </div>
            <div className="erp-card p-3.5">
              <div className="text-xs text-slate-500">
                Total Expenses + Staff Salaries ({formatNpr(totalSalariesPaid)})
              </div>
              <div className="text-xl font-bold text-red-800 mt-1">
                {formatNpr(totalExpensesAll + totalSalariesPaid)}
              </div>
            </div>
            <div className="erp-card p-3.5">
              <div className="text-xs text-slate-500">Net Cash Balance</div>
              <div className="text-xl font-bold text-slate-900 mt-1">
                {formatNpr(totalCollectedAll - (totalExpensesAll + totalSalariesPaid))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="erp-card p-4 h-fit">
              <h2 className="text-xs font-bold uppercase text-slate-900 mb-3">Record Expense</h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  startTransition(async () => {
                    const res = await createExpenseAction({
                      voucher_no: exVoucher,
                      category: exCat,
                      title: exTitle,
                      amount: exAmount,
                      expense_date_ad: exDate,
                      payment_mode: exMode,
                      remarks: exRemarks,
                    });
                    if (res.error) setFeedback({ type: "error", text: res.error });
                    else {
                      setFeedback({ type: "success", text: "Expense recorded." });
                      setExTitle("");
                      setExAmount(0);
                      setExVoucher("");
                      setExRemarks("");
                    }
                  });
                }}
                className="space-y-2.5"
              >
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Category
                    </label>
                    <select
                      value={exCat}
                      onChange={(e) =>
                        setExCat(
                          e.target.value as
                            | "salary"
                            | "rent"
                            | "electricity"
                            | "water"
                            | "maintenance"
                            | "stationery"
                            | "transport"
                            | "misc"
                        )
                      }
                      className="erp-select"
                    >
                      <option value="electricity">Electricity</option>
                      <option value="rent">Building Rent</option>
                      <option value="salary">Salary / Wages</option>
                      <option value="water">Water / Internet</option>
                      <option value="maintenance">Maintenance</option>
                      <option value="stationery">Stationery / Printing</option>
                      <option value="transport">Bus Fuel / Transport</option>
                      <option value="misc">Miscellaneous</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Voucher No
                    </label>
                    <input
                      value={exVoucher}
                      onChange={(e) => setExVoucher(e.target.value)}
                      placeholder="Optional"
                      className="erp-input font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Description / Title *
                  </label>
                  <input
                    required
                    value={exTitle}
                    onChange={(e) => setExTitle(e.target.value)}
                    placeholder="e.g. NEA Electricity Bill Poush"
                    className="erp-input"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Amount (NPR) *
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      step="0.5"
                      value={exAmount}
                      onChange={(e) => setExAmount(Number(e.target.value))}
                      className="erp-input"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
                    <input
                      type="date"
                      required
                      value={exDate}
                      onChange={(e) => setExDate(e.target.value)}
                      className="erp-input"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Mode</label>
                  <select
                    value={exMode}
                    onChange={(e) =>
                      setExMode(
                        e.target.value as "cash" | "bank" | "esewa" | "khalti" | "cheque"
                      )
                    }
                    className="erp-select"
                  >
                    <option value="cash">Cash</option>
                    <option value="bank">Bank</option>
                    <option value="esewa">eSewa</option>
                    <option value="khalti">Khalti</option>
                    <option value="cheque">Cheque</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Remarks</label>
                  <input
                    value={exRemarks}
                    onChange={(e) => setExRemarks(e.target.value)}
                    className="erp-input"
                  />
                </div>
                <button type="submit" disabled={isPending} className="erp-btn-primary w-full">
                  <Plus className="w-3.5 h-3.5" />
                  Save Expense
                </button>
              </form>
            </div>

            <div className="lg:col-span-2 erp-card overflow-x-auto">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th>Date (BS / AD)</th>
                    <th>Voucher</th>
                    <th>Category</th>
                    <th>Title</th>
                    <th>Mode</th>
                    <th>Amount</th>
                    {isSuperAdmin && <th className="text-right">Action</th>}
                  </tr>
                </thead>
                <tbody>
                  {expenses.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center text-slate-500 py-8">
                        No expenses recorded yet.
                      </td>
                    </tr>
                  ) : (
                    expenses.map((ex) => (
                      <tr key={ex.id}>
                        <td className="whitespace-nowrap">
                          {formatDualDate(ex.expense_date_ad)}
                        </td>
                        <td className="font-mono">{ex.voucher_no ?? "—"}</td>
                        <td className="capitalize">{ex.category}</td>
                        <td className="font-medium text-slate-900">{ex.title}</td>
                        <td className="capitalize">{ex.payment_mode}</td>
                        <td className="font-bold text-red-800">{formatNpr(ex.amount)}</td>
                        {isSuperAdmin && (
                          <td className="text-right">
                            <button
                              type="button"
                              onClick={() => {
                                if (!confirm(`Delete expense "${ex.title}"?`)) return;
                                startTransition(async () => {
                                  await deleteExpenseAction(ex.id);
                                });
                              }}
                              className="text-red-700 hover:text-red-900 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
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
        </div>
      )}
    </div>
  );
}
