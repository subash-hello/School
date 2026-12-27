import Link from "next/link";
import { ArrowLeft, Wrench } from "lucide-react";

export function ModulePending({
  title,
  phase,
  description,
}: {
  title: string;
  phase: number;
  description: string;
}) {
  return (
    <div className="erp-card p-6 max-w-xl">
      <div className="flex items-start gap-3">
        <Wrench className="w-5 h-5 text-slate-500 shrink-0 mt-0.5" />
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Scheduled for Phase {phase}
          </div>
          <h1 className="text-lg font-bold text-slate-900 mt-0.5">{title}</h1>
          <p className="text-xs text-slate-600 mt-1">{description}</p>
          <div className="mt-4">
            <Link href="/dashboard" className="erp-btn-secondary">
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Dashboard
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
