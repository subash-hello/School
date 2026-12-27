import Link from "next/link";
import {
  AlertTriangle,
  Bell,
  Calendar,
  ClipboardCheck,
  Layers,
  Settings,
  UserCheck,
  Users,
  Wallet,
} from "lucide-react";
import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDualDate, formatNpr, getNepalToday } from "@/lib/bs-date";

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

  const [
    studentsRes,
    teachersRes,
    classesRes,
    todayAttRes,
    monthPayRes,
    duesRes,
    noticesRes,
    eventsRes,
    examsRes,
    sampleStudentsRes,
    sampleStaffRes,
    sampleClassesRes,
    recentLogsRes,
  ] = await Promise.all([
    supabase
      .from("students")
      .select("id", { count: "exact", head: true })
      .is("archived_at", null)
      .eq("status", "active"),
    supabase
      .from("staff")
      .select("id", { count: "exact", head: true })
      .eq("role_type", "teacher")
      .eq("status", "active"),
    supabase.from("classes").select("id", { count: "exact", head: true }),
    supabase.from("attendance").select("status").eq("date_ad", today.ad),
    canSeeFinance
      ? supabase
          .from("fee_payments")
          .select("amount_paid")
          .gte("paid_at", monthStartIso)
      : Promise.resolve({ data: [] }),
    canSeeFinance && activeYearId
      ? supabase
          .from("fee_invoices")
          .select("total_amount, paid_amount")
          .eq("academic_year_id", activeYearId)
          .in("status", ["unpaid", "partial"])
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
    supabase.from("students").select("id", { count: "exact", head: true }).eq("is_sample", true),
    supabase.from("staff").select("id", { count: "exact", head: true }).eq("is_sample", true),
    supabase.from("classes").select("id", { count: "exact", head: true }).eq("is_sample", true),
    ctx.profile.role === "super_admin" || ctx.profile.role === "admin"
      ? supabase
          .from("audit_logs")
          .select("id, actor_name, actor_role, action, entity_type, created_at")
          .order("created_at", { ascending: false })
          .limit(8)
      : Promise.resolve({ data: [] }),
  ]);

  const totalStudents = studentsRes.count ?? 0;
  const totalTeachers = teachersRes.count ?? 0;
  const totalClasses = classesRes.count ?? 0;
  const todayRows = todayAttRes.data ?? [];
  const todayMarked = todayRows.length;
  const todayPresent = todayRows.filter(
    (r) => r.status === "present" || r.status === "late"
  ).length;
  const todayAttPct =
    todayMarked > 0 ? Math.round((todayPresent / todayMarked) * 1000) / 10 : null;
  const feesThisMonth = (monthPayRes.data ?? []).reduce(
    (sum, r) => sum + Number(r.amount_paid ?? 0),
    0
  );
  const pendingDues = (duesRes.data ?? []).reduce(
    (sum, r) => sum + Math.max(0, Number(r.total_amount ?? 0) - Number(r.paid_amount ?? 0)),
    0
  );
  const sampleCount =
    (sampleStudentsRes.count ?? 0) +
    (sampleStaffRes.count ?? 0) +
    (sampleClassesRes.count ?? 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">School Dashboard</h1>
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

        {(ctx.profile.role === "super_admin" || ctx.profile.role === "admin") && (
          <div className="flex items-center gap-2">
            <Link href="/academics" className="erp-btn-secondary">
              <Layers className="w-3.5 h-3.5" />
              Manage Classes
            </Link>
            <Link href="/settings" className="erp-btn-primary">
              <Settings className="w-3.5 h-3.5" />
              School Settings
            </Link>
          </div>
        )}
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
          <div className="text-xl font-bold text-slate-900 mt-1">{totalStudents}</div>
          <div className="text-xs text-slate-500 mt-0.5">Enrolled active</div>
        </div>

        <div className="erp-card p-3.5">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span>Active Teachers</span>
            <UserCheck className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-xl font-bold text-slate-900 mt-1">{totalTeachers}</div>
          <div className="text-xs text-slate-500 mt-0.5">Faculty staff</div>
        </div>

        <div className="erp-card p-3.5">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span>Today&apos;s Attendance</span>
            <ClipboardCheck className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-xl font-bold text-slate-900 mt-1">
            {todayAttPct !== null ? `${todayAttPct}%` : "—"}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            {todayMarked > 0
              ? `${todayPresent} / ${todayMarked} present`
              : "Not marked today"}
          </div>
        </div>

        <div className="erp-card p-3.5">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span>Classes</span>
            <Layers className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-xl font-bold text-slate-900 mt-1">{totalClasses}</div>
          <div className="text-xs text-slate-500 mt-0.5">Nursery – Class 10</div>
        </div>

        {canSeeFinance && (
          <>
            <div className="erp-card p-3.5">
              <div className="flex items-center justify-between text-slate-500 text-xs">
                <span>Fees This Month</span>
                <Wallet className="w-4 h-4 text-emerald-700" />
              </div>
              <div className="text-lg font-bold text-emerald-800 mt-1">
                {formatNpr(feesThisMonth)}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Collected in {today.ad.slice(0, 7)}
              </div>
            </div>

            <div className="erp-card p-3.5">
              <div className="flex items-center justify-between text-slate-500 text-xs">
                <span>Pending Dues</span>
                <Wallet className="w-4 h-4 text-red-700" />
              </div>
              <div className="text-lg font-bold text-red-800 mt-1">
                {formatNpr(pendingDues)}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">Unpaid &amp; partial bills</div>
            </div>
          </>
        )}
      </div>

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
                <div key={n.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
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
              <div key={`ex-${ex.id}`} className="px-3.5 py-2.5 flex items-center justify-between text-xs">
                <div>
                  <div className="font-semibold text-slate-900">{ex.name}</div>
                  <div className="text-xs text-slate-500">
                    {formatDualDate(ex.start_date_ad)} to {formatDualDate(ex.end_date_ad)}
                  </div>
                </div>
                <span className="px-1.5 py-0.5 text-[0.6875rem] font-semibold bg-[#1B2A4A] text-white rounded">
                  Exam
                </span>
              </div>
            ))}
            {(eventsRes.data ?? []).map((ev) => (
              <div key={`ev-${ev.id}`} className="px-3.5 py-2.5 flex items-center justify-between text-xs">
                <div>
                  <div className="font-semibold text-slate-900">{ev.title}</div>
                  <div className="text-xs text-slate-500">
                    {formatDualDate(ev.event_date_ad)}
                  </div>
                </div>
                <span className="px-1.5 py-0.5 text-[0.6875rem] font-semibold bg-slate-100 border border-slate-300 rounded capitalize">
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
      {(ctx.profile.role === "super_admin" || ctx.profile.role === "admin") && (
        <div className="erp-card">
          <div className="px-3.5 py-2.5 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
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
