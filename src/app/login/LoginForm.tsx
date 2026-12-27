"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, LogIn, Mail, Phone } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { resolveLoginIdentifier } from "@/lib/validation";

export function LoginForm({ nextPath }: { nextPath?: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<"staff" | "parent">("staff");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const { email } = resolveLoginIdentifier(identifier);
      const supabase = createClient();
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) {
        setError(
          mode === "parent"
            ? "Invalid mobile number or password. Please check the credentials issued by school."
            : signInError.message
        );
        setLoading(false);
        return;
      }

      // Record login in audit_logs (best effort, never blocks login)
      fetch("/api/audit/event", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event: "login", via: mode }),
      }).catch(() => {});

      const role = (data.user?.app_metadata?.role as string | undefined) ?? "parent";
      const target =
        nextPath && nextPath.startsWith("/") && nextPath !== "/login"
          ? nextPath
          : role === "parent"
            ? "/portal"
            : "/dashboard";

      router.replace(target);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in.");
      setLoading(false);
    }
  }

  return (
    <div>
      <div className="grid grid-cols-2 border border-slate-300 rounded overflow-hidden mb-4 text-xs font-medium">
        <button
          type="button"
          onClick={() => {
            setMode("staff");
            setIdentifier("");
            setError(null);
          }}
          className={`py-2 px-3 flex items-center justify-center gap-1.5 cursor-pointer ${
            mode === "staff"
              ? "bg-[#1B2A4A] text-white"
              : "bg-slate-50 text-slate-700 hover:bg-slate-100"
          }`}
        >
          <Mail className="w-3.5 h-3.5" />
          Staff / Admin
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("parent");
            setIdentifier("");
            setError(null);
          }}
          className={`py-2 px-3 flex items-center justify-center gap-1.5 cursor-pointer ${
            mode === "parent"
              ? "bg-[#1B2A4A] text-white"
              : "bg-slate-50 text-slate-700 hover:bg-slate-100"
          }`}
        >
          <Phone className="w-3.5 h-3.5" />
          Parent / Student
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            {mode === "staff" ? "Email Address" : "Registered Mobile Number"}
          </label>
          <input
            type={mode === "staff" ? "email" : "tel"}
            required
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder={
              mode === "staff" ? "principal@school.local" : "9848000001"
            }
            autoComplete="username"
            className="erp-input"
          />
          {mode === "parent" && (
            <p className="text-xs text-slate-500 mt-1">
              Enter your 10-digit Nepali mobile number provided during admission.
            </p>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Password
          </label>
          <div className="relative">
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              autoComplete="current-password"
              className="erp-input pr-8"
            />
            <Lock className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2" />
          </div>
        </div>

        {error && (
          <div className="p-2.5 text-xs bg-red-50 border border-red-300 text-red-800 rounded">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="erp-btn-primary w-full py-2"
        >
          <LogIn className="w-3.5 h-3.5" />
          {loading ? "Signing in..." : "Sign In"}
        </button>
      </form>
    </div>
  );
}
