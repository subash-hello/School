"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Award,
  Bell,
  BookOpen,
  BookMarked,
  Bus,
  Calendar,
  ChevronDown,
  ClipboardCheck,
  ClipboardList,
  FileBarChart2,
  FileText,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  Settings,
  UserCheck,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { AcademicYear, SchoolSettings, UserProfile } from "@/lib/auth";
import { ROLE_LABELS, type UserRole } from "@/lib/validation";
import { FontSizeControl } from "@/components/FontSizeControl";
import { GlobalSearchModal } from "@/components/GlobalSearchModal";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
  phase?: number;
}

const NAV_ITEMS: NavItem[] = [
  {
    label: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
    roles: ["super_admin", "admin", "teacher", "accountant"],
  },
  {
    label: "My Portal",
    href: "/portal",
    icon: GraduationCap,
    roles: ["parent"],
  },
  {
    label: "Classes & Subjects",
    href: "/academics",
    icon: Layers,
    roles: ["super_admin", "admin"],
  },
  {
    label: "Students",
    href: "/students",
    icon: Users,
    roles: ["super_admin", "admin", "teacher", "accountant"],
  },
  {
    label: "Teachers & Staff",
    href: "/staff",
    icon: UserCheck,
    roles: ["super_admin", "admin", "accountant"],
  },
  {
    label: "Attendance",
    href: "/attendance",
    icon: ClipboardCheck,
    roles: ["super_admin", "admin", "teacher"],
  },
  {
    label: "Timetable",
    href: "/timetable",
    icon: Calendar,
    roles: ["super_admin", "admin", "teacher"],
  },
  {
    label: "Fees & Accounts",
    href: "/fees",
    icon: Wallet,
    roles: ["super_admin", "accountant"],
  },
  {
    label: "Exams & Results",
    href: "/exams",
    icon: FileText,
    roles: ["super_admin", "admin", "teacher"],
  },
  {
    label: "Notices & Events",
    href: "/notices",
    icon: Bell,
    roles: ["super_admin", "admin", "teacher", "accountant"],
  },
  {
    label: "Homework",
    href: "/homework",
    icon: BookOpen,
    roles: ["super_admin", "admin", "teacher"],
  },
  {
    label: "Library",
    href: "/library",
    icon: BookMarked,
    roles: ["super_admin", "admin"],
  },
  {
    label: "Transport",
    href: "/transport",
    icon: Bus,
    roles: ["super_admin", "admin", "accountant"],
  },
  {
    label: "Certificates",
    href: "/certificates",
    icon: Award,
    roles: ["super_admin", "admin"],
  },
  {
    label: "Front Desk",
    href: "/front-desk",
    icon: ClipboardList,
    roles: ["super_admin", "admin"],
  },
  {
    label: "Reports",
    href: "/reports",
    icon: FileBarChart2,
    roles: ["super_admin", "admin", "accountant"],
  },
  {
    label: "Settings",
    href: "/settings",
    icon: Settings,
    roles: ["super_admin", "admin"],
  },
];

interface AppShellProps {
  profile: UserProfile;
  settings: SchoolSettings;
  academicYears: AcademicYear[];
  activeAcademicYear: AcademicYear | null;
  todayBs: string;
  todayAd: string;
  children: React.ReactNode;
}

export function AppShell({
  profile,
  settings,
  academicYears,
  activeAcademicYear,
  todayBs,
  todayAd,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [pwdModalOpen, setPwdModalOpen] = useState(profile.must_change_password);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwdMessage, setPwdMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);
  const [pwdSaving, setPwdSaving] = useState(false);

  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(profile.role));

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    setPwdMessage(null);
    if (newPassword.length < 8) {
      setPwdMessage({ type: "error", text: "Password must be at least 8 characters." });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdMessage({ type: "error", text: "Passwords do not match." });
      return;
    }
    setPwdSaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        setPwdMessage({ type: "error", text: error.message });
      } else {
        await supabase
          .from("profiles")
          .update({ must_change_password: false })
          .eq("id", profile.id);
        fetch("/api/audit/event", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ event: "password_change" }),
        }).catch(() => {});
        setPwdMessage({ type: "success", text: "Password updated successfully." });
        setNewPassword("");
        setConfirmPassword("");
        setTimeout(() => {
          setPwdModalOpen(false);
          setPwdMessage(null);
          router.refresh();
        }, 900);
      }
    } catch (err) {
      setPwdMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to update password.",
      });
    } finally {
      setPwdSaving(false);
    }
  }

  const primaryColor = settings.primary_color || "#1B2A4A";

  return (
    <div className="min-h-screen flex bg-[#F4F6F9]">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden no-print"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 text-slate-100 flex flex-col shrink-0 transition-transform duration-150 lg:translate-x-0 no-print ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
        style={{ backgroundColor: primaryColor }}
      >
        <div className="min-h-14 px-3.5 py-2 flex items-center justify-between border-b border-white/15">
          <Link href={profile.role === "parent" ? "/portal" : "/dashboard"} className="flex items-center gap-2.5 min-w-0">
            {settings.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={settings.logo_url}
                alt={settings.school_short_name}
                className="w-8 h-8 object-contain bg-white rounded p-0.5 shrink-0"
              />
            ) : (
              <div className="min-w-9 h-9 px-1.5 rounded bg-white/15 border border-white/25 flex items-center justify-center font-bold text-xs shrink-0">
                {settings.school_short_name.slice(0, 4)}
              </div>
            )}
            <span className="font-semibold text-sm truncate">{settings.school_short_name} ERP</span>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1 text-slate-200 hover:text-white"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-2.5 px-2.5 space-y-0.5">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== "/dashboard" &&
                item.href !== "/portal" &&
                pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-2.5 px-3 py-2 rounded text-[0.9375rem] font-medium transition-colors ${
                  active
                    ? "bg-white text-slate-900 font-semibold"
                    : "text-slate-100 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/15 text-xs text-slate-200">
          <div className="font-semibold text-white truncate">{profile.full_name}</div>
          <div className="truncate text-slate-300">{ROLE_LABELS[profile.role] ?? profile.role}</div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="min-h-14 bg-white border-b border-slate-200 px-3 sm:px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 sticky top-0 z-20 no-print">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-1.5 rounded border border-slate-300 text-slate-700 hover:bg-slate-100 shrink-0"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="font-semibold text-sm sm:text-base text-slate-900 truncate leading-tight">
                {settings.school_name}
              </div>
              <div className="text-xs text-slate-500 hidden md:block truncate">
                {todayBs} BS ({todayAd} AD)
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
            {/* Global Quick Search (Ctrl+K) for Staff */}
            {profile.role !== "parent" && <GlobalSearchModal />}

            {/* Academic Year Indicator */}
            <div className="flex items-center gap-1.5 bg-slate-100 border border-slate-300 rounded px-2 py-1 text-xs">
              <span className="text-slate-500 hidden xl:inline">Year:</span>
              <span className="font-semibold text-slate-900 whitespace-nowrap">
                {activeAcademicYear ? `${activeAcademicYear.name_bs} BS` : "Not Set"}
              </span>
              {academicYears.length > 1 && (
                <Link
                  href="/settings?tab=years"
                  className="text-xs underline text-slate-600 hover:text-slate-900 ml-1"
                >
                  Change
                </Link>
              )}
            </div>

            {/* Government-style Global Font Size Control: A-  A  A+ */}
            <FontSizeControl variant="light" />

            {/* User Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setUserMenuOpen((v) => !v)}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-50 text-xs cursor-pointer"
              >
                <span className="font-medium text-slate-800 max-w-[11rem] truncate">
                  {profile.full_name}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              </button>

              {userMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-20"
                    onClick={() => setUserMenuOpen(false)}
                  />
                  <div className="absolute right-0 mt-1 w-56 bg-white border border-slate-300 rounded shadow-sm z-30 py-1 text-sm">
                    <div className="px-3 py-2 border-b border-slate-200">
                      <div className="font-semibold text-slate-900 truncate">
                        {profile.full_name}
                      </div>
                      <div className="text-xs text-slate-500">
                        {ROLE_LABELS[profile.role] ?? profile.role}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        setPwdModalOpen(true);
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-slate-100 flex items-center gap-2 text-slate-700 cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      Change Password
                    </button>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full text-left px-3 py-2 hover:bg-red-50 flex items-center gap-2 text-red-700 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign Out
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-3 sm:p-5 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Change Password Modal */}
      {pwdModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 no-print">
          <div className="bg-white border border-slate-300 rounded w-full max-w-sm p-5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5 mb-3">
              <h2 className="text-sm font-bold text-slate-900">
                {profile.must_change_password
                  ? "Change Temporary Password"
                  : "Change Password"}
              </h2>
              {!profile.must_change_password && (
                <button
                  type="button"
                  onClick={() => setPwdModalOpen(false)}
                  className="text-slate-500 hover:text-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {profile.must_change_password && (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-300 rounded p-2 mb-3">
                For security, please set a new password to replace your temporary login password.
              </p>
            )}

            <form onSubmit={handlePasswordChange} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  New Password (min 8 characters)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="erp-input"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="erp-input"
                />
              </div>

              {pwdMessage && (
                <div
                  className={`p-2 text-xs rounded border ${
                    pwdMessage.type === "error"
                      ? "bg-red-50 border-red-300 text-red-800"
                      : "bg-emerald-50 border-emerald-300 text-emerald-800"
                  }`}
                >
                  {pwdMessage.text}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                {!profile.must_change_password && (
                  <button
                    type="button"
                    onClick={() => setPwdModalOpen(false)}
                    className="erp-btn-secondary"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  disabled={pwdSaving}
                  className="erp-btn-primary"
                >
                  {pwdSaving ? "Updating..." : "Update Password"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
