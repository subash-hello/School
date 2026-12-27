"use client";

import { useState, useTransition } from "react";
import { Bus, Plus, Trash2 } from "lucide-react";
import { formatNpr } from "@/lib/bs-date";
import {
  assignStudentTransportAction,
  createTransportRouteAction,
  deleteTransportRouteAction,
  removeStudentTransportAction,
} from "./actions";

export function TransportClient({
  routes,
  assignments,
  students,
}: {
  routes: Array<{
    id: number;
    route_name: string;
    vehicle_no: string;
    driver_name: string;
    driver_phone: string;
    monthly_fee: number;
    stops: string | null;
  }>;
  assignments: Array<{
    id: number;
    student_id: number;
    route_id: number;
    pickup_point: string | null;
    student_name: string;
    admission_no: string;
    guardian_phone: string;
    route_name: string;
    vehicle_no: string;
    monthly_fee: number;
  }>;
  students: Array<{ id: number; admission_no: string; full_name: string }>;
}) {
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "error" | "success"; text: string } | null>(null);

  // Route form
  const [routeName, setRouteName] = useState("");
  const [vehicleNo, setVehicleNo] = useState("");
  const [driverName, setDriverName] = useState("");
  const [driverPhone, setDriverPhone] = useState("");
  const [monthlyFee, setMonthlyFee] = useState(1500);
  const [stops, setStops] = useState("");

  // Student assignment form
  const [studentId, setStudentId] = useState<number>(students[0]?.id ?? 0);
  const [routeId, setRouteId] = useState<number>(routes[0]?.id ?? 0);
  const [pickup, setPickup] = useState("");

  return (
    <div className="space-y-4">
      <div className="border-b border-slate-200 pb-3">
        <h1 className="text-lg font-bold text-slate-900">School Transport &amp; Bus Routes</h1>
        <p className="text-xs text-slate-600">
          Manage bus routes, drivers, and student assignments. Monthly transport fees automatically attach during 1-click Monthly Fee Billing.
        </p>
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Routes */}
        <div className="space-y-3">
          <div className="erp-card p-4">
            <h2 className="text-xs font-bold uppercase text-slate-900 mb-3">Add Bus Route</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                  const res = await createTransportRouteAction({
                    route_name: routeName,
                    vehicle_no: vehicleNo,
                    driver_name: driverName,
                    driver_phone: driverPhone,
                    monthly_fee: monthlyFee,
                    stops,
                  });
                  if (res.error) setFeedback({ type: "error", text: res.error });
                  else {
                    setFeedback({ type: "success", text: `Route "${routeName}" added.` });
                    setRouteName("");
                    setVehicleNo("");
                    setDriverName("");
                    setDriverPhone("");
                    setStops("");
                  }
                });
              }}
              className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Route Name *
                </label>
                <input
                  required
                  value={routeName}
                  onChange={(e) => setRouteName(e.target.value)}
                  placeholder="e.g. Kohalpur – Dhamboji"
                  className="erp-input"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Vehicle / Bus No *
                </label>
                <input
                  required
                  value={vehicleNo}
                  onChange={(e) => setVehicleNo(e.target.value)}
                  placeholder="e.g. BHE 1 KA 1234"
                  className="erp-input font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Driver Name *
                </label>
                <input
                  required
                  value={driverName}
                  onChange={(e) => setDriverName(e.target.value)}
                  className="erp-input"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Driver Phone *
                </label>
                <input
                  required
                  value={driverPhone}
                  onChange={(e) => setDriverPhone(e.target.value)}
                  placeholder="9848000000"
                  className="erp-input font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Monthly Fee (NPR) *
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={monthlyFee}
                  onChange={(e) => setMonthlyFee(Number(e.target.value))}
                  className="erp-input"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Stops (comma separated)
                </label>
                <input
                  value={stops}
                  onChange={(e) => setStops(e.target.value)}
                  placeholder="Kohalpur, Ranjha, Karkando"
                  className="erp-input"
                />
              </div>
              <div className="sm:col-span-2">
                <button type="submit" disabled={isPending} className="erp-btn-primary">
                  <Bus className="w-3.5 h-3.5" />
                  Save Route
                </button>
              </div>
            </form>
          </div>

          <div className="erp-card overflow-x-auto">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Route &amp; Vehicle</th>
                  <th>Driver</th>
                  <th>Monthly Fee</th>
                  <th>Students</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {routes.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center text-slate-500 py-6">
                      No transport routes created yet.
                    </td>
                  </tr>
                ) : (
                  routes.map((r) => {
                    const count = assignments.filter((a) => a.route_id === r.id).length;
                    return (
                      <tr key={r.id}>
                        <td>
                          <div className="font-semibold text-slate-900">{r.route_name}</div>
                          <div className="text-xs font-mono text-slate-500">{r.vehicle_no}</div>
                        </td>
                        <td>
                          <div>{r.driver_name}</div>
                          <div className="font-mono text-slate-500">{r.driver_phone}</div>
                        </td>
                        <td className="font-bold">{formatNpr(r.monthly_fee)}</td>
                        <td className="font-semibold">{count}</td>
                        <td className="text-right">
                          <button
                            type="button"
                            onClick={() => {
                              if (!confirm(`Delete route "${r.route_name}"?`)) return;
                              startTransition(async () => {
                                const res = await deleteTransportRouteAction(r.id);
                                if (res.error) setFeedback({ type: "error", text: res.error });
                              });
                            }}
                            className="text-red-700 hover:text-red-900 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Student Transport Assignments */}
        <div className="space-y-3">
          <div className="erp-card p-4">
            <h2 className="text-xs font-bold uppercase text-slate-900 mb-3">
              Assign Student to Bus Route
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                  const res = await assignStudentTransportAction({
                    student_id: studentId || students[0]?.id || 0,
                    route_id: routeId || routes[0]?.id || 0,
                    pickup_point: pickup,
                  });
                  if (res.error) setFeedback({ type: "error", text: res.error });
                  else {
                    setFeedback({
                      type: "success",
                      text: "Student assigned to route (auto-linked to Monthly Fee Billing).",
                    });
                    setPickup("");
                  }
                });
              }}
              className="space-y-2.5"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Student</label>
                <select
                  value={studentId}
                  onChange={(e) => setStudentId(Number(e.target.value))}
                  className="erp-select"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name} ({s.admission_no})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Route</label>
                  <select
                    value={routeId}
                    onChange={(e) => setRouteId(Number(e.target.value))}
                    className="erp-select"
                  >
                    {routes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.route_name} ({formatNpr(r.monthly_fee)})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Pickup Stop
                  </label>
                  <input
                    value={pickup}
                    onChange={(e) => setPickup(e.target.value)}
                    placeholder="e.g. Ranjha Chowk"
                    className="erp-input"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={isPending || routes.length === 0 || students.length === 0}
                className="erp-btn-accent"
              >
                <Plus className="w-3.5 h-3.5" />
                Assign Transport
              </button>
            </form>
          </div>

          <div className="erp-card overflow-x-auto">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Route / Stop</th>
                  <th>Monthly Fee</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {assignments.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="text-center text-slate-500 py-6">
                      No students assigned to transport yet.
                    </td>
                  </tr>
                ) : (
                  assignments.map((a) => (
                    <tr key={a.id}>
                      <td>
                        <div className="font-semibold">{a.student_name}</div>
                        <div className="text-xs font-mono text-slate-500">
                          {a.guardian_phone}
                        </div>
                      </td>
                      <td>
                        <div className="font-medium">{a.route_name}</div>
                        <div className="text-slate-500">{a.pickup_point ?? a.vehicle_no}</div>
                      </td>
                      <td className="font-bold">{formatNpr(a.monthly_fee)}</td>
                      <td className="text-right">
                        <button
                          type="button"
                          onClick={() => {
                            if (!confirm(`Remove transport for ${a.student_name}?`)) return;
                            startTransition(async () => {
                              await removeStudentTransportAction(a.id);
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
    </div>
  );
}
