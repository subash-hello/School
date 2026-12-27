import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { SettingsClient } from "./SettingsClient";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const ctx = await requireAuth(["super_admin", "admin"]);
  const params = await searchParams;
  const supabase = await createClient();

  const [
    feeHeadsRes,
    profilesRes,
    auditRes,
    sampleClassesRes,
    sampleStudentsRes,
    sampleStaffRes,
  ] = await Promise.all([
    supabase.from("fee_heads").select("*").order("id", { ascending: true }),
    supabase.from("profiles").select("*").order("created_at", { ascending: false }),
    supabase
      .from("audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50),
    supabase.from("classes").select("id", { count: "exact", head: true }).eq("is_sample", true),
    supabase.from("students").select("id", { count: "exact", head: true }).eq("is_sample", true),
    supabase.from("staff").select("id", { count: "exact", head: true }).eq("is_sample", true),
  ]);

  return (
    <SettingsClient
      initialTab={params.tab}
      isSuperAdmin={ctx.profile.role === "super_admin"}
      currentUserId={ctx.userId}
      settings={ctx.settings}
      academicYears={ctx.academicYears}
      feeHeads={feeHeadsRes.data ?? []}
      profiles={profilesRes.data ?? []}
      auditLogs={auditRes.data ?? []}
      sampleSummary={{
        classes: sampleClassesRes.count ?? 0,
        students: sampleStudentsRes.count ?? 0,
        staff: sampleStaffRes.count ?? 0,
      }}
    />
  );
}
