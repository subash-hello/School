import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const ALLOWED_EVENTS = new Set(["login", "password_change", "logout"]);

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const eventType = String(body.event ?? "");
  if (!ALLOWED_EVENTS.has(eventType)) {
    return NextResponse.json({ error: "Invalid audit event" }, { status: 400 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role")
    .eq("id", user.id)
    .maybeSingle();

  const actionLabel =
    eventType === "login"
      ? "Signed in to ERP"
      : eventType === "password_change"
        ? "Changed account password"
        : "Signed out of ERP";

  await supabase.from("audit_logs").insert({
    actor_id: user.id,
    actor_name: profile?.full_name ?? user.email ?? "User",
    actor_role: profile?.role ?? (user.app_metadata?.role as string) ?? "unknown",
    action: actionLabel,
    entity_type: "auth",
    entity_id: user.id,
    details: { event: eventType, via: body.via ?? null },
  });

  return NextResponse.json({ ok: true });
}
