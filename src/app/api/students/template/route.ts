import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Students Import");

  ws.columns = [
    { header: "admission_no", key: "admission_no", width: 18 },
    { header: "full_name", key: "full_name", width: 24 },
    { header: "dob_ad", key: "dob_ad", width: 14 },
    { header: "gender", key: "gender", width: 10 },
    { header: "class_name", key: "class_name", width: 16 },
    { header: "section_name", key: "section_name", width: 14 },
    { header: "roll_no", key: "roll_no", width: 10 },
    { header: "guardian_name", key: "guardian_name", width: 22 },
    { header: "guardian_relation", key: "guardian_relation", width: 16 },
    { header: "guardian_phone", key: "guardian_phone", width: 16 },
    { header: "address", key: "address", width: 26 },
    { header: "previous_school", key: "previous_school", width: 24 },
  ];

  ws.getRow(1).font = { bold: true };
  ws.addRow({
    admission_no: "2083-101",
    full_name: "Prakash Gurung",
    dob_ad: "2016-05-20",
    gender: "male",
    class_name: "Class 5 (SAMPLE)",
    section_name: "A",
    roll_no: 11,
    guardian_name: "Narayan Gurung",
    guardian_relation: "Father",
    guardian_phone: "9848123456",
    address: "Dhamboji, Nepalgunj",
    previous_school: "",
  });

  const buffer = await wb.xlsx.writeBuffer();
  return new NextResponse(Buffer.from(buffer), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="students-import-template.xlsx"',
    },
  });
}
