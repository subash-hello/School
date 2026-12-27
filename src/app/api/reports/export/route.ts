import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const role = user.app_metadata?.role as string | undefined;
  if (!role || !["super_admin", "admin", "accountant"].includes(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") ?? "students";
  const dateTag = new Date().toISOString().slice(0, 10);

  const wb = new ExcelJS.Workbook();

  async function addStudentsSheet() {
    const ws = wb.addWorksheet("Students");
    ws.columns = [
      { header: "Admission No", key: "adm", width: 16 },
      { header: "Full Name", key: "name", width: 24 },
      { header: "Gender", key: "gender", width: 10 },
      { header: "DOB (AD)", key: "dob", width: 14 },
      { header: "Guardian", key: "guardian", width: 22 },
      { header: "Phone", key: "phone", width: 16 },
      { header: "Address", key: "address", width: 24 },
      { header: "Status", key: "status", width: 12 },
    ];
    ws.getRow(1).font = { bold: true };
    const { data } = await supabase.from("students").select("*").order("id", { ascending: true });
    for (const s of data ?? []) {
      ws.addRow({
        adm: s.admission_no,
        name: s.full_name,
        gender: s.gender,
        dob: s.dob_ad ?? "",
        guardian: s.guardian_name,
        phone: s.guardian_phone,
        address: s.address ?? "",
        status: s.status,
      });
    }
  }

  async function addAttendanceSheet() {
    const ws = wb.addWorksheet("Attendance Summary");
    ws.columns = [
      { header: "Date (AD)", key: "date", width: 14 },
      { header: "Student", key: "student", width: 24 },
      { header: "Admission No", key: "adm", width: 16 },
      { header: "Class", key: "cls", width: 14 },
      { header: "Section", key: "sec", width: 10 },
      { header: "Status", key: "status", width: 12 },
      { header: "Remarks", key: "remarks", width: 22 },
    ];
    ws.getRow(1).font = { bold: true };
    const { data } = await supabase
      .from("attendance")
      .select("date_ad, status, remarks, students(admission_no, full_name), classes(name), sections(name)")
      .order("date_ad", { ascending: false })
      .limit(5000);
    for (const a of data ?? []) {
      const st = Array.isArray(a.students) ? a.students[0] : a.students;
      const cl = Array.isArray(a.classes) ? a.classes[0] : a.classes;
      const sc = Array.isArray(a.sections) ? a.sections[0] : a.sections;
      ws.addRow({
        date: a.date_ad,
        student: st?.full_name ?? "",
        adm: st?.admission_no ?? "",
        cls: cl?.name ?? "",
        sec: sc?.name ?? "",
        status: a.status,
        remarks: a.remarks ?? "",
      });
    }
  }

  async function addResultsSheet() {
    const ws = wb.addWorksheet("Exam Results");
    ws.columns = [
      { header: "Exam", key: "exam", width: 24 },
      { header: "Student", key: "student", width: 24 },
      { header: "Subject", key: "subject", width: 20 },
      { header: "Theory", key: "th", width: 10 },
      { header: "Practical", key: "pr", width: 10 },
      { header: "Total", key: "total", width: 10 },
      { header: "Full Marks", key: "fm", width: 12 },
      { header: "Grade", key: "grade", width: 10 },
      { header: "GPA", key: "gpa", width: 10 },
    ];
    ws.getRow(1).font = { bold: true };
    const { data } = await supabase
      .from("exam_marks")
      .select("theory_obtained, practical_obtained, marks_obtained, full_marks, grade, gpa, exams(name), students(full_name), subjects(name)")
      .order("exam_id", { ascending: false })
      .limit(5000);
    for (const m of data ?? []) {
      const ex = Array.isArray(m.exams) ? m.exams[0] : m.exams;
      const st = Array.isArray(m.students) ? m.students[0] : m.students;
      const sb = Array.isArray(m.subjects) ? m.subjects[0] : m.subjects;
      ws.addRow({
        exam: ex?.name ?? "",
        student: st?.full_name ?? "",
        subject: sb?.name ?? "",
        th: Number(m.theory_obtained),
        pr: Number(m.practical_obtained),
        total: Number(m.marks_obtained),
        fm: Number(m.full_marks),
        grade: m.grade,
        gpa: Number(m.gpa),
      });
    }
  }

  if (type === "students") {
    await addStudentsSheet();
  } else if (type === "attendance") {
    await addAttendanceSheet();
  } else if (type === "results") {
    await addResultsSheet();
  } else if (type === "backup") {
    await addStudentsSheet();
    const wsStaff = wb.addWorksheet("Staff");
    wsStaff.columns = [
      { header: "Code", key: "code", width: 14 },
      { header: "Name", key: "name", width: 24 },
      { header: "Role", key: "role", width: 14 },
      { header: "Designation", key: "des", width: 20 },
      { header: "Phone", key: "phone", width: 16 },
      { header: "Salary (NPR)", key: "sal", width: 14 },
      { header: "Status", key: "status", width: 12 },
    ];
    wsStaff.getRow(1).font = { bold: true };
    const { data: staffData } = await supabase.from("staff").select("*");
    for (const s of staffData ?? []) {
      wsStaff.addRow({
        code: s.employee_code,
        name: s.full_name,
        role: s.role_type,
        des: s.designation,
        phone: s.phone,
        sal: Number(s.monthly_salary),
        status: s.status,
      });
    }

    const wsPay = wb.addWorksheet("Fee Payments");
    wsPay.columns = [
      { header: "Receipt No", key: "rcpt", width: 16 },
      { header: "Date", key: "date", width: 14 },
      { header: "Amount (NPR)", key: "amt", width: 14 },
      { header: "Mode", key: "mode", width: 12 },
      { header: "Collector", key: "col", width: 20 },
    ];
    wsPay.getRow(1).font = { bold: true };
    const { data: payData } = await supabase.from("fee_payments").select("*");
    for (const p of payData ?? []) {
      wsPay.addRow({
        rcpt: p.receipt_no,
        date: String(p.paid_at).slice(0, 10),
        amt: Number(p.amount_paid),
        mode: p.payment_mode,
        col: p.collector_name ?? "",
      });
    }

    const wsExp = wb.addWorksheet("Expenses");
    wsExp.columns = [
      { header: "Date", key: "date", width: 14 },
      { header: "Category", key: "cat", width: 14 },
      { header: "Title", key: "title", width: 26 },
      { header: "Amount (NPR)", key: "amt", width: 14 },
    ];
    wsExp.getRow(1).font = { bold: true };
    const { data: expData } = await supabase.from("expenses").select("*");
    for (const e of expData ?? []) {
      wsExp.addRow({
        date: e.expense_date_ad,
        cat: e.category,
        title: e.title,
        amt: Number(e.amount),
      });
    }

    await addAttendanceSheet();
    await addResultsSheet();
  }

  const buf = await wb.xlsx.writeBuffer();
  return new NextResponse(Buffer.from(buf), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="school-${type}-${dateTag}.xlsx"`,
    },
  });
}
