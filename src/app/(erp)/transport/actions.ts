"use server";

import { revalidatePath } from "next/cache";
import { requireAuth, writeAuditLog } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { nepaliPhoneSchema, normalizeNepaliPhone } from "@/lib/validation";

export async function createTransportRouteAction(input: {
  route_name: string;
  vehicle_no: string;
  driver_name: string;
  driver_phone: string;
  monthly_fee: number;
  stops?: string;
}) {
  await requireAuth(["super_admin", "admin", "accountant"]);
  const phoneCheck = nepaliPhoneSchema.safeParse(input.driver_phone);
  if (!phoneCheck.success) return { error: phoneCheck.error.issues[0]?.message ?? "Invalid driver phone" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("transport_routes")
    .insert({
      route_name: input.route_name.trim(),
      vehicle_no: input.vehicle_no.trim().toUpperCase(),
      driver_name: input.driver_name.trim(),
      driver_phone: normalizeNepaliPhone(input.driver_phone),
      monthly_fee: input.monthly_fee,
      stops: input.stops?.trim() || null,
    })
    .select("id, route_name")
    .single();
  if (error) return { error: error.message };

  await writeAuditLog({
    action: `Created transport route "${data.route_name}" (Rs. ${input.monthly_fee}/mo)`,
    entityType: "transport_routes",
    entityId: data.id,
  });
  revalidatePath("/transport");
  return { success: true };
}

export async function deleteTransportRouteAction(id: number) {
  await requireAuth(["super_admin", "admin"]);
  const supabase = await createClient();
  const { error } = await supabase.from("transport_routes").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/transport");
  return { success: true };
}

export async function assignStudentTransportAction(input: {
  student_id: number;
  route_id: number;
  pickup_point?: string;
}) {
  await requireAuth(["super_admin", "admin", "accountant"]);
  const supabase = await createClient();
  const { error } = await supabase.from("student_transport").upsert(
    {
      student_id: input.student_id,
      route_id: input.route_id,
      pickup_point: input.pickup_point?.trim() || null,
      is_active: true,
    },
    { onConflict: "student_id" }
  );
  if (error) return { error: error.message };

  await writeAuditLog({
    action: `Assigned student #${input.student_id} to transport route #${input.route_id}`,
    entityType: "student_transport",
    entityId: input.student_id,
  });
  revalidatePath("/transport");
  revalidatePath("/portal");
  return { success: true };
}

export async function removeStudentTransportAction(id: number) {
  await requireAuth(["super_admin", "admin", "accountant"]);
  const supabase = await createClient();
  const { error } = await supabase.from("student_transport").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/transport");
  revalidatePath("/portal");
  return { success: true };
}
