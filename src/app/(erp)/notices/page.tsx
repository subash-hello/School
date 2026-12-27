import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getNepalToday } from "@/lib/bs-date";
import { NoticesClient } from "./NoticesClient";

export default async function NoticesPage() {
  const ctx = await requireAuth(["super_admin", "admin", "teacher", "accountant"]);
  const supabase = await createClient();
  const today = getNepalToday();

  const [noticesRes, readsRes, eventsRes, classesRes] = await Promise.all([
    supabase
      .from("notices")
      .select("*, classes(name)")
      .order("is_pinned", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase.from("notice_reads").select("notice_id").eq("user_id", ctx.userId),
    supabase.from("events").select("*").order("event_date_ad", { ascending: true }),
    supabase.from("classes").select("id, name, sort_order").order("sort_order", { ascending: true }),
  ]);

  const readSet = new Set((readsRes.data ?? []).map((r) => r.notice_id));
  const notices = (noticesRes.data ?? []).map((n) => {
    const cl = Array.isArray(n.classes) ? n.classes[0] : n.classes;
    return {
      id: n.id,
      title: n.title,
      body: n.body,
      attachment_url: n.attachment_url,
      audience: n.audience,
      target_class_name: cl?.name ?? null,
      is_pinned: Boolean(n.is_pinned),
      published_date_ad: n.published_date_ad,
      expires_at: n.expires_at,
      author_name: n.author_name ?? "School Office",
      is_read: readSet.has(n.id),
      is_sample: Boolean(n.is_sample),
    };
  });

  return (
    <NoticesClient
      canManage={ctx.profile.role === "super_admin" || ctx.profile.role === "admin"}
      academicYearId={ctx.activeAcademicYear?.id ?? null}
      todayAd={today.ad}
      classes={classesRes.data ?? []}
      notices={notices}
      events={eventsRes.data ?? []}
    />
  );
}
