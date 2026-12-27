import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AcademicsClient } from "./AcademicsClient";

export default async function AcademicsPage() {
  await requireAuth(["super_admin", "admin"]);
  const supabase = await createClient();

  const [classesRes, sectionsRes, subjectsRes, mappingsRes] = await Promise.all([
    supabase.from("classes").select("*").order("sort_order", { ascending: true }),
    supabase.from("sections").select("*").order("name", { ascending: true }),
    supabase.from("subjects").select("*").order("code", { ascending: true }),
    supabase
      .from("class_subjects")
      .select("*, classes(name), subjects(code, name)")
      .order("class_id", { ascending: true }),
  ]);

  return (
    <AcademicsClient
      classes={classesRes.data ?? []}
      sections={sectionsRes.data ?? []}
      subjects={subjectsRes.data ?? []}
      mappings={mappingsRes.data ?? []}
    />
  );
}
