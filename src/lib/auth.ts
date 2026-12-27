import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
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

export async function getPublicSchoolSettings(): Promise<SchoolSettings> {
  try {
    const supabase = await createClient();
    const { data } = await supabase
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
}

export async function getCurrentUserContext(): Promise<AuthContext | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const [profileRes, settingsRes, yearsRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase.from("school_settings").select("*").order("id", { ascending: true }).limit(1).maybeSingle(),
    supabase.from("academic_years").select("*").order("name_bs", { ascending: false }),
  ]);

  const roleFromJwt = (user.app_metadata?.role as UserRole | undefined) ?? "parent";

  const profile: UserProfile = profileRes.data
    ? {
        id: profileRes.data.id,
        full_name: profileRes.data.full_name,
        role: profileRes.data.role as UserRole,
        phone: profileRes.data.phone,
        email: profileRes.data.email ?? user.email ?? null,
        is_active: Boolean(profileRes.data.is_active),
        must_change_password: Boolean(profileRes.data.must_change_password),
      }
    : {
        id: user.id,
        full_name: user.email ?? "User",
        role: roleFromJwt,
        phone: null,
        email: user.email ?? null,
        is_active: true,
        must_change_password: false,
      };

  const settings: SchoolSettings = settingsRes.data
    ? {
        ...DEFAULT_SCHOOL_SETTINGS,
        ...settingsRes.data,
        late_fee_per_day: Number(settingsRes.data.late_fee_per_day ?? 0),
      }
    : DEFAULT_SCHOOL_SETTINGS;

  const academicYears: AcademicYear[] = (yearsRes.data ?? []) as AcademicYear[];
  const activeAcademicYear =
    academicYears.find((y) => y.is_active) ?? academicYears[0] ?? null;

  return {
    userId: user.id,
    email: user.email ?? null,
    profile,
    settings,
    academicYears,
    activeAcademicYear,
  };
}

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
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role")
    .eq("id", user.id)
    .maybeSingle();

  await supabase.from("audit_logs").insert({
    actor_id: user.id,
    actor_name: profile?.full_name ?? user.email ?? "System",
    actor_role: profile?.role ?? (user.app_metadata?.role as string) ?? "unknown",
    action: params.action,
    entity_type: params.entityType,
    entity_id: params.entityId != null ? String(params.entityId) : null,
    details: params.details ?? {},
  });
}
