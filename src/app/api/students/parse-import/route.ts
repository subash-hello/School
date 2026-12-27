import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { createClient } from "@/lib/supabase/server";
import { isValidNepaliPhone, normalizeNepaliPhone } from "@/lib/validation";

function parseCsvLines(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell.trim());
      if (row.some((v) => v !== "")) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((v) => v !== "")) rows.push(row);
  return rows;
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const role = user.app_metadata?.role as string | undefined;
  if (!role || !["super_admin", "admin"].includes(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const formData = await request.formData();
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file uploaded." }, { status: 400 });
  }

  const [classesRes, sectionsRes] = await Promise.all([
    supabase.from("classes").select("id, name"),
    supabase.from("sections").select("id, class_id, name"),
  ]);

  const classMap = new Map<string, number>();
  for (const c of classesRes.data ?? []) {
    classMap.set(c.name.trim().toLowerCase(), c.id);
  }
  const sectionMap = new Map<string, number>();
  for (const s of sectionsRes.data ?? []) {
    sectionMap.set(`${s.class_id}:${s.name.trim().toLowerCase()}`, s.id);
  }

  let rawRecords: Array<Record<string, string>> = [];

  try {
    const ext = file.name.split(".").pop()?.toLowerCase();
    if (ext === "csv") {
      const text = await file.text();
      const lines = parseCsvLines(text);
      if (lines.length < 2) {
        return NextResponse.json({ error: "CSV file has no data rows." }, { status: 400 });
      }
      const headers = lines[0].map((h) => h.trim().toLowerCase());
      rawRecords = lines.slice(1).map((cols) => {
        const obj: Record<string, string> = {};
        headers.forEach((h, idx) => {
          obj[h] = cols[idx] ?? "";
        });
        return obj;
      });
    } else if (ext === "xlsx") {
      const wb = new ExcelJS.Workbook();
      const ab = await file.arrayBuffer();
      await wb.xlsx.load(ab);
      const ws = wb.worksheets[0];
      if (!ws) {
        return NextResponse.json({ error: "Workbook has no worksheet." }, { status: 400 });
      }
      const headers: string[] = [];
      ws.getRow(1).eachCell((cell, colNumber) => {
        headers[colNumber - 1] = String(cell.value ?? "").trim().toLowerCase();
      });
      for (let r = 2; r <= ws.rowCount; r++) {
        const row = ws.getRow(r);
        const obj: Record<string, string> = {};
        let hasAny = false;
        headers.forEach((h, idx) => {
          const val = row.getCell(idx + 1).value;
          let str = "";
          if (val instanceof Date) {
            str = val.toISOString().slice(0, 10);
          } else if (val && typeof val === "object" && "text" in val) {
            str = String((val as { text: string }).text).trim();
          } else if (val != null) {
            str = String(val).trim();
          }
          if (str) hasAny = true;
          obj[h] = str;
        });
        if (hasAny) rawRecords.push(obj);
      }
    } else {
      return NextResponse.json(
        { error: "Please upload an .xlsx or .csv file." },
        { status: 400 }
      );
    }
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unable to read spreadsheet." },
      { status: 400 }
    );
  }

  const parsed = rawRecords.map((rec, idx) => {
    const errors: string[] = [];
    const admission_no = rec["admission_no"] || "";
    const full_name = rec["full_name"] || "";
    const dob_ad = rec["dob_ad"] || "";
    const genderRaw = (rec["gender"] || "male").toLowerCase();
    const gender: "male" | "female" | "other" =
      genderRaw === "female" ? "female" : genderRaw === "other" ? "other" : "male";
    const class_name = rec["class_name"] || "";
    const section_name = rec["section_name"] || "";
    const roll_no = Number(rec["roll_no"] || 0);
    const guardian_name = rec["guardian_name"] || "";
    const guardian_relation = rec["guardian_relation"] || "Father";
    const guardian_phone = rec["guardian_phone"] || "";
    const address = rec["address"] || "";
    const previous_school = rec["previous_school"] || "";

    if (!admission_no) errors.push("Missing admission_no");
    if (!full_name) errors.push("Missing full_name");
    if (dob_ad && !/^\d{4}-\d{2}-\d{2}$/.test(dob_ad)) errors.push("dob_ad must be YYYY-MM-DD");
    const class_id = classMap.get(class_name.toLowerCase()) ?? 0;
    if (!class_id) errors.push(`Unknown class "${class_name}"`);
    const section_id = class_id
      ? sectionMap.get(`${class_id}:${section_name.toLowerCase()}`) ?? 0
      : 0;
    if (class_id && !section_id) errors.push(`Unknown section "${section_name}" in ${class_name}`);
    if (!Number.isInteger(roll_no) || roll_no <= 0) errors.push("Invalid roll_no");
    if (!guardian_name) errors.push("Missing guardian_name");
    if (!isValidNepaliPhone(guardian_phone)) errors.push("Invalid Nepali phone");

    return {
      rowNumber: idx + 2,
      valid: errors.length === 0,
      errors,
      data: {
        admission_no,
        full_name,
        dob_ad,
        gender,
        class_name,
        section_name,
        class_id,
        section_id,
        roll_no,
        guardian_name,
        guardian_relation,
        guardian_phone: normalizeNepaliPhone(guardian_phone),
        address,
        previous_school,
      },
    };
  });

  return NextResponse.json({ rows: parsed });
}
