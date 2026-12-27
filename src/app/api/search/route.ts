import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (!claims?.sub) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const role = ((claims.app_metadata ?? {}) as Record<string, unknown>).role as string | undefined;
  if (!role || role === "parent") {
    return NextResponse.json({ students: [], staff: [] });
  }

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();
  if (q.length < 2) {
    return NextResponse.json({ students: [], staff: [] });
  }

  const safePattern = `%${q.replace(/[%_]/g, "")}%`;

  const [studentsRes, staffRes] = await Promise.all([
    supabase
      .from("students")
      .select("id, admission_no, full_name, guardian_phone, status")
      .or(
        `full_name.ilike.${safePattern},admission_no.ilike.${safePattern},guardian_phone.ilike.${safePattern}`
      )
      .limit(8),
    role === "super_admin" || role === "admin" || role === "accountant"
      ? supabase
          .from("staff")
          .select("id, employee_code, full_name, designation, phone")
          .or(
            `full_name.ilike.${safePattern},employee_code.ilike.${safePattern},phone.ilike.${safePattern}`
          )
          .limit(6)
      : Promise.resolve({ data: [] }),
  ]);

  return NextResponse.json({
    students: studentsRes.data ?? [],
    staff: staffRes.data ?? [],
  });
}
