import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDualDate, formatNpr } from "@/lib/bs-date";
import { PrintReceiptButton } from "./PrintReceiptButton";

export default async function FeeReceiptPage({
  params,
}: {
  params: Promise<{ paymentId: string }>;
}) {
  const ctx = await requireAuth(["super_admin", "accountant", "admin", "parent"]);
  const { paymentId } = await params;
  const idNum = Number(paymentId);
  if (!Number.isInteger(idNum) || idNum <= 0) notFound();

  const supabase = await createClient();
  const { data: payment } = await supabase
    .from("fee_payments")
    .select(
      "*, students(admission_no, full_name, guardian_name, guardian_phone), fee_invoices(bill_no, month_bs, subtotal, discount_amount, fine_amount, total_amount, paid_amount, classes(name), sections(name), fee_invoice_items(fee_head_name, amount))"
    )
    .eq("id", idNum)
    .maybeSingle();

  if (!payment) notFound();

  const student = Array.isArray(payment.students) ? payment.students[0] : payment.students;
  const invoice = Array.isArray(payment.fee_invoices)
    ? payment.fee_invoices[0]
    : payment.fee_invoices;
  const cls = invoice?.classes
    ? Array.isArray(invoice.classes)
      ? invoice.classes[0]
      : invoice.classes
    : null;
  const sec = invoice?.sections
    ? Array.isArray(invoice.sections)
      ? invoice.sections[0]
      : invoice.sections
    : null;
  const items = Array.isArray(invoice?.fee_invoice_items) ? invoice.fee_invoice_items : [];

  const totalAmount = Number(invoice?.total_amount ?? 0);
  const totalPaid = Number(invoice?.paid_amount ?? 0);
  const remainingDue = Math.max(0, totalAmount - totalPaid);

  const settings = ctx.settings;

  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      <div className="flex items-center justify-between no-print">
        <Link
          href={ctx.profile.role === "parent" ? "/portal" : "/fees"}
          className="erp-btn-secondary"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back
        </Link>
        <PrintReceiptButton />
      </div>

      {/* Clean A4 Black & White Fee Receipt */}
      <div className="bg-white border-2 border-slate-900 p-6 text-slate-900">
        {/* School Header */}
        <div className="flex items-center justify-between border-b-2 border-slate-900 pb-3 mb-4">
          <div className="flex items-center gap-3">
            {settings.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={settings.logo_url}
                alt={settings.school_name}
                className="w-12 h-12 object-contain"
              />
            ) : (
              <div className="w-12 h-12 border-2 border-slate-900 flex items-center justify-center font-bold text-sm">
                {settings.school_short_name.slice(0, 4)}
              </div>
            )}
            <div>
              <div className="font-bold text-base uppercase leading-tight">
                {settings.school_name}
              </div>
              <div className="text-xs">{settings.address}</div>
              <div className="text-xs">Phone: {settings.phone}</div>
            </div>
          </div>
          <div className="text-right">
            <div className="text-sm font-bold uppercase border border-slate-900 px-2.5 py-0.5 inline-block">
              Fee Receipt
            </div>
            <div className="font-mono text-xs font-bold mt-1">{payment.receipt_no}</div>
          </div>
        </div>

        {/* Metadata Grid */}
        <div className="grid grid-cols-2 gap-y-1.5 text-xs mb-4 border-b border-slate-300 pb-3">
          <div>
            <strong>Student Name:</strong> {student?.full_name}
          </div>
          <div>
            <strong>Date:</strong> {formatDualDate(payment.paid_at)}
          </div>
          <div>
            <strong>Admission No:</strong> {student?.admission_no}
          </div>
          <div>
            <strong>Bill No:</strong> {invoice?.bill_no} ({invoice?.month_bs} BS)
          </div>
          <div>
            <strong>Class / Section:</strong> {cls?.name ?? "—"} ({sec?.name ?? "—"})
          </div>
          <div>
            <strong>Payment Mode:</strong>{" "}
            <span className="uppercase">{payment.payment_mode}</span>
            {payment.reference_no ? ` (${payment.reference_no})` : ""}
          </div>
          <div className="col-span-2">
            <strong>Guardian:</strong> {student?.guardian_name} ({student?.guardian_phone})
          </div>
        </div>

        {/* Fee Particulars */}
        <table className="erp-table mb-4">
          <thead>
            <tr>
              <th className="w-12">S.N.</th>
              <th>Particulars</th>
              <th className="text-right">Amount (NPR)</th>
            </tr>
          </thead>
          <tbody>
            {items.map(
              (it: { fee_head_name: string; amount: number }, idx: number) => (
                <tr key={idx}>
                  <td>{idx + 1}</td>
                  <td>{it.fee_head_name}</td>
                  <td className="text-right">{formatNpr(it.amount)}</td>
                </tr>
              )
            )}
            {Number(invoice?.discount_amount ?? 0) > 0 && (
              <tr>
                <td></td>
                <td>Less: Scholarship / Discount</td>
                <td className="text-right">-{formatNpr(invoice?.discount_amount)}</td>
              </tr>
            )}
            {Number(invoice?.fine_amount ?? 0) > 0 && (
              <tr>
                <td></td>
                <td>Add: Late Payment Fine</td>
                <td className="text-right">{formatNpr(invoice?.fine_amount)}</td>
              </tr>
            )}
          </tbody>
        </table>

        {/* Totals Summary */}
        <div className="flex justify-end mb-6">
          <div className="w-72 space-y-1 text-xs">
            <div className="flex justify-between">
              <span>Invoice Net Total:</span>
              <span className="font-semibold">{formatNpr(totalAmount)}</span>
            </div>
            <div className="flex justify-between text-sm font-bold border-y border-slate-900 py-1">
              <span>Amount Received Now:</span>
              <span>{formatNpr(payment.amount_paid)}</span>
            </div>
            <div className="flex justify-between">
              <span>Total Paid Against Bill:</span>
              <span>{formatNpr(totalPaid)}</span>
            </div>
            <div className="flex justify-between font-semibold">
              <span>Remaining Due on Bill:</span>
              <span>{formatNpr(remainingDue)}</span>
            </div>
          </div>
        </div>

        {payment.remarks && (
          <div className="text-xs mb-6">
            <strong>Remarks:</strong> {payment.remarks}
          </div>
        )}

        {/* Signature Footer */}
        <div className="grid grid-cols-2 gap-8 pt-8 text-xs">
          <div>
            <div className="text-[11px] text-slate-600">
              Collected By: {payment.collector_name || "Accountant"}
            </div>
          </div>
          <div className="text-right">
            <div className="inline-block border-t border-slate-900 px-6 pt-1 font-semibold">
              Authorized Signature &amp; Stamp
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
