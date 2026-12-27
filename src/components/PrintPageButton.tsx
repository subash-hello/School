"use client";

import { Printer } from "lucide-react";

export function PrintPageButton({ label = "Print A4" }: { label?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="erp-btn-primary"
    >
      <Printer className="w-3.5 h-3.5" />
      {label}
    </button>
  );
}
