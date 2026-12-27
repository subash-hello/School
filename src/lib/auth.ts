import { cache } from "react";
import { unstable_cache } from "next/cache";
import { redirect } from "next/navigation";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { UserRole } from "@/lib/validation";

export interface SchoolSettings {
  id: number;
  school_name: string;
  school_short_name: string;
  address: string;
  phone: string;
  email: string;
  logo_url: string | null;
  primary_color: string;
  accent_color: string;
  late_fee_per_day: number;
}

export interface AcademicYear {
  id: number;
  name_bs: string;
  start_date_ad: string;
  end_date_ad: string;
  is_active: boolean;
  is_sample: boolean;
}

export interface UserProfile {
  id: string;
  full_name: string;
  role: UserRole;
  phone: string | null;
  email: string | null;
  is_active: boolean;
  must_change_password: boolean;
}

export interface AuthContext {
  userId: string;
  email: string | null;
  profile: UserProfile;
  settings: SchoolSettings;
  academicYears: AcademicYear[];
  activeAcademicYear: AcademicYear | null;
}

export const DEFAULT_SCHOOL_SETTINGS: SchoolSettings = {
  id: 1,
  school_name: "Nepalgunj Model Secondary School",
  school_short_name: "NMSS",
  address: "Dhamboji, Nepalgunj, Banke, Nepal",
  phone: "081-520000",
  email: "info@school.local",
  logo_url: null,
  primary_color: "#1B2A4A",
  accent_color: "#0F766E",
  late_fee_per_day: 0,
};

const fetchCachedSchoolSettings = unstable_cache(
  async (): Promise<SchoolSettings> => {
    try {
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
      const key =
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
        process.env.SUPABASE_PUBLISHABLE_KEY;
      if (!url || !key) return DEFAULT_SCHOOL_SETTINGS;

      const client = createSupabaseClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data } = await client
        .from("school_settings")
        .select("*")
        .order("id", { ascending: true })
        .limit(1)
        .maybeSingle();

      if (!data) return DEFAULT_SCHOOL_SETTINGS;
      return {
        ...DEFAULT_SCHOOL_SETTINGS,
        ...data,
        late_fee_per_day: Number(data.late_fee_per_day ?? 0),
      };
    } catch {
      return DEFAULT_SCHOOL_SETTINGS;
    }
  },
  ["school-settings"],
  { revalidate: 300, tags: ["school-settings"] }
);

const fetchCachedAcademicYears = unstable_cache(
  async (): Promise<AcademicYear[]> => {
    try {
      const admin = createAdminClient();
      const { data } = await admin
        .from("academic_years")
        .select("id, name_bs, start_date_ad, end_date_ad, is_active, is_sample")
        .order("name_bs", { ascending: false });
      return (data ?? []) as AcademicYear[];
    } catch {
      return [];
    }
  },
  ["academic-years"],
  { revalidate: 300, tags: ["academic-years"] }
);

export const getPublicSchoolSettings = cache(async (): Promise<SchoolSettings> => {
  return fetchCachedSchoolSettings();
});

export const getCurrentUserContext = cache(async (): Promise<AuthContext | null> => {
  const supabase = await createClient();

  // Local JWKS cryptographic verification (~1ms, no remote Auth API round-trip)
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (!claims?.sub) return null;

  const userId = claims.sub;
  const emailFromJwt = (claims.email as string | undefined) ?? null;
  const appMeta = (claims.app_metadata ?? {}) as Record<string, unknown>;
  const roleFromJwt = (appMeta.role as UserRole | undefined) ?? "parent";

  const [profileRes, settings, academicYears] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, role, phone, email, is_active, must_change_password")
      .eq("id", userId)
      .maybeSingle(),
    fetchCachedSchoolSettings(),
    fetchCachedAcademicYears(),
  ]);

  const profile: UserProfile = profileRes.data
    ? {
        id: profileRes.data.id,
        full_name: profileRes.data.full_name,
        role: profileRes.data.role as UserRole,
        phone: profileRes.data.phone,
        email: profileRes.data.email ?? emailFromJwt,
        is_active: Boolean(profileRes.data.is_active),
        must_change_password: Boolean(profileRes.data.must_change_password),
      }
    : {
        id: userId,
        full_name: emailFromJwt ?? "User",
        role: roleFromJwt,
        phone: null,
        email: emailFromJwt,
        is_active: true,
        must_change_password: false,
      };

  const activeAcademicYear =
    academicYears.find((y) => y.is_active) ?? academicYears[0] ?? null;

  return {
    userId,
    email: emailFromJwt,
    profile,
    settings,
    academicYears,
    activeAcademicYear,
  };
});

export async function requireAuth(allowedRoles?: UserRole[]): Promise<AuthContext> {
  const ctx = await getCurrentUserContext();
  if (!ctx) {
    redirect("/login");
  }
  if (!ctx.profile.is_active) {
    redirect("/login?error=inactive");
  }
  if (allowedRoles && !allowedRoles.includes(ctx.profile.role)) {
    redirect(ctx.profile.role === "parent" ? "/portal" : "/dashboard?error=unauthorized");
  }
  return ctx;
}

export async function writeAuditLog(params: {
  action: string;
  entityType: string;
  entityId?: string | number | null;
  details?: Record<string, unknown>;
}) {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (!userId) return;

  const appMeta = (claimsData?.claims?.app_metadata ?? {}) as Record<string, unknown>;
  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role")
    .eq("id", userId)
    .maybeSingle();

  await supabase.from("audit_logs").insert({
    actor_id: userId,
    actor_name: profile?.full_name ?? (claimsData?.claims?.email as string) ?? "System",
    actor_role: profile?.role ?? (appMeta.role as string) ?? "unknown",
    action: params.action,
    entity_type: params.entityType,
    entity_id: params.entityId != null ? String(params.entityId) : null,
    details: params.details ?? {},
  });
}
