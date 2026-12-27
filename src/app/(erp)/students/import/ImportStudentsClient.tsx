"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, Download, Upload, XCircle } from "lucide-react";
import { bulkImportStudentsAction, type BulkStudentRowInput } from "../actions";

interface ParsedRow {
  rowNumber: number;
  valid: boolean;
  errors: string[];
  data: BulkStudentRowInput & { class_name: string; section_name: string };
}

export function ImportStudentsClient({ academicYearId }: { academicYearId: number }) {
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [uploading, setUploading] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ imported: number; failures: string[] } | null>(null);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setResult(null);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/students/parse-import", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "Failed to parse file.");
      else setRows(data.rows ?? []);
    } catch {
      setError("Network error while parsing file.");
    } finally {
      setUploading(false);
    }
  }

  const validRows = rows.filter((r) => r.valid);

  function handleImport() {
    if (validRows.length === 0) return;
    setError(null);
    startTransition(async () => {
      const res = await bulkImportStudentsAction(
        academicYearId,
        validRows.map((r) => ({
          admission_no: r.data.admission_no,
          full_name: r.data.full_name,
          dob_ad: r.data.dob_ad,
          gender: r.data.gender,
          class_id: r.data.class_id,
          section_id: r.data.section_id,
          roll_no: r.data.roll_no,
          guardian_name: r.data.guardian_name,
          guardian_relation: r.data.guardian_relation,
          guardian_phone: r.data.guardian_phone,
          address: r.data.address,
          previous_school: r.data.previous_school,
        }))
      );
      if (res.error) setError(res.error);
      else {
        setResult({ imported: res.imported ?? 0, failures: res.failures ?? [] });
        setRows([]);
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="erp-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="text-xs font-bold text-slate-900">
            Step 1: Download Template &amp; Step 2: Upload Filled Excel (.xlsx) or CSV
          </div>
          <div className="text-xs text-slate-600">
            Make sure class_name and section_name exactly match your configured Classes &amp; Sections.
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a href="/api/students/template" className="erp-btn-secondary">
            <Download className="w-3.5 h-3.5" />
            Download Excel Template
          </a>
          <label className="erp-btn-primary cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            {uploading ? "Reading File..." : "Upload .xlsx / .csv"}
            <input
              type="file"
              accept=".xlsx,.csv"
              onChange={handleFileSelect}
              disabled={uploading}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-300 text-xs text-red-800 rounded">
          {error}
        </div>
      )}

      {result && (
        <div className="p-4 bg-emerald-50 border border-emerald-300 text-xs text-emerald-900 rounded space-y-2">
          <div className="font-bold">
            Import Complete: {result.imported} student(s) added to database.
          </div>
          {result.failures.length > 0 && (
            <div className="text-red-800 bg-red-50 border border-red-200 p-2 rounded">
              <div className="font-semibold mb-1">Skipped ({result.failures.length}):</div>
              <ul className="list-disc pl-4 space-y-0.5">
                {result.failures.map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {rows.length > 0 && (
        <div className="erp-card">
          <div className="p-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs">
              Preview: <strong>{rows.length}</strong> rows &middot;{" "}
              <span className="text-emerald-700 font-semibold">{validRows.length} valid</span>{" "}
              &middot;{" "}
              <span className="text-red-700 font-semibold">
                {rows.length - validRows.length} with errors
              </span>
            </div>
            <button
              type="button"
              disabled={isPending || validRows.length === 0}
              onClick={handleImport}
              className="erp-btn-accent"
            >
              {isPending ? "Importing..." : `Import ${validRows.length} Valid Student(s)`}
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Row</th>
                  <th>Status</th>
                  <th>Adm. No</th>
                  <th>Name</th>
                  <th>Class / Sec</th>
                  <th>Roll</th>
                  <th>Guardian &amp; Phone</th>
                  <th>Validation</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.rowNumber} className={!r.valid ? "bg-red-50/50" : ""}>
                    <td>{r.rowNumber}</td>
                    <td>
                      {r.valid ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                      ) : (
                        <XCircle className="w-4 h-4 text-red-700" />
                      )}
                    </td>
                    <td className="font-mono">{r.data.admission_no}</td>
                    <td className="font-medium">{r.data.full_name}</td>
                    <td>
                      {r.data.class_name} ({r.data.section_name})
                    </td>
                    <td>{r.data.roll_no}</td>
                    <td>
                      {r.data.guardian_name} ({r.data.guardian_phone})
                    </td>
                    <td className="text-xs text-red-700">
                      {r.valid ? (
                        <span className="text-emerald-700">Ready</span>
                      ) : (
                        r.errors.join("; ")
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
