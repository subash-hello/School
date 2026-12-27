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
  const type = searchParams.get("type") ?? "dues";
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  const wb = new ExcelJS.Workbook();

  if (type === "collections") {
    const ws = wb.addWorksheet("Fee Collections");
    ws.columns = [
      { header: "Receipt No", key: "receipt_no", width: 16 },
      { header: "Date (AD)", key: "date", width: 14 },
      { header: "Student", key: "student", width: 24 },
      { header: "Adm No", key: "adm", width: 16 },
      { header: "Month (BS)", key: "month", width: 12 },
      { header: "Mode", key: "mode", width: 12 },
      { header: "Amount (NPR)", key: "amount", width: 16 },
      { header: "Fine (NPR)", key: "fine", width: 14 },
      { header: "Collected By", key: "collector", width: 20 },
    ];
    ws.getRow(1).font = { bold: true };

    let q = supabase
      .from("fee_payments")
      .select(
        "receipt_no, paid_at, amount_paid, fine_paid, payment_mode, collector_name, students(admission_no, full_name), fee_invoices(month_bs)"
      )
      .order("paid_at", { ascending: false });

    if (from) q = q.gte("paid_at", `${from}T00:00:00Z`);
    if (to) q = q.lte("paid_at", `${to}T23:59:59Z`);

    const { data } = await q;
    for (const r of data ?? []) {
      const st = Array.isArray(r.students) ? r.students[0] : r.students;
      const inv = Array.isArray(r.fee_invoices) ? r.fee_invoices[0] : r.fee_invoices;
      ws.addRow({
        receipt_no: r.receipt_no,
        date: String(r.paid_at).slice(0, 10),
        student: st?.full_name ?? "",
        adm: st?.admission_no ?? "",
        month: inv?.month_bs ?? "",
        mode: r.payment_mode,
        amount: Number(r.amount_paid),
        fine: Number(r.fine_paid),
        collector: r.collector_name ?? "",
      });
    }

    const buf = await wb.xlsx.writeBuffer();
    return new NextResponse(Buffer.from(buf), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="fee-collections-${new Date().toISOString().slice(0, 10)}.xlsx"`,
      },
    });
  }

  // Default: Dues Report
  const ws = wb.addWorksheet("Fee Dues Report");
  ws.columns = [
    { header: "Bill No", key: "bill_no", width: 15 },
    { header: "Month (BS)", key: "month", width: 12 },
    { header: "Class", key: "cls", width: 14 },
    { header: "Sec", key: "sec", width: 8 },
    { header: "Adm No", key: "adm", width: 16 },
    { header: "Student Name", key: "student", width: 24 },
    { header: "Guardian Phone", key: "phone", width: 16 },
    { header: "Total (NPR)", key: "total", width: 14 },
    { header: "Paid (NPR)", key: "paid", width: 14 },
    { header: "Due (NPR)", key: "due", width: 14 },
    { header: "Due Date", key: "due_date", width: 14 },
  ];
  ws.getRow(1).font = { bold: true };

  const { data } = await supabase
    .from("fee_invoices")
    .select(
      "bill_no, month_bs, due_date_ad, total_amount, paid_amount, status, classes(name), sections(name), students(admission_no, full_name, guardian_phone)"
    )
    .in("status", ["unpaid", "partial"])
    .order("class_id", { ascending: true });

  for (const inv of data ?? []) {
    const cl = Array.isArray(inv.classes) ? inv.classes[0] : inv.classes;
    const sc = Array.isArray(inv.sections) ? inv.sections[0] : inv.sections;
    const st = Array.isArray(inv.students) ? inv.students[0] : inv.students;
    const total = Number(inv.total_amount);
    const paid = Number(inv.paid_amount);
    ws.addRow({
      bill_no: inv.bill_no,
      month: inv.month_bs,
      cls: cl?.name ?? "",
      sec: sc?.name ?? "",
      adm: st?.admission_no ?? "",
      student: st?.full_name ?? "",
      phone: st?.guardian_phone ?? "",
      total,
      paid,
      due: Math.max(0, total - paid),
      due_date: inv.due_date_ad,
    });
  }

  const buf = await wb.xlsx.writeBuffer();
  return new NextResponse(Buffer.from(buf), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="fee-dues-${new Date().toISOString().slice(0, 10)}.xlsx"`,
    },
  });
}
