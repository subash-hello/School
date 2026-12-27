"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Award, Printer, Trash2 } from "lucide-react";
import { formatDualDate } from "@/lib/bs-date";
import { deleteCertificateAction, issueCertificateAction } from "./actions";

const TYPE_LABELS: Record<string, string> = {
  transfer: "Transfer Certificate (TC)",
  character: "Character Certificate",
  bonafide: "Bonafide Student Certificate",
};

export function CertificatesClient({
  academicYearId,
  todayAd,
  isSuperAdmin,
  certificates,
  students,
}: {
  academicYearId: number | null;
  todayAd: string;
  isSuperAdmin: boolean;
  certificates: Array<{
    id: number;
    certificate_no: string;
    certificate_type: string;
    issue_date_ad: string;
    conduct: string;
    reason_for_leaving: string | null;
    student_name: string;
    admission_no: string;
  }>;
  students: Array<{ id: number; admission_no: string; full_name: string; status: string }>;
}) {
  const [isPending, startTransition] = useTransition();
  const [studentId, setStudentId] = useState<number>(students[0]?.id ?? 0);
  const [certType, setCertType] = useState<"transfer" | "character" | "bonafide">("transfer");
  const [issueDate, setIssueDate] = useState(todayAd);
  const [conduct, setConduct] = useState("Very Good");
  const [reason, setReason] = useState("Parent's request / Further studies");
  const [remarks, setRemarks] = useState("");
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    text: string;
    certId?: number;
  } | null>(null);

  return (
    <div className="space-y-4">
      <div className="border-b border-slate-200 pb-3">
        <h1 className="text-lg font-bold text-slate-900">
          Certificates (TC, Character &amp; Bonafide)
        </h1>
        <p className="text-xs text-slate-600">
          Generate official serial-numbered A4 black-and-white school certificates with dual BS/AD dates.
        </p>
      </div>

      {feedback && (
        <div
          className={`p-3 text-xs rounded border flex flex-wrap items-center justify-between gap-2 ${
            feedback.type === "error"
              ? "bg-red-50 border-red-300 text-red-800"
              : "bg-emerald-50 border-emerald-300 text-emerald-900"
          }`}
        >
          <span>{feedback.text}</span>
          {feedback.certId && (
            <Link
              href={`/certificates/${feedback.certId}`}
              className="erp-btn-primary py-1 px-2.5 text-xs"
            >
              <Printer className="w-3.5 h-3.5" />
              Print A4 Certificate
            </Link>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="erp-card p-4 h-fit">
          <h2 className="text-xs font-bold uppercase text-slate-900 mb-3">
            Issue New Certificate
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              startTransition(async () => {
                const res = await issueCertificateAction({
                  student_id: studentId || students[0]?.id || 0,
                  academic_year_id: academicYearId,
                  certificate_type: certType,
                  issue_date_ad: issueDate,
                  conduct,
                  reason_for_leaving: certType === "transfer" ? reason : "",
                  remarks,
                });
                if (res.error) setFeedback({ type: "error", text: res.error });
                else {
                  setFeedback({
                    type: "success",
                    text: `Certificate ${res.certificateNo} issued.`,
                    certId: res.id,
                  });
                  setRemarks("");
                }
              });
            }}
            className="space-y-2.5"
          >
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Student *</label>
              <select
                value={studentId}
                onChange={(e) => setStudentId(Number(e.target.value))}
                className="erp-select"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.full_name} ({s.admission_no} · {s.status})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Certificate Type *
              </label>
              <select
                value={certType}
                onChange={(e) =>
                  setCertType(e.target.value as "transfer" | "character" | "bonafide")
                }
                className="erp-select"
              >
                <option value="transfer">Transfer Certificate (TC)</option>
                <option value="character">Character Certificate</option>
                <option value="bonafide">Bonafide Student Certificate</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Issue Date
                </label>
                <input
                  type="date"
                  required
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                  className="erp-input"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Moral Conduct
                </label>
                <input
                  required
                  value={conduct}
                  onChange={(e) => setConduct(e.target.value)}
                  className="erp-input"
                />
              </div>
            </div>
            {certType === "transfer" && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reason for Leaving
                </label>
                <input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="erp-input"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Additional Remarks (optional)
              </label>
              <textarea
                rows={2}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                className="erp-textarea"
              />
            </div>
            <button
              type="submit"
              disabled={isPending || students.length === 0}
              className="erp-btn-primary w-full"
            >
              <Award className="w-3.5 h-3.5" />
              Issue &amp; Generate Certificate
            </button>
          </form>
        </div>

        <div className="lg:col-span-2 erp-card overflow-x-auto">
          <table className="erp-table">
            <thead>
              <tr>
                <th>Cert. No</th>
                <th>Type</th>
                <th>Student</th>
                <th>Issued Date (BS / AD)</th>
                <th>Conduct</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {certificates.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center text-slate-500 py-8">
                    No certificates issued yet.
                  </td>
                </tr>
              ) : (
                certificates.map((c) => (
                  <tr key={c.id}>
                    <td className="font-mono font-semibold">{c.certificate_no}</td>
                    <td>{TYPE_LABELS[c.certificate_type] ?? c.certificate_type}</td>
                    <td>
                      <div className="font-semibold text-slate-900">{c.student_name}</div>
                      <div className="text-xs font-mono text-slate-500">{c.admission_no}</div>
                    </td>
                    <td className="whitespace-nowrap">{formatDualDate(c.issue_date_ad)}</td>
                    <td>{c.conduct}</td>
                    <td className="text-right whitespace-nowrap space-x-2">
                      <Link
                        href={`/certificates/${c.id}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B2A4A] hover:underline"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Print
                      </Link>
                      {isSuperAdmin && (
                        <button
                          type="button"
                          onClick={() => {
                            if (!confirm(`Delete certificate ${c.certificate_no}?`)) return;
                            startTransition(async () => {
                              await deleteCertificateAction(c.id);
                            });
                          }}
                          className="text-red-700 hover:text-red-900 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
