import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { TransportClient } from "./TransportClient";

export default async function TransportPage() {
  await requireAuth(["super_admin", "admin", "accountant"]);
  const supabase = await createClient();

  const [routesRes, assignsRes, studentsRes] = await Promise.all([
    supabase.from("transport_routes").select("*").order("route_name", { ascending: true }),
    supabase
      .from("student_transport")
      .select("id, student_id, route_id, pickup_point, students(admission_no, full_name, guardian_phone), transport_routes(route_name, vehicle_no, monthly_fee)")
      .order("id", { ascending: false }),
    supabase
      .from("students")
      .select("id, admission_no, full_name")
      .is("archived_at", null)
      .eq("status", "active")
      .order("full_name", { ascending: true }),
  ]);

  const assignments = (assignsRes.data ?? []).map((a) => {
    const st = Array.isArray(a.students) ? a.students[0] : a.students;
    const rt = Array.isArray(a.transport_routes) ? a.transport_routes[0] : a.transport_routes;
    return {
      id: a.id,
      student_id: a.student_id,
      route_id: a.route_id,
      pickup_point: a.pickup_point,
      student_name: st?.full_name ?? "",
      admission_no: st?.admission_no ?? "",
      guardian_phone: st?.guardian_phone ?? "",
      route_name: rt?.route_name ?? "",
      vehicle_no: rt?.vehicle_no ?? "",
      monthly_fee: Number(rt?.monthly_fee ?? 0),
    };
  });

  return (
    <TransportClient
      routes={(routesRes.data ?? []).map((r) => ({
        ...r,
        monthly_fee: Number(r.monthly_fee ?? 0),
      }))}
      assignments={assignments}
      students={studentsRes.data ?? []}
    />
  );
}
