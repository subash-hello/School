"use client";

import { useState } from "react";
import { Upload, User } from "lucide-react";

export function PhotoUploader({
  value,
  onChange,
  bucket = "student-photos",
  folder = "students",
  label = "Photo",
}: {
  value: string | null;
  onChange: (url: string | null) => void;
  bucket?: "student-photos" | "school-assets";
  folder?: string;
  label?: string;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("bucket", bucket);
      fd.append("folder", folder);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Upload failed");
      } else {
        onChange(data.url);
      }
    } catch {
      setError("Network error while uploading photo.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-semibold text-slate-700">{label}</label>
      <div className="flex items-center gap-3">
        <div className="w-16 h-16 rounded border border-slate-300 bg-slate-100 flex items-center justify-center overflow-hidden shrink-0">
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value} alt={label} className="w-full h-full object-cover" />
          ) : (
            <User className="w-7 h-7 text-slate-400" />
          )}
        </div>
        <div className="space-y-1">
          <label className="erp-btn-secondary cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            {uploading ? "Uploading..." : value ? "Change Photo" : "Upload Photo"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              disabled={uploading}
              className="hidden"
            />
          </label>
          {value && (
            <button
              type="button"
              onClick={() => onChange(null)}
              className="block text-xs text-red-700 hover:underline cursor-pointer"
            >
              Remove photo
            </button>
          )}
          <div className="text-xs text-slate-500">JPG, PNG, WebP (max 2MB)</div>
        </div>
      </div>
      {error && <div className="text-xs text-red-700">{error}</div>}
    </div>
  );
}
