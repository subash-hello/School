"use client";

import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatNpr } from "@/lib/bs-date";

export interface MonthlyFinancePoint {
  month: string;
  income: number;
  expense: number;
}

export interface AttendanceTrendPoint {
  dateLabel: string;
  pct: number;
  present: number;
  absent: number;
  late: number;
}

export interface ClassStrengthPoint {
  className: string;
  students: number;
}

export interface PieDatum {
  name: string;
  value: number;
  color: string;
}

export interface GradeDistPoint {
  grade: string;
  count: number;
}

export function DashboardCharts({
  canSeeFinance,
  monthlyFinance,
  attendanceTrend,
  classStrength,
  feeStatusMix,
  paymentModeMix,
  genderMix,
  gradeDist,
  latestExamName,
}: {
  canSeeFinance: boolean;
  monthlyFinance: MonthlyFinancePoint[];
  attendanceTrend: AttendanceTrendPoint[];
  classStrength: ClassStrengthPoint[];
  feeStatusMix: PieDatum[];
  paymentModeMix: PieDatum[];
  genderMix: PieDatum[];
  gradeDist: GradeDistPoint[];
  latestExamName: string | null;
}) {
  const [feePieMode, setFeePieMode] = useState<"status" | "payment">("status");

  const activeFeePie = feePieMode === "status" ? feeStatusMix : paymentModeMix;
  const activeFeePieHasData = activeFeePie.some((d) => d.value > 0);

  return (
    <div className="space-y-4">
      {/* Row 1: Financial Bar Chart + Attendance Trend */}
      <div className={`grid grid-cols-1 ${canSeeFinance ? "lg:grid-cols-2" : ""} gap-4`}>
        {canSeeFinance && (
          <div className="erp-card p-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2 mb-3">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wide text-slate-900">
                  Monthly Fee Income vs. Expenses (NPR)
                </h2>
                <p className="text-xs text-slate-500">
                  Actual fee receipts compared against expenses &amp; staff salaries
                </p>
              </div>
            </div>

            {monthlyFinance.length === 0 ? (
              <div className="h-60 flex items-center justify-center text-xs text-slate-500">
                No fee collections or expenses recorded yet.
              </div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={monthlyFinance}
                    margin={{ top: 8, right: 12, left: 4, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#334155" }} />
                    <YAxis
                      tick={{ fontSize: 12, fill: "#334155" }}
                      tickFormatter={(v) =>
                        v >= 1000 ? `${Math.round(v / 1000)}k` : String(v)
                      }
                    />
                    <Tooltip
                      formatter={(val) => formatNpr(Number(val ?? 0))}
                      contentStyle={{
                        fontSize: "12px",
                        borderColor: "#CBD5E1",
                        borderRadius: "4px",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Bar
                      dataKey="income"
                      name="Fee Collection"
                      fill="#1B2A4A"
                      radius={[2, 2, 0, 0]}
                    />
                    <Bar
                      dataKey="expense"
                      name="Expenses + Salaries"
                      fill="#B91C1C"
                      radius={[2, 2, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        )}

        {/* Attendance Trend Line Chart */}
        <div className="erp-card p-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2 mb-3">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wide text-slate-900">
                Daily Attendance Trend (%)
              </h2>
              <p className="text-xs text-slate-500">
                School-wide present percentage across recent marked school days
              </p>
            </div>
          </div>

          {attendanceTrend.length === 0 ? (
            <div className="h-60 flex items-center justify-center text-xs text-slate-500">
              No daily attendance marked yet. Mark attendance to see trend.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={attendanceTrend}
                  margin={{ top: 8, right: 16, left: 0, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="dateLabel" tick={{ fontSize: 11, fill: "#334155" }} />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 12, fill: "#334155" }}
                    tickFormatter={(v) => `${v}%`}
                  />
                  <Tooltip
                    formatter={(val, name) =>
                      name === "Attendance %" ? `${val}%` : String(val)
                    }
                    contentStyle={{
                      fontSize: "12px",
                      borderColor: "#CBD5E1",
                      borderRadius: "4px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Line
                    type="monotone"
                    dataKey="pct"
                    name="Attendance %"
                    stroke="#0F766E"
                    strokeWidth={2.5}
                    dot={{ r: 3.5, fill: "#0F766E" }}
                    activeDot={{ r: 5 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="absent"
                    name="Absent Students"
                    stroke="#B91C1C"
                    strokeWidth={2}
                    dot={{ r: 3, fill: "#B91C1C" }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Row 2: Class Strength + Fee Mix Donut + Exam Grades / Gender */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Class-wise Enrollment Bar Chart */}
        <div className="erp-card p-4">
          <div className="border-b border-slate-200 pb-2 mb-3">
            <h2 className="text-xs font-bold uppercase tracking-wide text-slate-900">
              Class-Wise Student Strength
            </h2>
            <p className="text-xs text-slate-500">Active enrolled students per class</p>
          </div>
          {classStrength.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-500">
              No enrolled classes yet.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={classStrength}
                  margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="className" tick={{ fontSize: 11, fill: "#334155" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#334155" }} />
                  <Tooltip
                    contentStyle={{
                      fontSize: "12px",
                      borderColor: "#CBD5E1",
                      borderRadius: "4px",
                    }}
                  />
                  <Bar
                    dataKey="students"
                    name="Students"
                    fill="#1B2A4A"
                    radius={[2, 2, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Fee Status / Payment Mode Donut */}
        {canSeeFinance ? (
          <div className="erp-card p-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2 mb-3">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wide text-slate-900">
                  Fee Collection Breakdown
                </h2>
                <p className="text-xs text-slate-500">Billed vs. paid or payment channels</p>
              </div>
              <div className="inline-flex rounded border border-slate-300 overflow-hidden text-xs">
                <button
                  type="button"
                  onClick={() => setFeePieMode("status")}
                  className={`px-2 py-0.5 cursor-pointer ${
                    feePieMode === "status"
                      ? "bg-[#1B2A4A] text-white font-semibold"
                      : "bg-white text-slate-700"
                  }`}
                >
                  Dues
                </button>
                <button
                  type="button"
                  onClick={() => setFeePieMode("payment")}
                  className={`px-2 py-0.5 cursor-pointer ${
                    feePieMode === "payment"
                      ? "bg-[#1B2A4A] text-white font-semibold"
                      : "bg-white text-slate-700"
                  }`}
                >
                  Modes
                </button>
              </div>
            </div>

            {!activeFeePieHasData ? (
              <div className="h-56 flex items-center justify-center text-xs text-slate-500">
                No {feePieMode === "status" ? "bills" : "payments"} recorded yet.
              </div>
            ) : (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={activeFeePie.filter((d) => d.value > 0)}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="45%"
                      innerRadius={45}
                      outerRadius={72}
                      paddingAngle={2}
                    >
                      {activeFeePie
                        .filter((d) => d.value > 0)
                        .map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                    </Pie>
                    <Tooltip
                      formatter={(val) => formatNpr(Number(val ?? 0))}
                      contentStyle={{
                        fontSize: "12px",
                        borderColor: "#CBD5E1",
                        borderRadius: "4px",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        ) : (
          <div className="erp-card p-4">
            <div className="border-b border-slate-200 pb-2 mb-3">
              <h2 className="text-xs font-bold uppercase tracking-wide text-slate-900">
                Student Gender Distribution
              </h2>
              <p className="text-xs text-slate-500">Active students by gender</p>
            </div>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={genderMix.filter((d) => d.value > 0)}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="45%"
                    innerRadius={45}
                    outerRadius={72}
                    paddingAngle={2}
                  >
                    {genderMix
                      .filter((d) => d.value > 0)
                      .map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                  </Pie>
                  <Tooltip contentStyle={{ fontSize: "12px" }} />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Latest Exam NEB Letter Grade Distribution */}
        <div className="erp-card p-4">
          <div className="border-b border-slate-200 pb-2 mb-3">
            <h2 className="text-xs font-bold uppercase tracking-wide text-slate-900">
              Exam Grade Distribution (NEB)
            </h2>
            <p className="text-xs text-slate-500 truncate">
              {latestExamName ?? "Latest exam subject grades (A+ to NG)"}
            </p>
          </div>
          {gradeDist.every((g) => g.count === 0) ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-500">
              No exam marks entered yet.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={gradeDist}
                  margin={{ top: 8, right: 8, left: -16, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="grade" tick={{ fontSize: 11, fill: "#334155" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#334155" }} />
                  <Tooltip
                    contentStyle={{
                      fontSize: "12px",
                      borderColor: "#CBD5E1",
                      borderRadius: "4px",
                    }}
                  />
                  <Bar dataKey="count" name="Subject Marks" radius={[2, 2, 0, 0]}>
                    {gradeDist.map((entry) => (
                      <Cell
                        key={entry.grade}
                        fill={
                          entry.grade === "NG"
                            ? "#B91C1C"
                            : entry.grade === "A+" || entry.grade === "A"
                              ? "#0F766E"
                              : "#1B2A4A"
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
