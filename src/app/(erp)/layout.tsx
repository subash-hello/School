import { requireAuth } from "@/lib/auth";
import { getNepalToday } from "@/lib/bs-date";
import { AppShell } from "@/components/AppShell";

export default async function ErpLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await requireAuth();
  const today = getNepalToday();

  return (
    <AppShell
      profile={ctx.profile}
      settings={ctx.settings}
      academicYears={ctx.academicYears}
      activeAcademicYear={ctx.activeAcademicYear}
      todayBs={today.bs.fullFormatted}
      todayAd={today.ad}
    >
      {children}
    </AppShell>
  );
}
