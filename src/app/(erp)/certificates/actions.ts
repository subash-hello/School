"use server";

import { revalidatePath } from "next/cache";
import { requireAuth, writeAuditLog } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function issueCertificateAction(input: {
  student_id: number;
  academic_year_id: number | null;
  certificate_type: "transfer" | "character" | "bonafide";
  issue_date_ad: string;
  conduct: string;
  reason_for_leaving?: string;
  remarks?: string;
}) {
  const ctx = await requireAuth(["super_admin", "admin"]);
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("certificates")
    .insert({
      student_id: input.student_id,
      academic_year_id: input.academic_year_id,
      certificate_type: input.certificate_type,
      issue_date_ad: input.issue_date_ad,
      conduct: input.conduct.trim() || "Good",
      reason_for_leaving: input.reason_for_leaving?.trim() || null,
      remarks: input.remarks?.trim() || null,
      issued_by: ctx.userId,
    })
    .select("id, certificate_no")
    .single();
  if (error) return { error: error.message };

  await writeAuditLog({
    action: `Issued ${input.certificate_type} certificate (${data.certificate_no}) for student #${input.student_id}`,
    entityType: "certificates",
    entityId: data.id,
  });

  revalidatePath("/certificates");
  return { success: true, id: data.id, certificateNo: data.certificate_no };
}

export async function deleteCertificateAction(id: number) {
  await requireAuth(["super_admin"]);
  const supabase = await createClient();
  const { error } = await supabase.from("certificates").delete().eq("id", id);
  if (error) return { error: error.message };
  await writeAuditLog({
    action: `Deleted certificate #${id}`,
    entityType: "certificates",
    entityId: id,
  });
  revalidatePath("/certificates");
  return { success: true };
}
