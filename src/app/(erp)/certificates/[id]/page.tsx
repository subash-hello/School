import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDualDate } from "@/lib/bs-date";
import { PrintPageButton } from "@/components/PrintPageButton";

const TITLES: Record<string, string> = {
  transfer: "TRANSFER CERTIFICATE",
  character: "CHARACTER CERTIFICATE",
  bonafide: "BONAFIDE STUDENT CERTIFICATE",
};

export default async function PrintCertificatePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requireAuth(["super_admin", "admin", "parent"]);
  const { id } = await params;
  const certId = Number(id);
  if (!Number.isInteger(certId) || certId <= 0) notFound();

  const supabase = await createClient();
  const { data: cert } = await supabase
    .from("certificates")
    .select(
      "*, academic_years(name_bs), students(*, student_enrollments(roll_no, classes(name), sections(name)))"
    )
    .eq("id", certId)
    .maybeSingle();

  if (!cert) notFound();

  const st = Array.isArray(cert.students) ? cert.students[0] : cert.students;
  const yr = Array.isArray(cert.academic_years) ? cert.academic_years[0] : cert.academic_years;
  const enrolls = Array.isArray(st?.student_enrollments) ? st.student_enrollments : [];
  const lastEnr = enrolls[0];
  const cls = lastEnr?.classes
    ? Array.isArray(lastEnr.classes)
      ? lastEnr.classes[0]
      : lastEnr.classes
    : null;
  const sec = lastEnr?.sections
    ? Array.isArray(lastEnr.sections)
      ? lastEnr.sections[0]
      : lastEnr.sections
    : null;

  const settings = ctx.settings;

  return (
    <div className="space-y-4 max-w-3xl mx-auto">
      <div className="flex items-center justify-between no-print">
        <Link href="/certificates" className="erp-btn-secondary">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Certificates
        </Link>
        <PrintPageButton label="Print A4 Certificate" />
      </div>

      <div className="bg-white border-4 border-double border-slate-900 p-8 text-slate-900 space-y-6">
        {/* School Letterhead */}
        <div className="flex items-center justify-between border-b-2 border-slate-900 pb-4">
          <div className="flex items-center gap-3">
            {settings.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={settings.logo_url}
                alt={settings.school_name}
                className="w-16 h-16 object-contain"
              />
            ) : (
              <div className="w-16 h-16 border-2 border-slate-900 flex items-center justify-center font-bold text-base">
                {settings.school_short_name.slice(0, 4)}
              </div>
            )}
            <div>
              <div className="font-bold text-xl uppercase leading-tight">
                {settings.school_name}
              </div>
              <div className="text-xs">{settings.address}</div>
              <div className="text-xs">
                Phone: {settings.phone} &middot; Email: {settings.email}
              </div>
            </div>
          </div>
          <div className="text-right text-xs">
            <div>
              <strong>Ref. No.:</strong> <span className="font-mono">{cert.certificate_no}</span>
            </div>
            <div>
              <strong>Date:</strong> {formatDualDate(cert.issue_date_ad)}
            </div>
          </div>
        </div>

        <div className="text-center py-2">
          <h1 className="inline-block text-lg font-bold tracking-widest border-b-2 border-slate-900 pb-1">
            {TITLES[cert.certificate_type] ?? "SCHOOL CERTIFICATE"}
          </h1>
        </div>

        <div className="text-sm leading-7 space-y-4 text-justify">
          <p>
            This is to certify that{" "}
            <strong className="uppercase underline">{st?.full_name}</strong>, son/daughter of{" "}
            <strong className="underline">{st?.guardian_name}</strong>, resident of{" "}
            <strong>{st?.address || "Nepalgunj, Banke, Nepal"}</strong>, bearing Admission Number{" "}
            <strong className="font-mono">{st?.admission_no}</strong>,{" "}
            {cert.certificate_type === "bonafide" ? "is a bonafide student" : "was a student"} of{" "}
            <strong>{settings.school_name}</strong> in{" "}
            <strong>
              {cls?.name ?? "—"} {sec?.name ? `(Section ${sec.name})` : ""}
            </strong>{" "}
            during Academic Year <strong>{yr?.name_bs ?? ctx.activeAcademicYear?.name_bs ?? "2083"} BS</strong>.
          </p>

          <div className="border border-slate-900 p-4 text-xs grid grid-cols-2 gap-y-2">
            <div>
              <strong>Date of Birth (BS / AD):</strong>{" "}
              {st?.dob_ad ? formatDualDate(st.dob_ad) : "As per school register"}
            </div>
            <div>
              <strong>Class / Roll No:</strong> {cls?.name ?? "—"} / Roll {lastEnr?.roll_no ?? "—"}
            </div>
            <div>
              <strong>Moral Conduct &amp; Character:</strong> {cert.conduct}
            </div>
            <div>
              <strong>Fee Dues Clearance:</strong> Cleared as per office record
            </div>
            {cert.reason_for_leaving && (
              <div className="col-span-2">
                <strong>Reason for Leaving:</strong> {cert.reason_for_leaving}
              </div>
            )}
            {cert.remarks && (
              <div className="col-span-2">
                <strong>Remarks:</strong> {cert.remarks}
              </div>
            )}
          </div>

          <p>
            We bear witness to their{" "}
            <strong>{cert.conduct.toLowerCase()}</strong> conduct during their tenure at this
            institution and wish them every success in their future endeavors.
          </p>
        </div>

        {/* Signature Block */}
        <div className="grid grid-cols-3 gap-6 pt-16 text-center text-xs">
          <div>
            <div className="border-t border-slate-900 pt-1 font-semibold">Prepared By</div>
          </div>
          <div>
            <div className="w-24 h-12 border border-dashed border-slate-500 mx-auto flex items-center justify-center text-[10px] text-slate-500">
              School Seal
            </div>
          </div>
          <div>
            <div className="border-t border-slate-900 pt-1 font-semibold">Principal Signature</div>
          </div>
        </div>
      </div>
    </div>
  );
}
