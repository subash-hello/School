import { getPublicSchoolSettings } from "@/lib/auth";
import { getNepalToday } from "@/lib/bs-date";
import { FontSizeControl } from "@/components/FontSizeControl";
import { LoginForm } from "./LoginForm";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const [settings, params] = await Promise.all([
    getPublicSchoolSettings(),
    searchParams,
  ]);
  const today = getNepalToday();

  return (
    <div className="min-h-screen flex flex-col justify-between bg-[#F4F6F9]">
      <header
        className="w-full text-white px-4 py-3 border-b border-slate-800"
        style={{ backgroundColor: settings.primary_color }}
      >
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {settings.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={settings.logo_url}
                alt={settings.school_name}
                className="w-8 h-8 object-contain bg-white rounded p-0.5"
              />
            ) : (
              <div className="min-w-9 h-9 px-1.5 rounded bg-white/15 border border-white/25 flex items-center justify-center font-bold text-xs tracking-wide shrink-0">
                {settings.school_short_name.slice(0, 4)}
              </div>
            )}
            <div>
              <div className="font-semibold text-sm sm:text-base leading-tight">
                {settings.school_name}
              </div>
              <div className="text-xs text-slate-300">{settings.address}</div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right text-xs text-slate-200 hidden sm:block">
              <div>{today.bs.fullFormatted} BS</div>
              <div className="text-slate-300">{today.ad} AD</div>
            </div>
            <FontSizeControl variant="dark" />
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md erp-card p-6">
          <div className="border-b border-slate-200 pb-3 mb-4">
            <h1 className="text-lg font-bold text-slate-900">
              School Management Portal Login
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Sign in with your school email (Staff) or registered mobile number (Parent / Student).
            </p>
          </div>

          {params.error === "inactive" && (
            <div className="mb-4 p-2.5 text-sm bg-red-50 border border-red-300 text-red-800 rounded">
              Your account is currently deactivated. Please contact the school office.
            </div>
          )}

          <LoginForm nextPath={params.next} />
        </div>
      </main>

      <footer className="py-3 px-4 text-center text-xs text-slate-500 border-t border-slate-200 bg-white">
        {settings.school_name} &middot; Phone: {settings.phone} &middot; Nepalgunj, Nepal
      </footer>
    </div>
  );
}
