"use client";

import { useMemo, useState, useTransition } from "react";
import { BookPlus, CheckCircle2, RotateCcw, Search, Trash2 } from "lucide-react";
import { formatDualDate, formatNpr } from "@/lib/bs-date";
import {
  addLibraryBookAction,
  deleteLibraryBookAction,
  issueLibraryBookAction,
  returnLibraryBookAction,
} from "./actions";

const LATE_FINE_PER_DAY = 5; // Rs. 5/day standard library fine

export function LibraryClient({
  todayAd,
  books,
  issues,
  students,
  staffList,
}: {
  todayAd: string;
  books: Array<{
    id: number;
    book_code: string;
    title: string;
    author: string;
    isbn: string | null;
    category: string;
    total_copies: number;
    available_copies: number;
    shelf_no: string | null;
  }>;
  issues: Array<{
    id: number;
    book_label: string;
    borrower: string;
    issued_date_ad: string;
    due_date_ad: string;
    returned_date_ad: string | null;
    fine_amount: number;
    status: string;
  }>;
  students: Array<{ id: number; admission_no: string; full_name: string }>;
  staffList: Array<{ id: number; employee_code: string; full_name: string }>;
}) {
  const [tab, setTab] = useState<"books" | "issues">("books");
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "error" | "success"; text: string } | null>(null);
  const [search, setSearch] = useState("");

  // Book form
  const [code, setCode] = useState(`BK-${String(books.length + 1).padStart(3, "0")}`);
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [category, setCategory] = useState("Textbook");
  const [copies, setCopies] = useState(5);
  const [shelf, setShelf] = useState("");

  // Issue form
  const [issueBookId, setIssueBookId] = useState<number>(books[0]?.id ?? 0);
  const [borrowerType, setBorrowerType] = useState<"student" | "staff">("student");
  const [issueStudentId, setIssueStudentId] = useState<number>(students[0]?.id ?? 0);
  const [issueStaffId, setIssueStaffId] = useState<number>(staffList[0]?.id ?? 0);
  const defaultDue = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
  const [dueDate, setDueDate] = useState(defaultDue);

  const filteredBooks = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return books;
    return books.filter(
      (b) =>
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.book_code.toLowerCase().includes(q)
    );
  }, [books, search]);

  return (
    <div className="space-y-4">
      <div className="border-b border-slate-200 pb-3">
        <h1 className="text-lg font-bold text-slate-900">Library Management</h1>
        <p className="text-xs text-slate-600">
          Books inventory, issue/return tracking, and automatic late return fine (Rs. {LATE_FINE_PER_DAY}/day).
        </p>
      </div>

      <div className="flex gap-1 border-b border-slate-200 text-xs font-semibold">
        <button
          type="button"
          onClick={() => setTab("books")}
          className={`px-3 py-2 border-b-2 cursor-pointer ${
            tab === "books"
              ? "border-[#1B2A4A] text-[#1B2A4A]"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          Books Catalog ({books.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("issues")}
          className={`px-3 py-2 border-b-2 cursor-pointer ${
            tab === "issues"
              ? "border-[#1B2A4A] text-[#1B2A4A]"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          Issue / Return ({issues.filter((i) => i.status === "issued").length} Active)
        </button>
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

      {tab === "books" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="erp-card p-4 h-fit">
            <h2 className="text-xs font-bold uppercase text-slate-900 mb-3">Add Book</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                  const res = await addLibraryBookAction({
                    book_code: code,
                    title,
                    author,
                    category,
                    total_copies: copies,
                    shelf_no: shelf,
                  });
                  if (res.error) setFeedback({ type: "error", text: res.error });
                  else {
                    setFeedback({ type: "success", text: `Book "${title}" added.` });
                    setTitle("");
                    setAuthor("");
                    setCode(`BK-${String(books.length + 2).padStart(3, "0")}`);
                  }
                });
              }}
              className="space-y-2.5"
            >
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Code *</label>
                  <input
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    className="erp-input font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Category
                  </label>
                  <input
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="erp-input"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Book Title *
                </label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="erp-input"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Author *</label>
                <input
                  required
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  className="erp-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Total Copies
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={copies}
                    onChange={(e) => setCopies(Number(e.target.value))}
                    className="erp-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Shelf No
                  </label>
                  <input
                    value={shelf}
                    onChange={(e) => setShelf(e.target.value)}
                    placeholder="e.g. A-2"
                    className="erp-input"
                  />
                </div>
              </div>
              <button type="submit" disabled={isPending} className="erp-btn-primary w-full">
                <BookPlus className="w-3.5 h-3.5" />
                Add Book
              </button>
            </form>
          </div>

          <div className="lg:col-span-2 space-y-3">
            <div className="erp-card p-3">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search title, author, or book code..."
                  className="erp-input pl-8"
                />
              </div>
            </div>

            <div className="erp-card overflow-x-auto">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Title &amp; Author</th>
                    <th>Category</th>
                    <th>Available / Total</th>
                    <th>Shelf</th>
                    <th className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBooks.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center text-slate-500 py-8">
                        No books in catalog yet.
                      </td>
                    </tr>
                  ) : (
                    filteredBooks.map((b) => (
                      <tr key={b.id}>
                        <td className="font-mono">{b.book_code}</td>
                        <td>
                          <div className="font-semibold text-slate-900">{b.title}</div>
                          <div className="text-xs text-slate-500">{b.author}</div>
                        </td>
                        <td>{b.category}</td>
                        <td className="font-bold">
                          <span className={b.available_copies === 0 ? "text-red-700" : "text-emerald-700"}>
                            {b.available_copies}
                          </span>{" "}
                          / {b.total_copies}
                        </td>
                        <td>{b.shelf_no ?? "—"}</td>
                        <td className="text-right">
                          <button
                            type="button"
                            onClick={() => {
                              if (!confirm(`Delete book "${b.title}"?`)) return;
                              startTransition(async () => {
                                const res = await deleteLibraryBookAction(b.id);
                                if (res.error) setFeedback({ type: "error", text: res.error });
                              });
                            }}
                            className="text-red-700 hover:text-red-900 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === "issues" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="erp-card p-4 h-fit">
            <h2 className="text-xs font-bold uppercase text-slate-900 mb-3">Issue Book</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                  const res = await issueLibraryBookAction({
                    book_id: issueBookId || books[0]?.id || 0,
                    student_id: borrowerType === "student" ? issueStudentId || students[0]?.id || null : null,
                    staff_id: borrowerType === "staff" ? issueStaffId || staffList[0]?.id || null : null,
                    due_date_ad: dueDate,
                  });
                  if (res.error) setFeedback({ type: "error", text: res.error });
                  else setFeedback({ type: "success", text: "Book issued." });
                });
              }}
              className="space-y-2.5"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Book</label>
                <select
                  value={issueBookId}
                  onChange={(e) => setIssueBookId(Number(e.target.value))}
                  className="erp-select"
                >
                  {books.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.book_code} — {b.title} ({b.available_copies} avail.)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Borrower Type
                </label>
                <select
                  value={borrowerType}
                  onChange={(e) => setBorrowerType(e.target.value as "student" | "staff")}
                  className="erp-select"
                >
                  <option value="student">Student</option>
                  <option value="staff">Teacher / Staff</option>
                </select>
              </div>
              {borrowerType === "student" ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Student</label>
                  <select
                    value={issueStudentId}
                    onChange={(e) => setIssueStudentId(Number(e.target.value))}
                    className="erp-select"
                  >
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.full_name} ({s.admission_no})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Staff</label>
                  <select
                    value={issueStaffId}
                    onChange={(e) => setIssueStaffId(Number(e.target.value))}
                    className="erp-select"
                  >
                    {staffList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.full_name} ({s.employee_code})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Return Due Date
                </label>
                <input
                  type="date"
                  required
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="erp-input"
                />
              </div>
              <button
                type="submit"
                disabled={isPending || books.length === 0}
                className="erp-btn-primary w-full"
              >
                Issue Book
              </button>
            </form>
          </div>

          <div className="lg:col-span-2 erp-card overflow-x-auto">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Book</th>
                  <th>Borrower</th>
                  <th>Issued / Due</th>
                  <th>Status / Fine</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {issues.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center text-slate-500 py-8">
                      No book issues recorded yet.
                    </td>
                  </tr>
                ) : (
                  issues.map((iss) => {
                    const overdueDays =
                      iss.status === "issued" && iss.due_date_ad < todayAd
                        ? Math.floor(
                            (new Date(todayAd).getTime() - new Date(iss.due_date_ad).getTime()) /
                              86400000
                          )
                        : 0;
                    const estFine = overdueDays * LATE_FINE_PER_DAY;
                    return (
                      <tr key={iss.id}>
                        <td className="font-semibold">{iss.book_label}</td>
                        <td>{iss.borrower}</td>
                        <td>
                          <div>Out: {formatDualDate(iss.issued_date_ad)}</div>
                          <div className={overdueDays > 0 ? "text-red-700 font-semibold" : ""}>
                            Due: {formatDualDate(iss.due_date_ad)}
                          </div>
                        </td>
                        <td>
                          {iss.status === "returned" ? (
                            <span className="text-emerald-700 inline-flex items-center gap-1 font-semibold">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Returned
                              {iss.fine_amount > 0 ? ` (Fine ${formatNpr(iss.fine_amount)})` : ""}
                            </span>
                          ) : overdueDays > 0 ? (
                            <span className="text-red-700 font-semibold">
                              Overdue {overdueDays}d · Est. {formatNpr(estFine)}
                            </span>
                          ) : (
                            <span className="text-amber-700 font-semibold">Issued</span>
                          )}
                        </td>
                        <td className="text-right">
                          {iss.status === "issued" && (
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => {
                                if (
                                  !confirm(
                                    `Mark book returned today?${
                                      estFine > 0 ? ` Late fine: ${formatNpr(estFine)}.` : ""
                                    }`
                                  )
                                )
                                  return;
                                startTransition(async () => {
                                  const res = await returnLibraryBookAction(
                                    iss.id,
                                    todayAd,
                                    estFine
                                  );
                                  if (res.error) setFeedback({ type: "error", text: res.error });
                                  else setFeedback({ type: "success", text: "Book returned." });
                                });
                              }}
                              className="erp-btn-accent py-1 px-2 text-xs"
                            >
                              <RotateCcw className="w-3 h-3" />
                              Return
                            </button>
                          )}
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
    </div>
  );
}
