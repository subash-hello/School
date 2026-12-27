"use client";

import { useEffect, useState } from "react";

export type FontSizeScale = "sm" | "md" | "lg";

export const FONT_SIZE_STORAGE_KEY = "school_erp_font_size";

const OPTIONS: Array<{ value: FontSizeScale; label: string; title: string }> = [
  { value: "sm", label: "A-", title: "Small font size (14px base)" },
  { value: "md", label: "A", title: "Normal font size (16px base)" },
  { value: "lg", label: "A+", title: "Large font size (18px base)" },
];

function applyScale(scale: FontSizeScale) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.fontSize = scale;
}

export function FontSizeControl({
  variant = "light",
}: {
  variant?: "light" | "dark";
}) {
  const [scale, setScale] = useState<FontSizeScale>("md");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(FONT_SIZE_STORAGE_KEY);
      if (saved === "sm" || saved === "md" || saved === "lg") {
        setScale(saved);
        applyScale(saved);
      } else {
        applyScale("md");
      }
    } catch {
      applyScale("md");
    }
  }, []);

  function handleSelect(next: FontSizeScale) {
    setScale(next);
    applyScale(next);
    try {
      localStorage.setItem(FONT_SIZE_STORAGE_KEY, next);
    } catch {
      // Ignore storage quota / private mode errors
    }
  }

  return (
    <div
      role="group"
      aria-label="Text size"
      className={`inline-flex items-center rounded border overflow-hidden shrink-0 ${
        variant === "dark" ? "border-white/30 bg-white/10" : "border-slate-300 bg-white"
      }`}
    >
      {OPTIONS.map((opt) => {
        const active = scale === opt.value;
        const activeStyle =
          variant === "dark"
            ? "bg-white text-slate-900 font-bold"
            : "bg-[#1B2A4A] text-white font-bold";
        const inactiveStyle =
          variant === "dark"
            ? "text-slate-100 hover:bg-white/15"
            : "text-slate-700 hover:bg-slate-100";
        return (
          <button
            key={opt.value}
            type="button"
            title={opt.title}
            aria-label={opt.title}
            aria-pressed={active}
            onClick={() => handleSelect(opt.value)}
            className={`px-2 py-1 text-xs leading-none cursor-pointer transition-colors border-r last:border-r-0 ${
              variant === "dark" ? "border-white/20" : "border-slate-300"
            } ${active ? activeStyle : inactiveStyle}`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
