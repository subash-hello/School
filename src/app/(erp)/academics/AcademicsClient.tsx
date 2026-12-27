"use client";

import { useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  assignClassSubjectAction,
  createClassAction,
  createSectionAction,
  createSubjectAction,
  deleteClassAction,
  deleteSectionAction,
  deleteSubjectAction,
  removeClassSubjectAction,
} from "./actions";

interface ClassRow {
  id: number;
  name: string;
  sort_order: number;
  is_sample: boolean;
}

interface SectionRow {
  id: number;
  class_id: number;
  name: string;
  capacity: number;
  is_sample: boolean;
}

interface SubjectRow {
  id: number;
  code: string;
  name: string;
  is_optional: boolean;
  is_sample: boolean;
}

interface MappingRow {
  id: number;
  class_id: number;
  subject_id: number;
  full_marks: number;
  pass_marks: number;
  theory_marks: number;
  practical_marks: number;
  classes: { name: string } | null;
  subjects: { code: string; name: string } | null;
}

export function AcademicsClient({
  classes,
  sections,
  subjects,
  mappings,
}: {
  classes: ClassRow[];
  sections: SectionRow[];
  subjects: SubjectRow[];
  mappings: MappingRow[];
}) {
  const [tab, setTab] = useState<"classes" | "subjects" | "mapping">("classes");
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "error" | "success"; text: string } | null>(null);

  // Class form
  const [className, setClassName] = useState("");
  const [sortOrder, setSortOrder] = useState(classes.length + 1);

  // Section form
  const [secClassId, setSecClassId] = useState<number>(classes[0]?.id ?? 0);
  const [secName, setSecName] = useState("A");
  const [secCapacity, setSecCapacity] = useState(40);

  // Subject form
  const [subCode, setSubCode] = useState("");
  const [subName, setSubName] = useState("");
  const [subOptional, setSubOptional] = useState(false);

  // Mapping form
  const [mapClassId, setMapClassId] = useState<number>(classes[0]?.id ?? 0);
  const [mapSubjectId, setMapSubjectId] = useState<number>(subjects[0]?.id ?? 0);
  const [fullMarks, setFullMarks] = useState(100);
  const [passMarks, setPassMarks] = useState(35);
  const [theoryMarks, setTheoryMarks] = useState(75);
  const [practicalMarks, setPracticalMarks] = useState(25);

  function notify(res: { error?: string; success?: boolean }, okMsg: string) {
    if (res.error) setFeedback({ type: "error", text: res.error });
    else setFeedback({ type: "success", text: okMsg });
  }

  return (
    <div className="space-y-4">
      <div className="border-b border-slate-200 pb-3">
        <h1 className="text-lg font-bold text-slate-900">
          Classes, Sections &amp; Subjects
        </h1>
        <p className="text-xs text-slate-600">
          Configure classes (Nursery to Class 10), sections (A/B/C), subjects, and marking schemes.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-slate-200 text-xs font-semibold">
        {(
          [
            ["classes", `Classes & Sections (${classes.length})`],
            ["subjects", `Subjects (${subjects.length})`],
            ["mapping", `Class-Subject Mapping (${mappings.length})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setTab(key);
              setFeedback(null);
            }}
            className={`px-3 py-2 border-b-2 cursor-pointer ${
              tab === key
                ? "border-[#1B2A4A] text-[#1B2A4A]"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {feedback && (
        <div
          className={`p-2.5 text-xs rounded border ${
            feedback.type === "error"
              ? "bg-red-50 border-red-300 text-red-800"
              : "bg-emerald-50 border-emerald-300 text-emerald-800"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* TAB 1: Classes & Sections */}
      {tab === "classes" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="space-y-4">
            {/* Add Class */}
            <div className="erp-card p-4">
              <h2 className="text-xs font-bold text-slate-900 uppercase mb-3">
                Add Class
              </h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  startTransition(async () => {
                    const res = await createClassAction({
                      name: className,
                      sort_order: sortOrder,
                    });
                    notify(res, `Class "${className}" added.`);
                    if (!res.error) {
                      setClassName("");
                      setSortOrder((s) => s + 1);
                    }
                  });
                }}
                className="space-y-2.5"
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Class Name
                  </label>
                  <input
                    required
                    value={className}
                    onChange={(e) => setClassName(e.target.value)}
                    placeholder="e.g. Nursery, LKG, Class 1, Class 10"
                    className="erp-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Display Order
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={sortOrder}
                    onChange={(e) => setSortOrder(Number(e.target.value))}
                    className="erp-input"
                  />
                </div>
                <button type="submit" disabled={isPending} className="erp-btn-primary w-full">
                  <Plus className="w-3.5 h-3.5" />
                  Add Class
                </button>
              </form>
            </div>

            {/* Add Section */}
            <div className="erp-card p-4">
              <h2 className="text-xs font-bold text-slate-900 uppercase mb-3">
                Add Section to Class
              </h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const cid = secClassId || classes[0]?.id;
                  if (!cid) return;
                  startTransition(async () => {
                    const res = await createSectionAction({
                      class_id: cid,
                      name: secName,
                      capacity: secCapacity,
                    });
                    notify(res, `Section "${secName.toUpperCase()}" added.`);
                  });
                }}
                className="space-y-2.5"
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Class
                  </label>
                  <select
                    value={secClassId || classes[0]?.id || ""}
                    onChange={(e) => setSecClassId(Number(e.target.value))}
                    className="erp-select"
                    required
                  >
                    {classes.length === 0 && <option value="">Add a class first</option>}
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Section
                    </label>
                    <input
                      required
                      value={secName}
                      onChange={(e) => setSecName(e.target.value)}
                      placeholder="A / B / C"
                      className="erp-input"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Capacity
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={secCapacity}
                      onChange={(e) => setSecCapacity(Number(e.target.value))}
                      className="erp-input"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={isPending || classes.length === 0}
                  className="erp-btn-accent w-full"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Section
                </button>
              </form>
            </div>
          </div>

          <div className="lg:col-span-2 erp-card overflow-x-auto">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Class Name</th>
                  <th>Sections</th>
                  <th className="w-24 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {classes.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="text-center text-slate-500 py-8">
                      No classes configured yet. Add your first class on the left.
                    </td>
                  </tr>
                ) : (
                  classes.map((cls) => {
                    const clsSections = sections.filter((s) => s.class_id === cls.id);
                    return (
                      <tr key={cls.id}>
                        <td>{cls.sort_order}</td>
                        <td className="font-semibold text-slate-900">
                          {cls.name}
                          {cls.is_sample && (
                            <span className="ml-2 px-1.5 py-0.5 text-[0.6875rem] font-semibold bg-amber-100 text-amber-800 border border-amber-300 rounded">
                              SAMPLE
                            </span>
                          )}
                        </td>
                        <td>
                          <div className="flex flex-wrap gap-1.5">
                            {clsSections.length === 0 ? (
                              <span className="text-slate-400">None</span>
                            ) : (
                              clsSections.map((sec) => (
                                <span
                                  key={sec.id}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-100 border border-slate-300 rounded text-xs"
                                >
                                  Sec {sec.name} ({sec.capacity})
                                  <button
                                    type="button"
                                    title="Delete Section"
                                    onClick={() => {
                                      if (!confirm(`Delete section ${sec.name} from ${cls.name}?`))
                                        return;
                                      startTransition(async () => {
                                        const res = await deleteSectionAction(sec.id);
                                        notify(res, "Section deleted.");
                                      });
                                    }}
                                    className="text-slate-500 hover:text-red-700 cursor-pointer"
                                  >
                                    ×
                                  </button>
                                </span>
                              ))
                            )}
                          </div>
                        </td>
                        <td className="text-right">
                          <button
                            type="button"
                            onClick={() => {
                              if (!confirm(`Delete class "${cls.name}" and its sections?`)) return;
                              startTransition(async () => {
                                const res = await deleteClassAction(cls.id);
                                notify(res, `Class "${cls.name}" deleted.`);
                              });
                            }}
                            className="text-red-700 hover:text-red-900 inline-flex items-center gap-1 text-xs cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Subjects */}
      {tab === "subjects" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="erp-card p-4 h-fit">
            <h2 className="text-xs font-bold text-slate-900 uppercase mb-3">Add Subject</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                  const res = await createSubjectAction({
                    code: subCode,
                    name: subName,
                    is_optional: subOptional,
                  });
                  notify(res, `Subject "${subName}" created.`);
                  if (!res.error) {
                    setSubCode("");
                    setSubName("");
                    setSubOptional(false);
                  }
                });
              }}
              className="space-y-2.5"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Subject Code
                </label>
                <input
                  required
                  value={subCode}
                  onChange={(e) => setSubCode(e.target.value)}
                  placeholder="e.g. ENG, NEP, MATH, SCI"
                  className="erp-input"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Subject Name
                </label>
                <input
                  required
                  value={subName}
                  onChange={(e) => setSubName(e.target.value)}
                  placeholder="e.g. Compulsory English"
                  className="erp-input"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={subOptional}
                  onChange={(e) => setSubOptional(e.target.checked)}
                />
                Optional Subject (e.g. Opt. Math / Computer)
              </label>
              <button type="submit" disabled={isPending} className="erp-btn-primary w-full">
                <Plus className="w-3.5 h-3.5" />
                Add Subject
              </button>
            </form>
          </div>

          <div className="lg:col-span-2 erp-card overflow-x-auto">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Subject Name</th>
                  <th>Type</th>
                  <th className="w-24 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {subjects.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="text-center text-slate-500 py-8">
                      No subjects created yet.
                    </td>
                  </tr>
                ) : (
                  subjects.map((sub) => (
                    <tr key={sub.id}>
                      <td className="font-mono font-semibold">{sub.code}</td>
                      <td className="font-medium text-slate-900">
                        {sub.name}
                        {sub.is_sample && (
                          <span className="ml-2 px-1.5 py-0.5 text-[0.6875rem] font-semibold bg-amber-100 text-amber-800 border border-amber-300 rounded">
                            SAMPLE
                          </span>
                        )}
                      </td>
                      <td>{sub.is_optional ? "Optional" : "Compulsory"}</td>
                      <td className="text-right">
                        <button
                          type="button"
                          onClick={() => {
                            if (!confirm(`Delete subject "${sub.name}"?`)) return;
                            startTransition(async () => {
                              const res = await deleteSubjectAction(sub.id);
                              notify(res, "Subject deleted.");
                            });
                          }}
                          className="text-red-700 hover:text-red-900 inline-flex items-center gap-1 text-xs cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Class-Subject Mapping */}
      {tab === "mapping" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="erp-card p-4 h-fit">
            <h2 className="text-xs font-bold text-slate-900 uppercase mb-3">
              Assign Subject to Class
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const cid = mapClassId || classes[0]?.id;
                const sid = mapSubjectId || subjects[0]?.id;
                if (!cid || !sid) return;
                startTransition(async () => {
                  const res = await assignClassSubjectAction({
                    class_id: cid,
                    subject_id: sid,
                    full_marks: fullMarks,
                    pass_marks: passMarks,
                    theory_marks: theoryMarks,
                    practical_marks: practicalMarks,
                  });
                  notify(res, "Subject mapped to class.");
                });
              }}
              className="space-y-2.5"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Class</label>
                <select
                  value={mapClassId || classes[0]?.id || ""}
                  onChange={(e) => setMapClassId(Number(e.target.value))}
                  className="erp-select"
                  required
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
                <select
                  value={mapSubjectId || subjects[0]?.id || ""}
                  onChange={(e) => setMapSubjectId(Number(e.target.value))}
                  className="erp-select"
                  required
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} — {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Full Marks
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={fullMarks}
                    onChange={(e) => setFullMarks(Number(e.target.value))}
                    className="erp-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Pass Marks
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={passMarks}
                    onChange={(e) => setPassMarks(Number(e.target.value))}
                    className="erp-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Theory
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={theoryMarks}
                    onChange={(e) => setTheoryMarks(Number(e.target.value))}
                    className="erp-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Practical
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={practicalMarks}
                    onChange={(e) => setPracticalMarks(Number(e.target.value))}
                    className="erp-input"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={isPending || classes.length === 0 || subjects.length === 0}
                className="erp-btn-primary w-full"
              >
                <Plus className="w-3.5 h-3.5" />
                Save Subject Mapping
              </button>
            </form>
          </div>

          <div className="lg:col-span-2 erp-card overflow-x-auto">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Class</th>
                  <th>Subject</th>
                  <th>Full Marks</th>
                  <th>Pass Marks</th>
                  <th>TH / PR</th>
                  <th className="w-20 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {mappings.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center text-slate-500 py-8">
                      No class-subject mappings yet.
                    </td>
                  </tr>
                ) : (
                  mappings.map((m) => (
                    <tr key={m.id}>
                      <td className="font-semibold">{m.classes?.name ?? m.class_id}</td>
                      <td>
                        {m.subjects ? `${m.subjects.code} — ${m.subjects.name}` : m.subject_id}
                      </td>
                      <td>{m.full_marks}</td>
                      <td>{m.pass_marks}</td>
                      <td>
                        {m.theory_marks} / {m.practical_marks}
                      </td>
                      <td className="text-right">
                        <button
                          type="button"
                          onClick={() => {
                            if (!confirm("Remove this subject from the class?")) return;
                            startTransition(async () => {
                              const res = await removeClassSubjectAction(m.id);
                              notify(res, "Mapping removed.");
                            });
                          }}
                          className="text-red-700 hover:text-red-900 text-xs cursor-pointer"
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
