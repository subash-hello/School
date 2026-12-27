"use server";

import { revalidatePath } from "next/cache";
import { requireAuth, writeAuditLog } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function addLibraryBookAction(input: {
  book_code: string;
  title: string;
  author: string;
  isbn?: string;
  category: string;
  total_copies: number;
  shelf_no?: string;
}) {
  await requireAuth(["super_admin", "admin"]);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("library_books")
    .insert({
      book_code: input.book_code.trim().toUpperCase(),
      title: input.title.trim(),
      author: input.author.trim(),
      isbn: input.isbn?.trim() || null,
      category: input.category.trim() || "General",
      total_copies: input.total_copies,
      available_copies: input.total_copies,
      shelf_no: input.shelf_no?.trim() || null,
    })
    .select("id, title")
    .single();
  if (error) return { error: error.message };

  await writeAuditLog({
    action: `Added library book "${data.title}"`,
    entityType: "library_books",
    entityId: data.id,
  });
  revalidatePath("/library");
  return { success: true };
}

export async function deleteLibraryBookAction(bookId: number) {
  await requireAuth(["super_admin", "admin"]);
  const supabase = await createClient();
  const { error } = await supabase.from("library_books").delete().eq("id", bookId);
  if (error) return { error: error.message };
  revalidatePath("/library");
  return { success: true };
}

export async function issueLibraryBookAction(input: {
  book_id: number;
  student_id: number | null;
  staff_id: number | null;
  due_date_ad: string;
}) {
  const ctx = await requireAuth(["super_admin", "admin"]);
  if (!input.student_id && !input.staff_id) {
    return { error: "Select a student or staff borrower." };
  }
  const supabase = await createClient();

  const { data: book } = await supabase
    .from("library_books")
    .select("id, title, available_copies")
    .eq("id", input.book_id)
    .single();

  if (!book || book.available_copies <= 0) {
    return { error: "No available copies left for this book." };
  }

  const { error: issueErr } = await supabase.from("library_issues").insert({
    book_id: input.book_id,
    student_id: input.student_id || null,
    staff_id: input.staff_id || null,
    due_date_ad: input.due_date_ad,
    status: "issued",
    issued_by: ctx.userId,
  });
  if (issueErr) return { error: issueErr.message };

  await supabase
    .from("library_books")
    .update({ available_copies: book.available_copies - 1 })
    .eq("id", book.id);

  await writeAuditLog({
    action: `Issued book "${book.title}" (due ${input.due_date_ad})`,
    entityType: "library_issues",
  });
  revalidatePath("/library");
  return { success: true };
}

export async function returnLibraryBookAction(
  issueId: number,
  returnDateAd: string,
  fineAmount: number
) {
  await requireAuth(["super_admin", "admin"]);
  const supabase = await createClient();

  const { data: issue } = await supabase
    .from("library_issues")
    .select("id, book_id, status")
    .eq("id", issueId)
    .single();
  if (!issue || issue.status === "returned") {
    return { error: "Issue record already returned." };
  }

  const { error } = await supabase
    .from("library_issues")
    .update({
      status: "returned",
      returned_date_ad: returnDateAd,
      fine_amount: Math.max(0, fineAmount),
    })
    .eq("id", issueId);
  if (error) return { error: error.message };

  const { data: book } = await supabase
    .from("library_books")
    .select("available_copies")
    .eq("id", issue.book_id)
    .single();
  if (book) {
    await supabase
      .from("library_books")
      .update({ available_copies: book.available_copies + 1 })
      .eq("id", issue.book_id);
  }

  await writeAuditLog({
    action: `Returned library issue #${issueId} (Fine Rs. ${fineAmount})`,
    entityType: "library_issues",
    entityId: issueId,
  });
  revalidatePath("/library");
  return { success: true };
}
