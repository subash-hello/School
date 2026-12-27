import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getNepalToday } from "@/lib/bs-date";
import { FrontDeskClient } from "./FrontDeskClient";

export default async function FrontDeskPage() {
  await requireAuth(["super_admin", "admin"]);
  const supabase = await createClient();
  const today = getNepalToday();

  const [visitorsRes, inquiriesRes, classesRes] = await Promise.all([
    supabase
      .from("visitors")
      .select("*")
      .order("check_in_at", { ascending: false })
      .limit(100),
    supabase
      .from("admission_inquiries")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase.from("classes").select("id, name").order("sort_order", { ascending: true }),
  ]);

  return (
    <FrontDeskClient
      todayAd={today.ad}
      visitors={visitorsRes.data ?? []}
      inquiries={inquiriesRes.data ?? []}
      classes={classesRes.data ?? []}
    />
  );
}
