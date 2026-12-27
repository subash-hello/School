"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAuth, writeAuditLog } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const classSchema = z.object({
  name: z.string().trim().min(1, "Class name is required").max(40),
  sort_order: z.coerce.number().int().min(0).max(100),
});

const sectionSchema = z.object({
  class_id: z.coerce.number().int().positive(),
  name: z.string().trim().min(1, "Section name is required").max(10),
  capacity: z.coerce.number().int().min(1).max(200),
});

const subjectSchema = z.object({
  code: z.string().trim().min(1, "Subject code is required").max(20),
  name: z.string().trim().min(1, "Subject name is required").max(80),
  is_optional: z.boolean().default(false),
});

const classSubjectSchema = z.object({
  class_id: z.coerce.number().int().positive(),
  subject_id: z.coerce.number().int().positive(),
  full_marks: z.coerce.number().positive(),
  pass_marks: z.coerce.number().min(0),
  theory_marks: z.coerce.number().min(0),
  practical_marks: z.coerce.number().min(0),
});

export async function createClassAction(input: { name: string; sort_order: number }) {
  await requireAuth(["super_admin", "admin"]);
  const parsed = classSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("classes")
    .insert({ name: parsed.data.name, sort_order: parsed.data.sort_order })
    .select("id, name")
    .single();

  if (error) return { error: error.message };
  await writeAuditLog({
    action: `Created class ${data.name}`,
    entityType: "classes",
    entityId: data.id,
  });
  revalidatePath("/academics");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function deleteClassAction(id: number) {
  await requireAuth(["super_admin", "admin"]);
  const supabase = await createClient();
  const { error } = await supabase.from("classes").delete().eq("id", id);
  if (error) return { error: error.message };
  await writeAuditLog({ action: `Deleted class #${id}`, entityType: "classes", entityId: id });
  revalidatePath("/academics");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function createSectionAction(input: {
  class_id: number;
  name: string;
  capacity: number;
}) {
  await requireAuth(["super_admin", "admin"]);
  const parsed = sectionSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("sections")
    .insert({
      class_id: parsed.data.class_id,
      name: parsed.data.name.toUpperCase(),
      capacity: parsed.data.capacity,
    })
    .select("id, name")
    .single();

  if (error) return { error: error.message };
  await writeAuditLog({
    action: `Added section ${data.name} to class #${parsed.data.class_id}`,
    entityType: "sections",
    entityId: data.id,
  });
  revalidatePath("/academics");
  return { success: true };
}

export async function deleteSectionAction(id: number) {
  await requireAuth(["super_admin", "admin"]);
  const supabase = await createClient();
  const { error } = await supabase.from("sections").delete().eq("id", id);
  if (error) return { error: error.message };
  await writeAuditLog({ action: `Deleted section #${id}`, entityType: "sections", entityId: id });
  revalidatePath("/academics");
  return { success: true };
}

export async function createSubjectAction(input: {
  code: string;
  name: string;
  is_optional: boolean;
}) {
  await requireAuth(["super_admin", "admin"]);
  const parsed = subjectSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("subjects")
    .insert({
      code: parsed.data.code.toUpperCase(),
      name: parsed.data.name,
      is_optional: parsed.data.is_optional,
    })
    .select("id, code, name")
    .single();

  if (error) return { error: error.message };
  await writeAuditLog({
    action: `Created subject ${data.code} - ${data.name}`,
    entityType: "subjects",
    entityId: data.id,
  });
  revalidatePath("/academics");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function deleteSubjectAction(id: number) {
  await requireAuth(["super_admin", "admin"]);
  const supabase = await createClient();
  const { error } = await supabase.from("subjects").delete().eq("id", id);
  if (error) return { error: error.message };
  await writeAuditLog({ action: `Deleted subject #${id}`, entityType: "subjects", entityId: id });
  revalidatePath("/academics");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function assignClassSubjectAction(input: {
  class_id: number;
  subject_id: number;
  full_marks: number;
  pass_marks: number;
  theory_marks: number;
  practical_marks: number;
}) {
  await requireAuth(["super_admin", "admin"]);
  const parsed = classSubjectSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  if (parsed.data.pass_marks > parsed.data.full_marks) {
    return { error: "Pass marks cannot exceed full marks." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("class_subjects").upsert(parsed.data, {
    onConflict: "class_id,subject_id",
  });
  if (error) return { error: error.message };
  await writeAuditLog({
    action: `Mapped subject #${parsed.data.subject_id} to class #${parsed.data.class_id}`,
    entityType: "class_subjects",
  });
  revalidatePath("/academics");
  return { success: true };
}

export async function removeClassSubjectAction(id: number) {
  await requireAuth(["super_admin", "admin"]);
  const supabase = await createClient();
  const { error } = await supabase.from("class_subjects").delete().eq("id", id);
  if (error) return { error: error.message };
  await writeAuditLog({
    action: `Removed class subject mapping #${id}`,
    entityType: "class_subjects",
    entityId: id,
  });
  revalidatePath("/academics");
  return { success: true };
}
