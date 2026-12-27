/**
 * Seeds clearly-marked SAMPLE records (is_sample = true) across Fees, Timetable,
 * Exams/Marks, Notices, Events, Homework, Library, and Transport so every screen
 * demonstrates real live database data and can be deleted in one click from Settings.
 */
import { createClient } from "@supabase/supabase-js";
import { calculateNepalGrade } from "../src/lib/nepal-grading.ts";

const url = process.env.SUPABASE_URL!;
const secret = process.env.SUPABASE_SECRET_KEY!;
const admin = createClient(url, secret, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function main() {
  const { data: year } = await admin
    .from("academic_years")
    .select("id")
    .eq("is_active", true)
    .single();
  const { data: cls } = await admin
    .from("classes")
    .select("id")
    .eq("is_sample", true)
    .limit(1)
    .single();
  const { data: sec } = await admin
    .from("sections")
    .select("id")
    .eq("class_id", cls!.id)
    .limit(1)
    .single();
  const { data: subjects } = await admin
    .from("subjects")
    .select("id, code, name")
    .eq("is_sample", true)
    .order("id", { ascending: true });
  const { data: staffList } = await admin
    .from("staff")
    .select("id, full_name")
    .eq("is_sample", true)
    .order("id", { ascending: true });
  const { data: enrollments } = await admin
    .from("student_enrollments")
    .select("student_id, roll_no")
    .eq("academic_year_id", year!.id)
    .eq("class_id", cls!.id)
    .eq("section_id", sec!.id)
    .order("roll_no", { ascending: true });

  if (!year || !cls || !sec || !subjects?.length || !staffList?.length || !enrollments?.length) {
    throw new Error("Run scripts/seed-phase1.ts first so base sample class/students/teachers exist.");
  }

  // 1. Sample Fee Structure (Monthly Tuition Rs. 3500 + Computer Rs. 500)
  const { data: feeHeads } = await admin.from("fee_heads").select("id, name");
  const tuitionHead = feeHeads?.find((f) => f.name.toLowerCase().includes("tuition"));
  const compHead = feeHeads?.find((f) => f.name.toLowerCase().includes("computer"));

  if (tuitionHead) {
    await admin.from("fee_structures").upsert(
      {
        academic_year_id: year.id,
        class_id: cls.id,
        fee_head_id: tuitionHead.id,
        amount: 3500,
        is_sample: true,
      },
      { onConflict: "academic_year_id,class_id,fee_head_id" }
    );
  }
  if (compHead) {
    await admin.from("fee_structures").upsert(
      {
        academic_year_id: year.id,
        class_id: cls.id,
        fee_head_id: compHead.id,
        amount: 500,
        is_sample: true,
      },
      { onConflict: "academic_year_id,class_id,fee_head_id" }
    );
  }
  console.log("1. Seeded sample fee structure (Tuition Rs. 3,500 + Computer Rs. 500)");

  // 2. Sample Monthly Bill (Poush 2083 BS) for all 5 sample students
  for (const enr of enrollments) {
    const { data: existingInv } = await admin
      .from("fee_invoices")
      .select("id")
      .eq("student_id", enr.student_id)
      .eq("academic_year_id", year.id)
      .eq("month_bs", "Poush")
      .maybeSingle();

    if (!existingInv) {
      const { data: inv } = await admin
        .from("fee_invoices")
        .insert({
          student_id: enr.student_id,
          academic_year_id: year.id,
          class_id: cls.id,
          section_id: sec.id,
          month_bs: "Poush",
          due_date_ad: "2027-01-10",
          subtotal: 4000,
          discount_amount: 0,
          fine_amount: 0,
          total_amount: 4000,
          paid_amount: 0,
          status: "unpaid",
          is_sample: true,
        })
        .select("id")
        .single();
      if (inv) {
        await admin.from("fee_invoice_items").insert([
          { invoice_id: inv.id, fee_head_name: "Monthly Tuition Fee", amount: 3500, is_sample: true },
          { invoice_id: inv.id, fee_head_name: "Computer Fee", amount: 500, is_sample: true },
        ]);
      }
    }
  }
  console.log("2. Seeded sample Poush monthly bills for 5 sample students");

  // 3. Sample Weekly Timetable (Sun-Fri, Periods 1-4)
  const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
  const times = [
    ["10:00", "10:45"],
    ["10:45", "11:30"],
    ["11:30", "12:15"],
    ["12:15", "13:00"],
  ];
  for (let d = 0; d < days.length; d++) {
    for (let p = 1; p <= 4; p++) {
      const sub = subjects[(d + p - 1) % subjects.length];
      const teacher = staffList[(p - 1) % staffList.length];
      await admin.from("timetable_slots").upsert(
        {
          academic_year_id: year.id,
          class_id: cls.id,
          section_id: sec.id,
          day_of_week: days[d],
          period_no: p,
          start_time: times[p - 1][0],
          end_time: times[p - 1][1],
          subject_id: sub.id,
          staff_id: teacher.id,
          room: "105",
          is_sample: true,
        },
        { onConflict: "academic_year_id,class_id,section_id,day_of_week,period_no" }
      );
    }
  }
  console.log("3. Seeded sample Sunday-Friday weekly timetable");

  // 4. Sample Exam + Routine + Marks (Published)
  let { data: exam } = await admin
    .from("exams")
    .select("id")
    .eq("is_sample", true)
    .limit(1)
    .maybeSingle();

  if (!exam) {
    const { data: createdExam } = await admin
      .from("exams")
      .insert({
        academic_year_id: year.id,
        name: "First Terminal Exam 2083 (SAMPLE)",
        term_type: "first_term",
        start_date_ad: "2026-12-15",
        end_date_ad: "2026-12-22",
        is_published: true,
        is_sample: true,
      })
      .select("id")
      .single();
    exam = createdExam;
  }

  if (exam) {
    for (let i = 0; i < subjects.length; i++) {
      const dayStr = String(15 + i).padStart(2, "0");
      await admin.from("exam_routines").upsert(
        {
          exam_id: exam.id,
          class_id: cls.id,
          subject_id: subjects[i].id,
          exam_date_ad: `2026-12-${dayStr}`,
          start_time: "10:30",
          end_time: "13:30",
          full_marks: 100,
          pass_marks: 35,
          is_sample: true,
        },
        { onConflict: "exam_id,class_id,subject_id" }
      );
    }

    // Seed varied realistic marks for 5 students
    const sampleScores = [
      [68, 22], // 90 A+
      [62, 21], // 83 A
      [54, 19], // 73 B+
      [48, 17], // 65 B
      [42, 16], // 58 C+
    ];
    for (let sIdx = 0; sIdx < enrollments.length; sIdx++) {
      const enr = enrollments[sIdx];
      for (let subIdx = 0; subIdx < subjects.length; subIdx++) {
        const [baseTh, basePr] = sampleScores[sIdx % sampleScores.length];
        const th = Math.max(20, Math.min(75, baseTh - subIdx * 2));
        const pr = Math.max(10, Math.min(25, basePr - (subIdx % 2)));
        const total = th + pr;
        const g = calculateNepalGrade(total, 100, 35, false);
        await admin.from("exam_marks").upsert(
          {
            exam_id: exam.id,
            student_id: enr.student_id,
            class_id: cls.id,
            section_id: sec.id,
            subject_id: subjects[subIdx].id,
            theory_obtained: th,
            practical_obtained: pr,
            marks_obtained: total,
            full_marks: 100,
            pass_marks: 35,
            is_absent: false,
            grade: g.grade,
            gpa: g.gpa,
            is_sample: true,
          },
          { onConflict: "exam_id,student_id,subject_id" }
        );
      }
    }
  }
  console.log("4. Seeded sample exam, routine & marks for Report/Admit Cards");

  // 5. Sample Notice, Event, Homework, Library Book, Transport Route
  const { count: nCount } = await admin
    .from("notices")
    .select("id", { count: "exact", head: true })
    .eq("is_sample", true);
  if (!nCount) {
    await admin.from("notices").insert({
      title: "SAMPLE - Poush Fee Payment & Parent-Teacher Meeting",
      body: "Dear Parents, First Terminal Report Cards will be distributed during Saturday PTM at 10:00 AM. Please clear Poush monthly dues at the accounts office.",
      audience: "all",
      is_pinned: true,
      published_date_ad: "2026-12-27",
      author_name: "Principal (Super Admin)",
      is_sample: true,
    });
  }

  const { count: eCount } = await admin
    .from("events")
    .select("id", { count: "exact", head: true })
    .eq("is_sample", true);
  if (!eCount) {
    await admin.from("events").insert({
      academic_year_id: year.id,
      title: "SAMPLE - Maghe Sankranti Holiday",
      event_type: "holiday",
      event_date_ad: "2027-01-15",
      description: "School closed for Maghe Sankranti.",
      is_sample: true,
    });
  }

  const { count: hwCount } = await admin
    .from("homework")
    .select("id", { count: "exact", head: true })
    .eq("is_sample", true);
  if (!hwCount) {
    await admin.from("homework").insert({
      academic_year_id: year.id,
      class_id: cls.id,
      section_id: sec.id,
      subject_id: subjects[2]?.id ?? subjects[0].id,
      teacher_id: staffList[0].id,
      title: "SAMPLE - Fractions Exercise 4.2",
      description: "Solve questions 1 to 10 from page 48 in your Math homework copy.",
      due_date_ad: "2026-12-30",
      is_sample: true,
    });
  }

  await admin.from("library_books").upsert(
    {
      book_code: "SAMPLE-BK01",
      title: "SAMPLE - Nepal Social Studies Reference",
      author: "CDC Nepal",
      category: "Reference",
      total_copies: 5,
      available_copies: 5,
      shelf_no: "A-1",
      is_sample: true,
    },
    { onConflict: "book_code" }
  );

  await admin.from("transport_routes").upsert(
    {
      route_name: "SAMPLE - Kohalpur to Dhamboji Route",
      vehicle_no: "BHE 1 KA 2083",
      driver_name: "Bishnu Tharu",
      driver_phone: "9848222222",
      monthly_fee: 1500,
      stops: "Kohalpur, Ranjha, Karkando, Dhamboji",
      is_active: true,
      is_sample: true,
    },
    { onConflict: "route_name" }
  );

  // 6. Seed 7 days of sample attendance + sample payments + sample expenses for live Dashboard charts
  const sampleDays = [
    "2026-12-20",
    "2026-12-21",
    "2026-12-22",
    "2026-12-23",
    "2026-12-24",
    "2026-12-25",
    "2026-12-27",
  ];
  for (let dIdx = 0; dIdx < sampleDays.length; dIdx++) {
    const dt = sampleDays[dIdx];
    for (let sIdx = 0; sIdx < enrollments.length; sIdx++) {
      const enr = enrollments[sIdx];
      const status =
        (dIdx + sIdx) % 7 === 0 ? "absent" : (dIdx + sIdx) % 9 === 0 ? "late" : "present";
      await admin.from("attendance").upsert(
        {
          student_id: enr.student_id,
          academic_year_id: year.id,
          class_id: cls.id,
          section_id: sec.id,
          date_ad: dt,
          status,
          is_sample: true,
        },
        { onConflict: "student_id,date_ad" }
      );
    }
  }

  // Record 2 sample fee collections (Cash + eSewa) if none exist yet
  const { count: payCount } = await admin
    .from("fee_payments")
    .select("id", { count: "exact", head: true })
    .eq("is_sample", true);
  if (!payCount) {
    const { data: sampleInvs } = await admin
      .from("fee_invoices")
      .select("id, student_id, total_amount")
      .eq("is_sample", true)
      .order("id", { ascending: true })
      .limit(2);
    if (sampleInvs && sampleInvs.length >= 2) {
      await admin.from("fee_payments").insert([
        {
          invoice_id: sampleInvs[0].id,
          student_id: sampleInvs[0].student_id,
          academic_year_id: year.id,
          amount_paid: 4000,
          fine_paid: 0,
          payment_mode: "esewa",
          collector_name: "Principal (Super Admin)",
          paid_at: "2026-12-20T06:00:00Z",
          is_sample: true,
        },
        {
          invoice_id: sampleInvs[1].id,
          student_id: sampleInvs[1].student_id,
          academic_year_id: year.id,
          amount_paid: 2500,
          fine_paid: 0,
          payment_mode: "cash",
          collector_name: "Principal (Super Admin)",
          paid_at: "2026-12-24T06:00:00Z",
          is_sample: true,
        },
      ]);
      await admin
        .from("fee_invoices")
        .update({ paid_amount: 4000, status: "paid" })
        .eq("id", sampleInvs[0].id);
      await admin
        .from("fee_invoices")
        .update({ paid_amount: 2500, status: "partial" })
        .eq("id", sampleInvs[1].id);
    }
  }

  // Record 2 sample expenses if none exist yet
  const { count: expCount } = await admin
    .from("expenses")
    .select("id", { count: "exact", head: true })
    .eq("is_sample", true);
  if (!expCount) {
    await admin.from("expenses").insert([
      {
        voucher_no: "SAMPLE-V01",
        category: "electricity",
        title: "SAMPLE - NEA Electricity Bill",
        amount: 3200,
        expense_date_ad: "2026-12-18",
        payment_mode: "bank",
        is_sample: true,
      },
      {
        voucher_no: "SAMPLE-V02",
        category: "stationery",
        title: "SAMPLE - Exam Answer Sheets & Printing",
        amount: 1800,
        expense_date_ad: "2026-12-22",
        payment_mode: "cash",
        is_sample: true,
      },
    ]);
  }

  // Seed 1 sample inquiry & 1 sample visitor
  const { count: inqCount } = await admin
    .from("admission_inquiries")
    .select("id", { count: "exact", head: true })
    .eq("is_sample", true);
  if (!inqCount) {
    await admin.from("admission_inquiries").insert({
      student_name: "SAMPLE - Kritika Bhandari",
      applying_class: "Class 5 (SAMPLE)",
      guardian_name: "Suresh Bhandari",
      guardian_phone: "9848333333",
      previous_school: "Nepalgunj Public School",
      follow_up_date_ad: "2026-12-29",
      status: "follow_up",
      is_sample: true,
    });
  }

  console.log("5. Seeded sample notice, event, homework, library, transport, attendance trend, payments, expenses & inquiry!");
}

main().catch((err) => {
  console.error("Sample seed failed:", err);
  process.exit(1);
});
