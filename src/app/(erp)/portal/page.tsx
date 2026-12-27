import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getNepalToday } from "@/lib/bs-date";
import { PortalClient } from "./PortalClient";

export default async function ParentPortalPage() {
  const ctx = await requireAuth(["parent", "super_admin"]);
  const supabase = await createClient();
  const today = getNepalToday();
  const activeYearId = ctx.activeAcademicYear?.id ?? 0;

  const { data: linkedRows } = await supabase
    .from("parent_students")
    .select(
      "relationship, student_id, students(id, admission_no, full_name, status, photo_url, is_sample, student_enrollments(academic_year_id, class_id, section_id, roll_no, classes(id, name, sort_order), sections(id, name)))"
    )
    .eq("parent_profile_id", ctx.userId);

  interface Enr {
    academic_year_id: number;
    class_id: number;
    section_id: number;
    roll_no: number;
    classes: { id: number; name: string; sort_order: number } | Array<{ id: number; name: string; sort_order: number }> | null;
    sections: { id: number; name: string } | Array<{ id: number; name: string }> | null;
  }

  const children = (linkedRows ?? [])
    .map((row) => {
      const st = Array.isArray(row.students) ? row.students[0] : row.students;
      if (!st) return null;
      const enrolls = (Array.isArray(st.student_enrollments)
        ? st.student_enrollments
        : []) as Enr[];
      const enr = enrolls.find((e) => e.academic_year_id === activeYearId) ?? enrolls[0];
      const cls = enr?.classes ? (Array.isArray(enr.classes) ? enr.classes[0] : enr.classes) : null;
      const sec = enr?.sections
        ? Array.isArray(enr.sections)
          ? enr.sections[0]
          : enr.sections
        : null;
      return {
        student_id: st.id,
        admission_no: st.admission_no,
        full_name: st.full_name,
        status: st.status,
        is_sample: Boolean(st.is_sample),
        relationship: row.relationship,
        class_id: enr?.class_id ?? 0,
        section_id: enr?.section_id ?? 0,
        class_name: cls?.name ?? "—",
        class_sort_order: cls?.sort_order ?? 10,
        section_name: sec?.name ?? "—",
        roll_no: enr?.roll_no ?? 0,
      };
    })
    .filter((v): v is NonNullable<typeof v> => v !== null);

  const studentIds = children.map((c) => c.student_id);
  const classIds = Array.from(new Set(children.map((c) => c.class_id).filter(Boolean)));

  const [
    noticesRes,
    readsRes,
    eventsRes,
    attRes,
    invoicesRes,
    paymentsRes,
    examsRes,
    marksRes,
    hwRes,
    hwSubsRes,
    timetableRes,
    transportRes,
  ] = await Promise.all([
    supabase
      .from("notices")
      .select("id, title, body, attachment_url, audience, is_pinned, published_date_ad, expires_at, author_name")
      .order("is_pinned", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase.from("notice_reads").select("notice_id").eq("user_id", ctx.userId),
    supabase
      .from("events")
      .select("*")
      .gte("event_date_ad", today.ad)
      .order("event_date_ad", { ascending: true })
      .limit(12),
    studentIds.length > 0
      ? supabase
          .from("attendance")
          .select("student_id, date_ad, status, remarks")
          .in("student_id", studentIds)
          .order("date_ad", { ascending: false })
          .limit(200)
      : Promise.resolve({ data: [] }),
    studentIds.length > 0
      ? supabase
          .from("fee_invoices")
          .select("id, student_id, bill_no, month_bs, due_date_ad, total_amount, paid_amount, status")
          .in("student_id", studentIds)
          .order("id", { ascending: false })
      : Promise.resolve({ data: [] }),
    studentIds.length > 0
      ? supabase
          .from("fee_payments")
          .select("id, student_id, receipt_no, amount_paid, payment_mode, paid_at")
          .in("student_id", studentIds)
          .order("paid_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    activeYearId
      ? supabase
          .from("exams")
          .select("id, name, start_date_ad, end_date_ad, is_published")
          .eq("academic_year_id", activeYearId)
          .order("start_date_ad", { ascending: false })
      : Promise.resolve({ data: [] }),
    studentIds.length > 0
      ? supabase
          .from("exam_marks")
          .select("exam_id, student_id, marks_obtained, full_marks, grade, gpa, is_absent, subjects(code, name)")
          .in("student_id", studentIds)
      : Promise.resolve({ data: [] }),
    classIds.length > 0 && activeYearId
      ? supabase
          .from("homework")
          .select("id, class_id, section_id, title, description, due_date_ad, assigned_date_ad, attachment_url, subjects(code, name), staff(full_name)")
          .eq("academic_year_id", activeYearId)
          .in("class_id", classIds)
          .order("due_date_ad", { ascending: false })
      : Promise.resolve({ data: [] }),
    studentIds.length > 0
      ? supabase
          .from("homework_submissions")
          .select("homework_id, student_id, status, confirmed_by_parent, teacher_remark")
          .in("student_id", studentIds)
      : Promise.resolve({ data: [] }),
    classIds.length > 0 && activeYearId
      ? supabase
          .from("timetable_slots")
          .select("class_id, section_id, day_of_week, period_no, start_time, end_time, room, subjects(name), staff(full_name)")
          .eq("academic_year_id", activeYearId)
          .in("class_id", classIds)
      : Promise.resolve({ data: [] }),
    studentIds.length > 0
      ? supabase
          .from("student_transport")
          .select("student_id, pickup_point, transport_routes(route_name, vehicle_no, driver_name, driver_phone, monthly_fee)")
          .in("student_id", studentIds)
      : Promise.resolve({ data: [] }),
  ]);

  const readSet = new Set((readsRes.data ?? []).map((r) => r.notice_id));
  const notices = (noticesRes.data ?? [])
    .filter((n) => !n.expires_at || n.expires_at >= today.ad)
    .map((n) => ({
      ...n,
      is_pinned: Boolean(n.is_pinned),
      is_read: readSet.has(n.id),
    }));

  const homework = (hwRes.data ?? []).map((h) => {
    const sb = Array.isArray(h.subjects) ? h.subjects[0] : h.subjects;
    const sf = Array.isArray(h.staff) ? h.staff[0] : h.staff;
    return {
      id: h.id,
      class_id: h.class_id,
      section_id: h.section_id,
      title: h.title,
      description: h.description,
      due_date_ad: h.due_date_ad,
      assigned_date_ad: h.assigned_date_ad,
      attachment_url: h.attachment_url,
      subject_name: sb ? `${sb.code} — ${sb.name}` : "Subject",
      teacher_name: sf?.full_name ?? "Teacher",
    };
  });

  const marks = (marksRes.data ?? []).map((m) => {
    const sb = Array.isArray(m.subjects) ? m.subjects[0] : m.subjects;
    return {
      exam_id: m.exam_id,
      student_id: m.student_id,
      subject_name: sb ? `${sb.code} — ${sb.name}` : "Subject",
      marks_obtained: Number(m.marks_obtained),
      full_marks: Number(m.full_marks),
      grade: m.grade,
      gpa: Number(m.gpa),
      is_absent: Boolean(m.is_absent),
    };
  });

  const timetable = (timetableRes.data ?? []).map((t) => {
    const sb = Array.isArray(t.subjects) ? t.subjects[0] : t.subjects;
    const sf = Array.isArray(t.staff) ? t.staff[0] : t.staff;
    return {
      class_id: t.class_id,
      section_id: t.section_id,
      day_of_week: t.day_of_week,
      period_no: t.period_no,
      start_time: t.start_time,
      end_time: t.end_time,
      room: t.room,
      subject_name: sb?.name ?? "Activity",
      teacher_name: sf?.full_name ?? "",
    };
  });

  const transport = (transportRes.data ?? []).map((tr) => {
    const rt = Array.isArray(tr.transport_routes) ? tr.transport_routes[0] : tr.transport_routes;
    return {
      student_id: tr.student_id,
      pickup_point: tr.pickup_point,
      route_name: rt?.route_name ?? "",
      vehicle_no: rt?.vehicle_no ?? "",
      driver_name: rt?.driver_name ?? "",
      driver_phone: rt?.driver_phone ?? "",
      monthly_fee: Number(rt?.monthly_fee ?? 0),
    };
  });

  return (
    <PortalClient
      parentName={ctx.profile.full_name}
      parentContact={ctx.profile.phone ?? ctx.email ?? ""}
      academicYearBs={ctx.activeAcademicYear?.name_bs ?? "2083"}
      todayAd={today.ad}
      childrenList={children}
      notices={notices}
      events={eventsRes.data ?? []}
      attendance={attRes.data ?? []}
      invoices={(invoicesRes.data ?? []).map((i) => ({
        ...i,
        total_amount: Number(i.total_amount),
        paid_amount: Number(i.paid_amount),
      }))}
      payments={(paymentsRes.data ?? []).map((p) => ({
        ...p,
        amount_paid: Number(p.amount_paid),
      }))}
      exams={examsRes.data ?? []}
      marks={marks}
      homework={homework}
      submissions={hwSubsRes.data ?? []}
      timetable={timetable}
      transport={transport}
    />
  );
}
