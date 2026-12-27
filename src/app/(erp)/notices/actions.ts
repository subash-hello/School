"use server";

import { revalidatePath } from "next/cache";
import { requireAuth, writeAuditLog } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function createNoticeAction(input: {
  title: string;
  body: string;
  attachment_url?: string | null;
  audience: "all" | "class" | "teachers" | "parents";
  target_class_id?: number | null;
  is_pinned: boolean;
  expires_at?: string | null;
}) {
  const ctx = await requireAuth(["super_admin", "admin"]);
  if (input.audience === "class" && !input.target_class_id) {
    return { error: "Select target class for a class-specific notice." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notices")
    .insert({
      title: input.title.trim(),
      body: input.body.trim(),
      attachment_url: input.attachment_url || null,
      audience: input.audience,
      target_class_id: input.audience === "class" ? input.target_class_id : null,
      is_pinned: input.is_pinned,
      expires_at: input.expires_at || null,
      created_by: ctx.userId,
      author_name: ctx.profile.full_name,
    })
    .select("id, title")
    .single();
  if (error) return { error: error.message };

  await writeAuditLog({
    action: `Published notice "${data.title}" (audience: ${input.audience})`,
    entityType: "notices",
    entityId: data.id,
  });
  revalidatePath("/notices");
  revalidatePath("/dashboard");
  revalidatePath("/portal");
  return { success: true };
}

export async function togglePinNoticeAction(noticeId: number, pinned: boolean) {
  await requireAuth(["super_admin", "admin"]);
  const supabase = await createClient();
  const { error } = await supabase
    .from("notices")
    .update({ is_pinned: pinned })
    .eq("id", noticeId);
  if (error) return { error: error.message };
  revalidatePath("/notices");
  revalidatePath("/portal");
  return { success: true };
}

export async function deleteNoticeAction(noticeId: number) {
  await requireAuth(["super_admin", "admin"]);
  const supabase = await createClient();
  const { error } = await supabase.from("notices").delete().eq("id", noticeId);
  if (error) return { error: error.message };
  await writeAuditLog({ action: `Deleted notice #${noticeId}`, entityType: "notices", entityId: noticeId });
  revalidatePath("/notices");
  revalidatePath("/dashboard");
  revalidatePath("/portal");
  return { success: true };
}

export async function markNoticeReadAction(noticeId: number) {
  const ctx = await requireAuth();
  const supabase = await createClient();
  await supabase.from("notice_reads").upsert(
    { notice_id: noticeId, user_id: ctx.userId, read_at: new Date().toISOString() },
    { onConflict: "notice_id,user_id" }
  );
  revalidatePath("/notices");
  revalidatePath("/portal");
  return { success: true };
}

export async function createEventAction(input: {
  academic_year_id: number | null;
  title: string;
  event_type: "holiday" | "exam" | "sports" | "meeting" | "other";
  event_date_ad: string;
  end_date_ad?: string | null;
  description?: string | null;
}) {
  const ctx = await requireAuth(["super_admin", "admin"]);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("events")
    .insert({
      academic_year_id: input.academic_year_id,
      title: input.title.trim(),
      event_type: input.event_type,
      event_date_ad: input.event_date_ad,
      end_date_ad: input.end_date_ad || null,
      description: input.description?.trim() || null,
      created_by: ctx.userId,
    })
    .select("id, title")
    .single();
  if (error) return { error: error.message };

  await writeAuditLog({
    action: `Added event "${data.title}" (${input.event_type})`,
    entityType: "events",
    entityId: data.id,
  });
  revalidatePath("/notices");
  revalidatePath("/dashboard");
  revalidatePath("/portal");
  return { success: true };
}

export async function deleteEventAction(eventId: number) {
  await requireAuth(["super_admin", "admin"]);
  const supabase = await createClient();
  const { error } = await supabase.from("events").delete().eq("id", eventId);
  if (error) return { error: error.message };
  revalidatePath("/notices");
  revalidatePath("/dashboard");
  revalidatePath("/portal");
  return { success: true };
}
