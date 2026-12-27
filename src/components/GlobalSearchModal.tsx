"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Search, UserCheck, Users, X } from "lucide-react";

interface SearchResults {
  students: Array<{
    id: number;
    admission_no: string;
    full_name: string;
    guardian_phone: string;
    status: string;
  }>;
  staff: Array<{
    id: number;
    employee_code: string;
    full_name: string;
    designation: string;
    phone: string;
  }>;
}

export function GlobalSearchModal() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchResults>({ students: [], staff: [] });

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults({ students: [], staff: [] });
      return;
    }
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`);
        if (res.ok) {
          const data = await res.json();
          setResults(data);
        }
      } finally {
        setLoading(false);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [query, open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs text-slate-600 cursor-pointer"
        title="Quick Search (Ctrl+K)"
      >
        <Search className="w-3.5 h-3.5" />
        <span className="hidden md:inline">Search...</span>
        <kbd className="hidden xl:inline px-1 py-0.5 text-[0.6875rem] bg-white border border-slate-300 rounded font-mono">
          Ctrl+K
        </kbd>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center pt-16 p-4 no-print"
          onClick={() => setOpen(false)}
        >
          <div
            className="bg-white border border-slate-300 rounded w-full max-w-lg shadow-lg overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 px-3 py-2.5 border-b border-slate-200">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search student name, admission no, phone, or teacher..."
                className="flex-1 text-sm outline-none bg-transparent text-slate-900"
              />
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-96 overflow-y-auto p-3 space-y-3 text-sm">
              {query.trim().length < 2 ? (
                <div className="text-xs text-slate-500 py-4 text-center">
                  Type at least 2 characters to search students and staff across the school.
                </div>
              ) : loading ? (
                <div className="text-xs text-slate-500 py-4 text-center">Searching...</div>
              ) : results.students.length === 0 && results.staff.length === 0 ? (
                <div className="text-xs text-slate-500 py-4 text-center">
                  No matching students or staff found.
                </div>
              ) : (
                <>
                  {results.students.length > 0 && (
                    <div>
                      <div className="text-xs font-bold uppercase text-slate-500 mb-1.5 flex items-center gap-1">
                        <Users className="w-3.5 h-3.5" /> Students
                      </div>
                      <div className="divide-y divide-slate-200 border border-slate-200 rounded">
                        {results.students.map((st) => (
                          <div
                            key={st.id}
                            className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-slate-50"
                          >
                            <Link
                              href={`/students/${st.id}`}
                              onClick={() => setOpen(false)}
                              className="min-w-0 flex-1"
                            >
                              <div className="font-semibold text-slate-900 truncate">
                                {st.full_name}
                              </div>
                              <div className="text-xs text-slate-500 font-mono">
                                {st.admission_no} · {st.guardian_phone}
                              </div>
                            </Link>
                            <div className="flex items-center gap-2 shrink-0 text-xs">
                              <Link
                                href={`/students/${st.id}`}
                                onClick={() => setOpen(false)}
                                className="font-semibold text-[#1B2A4A] hover:underline"
                              >
                                Profile
                              </Link>
                              <Link
                                href={`/students/${st.id}?tab=idcard`}
                                onClick={() => setOpen(false)}
                                className="text-slate-600 hover:underline"
                              >
                                ID
                              </Link>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {results.staff.length > 0 && (
                    <div>
                      <div className="text-xs font-bold uppercase text-slate-500 mb-1.5 flex items-center gap-1">
                        <UserCheck className="w-3.5 h-3.5" /> Teachers &amp; Staff
                      </div>
                      <div className="divide-y divide-slate-200 border border-slate-200 rounded">
                        {results.staff.map((sf) => (
                          <Link
                            key={sf.id}
                            href={`/staff/${sf.id}`}
                            onClick={() => setOpen(false)}
                            className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-slate-50"
                          >
                            <div>
                              <div className="font-semibold text-slate-900">{sf.full_name}</div>
                              <div className="text-xs text-slate-500">
                                {sf.designation} · {sf.employee_code} · {sf.phone}
                              </div>
                            </div>
                            <span className="text-xs font-semibold text-[#1B2A4A]">Open</span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
