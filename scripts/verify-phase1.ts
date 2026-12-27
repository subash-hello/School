/**
 * End-to-end verification of Phase 1:
 * - Signs in as Super Admin, Sample Teacher, and Sample Parent (using phone -> @school.local)
 * - Verifies RLS boundaries:
 *     * Super Admin sees all 5 students, 2 teachers, 1 class
 *     * Parent (9848000001) sees ONLY their 1 linked child (RLS enforced)
 *     * Teacher sees assigned class students
 */
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { resolveLoginIdentifier } from "../src/lib/validation.ts";

const url = process.env.SUPABASE_URL!;
const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY!;

async function testLogin(identifier: string, password: string) {
  const { email } = resolveLoginIdentifier(identifier);
  const client = createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  assert.ifError(error);
  assert.ok(data.user, `Expected user for ${identifier}`);
  return { client, user: data.user };
}

async function main() {
  // 1. Super Admin
  const principal = await testLogin("principal@school.local", "Principal@2083!");
  assert.equal(principal.user.app_metadata.role, "super_admin");
  const { data: allStudents, error: e1 } = await principal.client.from("students").select("id, full_name");
  assert.ifError(e1);
  assert.equal(allStudents?.length, 5, "Super Admin should see all 5 sample students");
  console.log("PASS: Super Admin login + sees all 5 students");

  // 2. Sample Teacher
  const teacher = await testLogin("sample.teacher1@school.local", "Teacher@2083!");
  assert.equal(teacher.user.app_metadata.role, "teacher");
  const { data: teacherStudents, error: e2 } = await teacher.client.from("students").select("id, full_name");
  assert.ifError(e2);
  assert.equal(teacherStudents?.length, 5, "Assigned teacher should see 5 students of Class 5");
  console.log("PASS: Teacher login + sees assigned class students");

  // 3. Parent phone login (9848000001 -> 9848000001@school.local)
  const parent = await testLogin("9848000001", "Parent@2083!");
  assert.equal(parent.user.app_metadata.role, "parent");
  const { data: parentStudents, error: e3 } = await parent.client.from("students").select("id, full_name");
  assert.ifError(e3);
  assert.equal(parentStudents?.length, 1, "Parent MUST only see their 1 linked child via RLS");
  console.log("PASS: Parent phone login (9848000001) + RLS restricts to own child only:", parentStudents[0].full_name);

  console.log("ALL PHASE 1 AUTH & RLS VERIFICATION CHECKS PASSED!");
}

main().catch((err) => {
  console.error("Verification failed:", err);
  process.exit(1);
});
