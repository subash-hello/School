"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  FileSpreadsheet,
  IdCard,
  Plus,
  Search,
  User,
} from "lucide-react";

interface StudentListRow {
  id: number;
  admission_no: string;
  full_name: string;
  gender: string;
  guardian_name: string;
  guardian_phone: string;
  photo_url: string | null;
  status: string;
  archived_at: string | null;
  is_sample: boolean;
  class_id: number | null;
  section_id: number | null;
  class_name: string;
  section_name: string;
  roll_no: number | null;
}

export function StudentsListClient({
  students,
  classes,
  sections,
  canManage,
  activeYearName,
}: {
  students: StudentListRow[];
  classes: Array<{ id: number; name: string; sort_order: number }>;
  sections: Array<{ id: number; class_id: number; name: string }>;
  canManage: boolean;
  activeYearName: string;
}) {
  const [search, setSearch] = useState("");
  const [classId, setClassId] = useState<string>("all");
  const [sectionId, setSectionId] = useState<string>("all");
  const [showArchived, setShowArchived] = useState(false);

  const filteredSections = useMemo(() => {
    if (classId === "all") return [];
    return sections.filter((s) => s.class_id === Number(classId));
  }, [classId, sections]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students
      .filter((s) => {
        if (!showArchived && s.archived_at) return false;
        if (classId !== "all" && s.class_id !== Number(classId)) return false;
        if (sectionId !== "all" && s.section_id !== Number(sectionId)) return false;
        if (!q) return true;
        return (
          s.full_name.toLowerCase().includes(q) ||
          s.admission_no.toLowerCase().includes(q) ||
          s.guardian_name.toLowerCase().includes(q) ||
          s.guardian_phone.includes(q) ||
          String(s.roll_no ?? "").includes(q)
        );
      })
      .sort((a, b) => (a.roll_no ?? 9999) - (b.roll_no ?? 9999));
  }, [students, search, classId, sectionId, showArchived]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            Students Directory ({filtered.length})
          </h1>
          <p className="text-xs text-slate-600">
            Academic Year {activeYearName} BS &middot; Search, manage admissions, bulk import, or promote students.
          </p>
        </div>

        {canManage && (
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/students/id-cards" className="erp-btn-secondary">
              <IdCard className="w-3.5 h-3.5" />
              Bulk ID Cards
            </Link>
            <Link href="/students/import" className="erp-btn-secondary">
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Import Excel/CSV
            </Link>
            <Link href="/students/promote" className="erp-btn-secondary">
              <ArrowUpRight className="w-3.5 h-3.5" />
              Promote Class
            </Link>
            <Link href="/students/new" className="erp-btn-primary">
              <Plus className="w-3.5 h-3.5" />
              New Admission
            </Link>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="erp-card p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-end">
        <div className="lg:col-span-2">
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Search Student / Roll / Admission No / Phone
          </label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Type name, admission no, or 98XXXXXXXX..."
              className="erp-input pl-8"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Class</label>
          <select
            value={classId}
            onChange={(e) => {
              setClassId(e.target.value);
              setSectionId("all");
            }}
            className="erp-select"
          >
            <option value="all">All Classes</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Section</label>
          <select
            value={sectionId}
            onChange={(e) => setSectionId(e.target.value)}
            disabled={classId === "all"}
            className="erp-select"
          >
            <option value="all">All Sections</option>
            {filteredSections.map((s) => (
              <option key={s.id} value={s.id}>
                Section {s.name}
              </option>
            ))}
          </select>
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-700 pb-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(e) => setShowArchived(e.target.checked)}
          />
          Show Archived / Left
        </label>
      </div>

      {/* Table */}
      <div className="erp-card overflow-x-auto">
        <table className="erp-table">
          <thead>
            <tr>
              <th className="w-12">Photo</th>
              <th>Adm. No</th>
              <th>Roll</th>
              <th>Student Name</th>
              <th>Class / Sec</th>
              <th>Guardian</th>
              <th>Phone</th>
              <th>Status</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={9} className="text-center text-slate-500 py-8">
                  No matching students found.
                </td>
              </tr>
            ) : (
              filtered.map((st) => (
                <tr key={st.id} className={st.archived_at ? "opacity-65 bg-slate-50" : ""}>
                  <td>
                    <div className="w-8 h-8 rounded border border-slate-300 bg-slate-100 flex items-center justify-center overflow-hidden">
                      {st.photo_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={st.photo_url}
                          alt={st.full_name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-4 h-4 text-slate-400" />
                      )}
                    </div>
                  </td>
                  <td className="font-mono">{st.admission_no}</td>
                  <td className="font-semibold">{st.roll_no ?? "—"}</td>
                  <td className="font-semibold text-slate-900">
                    <Link href={`/students/${st.id}`} className="hover:underline">
                      {st.full_name}
                    </Link>
                    {st.is_sample && (
                      <span className="ml-1.5 px-1.5 py-0.5 text-[0.6875rem] bg-amber-100 text-amber-800 border border-amber-300 rounded">
                        SAMPLE
                      </span>
                    )}
                  </td>
                  <td>
                    {st.class_name} {st.section_name !== "—" ? `(${st.section_name})` : ""}
                  </td>
                  <td>{st.guardian_name}</td>
                  <td className="font-mono">{st.guardian_phone}</td>
                  <td>
                    <span
                      className={`px-1.5 py-0.5 text-xs font-semibold rounded border capitalize ${
                        st.status === "active"
                          ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                          : "bg-slate-100 text-slate-700 border-slate-300"
                      }`}
                    >
                      {st.status}
                    </span>
                  </td>
                  <td className="text-right whitespace-nowrap space-x-2">
                    <Link
                      href={`/students/${st.id}`}
                      className="text-xs font-semibold text-[#1B2A4A] hover:underline"
                    >
                      Profile
                    </Link>
                    <Link
                      href={`/students/${st.id}?tab=idcard`}
                      className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-slate-900"
                      title="Print ID Card"
                    >
                      <IdCard className="w-3.5 h-3.5" />
                      ID
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
