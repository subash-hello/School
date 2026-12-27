import Link from "next/link";
import {
  AlertTriangle,
  Award,
  Bell,
  BookMarked,
  Calendar,
  ClipboardCheck,
  ClipboardList,
  Layers,
  Plus,
  Receipt,
  Settings,
  UserCheck,
  Users,
  Wallet,
} from "lucide-react";
import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { adToBs, formatDualDate, formatNpr, getNepalToday } from "@/lib/bs-date";
import {
  DashboardCharts,
  type AttendanceTrendPoint,
  type ClassStrengthPoint,
  type GradeDistPoint,
  type MonthlyFinancePoint,
  type PieDatum,
} from "./DashboardCharts";

const NEB_GRADES = ["A+", "A", "B+", "B", "C+", "C", "D", "NG"] as const;

export default async function DashboardPage() {
  const ctx = await requireAuth(["super_admin", "admin", "teacher", "accountant"]);
  const supabase = await createClient();
  const today = getNepalToday();
  const monthStartIso = `${today.ad.slice(0, 7)}-01T00:00:00Z`;
  const activeYearId = ctx.activeAcademicYear?.id ?? 0;
  const canSeeFinance =
    ctx.profile.role === "super_admin" ||
    ctx.profile.role === "admin" ||
    ctx.profile.role === "accountant";
  const isAdminOrPrincipal =
    ctx.profile.role === "super_admin" || ctx.profile.role === "admin";

  const [
    studentsRes,
    teachersRes,
    classesRes,
    enrollmentsRes,
    recentAttRes,
    allPaymentsRes,
    allInvoicesRes,
    allExpensesRes,
    allSalariesRes,
    noticesRes,
    eventsRes,
    examsRes,
    pendingLeavesRes,
    overdueBooksRes,
    openInquiriesRes,
    sampleStudentsRes,
    sampleStaffRes,
    sampleClassesRes,
    recentLogsRes,
  ] = await Promise.all([
    supabase
      .from("students")
      .select("id, gender")
      .is("archived_at", null)
      .eq("status", "active"),
    supabase
      .from("staff")
      .select("id, status, role_type")
      .eq("role_type", "teacher"),
    supabase.from("classes").select("id, name, sort_order").order("sort_order", { ascending: true }),
    activeYearId
      ? supabase
          .from("student_enrollments")
          .select("class_id, students!inner(status, archived_at)")
          .eq("academic_year_id", activeYearId)
          .is("students.archived_at", null)
          .eq("students.status", "active")
      : Promise.resolve({ data: [] }),
    supabase
      .from("attendance")
      .select("date_ad, status")
      .order("date_ad", { ascending: false })
      .limit(3500),
    canSeeFinance
      ? supabase
          .from("fee_payments")
          .select("amount_paid, payment_mode, paid_at")
          .order("paid_at", { ascending: true })
      : Promise.resolve({ data: [] }),
    canSeeFinance && activeYearId
      ? supabase
          .from("fee_invoices")
          .select("total_amount, paid_amount, status")
          .eq("academic_year_id", activeYearId)
      : Promise.resolve({ data: [] }),
    canSeeFinance
      ? supabase
          .from("expenses")
          .select("amount, expense_date_ad")
          .order("expense_date_ad", { ascending: true })
      : Promise.resolve({ data: [] }),
    canSeeFinance && activeYearId
      ? supabase
          .from("staff_salary_payments")
          .select("net_paid, payment_date_ad")
          .eq("academic_year_id", activeYearId)
      : Promise.resolve({ data: [] }),
    supabase
      .from("notices")
      .select("id, title, published_date_ad, audience, is_pinned")
      .order("is_pinned", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("events")
      .select("id, title, event_type, event_date_ad")
      .gte("event_date_ad", today.ad)
      .order("event_date_ad", { ascending: true })
      .limit(5),
    activeYearId
      ? supabase
          .from("exams")
          .select("id, name, start_date_ad, end_date_ad")
          .eq("academic_year_id", activeYearId)
          .order("start_date_ad", { ascending: false })
          .limit(3)
      : Promise.resolve({ data: [] }),
    isAdminOrPrincipal
      ? supabase
          .from("staff_leaves")
          .select("id", { count: "exact", head: true })
          .eq("status", "pending")
      : Promise.resolve({ count: 0 }),
    isAdminOrPrincipal
      ? supabase
          .from("library_issues")
          .select("id", { count: "exact", head: true })
          .eq("status", "issued")
          .lt("due_date_ad", today.ad)
      : Promise.resolve({ count: 0 }),
    isAdminOrPrincipal
      ? supabase
          .from("admission_inquiries")
          .select("id", { count: "exact", head: true })
          .in("status", ["new", "follow_up"])
      : Promise.resolve({ count: 0 }),
    supabase.from("students").select("id", { count: "exact", head: true }).eq("is_sample", true),
    supabase.from("staff").select("id", { count: "exact", head: true }).eq("is_sample", true),
    supabase.from("classes").select("id", { count: "exact", head: true }).eq("is_sample", true),
    isAdminOrPrincipal
      ? supabase
          .from("audit_logs")
          .select("id, actor_name, actor_role, action, entity_type, created_at")
          .order("created_at", { ascending: false })
          .limit(8)
      : Promise.resolve({ data: [] }),
  ]);

  // Latest exam marks for grade distribution chart
  const latestExam = (examsRes.data ?? [])[0] ?? null;
  const { data: latestMarks } = latestExam
    ? await supabase
        .from("exam_marks")
        .select("grade")
        .eq("exam_id", latestExam.id)
    : { data: [] };

  // KPI calculations
  const activeStudents = studentsRes.data ?? [];
  const totalStudents = activeStudents.length;
  const maleCount = activeStudents.filter((s) => s.gender === "male").length;
  const femaleCount = activeStudents.filter((s) => s.gender === "female").length;
  const otherGenderCount = totalStudents - maleCount - femaleCount;

  const teacherRows = teachersRes.data ?? [];
  const activeTeachers = teacherRows.filter((t) => t.status === "active").length;
  const teachersOnLeave = teacherRows.filter((t) => t.status === "on_leave").length;

  const attRows = recentAttRes.data ?? [];
  const todayRows = attRows.filter((r) => r.date_ad === today.ad);
  const todayMarked = todayRows.length;
  const todayPresent = todayRows.filter(
    (r) => r.status === "present" || r.status === "late"
  ).length;
  const todayAttPct =
    todayMarked > 0 ? Math.round((todayPresent / todayMarked) * 1000) / 10 : null;

  const payments = allPaymentsRes.data ?? [];
  const feesThisMonth = payments
    .filter((p) => String(p.paid_at) >= monthStartIso)
    .reduce((sum, r) => sum + Number(r.amount_paid ?? 0), 0);

  const invoices = allInvoicesRes.data ?? [];
  const unpaidOrPartial = invoices.filter(
    (i) => i.status === "unpaid" || i.status === "partial"
  );
  const pendingDues = unpaidOrPartial.reduce(
    (sum, r) => sum + Math.max(0, Number(r.total_amount ?? 0) - Number(r.paid_amount ?? 0)),
    0
  );
  const totalCollectedYear = invoices.reduce((s, r) => s + Number(r.paid_amount ?? 0), 0);

  // Chart 1: Monthly Fee Income vs Expenses (last 6 active YYYY-MM months)
  const financeByMonth = new Map<string, { income: number; expense: number }>();
  for (const p of payments) {
    const ym = String(p.paid_at).slice(0, 7);
    const cur = financeByMonth.get(ym) ?? { income: 0, expense: 0 };
    cur.income += Number(p.amount_paid ?? 0);
    financeByMonth.set(ym, cur);
  }
  for (const ex of allExpensesRes.data ?? []) {
    const ym = String(ex.expense_date_ad).slice(0, 7);
    const cur = financeByMonth.get(ym) ?? { income: 0, expense: 0 };
    cur.expense += Number(ex.amount ?? 0);
    financeByMonth.set(ym, cur);
  }
  for (const sal of allSalariesRes.data ?? []) {
    const ym = String(sal.payment_date_ad).slice(0, 7);
    const cur = financeByMonth.get(ym) ?? { income: 0, expense: 0 };
    cur.expense += Number(sal.net_paid ?? 0);
    financeByMonth.set(ym, cur);
  }
  const monthlyFinance: MonthlyFinancePoint[] = Array.from(financeByMonth.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-6)
    .map(([month, v]) => ({ month, income: v.income, expense: v.expense }));

  // Chart 2: Attendance Trend (last 14 marked dates)
  const attByDate = new Map<string, { present: number; absent: number; late: number }>();
  for (const r of attRows) {
    const cur = attByDate.get(r.date_ad) ?? { present: 0, absent: 0, late: 0 };
    if (r.status === "present") cur.present++;
    else if (r.status === "absent") cur.absent++;
    else cur.late++;
    attByDate.set(r.date_ad, cur);
  }
  const attendanceTrend: AttendanceTrendPoint[] = Array.from(attByDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-14)
    .map(([dateAd, c]) => {
      const total = c.present + c.absent + c.late;
      const pct = total > 0 ? Math.round(((c.present + c.late) / total) * 1000) / 10 : 0;
      let label = dateAd.slice(5);
      try {
        const bs = adToBs(dateAd);
        label = `${bs.day} ${bs.monthName.slice(0, 3)}`;
      } catch {
        // fallback AD MM-DD
      }
      return { dateLabel: label, pct, present: c.present, absent: c.absent, late: c.late };
    });

  // Chart 3: Class-wise strength
  const classCounts = new Map<number, number>();
  for (const e of enrollmentsRes.data ?? []) {
    classCounts.set(e.class_id, (classCounts.get(e.class_id) ?? 0) + 1);
  }
  const classStrength: ClassStrengthPoint[] = (classesRes.data ?? []).map((c) => ({
    className: c.name.replace(" (SAMPLE)", ""),
    students: classCounts.get(c.id) ?? 0,
  }));

  // Chart 4: Fee Status & Payment Modes Donut
  const feeStatusMix: PieDatum[] = [
    { name: "Collected", value: totalCollectedYear, color: "#0F766E" },
    { name: "Pending Dues", value: pendingDues, color: "#B91C1C" },
  ];
  const modeColors: Record<string, string> = {
    cash: "#1B2A4A",
    esewa: "#0F766E",
    khalti: "#B45309",
    bank: "#334155",
    cheque: "#64748B",
  };
  const modeTotals = new Map<string, number>();
  for (const p of payments) {
    modeTotals.set(p.payment_mode, (modeTotals.get(p.payment_mode) ?? 0) + Number(p.amount_paid));
  }
  const paymentModeMix: PieDatum[] = Array.from(modeTotals.entries()).map(([mode, val]) => ({
    name: mode.toUpperCase(),
    value: val,
    color: modeColors[mode] ?? "#475569",
  }));

  // Chart 5: Gender & Exam Grades
  const genderMix: PieDatum[] = [
    { name: "Male", value: maleCount, color: "#1B2A4A" },
    { name: "Female", value: femaleCount, color: "#0F766E" },
    { name: "Other", value: otherGenderCount, color: "#64748B" },
  ];
  const gradeCounts = new Map<string, number>();
  for (const m of latestMarks ?? []) {
    gradeCounts.set(m.grade, (gradeCounts.get(m.grade) ?? 0) + 1);
  }
  const gradeDist: GradeDistPoint[] = NEB_GRADES.map((g) => ({
    grade: g,
    count: gradeCounts.get(g) ?? 0,
  }));

  const sampleCount =
    (sampleStudentsRes.count ?? 0) +
    (sampleStaffRes.count ?? 0) +
    (sampleClassesRes.count ?? 0);

  return (
    <div className="space-y-4">
      {/* Header + Quick Action Shortcuts */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Executive School Dashboard</h1>
          <p className="text-xs text-slate-600">
            Academic Year:{" "}
            <span className="font-semibold text-slate-800">
              {ctx.activeAcademicYear ? `${ctx.activeAcademicYear.name_bs} BS` : "Not configured"}
            </span>
            {ctx.activeAcademicYear && (
              <span>
                {" "}
                ({formatDualDate(ctx.activeAcademicYear.start_date_ad)} to{" "}
                {formatDualDate(ctx.activeAcademicYear.end_date_ad)})
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdminOrPrincipal && (
            <Link href="/students/new" className="erp-btn-primary">
              <Plus className="w-3.5 h-3.5" />
              New Admission
            </Link>
          )}
          {(ctx.profile.role === "super_admin" || ctx.profile.role === "accountant") && (
            <Link href="/fees" className="erp-btn-accent">
              <Receipt className="w-3.5 h-3.5" />
              Collect Fee
            </Link>
          )}
          {ctx.profile.role !== "accountant" && (
            <Link href="/attendance" className="erp-btn-secondary">
              <ClipboardCheck className="w-3.5 h-3.5" />
              Mark Attendance
            </Link>
          )}
          {isAdminOrPrincipal && (
            <Link href="/certificates" className="erp-btn-secondary">
              <Award className="w-3.5 h-3.5" />
              Certificates
            </Link>
          )}
          {isAdminOrPrincipal && (
            <Link href="/settings" className="erp-btn-secondary">
              <Settings className="w-3.5 h-3.5" />
              Settings
            </Link>
          )}
        </div>
      </div>

      {sampleCount > 0 && (
        <div className="p-3 bg-amber-50 border border-amber-300 rounded flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700" />
            <span>
              <strong>Sample Data Active:</strong> {sampleClassesRes.count ?? 0} sample class,{" "}
              {sampleStudentsRes.count ?? 0} sample students, and {sampleStaffRes.count ?? 0} sample
              teachers are loaded for testing.
            </span>
          </div>
          {ctx.profile.role === "super_admin" && (
            <Link
              href="/settings?tab=sample"
              className="font-semibold underline text-amber-950 hover:text-black"
            >
              Delete Sample Data in Settings
            </Link>
          )}
        </div>
      )}

      {/* Real Database KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <div className="erp-card p-3.5">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span>Active Students</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{totalStudents}</div>
          <div className="text-xs text-slate-500 mt-0.5">
            {maleCount} Male &middot; {femaleCount} Female
          </div>
        </div>

        <div className="erp-card p-3.5">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span>Active Teachers</span>
            <UserCheck className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{activeTeachers}</div>
          <div className="text-xs text-slate-500 mt-0.5">
            {teachersOnLeave > 0 ? `${teachersOnLeave} on leave` : "All faculty active"}
          </div>
        </div>

        <div className="erp-card p-3.5">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span>Today&apos;s Attendance</span>
            <ClipboardCheck className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            {todayAttPct !== null ? `${todayAttPct}%` : "—"}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            {todayMarked > 0
              ? `${todayPresent} / ${todayMarked} present today`
              : "Not marked yet today"}
          </div>
        </div>

        {canSeeFinance ? (
          <>
            <div className="erp-card p-3.5">
              <div className="flex items-center justify-between text-slate-500 text-xs">
                <span>Fees Collected This Month</span>
                <Wallet className="w-4 h-4 text-emerald-700" />
              </div>
              <div className="text-xl font-bold text-emerald-800 mt-1">
                {formatNpr(feesThisMonth)}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Year Total: {formatNpr(totalCollectedYear)}
              </div>
            </div>

            <div className="erp-card p-3.5">
              <div className="flex items-center justify-between text-slate-500 text-xs">
                <span>Pending Fee Dues</span>
                <Wallet className="w-4 h-4 text-red-700" />
              </div>
              <div className="text-xl font-bold text-red-800 mt-1">
                {formatNpr(pendingDues)}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                {unpaidOrPartial.length} unpaid / partial bills
              </div>
            </div>

            <div className="erp-card p-3.5">
              <div className="flex items-center justify-between text-slate-500 text-xs">
                <span>Pending Office Tasks</span>
                <ClipboardList className="w-4 h-4 text-slate-400" />
              </div>
              <div className="text-xl font-bold text-slate-900 mt-1">
                {(pendingLeavesRes.count ?? 0) +
                  (overdueBooksRes.count ?? 0) +
                  (openInquiriesRes.count ?? 0)}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                {pendingLeavesRes.count ?? 0} leaves &middot; {overdueBooksRes.count ?? 0} overdue
                books &middot; {openInquiriesRes.count ?? 0} inquiries
              </div>
            </div>
          </>
        ) : (
          <div className="erp-card p-3.5">
            <div className="flex items-center justify-between text-slate-500 text-xs">
              <span>Configured Classes</span>
              <Layers className="w-4 h-4 text-slate-400" />
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1">
              {(classesRes.data ?? []).length}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">Nursery – Class 10</div>
          </div>
        )}
      </div>

      {/* Interactive Real-Data Charts */}
      <DashboardCharts
        canSeeFinance={canSeeFinance}
        monthlyFinance={monthlyFinance}
        attendanceTrend={attendanceTrend}
        classStrength={classStrength}
        feeStatusMix={feeStatusMix}
        paymentModeMix={paymentModeMix}
        genderMix={genderMix}
        gradeDist={gradeDist}
        latestExamName={latestExam?.name ?? null}
      />

      {/* Notices + Upcoming Exams & Events */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="erp-card">
          <div className="px-3.5 py-2.5 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-xs font-bold text-slate-900 uppercase flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5" />
              Recent Notices
            </h2>
            <Link href="/notices" className="text-xs underline text-slate-600 hover:text-slate-900">
              All Notices
            </Link>
          </div>
          <div className="divide-y divide-slate-200">
            {(noticesRes.data ?? []).length === 0 ? (
              <div className="p-4 text-xs text-slate-500">No notices published yet.</div>
            ) : (
              (noticesRes.data ?? []).map((n) => (
                <div
                  key={n.id}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-sm"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 truncate">
                      {n.is_pinned ? "[Pinned] " : ""}
                      {n.title}
                    </div>
                    <div className="text-xs text-slate-500">
                      {formatDualDate(n.published_date_ad)} &middot; Audience: {n.audience}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="erp-card">
          <div className="px-3.5 py-2.5 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-xs font-bold text-slate-900 uppercase flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              Upcoming Exams &amp; Events
            </h2>
            <Link href="/notices" className="text-xs underline text-slate-600 hover:text-slate-900">
              Calendar
            </Link>
          </div>
          <div className="divide-y divide-slate-200">
            {(examsRes.data ?? []).map((ex) => (
              <div
                key={`ex-${ex.id}`}
                className="px-3.5 py-2.5 flex items-center justify-between text-sm"
              >
                <div>
                  <div className="font-semibold text-slate-900">{ex.name}</div>
                  <div className="text-xs text-slate-500">
                    {formatDualDate(ex.start_date_ad)} to {formatDualDate(ex.end_date_ad)}
                  </div>
                </div>
                <span className="px-2 py-0.5 text-xs font-semibold bg-[#1B2A4A] text-white rounded">
                  Exam
                </span>
              </div>
            ))}
            {(eventsRes.data ?? []).map((ev) => (
              <div
                key={`ev-${ev.id}`}
                className="px-3.5 py-2.5 flex items-center justify-between text-sm"
              >
                <div>
                  <div className="font-semibold text-slate-900">{ev.title}</div>
                  <div className="text-xs text-slate-500">
                    {formatDualDate(ev.event_date_ad)}
                  </div>
                </div>
                <span className="px-2 py-0.5 text-xs font-semibold bg-slate-100 border border-slate-300 rounded capitalize">
                  {ev.event_type}
                </span>
              </div>
            ))}
            {(examsRes.data ?? []).length === 0 && (eventsRes.data ?? []).length === 0 && (
              <div className="p-4 text-xs text-slate-500">No upcoming exams or events.</div>
            )}
          </div>
        </div>
      </div>

      {/* Live Audit Activity (Admin / Super Admin) */}
      {isAdminOrPrincipal && (
        <div className="erp-card">
          <div className="px-3.5 py-2.5 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
              <BookMarked className="w-3.5 h-3.5" />
              Recent Activity Log
            </h2>
            <Link
              href="/settings?tab=audit"
              className="text-xs font-medium text-slate-600 hover:text-slate-900 underline"
            >
              View All
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Date (BS / AD)</th>
                  <th>User</th>
                  <th>Role</th>
                  <th>Action</th>
                  <th>Module</th>
                </tr>
              </thead>
              <tbody>
                {(recentLogsRes.data ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center text-slate-500 py-6">
                      No activity recorded yet.
                    </td>
                  </tr>
                ) : (
                  (recentLogsRes.data ?? []).map((log) => (
                    <tr key={log.id}>
                      <td className="whitespace-nowrap">{formatDualDate(log.created_at)}</td>
                      <td className="font-medium text-slate-900">{log.actor_name}</td>
                      <td className="capitalize">{log.actor_role?.replace("_", " ")}</td>
                      <td>{log.action}</td>
                      <td>{log.entity_type}</td>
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
