/**
 * Phase 1 Idempotent Seed Script:
 * - Creates 1 Super Admin account (principal@school.local) with temporary password
 * - Creates Academic Year 2083 BS (active) + standard Fee Heads
 * - Seeds ONLY clearly marked SAMPLE data (is_sample = true):
 *     1 Class ("Class 5 (SAMPLE)" Sec A) + 5 Subjects
 *     2 Teachers (with login accounts)
 *     5 Students (Roll 1-5) + 1 Sample Parent phone login (9848000001)
 *
 * Run after Phase 1 SQL migration has been applied via Supabase MCP:
 *   node --env-file=.env --experimental-strip-types scripts/seed-phase1.ts
 */
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SECRET_KEY = process.env.SUPABASE_SECRET_KEY;

if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
  console.error("Missing SUPABASE_URL or SUPABASE_SECRET_KEY in .env");
  process.exit(1);
}

const admin = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const PRINCIPAL_EMAIL = "principal@school.local";
const PRINCIPAL_TEMP_PASSWORD = process.env.SEED_PRINCIPAL_PASSWORD || "Principal@2083!";
const SAMPLE_TEACHER_PASSWORD = process.env.SEED_SAMPLE_PASSWORD || "Teacher@2083!";
const SAMPLE_PARENT_PHONE = "9848000001";
const SAMPLE_PARENT_PASSWORD = process.env.SEED_PARENT_PASSWORD || "Parent@2083!";

async function ensureAuthUser(params: {
  email: string;
  password: string;
  fullName: string;
  role: "super_admin" | "admin" | "teacher" | "accountant" | "parent";
  phone: string | null;
  mustChangePassword: boolean;
  isSample: boolean;
}): Promise<string> {
  const { data: listData, error: listErr } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  if (listErr) throw listErr;

  const existing = listData.users.find(
    (u) => u.email?.toLowerCase() === params.email.toLowerCase()
  );

  let userId: string;
  if (existing) {
    userId = existing.id;
    await admin.auth.admin.updateUserById(userId, {
      app_metadata: { role: params.role },
      user_metadata: { full_name: params.fullName },
    });
  } else {
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email: params.email,
      password: params.password,
      email_confirm: true,
      app_metadata: { role: params.role },
      user_metadata: { full_name: params.fullName },
    });
    if (createErr || !created.user) throw createErr ?? new Error("User creation failed");
    userId = created.user.id;
  }

  const { error: profErr } = await admin.from("profiles").upsert(
    {
      id: userId,
      full_name: params.fullName,
      role: params.role,
      phone: params.phone,
      email: params.email,
      is_active: true,
      must_change_password: params.mustChangePassword,
      is_sample: params.isSample,
    },
    { onConflict: "id" }
  );
  if (profErr) throw profErr;

  return userId;
}

async function main() {
  console.log("1. Creating Super Admin (Principal)...");
  await ensureAuthUser({
    email: PRINCIPAL_EMAIL,
    password: PRINCIPAL_TEMP_PASSWORD,
    fullName: "Principal (Super Admin)",
    role: "super_admin",
    phone: "081520000",
    mustChangePassword: true,
    isSample: false,
  });

  console.log("2. Ensuring Academic Year 2083 BS (2026-04-14 to 2027-04-13 AD)...");
  let { data: yearRow } = await admin
    .from("academic_years")
    .select("id")
    .eq("name_bs", "2083")
    .maybeSingle();

  if (!yearRow) {
    const { data, error } = await admin
      .from("academic_years")
      .insert({
        name_bs: "2083",
        start_date_ad: "2026-04-14",
        end_date_ad: "2027-04-13",
        is_active: true,
        is_sample: false,
      })
      .select("id")
      .single();
    if (error) throw error;
    yearRow = data;
  }

  console.log("3. Ensuring standard Fee Heads...");
  const defaultFeeHeads = [
    { name: "Admission Fee", frequency: "one_time" },
    { name: "Monthly Tuition Fee", frequency: "monthly" },
    { name: "Exam Fee", frequency: "term" },
    { name: "Computer Fee", frequency: "monthly" },
    { name: "Transport Fee", frequency: "monthly" },
  ];
  for (const fh of defaultFeeHeads) {
    await admin.from("fee_heads").upsert(fh, { onConflict: "name" });
  }

  console.log("4. Seeding SAMPLE data (1 Class, 2 Teachers, 5 Students)...");
  // 1 Sample Class
  const { data: cls, error: clsErr } = await admin
    .from("classes")
    .upsert({ name: "Class 5 (SAMPLE)", sort_order: 8, is_sample: true }, { onConflict: "name" })
    .select("id")
    .single();
  if (clsErr) throw clsErr;

  // Section A
  const { data: sec, error: secErr } = await admin
    .from("sections")
    .upsert(
      { class_id: cls.id, name: "A", capacity: 40, is_sample: true },
      { onConflict: "class_id,name" }
    )
    .select("id")
    .single();
  if (secErr) throw secErr;

  // Core Sample Subjects
  const sampleSubjects = [
    { code: "ENG-S", name: "English (SAMPLE)", is_optional: false, is_sample: true },
    { code: "NEP-S", name: "Nepali (SAMPLE)", is_optional: false, is_sample: true },
    { code: "MATH-S", name: "Mathematics (SAMPLE)", is_optional: false, is_sample: true },
    { code: "SCI-S", name: "Science (SAMPLE)", is_optional: false, is_sample: true },
    { code: "SOC-S", name: "Social Studies (SAMPLE)", is_optional: false, is_sample: true },
  ];
  const subjectIds: number[] = [];
  for (const s of sampleSubjects) {
    const { data: subRow, error: subErr } = await admin
      .from("subjects")
      .upsert(s, { onConflict: "code" })
      .select("id")
      .single();
    if (subErr) throw subErr;
    subjectIds.push(subRow.id);

    await admin.from("class_subjects").upsert(
      {
        class_id: cls.id,
        subject_id: subRow.id,
        full_marks: 100,
        pass_marks: 35,
        theory_marks: 75,
        practical_marks: 25,
        is_sample: true,
      },
      { onConflict: "class_id,subject_id" }
    );
  }

  // 2 Sample Teachers
  const t1ProfileId = await ensureAuthUser({
    email: "sample.teacher1@school.local",
    password: SAMPLE_TEACHER_PASSWORD,
    fullName: "SAMPLE - Ram Prasad Sharma",
    role: "teacher",
    phone: "9848100001",
    mustChangePassword: false,
    isSample: true,
  });
  const t2ProfileId = await ensureAuthUser({
    email: "sample.teacher2@school.local",
    password: SAMPLE_TEACHER_PASSWORD,
    fullName: "SAMPLE - Sita Kumari Gurung",
    role: "teacher",
    phone: "9848100002",
    mustChangePassword: false,
    isSample: true,
  });

  const { data: staff1, error: st1Err } = await admin
    .from("staff")
    .upsert(
      {
        profile_id: t1ProfileId,
        employee_code: "SAMPLE-T01",
        full_name: "SAMPLE - Ram Prasad Sharma",
        role_type: "teacher",
        designation: "Class Teacher",
        primary_subject: "Mathematics",
        phone: "9848100001",
        email: "sample.teacher1@school.local",
        address: "Dhamboji, Nepalgunj",
        joining_date_ad: "2024-04-13",
        monthly_salary: 32000,
        status: "active",
        is_sample: true,
      },
      { onConflict: "employee_code" }
    )
    .select("id")
    .single();
  if (st1Err) throw st1Err;

  const { data: staff2, error: st2Err } = await admin
    .from("staff")
    .upsert(
      {
        profile_id: t2ProfileId,
        employee_code: "SAMPLE-T02",
        full_name: "SAMPLE - Sita Kumari Gurung",
        role_type: "teacher",
        designation: "Subject Teacher",
        primary_subject: "English",
        phone: "9848100002",
        email: "sample.teacher2@school.local",
        address: "Pushpalal Chowk, Nepalgunj",
        joining_date_ad: "2025-04-14",
        monthly_salary: 28000,
        status: "active",
        is_sample: true,
      },
      { onConflict: "employee_code" }
    )
    .select("id")
    .single();
  if (st2Err) throw st2Err;

  // Assign teachers to sample class
  await admin.from("teacher_assignments").delete().eq("is_sample", true);
  await admin.from("teacher_assignments").insert([
    {
      staff_id: staff1.id,
      academic_year_id: yearRow.id,
      class_id: cls.id,
      section_id: sec.id,
      subject_id: subjectIds[2], // Math
      is_class_teacher: true,
      is_sample: true,
    },
    {
      staff_id: staff2.id,
      academic_year_id: yearRow.id,
      class_id: cls.id,
      section_id: sec.id,
      subject_id: subjectIds[0], // English
      is_class_teacher: false,
      is_sample: true,
    },
  ]);

  // 5 Sample Students
  const sampleStudents = [
    {
      admission_no: "SAMPLE-2083-001",
      full_name: "SAMPLE - Aarav Thapa",
      dob_ad: "2016-05-12",
      gender: "male",
      guardian_name: "Bikram Thapa",
      guardian_phone: SAMPLE_PARENT_PHONE,
      address: "Dhamboji-2, Nepalgunj",
      roll_no: 1,
    },
    {
      admission_no: "SAMPLE-2083-002",
      full_name: "SAMPLE - Aayusha Shrestha",
      dob_ad: "2016-08-21",
      gender: "female",
      guardian_name: "Rajesh Shrestha",
      guardian_phone: "9848000002",
      address: "Surkhet Road, Nepalgunj",
      roll_no: 2,
    },
    {
      admission_no: "SAMPLE-2083-003",
      full_name: "SAMPLE - Rohan Chaudhary",
      dob_ad: "2016-02-14",
      gender: "male",
      guardian_name: "Dinesh Chaudhary",
      guardian_phone: "9848000003",
      address: "Kohalpur Road, Banke",
      roll_no: 3,
    },
    {
      admission_no: "SAMPLE-2083-004",
      full_name: "SAMPLE - Sneha Verma",
      dob_ad: "2016-11-03",
      gender: "female",
      guardian_name: "Santosh Verma",
      guardian_phone: "9848000004",
      address: "Tribhuvan Chowk, Nepalgunj",
      roll_no: 4,
    },
    {
      admission_no: "SAMPLE-2083-005",
      full_name: "SAMPLE - Bibek Oli",
      dob_ad: "2016-07-19",
      gender: "male",
      guardian_name: "Kamal Oli",
      guardian_phone: "9848000005",
      address: "Birendra Chowk, Nepalgunj",
      roll_no: 5,
    },
  ];

  let firstStudentId: number | null = null;
  for (const s of sampleStudents) {
    const { roll_no, ...studentData } = s;
    const { data: studentRow, error: sErr } = await admin
      .from("students")
      .upsert(
        {
          ...studentData,
          guardian_relation: "Father",
          status: "active",
          is_sample: true,
        },
        { onConflict: "admission_no" }
      )
      .select("id")
      .single();
    if (sErr) throw sErr;
    if (firstStudentId === null) firstStudentId = studentRow.id;

    await admin.from("student_enrollments").upsert(
      {
        student_id: studentRow.id,
        academic_year_id: yearRow.id,
        class_id: cls.id,
        section_id: sec.id,
        roll_no,
        is_sample: true,
      },
      { onConflict: "student_id,academic_year_id" }
    );
  }

  // 1 Sample Parent account (phone login -> 9848000001@school.local)
  const parentProfileId = await ensureAuthUser({
    email: `${SAMPLE_PARENT_PHONE}@school.local`,
    password: SAMPLE_PARENT_PASSWORD,
    fullName: "SAMPLE - Bikram Thapa (Parent)",
    role: "parent",
    phone: SAMPLE_PARENT_PHONE,
    mustChangePassword: false,
    isSample: true,
  });

  if (firstStudentId) {
    await admin.from("parent_students").upsert(
      {
        parent_profile_id: parentProfileId,
        student_id: firstStudentId,
        relationship: "Father",
        is_sample: true,
      },
      { onConflict: "parent_profile_id,student_id" }
    );
  }

  console.log("Seed complete!");
  console.log("Super Admin:", PRINCIPAL_EMAIL);
  console.log("Sample Parent Phone:", SAMPLE_PARENT_PHONE);
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
