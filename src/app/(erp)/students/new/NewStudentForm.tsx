"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { PhotoUploader } from "@/components/PhotoUploader";
import { adToBs } from "@/lib/bs-date";
import { createStudentAction } from "../actions";

export function NewStudentForm({
  academicYearId,
  classes,
  sections,
  suggestedAdmissionNo,
  nextRollBySection,
}: {
  academicYearId: number;
  classes: Array<{ id: number; name: string }>;
  sections: Array<{ id: number; class_id: number; name: string }>;
  suggestedAdmissionNo: string;
  nextRollBySection: Record<number, number>;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [admissionNo, setAdmissionNo] = useState(suggestedAdmissionNo);
  const [fullName, setFullName] = useState("");
  const [dobAd, setDobAd] = useState("");
  const [gender, setGender] = useState<"male" | "female" | "other">("male");
  const [classId, setClassId] = useState<number>(classes[0]?.id ?? 0);
  const availableSections = useMemo(
    () => sections.filter((s) => s.class_id === classId),
    [sections, classId]
  );
  const initialSecId = availableSections[0]?.id ?? 0;
  const [sectionId, setSectionId] = useState<number>(initialSecId);
  const [rollNo, setRollNo] = useState<number>(nextRollBySection[initialSecId] ?? 1);
  const [guardianName, setGuardianName] = useState("");
  const [guardianRelation, setGuardianRelation] = useState("Father");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [address, setAddress] = useState("");
  const [previousSchool, setPreviousSchool] = useState("");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [createParentLogin, setCreateParentLogin] = useState(false);
  const [parentPassword, setParentPassword] = useState("");

  const dobBsPreview = useMemo(() => {
    if (!dobAd) return null;
    try {
      return adToBs(dobAd).fullFormatted + " BS";
    } catch {
      return null;
    }
  }, [dobAd]);

  function handleClassChange(nextClassId: number) {
    setClassId(nextClassId);
    const firstSec = sections.find((s) => s.class_id === nextClassId);
    const nextSecId = firstSec?.id ?? 0;
    setSectionId(nextSecId);
    setRollNo(nextRollBySection[nextSecId] ?? 1);
  }

  function handleSectionChange(nextSecId: number) {
    setSectionId(nextSecId);
    setRollNo(nextRollBySection[nextSecId] ?? 1);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const effectiveSectionId = sectionId || availableSections[0]?.id || 0;

    startTransition(async () => {
      const res = await createStudentAction({
        admission_no: admissionNo,
        full_name: fullName,
        dob_ad: dobAd || null,
        gender,
        class_id: classId,
        section_id: effectiveSectionId,
        roll_no: rollNo,
        academic_year_id: academicYearId,
        guardian_name: guardianName,
        guardian_relation: guardianRelation,
        guardian_phone: guardianPhone,
        address,
        previous_school: previousSchool,
        photo_url: photoUrl,
        create_parent_login: createParentLogin,
        parent_password: parentPassword,
      });

      if (res.error) {
        setError(res.error);
      } else if (res.studentId) {
        router.push(`/students/${res.studentId}`);
        router.refresh();
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="erp-card p-5 space-y-5">
      {error && (
        <div className="p-2.5 text-xs bg-red-50 border border-red-300 text-red-800 rounded">
          {error}
        </div>
      )}

      {/* Photo & Basic Info */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="sm:col-span-1">
          <PhotoUploader
            value={photoUrl}
            onChange={setPhotoUrl}
            bucket="student-photos"
            folder="students"
            label="Student Photo"
          />
        </div>
        <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Admission No *
            </label>
            <input
              required
              value={admissionNo}
              onChange={(e) => setAdmissionNo(e.target.value)}
              className="erp-input font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Full Name *
            </label>
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Student full name"
              className="erp-input"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Date of Birth (AD)
            </label>
            <input
              type="date"
              value={dobAd}
              onChange={(e) => setDobAd(e.target.value)}
              className="erp-input"
            />
            {dobBsPreview && (
              <div className="text-xs text-slate-600 mt-0.5">Nepali BS: {dobBsPreview}</div>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Gender *
            </label>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value as "male" | "female" | "other")}
              className="erp-select"
            >
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
          </div>
        </div>
      </div>

      {/* Academic Placement */}
      <div className="border-t border-slate-200 pt-4">
        <h2 className="text-xs font-bold uppercase text-slate-900 mb-3">
          Class &amp; Roll Placement
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Class *</label>
            <select
              required
              value={classId}
              onChange={(e) => handleClassChange(Number(e.target.value))}
              className="erp-select"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Section *</label>
            <select
              required
              value={sectionId || availableSections[0]?.id || ""}
              onChange={(e) => handleSectionChange(Number(e.target.value))}
              className="erp-select"
            >
              {availableSections.length === 0 && <option value="">No sections in class</option>}
              {availableSections.map((s) => (
                <option key={s.id} value={s.id}>
                  Section {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Roll Number *
            </label>
            <input
              type="number"
              required
              min={1}
              value={rollNo}
              onChange={(e) => setRollNo(Number(e.target.value))}
              className="erp-input"
            />
          </div>
        </div>
      </div>

      {/* Guardian & Contact */}
      <div className="border-t border-slate-200 pt-4">
        <h2 className="text-xs font-bold uppercase text-slate-900 mb-3">
          Guardian &amp; Contact Information
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Guardian Full Name *
            </label>
            <input
              required
              value={guardianName}
              onChange={(e) => setGuardianName(e.target.value)}
              className="erp-input"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Relation</label>
            <select
              value={guardianRelation}
              onChange={(e) => setGuardianRelation(e.target.value)}
              className="erp-select"
            >
              <option value="Father">Father</option>
              <option value="Mother">Mother</option>
              <option value="Guardian">Guardian</option>
              <option value="Uncle/Aunt">Uncle / Aunt</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Guardian Phone (Nepal) *
            </label>
            <input
              required
              type="tel"
              value={guardianPhone}
              onChange={(e) => setGuardianPhone(e.target.value)}
              placeholder="9848012345"
              className="erp-input font-mono"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Ward, Tole, Nepalgunj, Banke"
              className="erp-input"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Previous School
            </label>
            <input
              value={previousSchool}
              onChange={(e) => setPreviousSchool(e.target.value)}
              placeholder="Optional"
              className="erp-input"
            />
          </div>
        </div>

        {/* Optional Parent Portal Auto-Creation */}
        <div className="mt-4 p-3 bg-slate-50 border border-slate-200 rounded space-y-2.5">
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={createParentLogin}
              onChange={(e) => setCreateParentLogin(e.target.checked)}
            />
            Create / Link Parent Portal Login using Guardian Mobile Number
          </label>
          {createParentLogin && (
            <div className="max-w-xs">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Initial Password (if new parent account, min 8 chars)
              </label>
              <input
                type="text"
                minLength={8}
                required={createParentLogin}
                value={parentPassword}
                onChange={(e) => setParentPassword(e.target.value)}
                placeholder="e.g. Parent@2083"
                className="erp-input"
              />
            </div>
          )}
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
        <button type="submit" disabled={isPending} className="erp-btn-primary">
          <Save className="w-3.5 h-3.5" />
          {isPending ? "Saving Admission..." : "Save Student Admission"}
        </button>
      </div>
    </form>
  );
}
