import Link from "next/link";
import {
  ClipboardCheck,
  DatabaseBackup,
  Download,
  FileSpreadsheet,
  Users,
  Wallet,
} from "lucide-react";
import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatNpr } from "@/lib/bs-date";

export default async function ReportsPage() {
  const ctx = await requireAuth(["super_admin", "admin", "accountant"]);
  const supabase = await createClient();

  const [studentsRes, attRes, paymentsRes, duesRes, marksRes] = await Promise.all([
    supabase
      .from("students")
      .select("id", { count: "exact", head: true })
      .is("archived_at", null)
      .eq("status", "active"),
    supabase.from("attendance").select("id", { count: "exact", head: true }),
    supabase.from("fee_payments").select("amount_paid"),
    supabase
      .from("fee_invoices")
      .select("total_amount, paid_amount")
      .in("status", ["unpaid", "partial"]),
    supabase.from("exam_marks").select("id", { count: "exact", head: true }),
  ]);

  const totalCollected = (paymentsRes.data ?? []).reduce(
    (s, r) => s + Number(r.amount_paid ?? 0),
    0
  );
  const totalDue = (duesRes.data ?? []).reduce(
    (s, r) => s + Math.max(0, Number(r.total_amount ?? 0) - Number(r.paid_amount ?? 0)),
    0
  );

  const cards = [
    {
      title: "Student Directory Report",
      stat: `${studentsRes.count ?? 0} Active Students`,
      description: "Full active student roster with admission numbers, guardian contacts, and addresses.",
      excelHref: "/api/reports/export?type=students",
      viewHref: "/students",
      icon: Users,
    },
    {
      title: "Attendance Ledger Report",
      stat: `${attRes.count ?? 0} Attendance Entries`,
      description: "Date-wise attendance records per class and student, exportable to Excel or printable A4.",
      excelHref: "/api/reports/export?type=attendance",
      viewHref: "/attendance",
      icon: ClipboardCheck,
    },
    {
      title: "Fee Collection Report",
      stat: formatNpr(totalCollected),
      description: "Receipt-wise fee collection ledger across Cash, Bank, eSewa, Khalti, and Cheque.",
      excelHref: "/api/fees/export?type=collections",
      viewHref: "/fees?tab=collections",
      icon: Wallet,
    },
    {
      title: "Pending Fee Dues Report",
      stat: formatNpr(totalDue),
      description: "Class-wise and student-wise unpaid and partial bills with guardian phone numbers.",
      excelHref: "/api/fees/export?type=dues",
      viewHref: "/fees?tab=dues",
      icon: Wallet,
    },
    {
      title: "Exam Results Summary",
      stat: `${marksRes.count ?? 0} Subject Marks`,
      description: "Complete examination marks, Nepal NEB letter grades, and GPA records across terms.",
      excelHref: "/api/reports/export?type=results",
      viewHref: "/exams",
      icon: FileSpreadsheet,
    },
    {
      title: "Full School Data Backup (Excel)",
      stat: "Multi-Sheet Workbook",
      description: "Export Students, Staff, Fee Payments, Expenses, Attendance, and Exam Results into one .xlsx backup.",
      excelHref: "/api/reports/export?type=backup",
      viewHref: "/settings",
      icon: DatabaseBackup,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="border-b border-slate-200 pb-3">
        <h1 className="text-lg font-bold text-slate-900">
          Reports &amp; Data Export — Year {ctx.activeAcademicYear?.name_bs ?? "2083"} BS
        </h1>
        <p className="text-xs text-slate-600">
          Download real-time Excel (.xlsx) reports and full school data backups directly from Postgres.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.title} className="erp-card p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-xs font-bold text-slate-900">{c.title}</span>
                  <Icon className="w-4 h-4 text-slate-400" />
                </div>
                <div className="text-lg font-bold text-[#1B2A4A] mt-1">{c.stat}</div>
                <p className="text-xs text-slate-600 mt-1">{c.description}</p>
              </div>
              <div className="flex items-center gap-2 pt-2 border-t border-slate-200">
                <a href={c.excelHref} className="erp-btn-primary">
                  <Download className="w-3.5 h-3.5" />
                  Export Excel
                </a>
                <Link href={c.viewHref} className="erp-btn-secondary">
                  Open Screen
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
