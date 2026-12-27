"use client";

import { Printer } from "lucide-react";

export function PrintReceiptButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="erp-btn-primary"
    >
      <Printer className="w-3.5 h-3.5" />
      Print A4 Receipt
    </button>
  );
}
