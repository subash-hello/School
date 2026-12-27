import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getNepalToday } from "@/lib/bs-date";
import { LibraryClient } from "./LibraryClient";

export default async function LibraryPage() {
  await requireAuth(["super_admin", "admin"]);
  const supabase = await createClient();
  const today = getNepalToday();

  const [booksRes, issuesRes, studentsRes, staffRes] = await Promise.all([
    supabase.from("library_books").select("*").order("title", { ascending: true }),
    supabase
      .from("library_issues")
      .select("*, library_books(book_code, title), students(admission_no, full_name), staff(full_name)")
      .order("created_at", { ascending: false }),
    supabase
      .from("students")
      .select("id, admission_no, full_name")
      .is("archived_at", null)
      .eq("status", "active")
      .order("full_name", { ascending: true }),
    supabase
      .from("staff")
      .select("id, employee_code, full_name")
      .eq("status", "active")
      .order("full_name", { ascending: true }),
  ]);

  const issues = (issuesRes.data ?? []).map((i) => {
    const bk = Array.isArray(i.library_books) ? i.library_books[0] : i.library_books;
    const st = Array.isArray(i.students) ? i.students[0] : i.students;
    const sf = Array.isArray(i.staff) ? i.staff[0] : i.staff;
    return {
      id: i.id,
      book_label: bk ? `${bk.book_code} — ${bk.title}` : `#${i.book_id}`,
      borrower: st
        ? `${st.full_name} (${st.admission_no})`
        : sf
          ? `${sf.full_name} (Staff)`
          : "—",
      issued_date_ad: i.issued_date_ad,
      due_date_ad: i.due_date_ad,
      returned_date_ad: i.returned_date_ad,
      fine_amount: Number(i.fine_amount),
      status: i.status,
    };
  });

  return (
    <LibraryClient
      todayAd={today.ad}
      books={booksRes.data ?? []}
      issues={issues}
      students={studentsRes.data ?? []}
      staffList={staffRes.data ?? []}
    />
  );
}
