"use server";

import { revalidatePath } from "next/cache";
import { requireAuth, writeAuditLog } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { nepaliPhoneSchema, normalizeNepaliPhone } from "@/lib/validation";

export async function addVisitorAction(input: {
  visitor_name: string;
  phone: string;
  purpose: string;
  meeting_with: string;
  id_note?: string;
}) {
  const ctx = await requireAuth(["super_admin", "admin"]);
  const phoneCheck = nepaliPhoneSchema.safeParse(input.phone);
  if (!phoneCheck.success) return { error: phoneCheck.error.issues[0]?.message ?? "Invalid phone" };

  const supabase = await createClient();
  const { error } = await supabase.from("visitors").insert({
    visitor_name: input.visitor_name.trim(),
    phone: normalizeNepaliPhone(input.phone),
    purpose: input.purpose.trim(),
    meeting_with: input.meeting_with.trim(),
    id_note: input.id_note?.trim() || null,
    recorded_by: ctx.userId,
  });
  if (error) return { error: error.message };

  await writeAuditLog({
    action: `Checked in visitor "${input.visitor_name}" (${input.purpose})`,
    entityType: "visitors",
  });
  revalidatePath("/front-desk");
  return { success: true };
}

export async function checkOutVisitorAction(id: number) {
  await requireAuth(["super_admin", "admin"]);
  const supabase = await createClient();
  const { error } = await supabase
    .from("visitors")
    .update({ check_out_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/front-desk");
  return { success: true };
}

export async function addInquiryAction(input: {
  student_name: string;
  applying_class: string;
  guardian_name: string;
  guardian_phone: string;
  previous_school?: string;
  follow_up_date_ad?: string;
  notes?: string;
}) {
  const ctx = await requireAuth(["super_admin", "admin"]);
  const phoneCheck = nepaliPhoneSchema.safeParse(input.guardian_phone);
  if (!phoneCheck.success) return { error: phoneCheck.error.issues[0]?.message ?? "Invalid phone" };

  const supabase = await createClient();
  const { error } = await supabase.from("admission_inquiries").insert({
    student_name: input.student_name.trim(),
    applying_class: input.applying_class.trim(),
    guardian_name: input.guardian_name.trim(),
    guardian_phone: normalizeNepaliPhone(input.guardian_phone),
    previous_school: input.previous_school?.trim() || null,
    follow_up_date_ad: input.follow_up_date_ad || null,
    notes: input.notes?.trim() || null,
    status: "new",
    recorded_by: ctx.userId,
  });
  if (error) return { error: error.message };

  await writeAuditLog({
    action: `Logged admission inquiry for "${input.student_name}" (${input.applying_class})`,
    entityType: "admission_inquiries",
  });
  revalidatePath("/front-desk");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function updateInquiryStatusAction(
  id: number,
  status: "new" | "follow_up" | "admitted" | "closed"
) {
  await requireAuth(["super_admin", "admin"]);
  const supabase = await createClient();
  const { error } = await supabase
    .from("admission_inquiries")
    .update({ status })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/front-desk");
  revalidatePath("/dashboard");
  return { success: true };
}
