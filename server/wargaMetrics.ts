import { db, getNumericSetting } from "./db.ts";

const DAY_MS = 86_400_000;
const SEVEN_DAYS_MS = 7 * DAY_MS;

export interface InvoiceMetricRow {
  id: number;
  period: string;
  amount: number;
  status: string;
  paid_at: number | null;
  campaign_name?: string | null;
  campaign_type?: string | null;
  campaign_due?: string | null;
  due_date: string;
  due_passed: boolean;
  eligible: boolean;
  on_time: boolean;
  late_days: number;
}

export interface AttendanceMetricRow {
  id: number;
  title: string;
  category: string;
  date: string;
  start_time: string | null;
  end_time: string | null;
  location: string | null;
  status: string;
  mandatory: number;
  my_rsvp: string | null;
  checked_in: boolean;
  checked_at: number | null;
  checkin_method: string | null;
  checkin_proof_code: string | null;
}

export interface ReportMetricRow {
  id: number;
  ticket_code: string;
  title: string;
  category: string;
  urgency: string;
  status: string;
  created_at: number;
  closed_at: number | null;
  sla_due_at: number | null;
  duration_days: number;
  eligible: boolean;
  on_time_7d: boolean;
}

function toIsoDate(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function parseDateEndMs(isoDate: string): number {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 23, 59, 59, 999).getTime();
}

/**
 * Hitung ketepatan iuran warga:
 * - Penyebut: bulan wajib bayar (sudah dibayar ATAU sudah melewati jatuh tempo tgl 10).
 *   Bulan yang belum jatuh tempo dan belum dibayar TIDAK dihitung.
 * - Pembilang: bulan yang dibayar <= tanggal 10 bulan periode tersebut.
 */
export function evaluateInvoicesOnTime(
  rows: Array<{
    id: number;
    period: string;
    amount: number;
    status: string;
    paid_at: number | null;
    campaign_name?: string | null;
    campaign_type?: string | null;
    campaign_due?: string | null;
  }>,
  nowMs = Date.now(),
) {
  const dueDay = String(getNumericSetting("dues_due_day", 10)).padStart(2, "0");
  const todayStr = toIsoDate(nowMs);
  const items: InvoiceMetricRow[] = rows.map((r) => {
    const dueDate = /^\d{4}-\d{2}$/.test(r.period) ? `${r.period}-${dueDay}` : (r.campaign_due ?? todayStr);
    const dueEndMs = parseDateEndMs(dueDate);
    const duePassed = dueDate <= todayStr;
    const isPaid = r.status === "PAID";
    // Bulan belum jatuh tempo dan belum dibayar tidak masuk penyebut.
    const eligible = isPaid || duePassed;

    let onTime = false;
    let lateDays = 0;
    if (isPaid) {
      if (r.paid_at != null) {
        const paidStr = toIsoDate(r.paid_at);
        onTime = paidStr <= dueDate;
        if (!onTime) {
          lateDays = Math.max(1, Math.ceil((r.paid_at - dueEndMs) / DAY_MS));
        }
      } else {
        onTime = true;
      }
    } else if (duePassed) {
      lateDays = Math.max(1, Math.ceil((nowMs - dueEndMs) / DAY_MS));
    }

    return {
      ...r,
      due_date: dueDate,
      due_passed: duePassed,
      eligible,
      on_time: onTime,
      late_days: lateDays,
    };
  });

  const eligibleItems = items.filter((i) => i.eligible);
  const onTimeCount = eligibleItems.filter((i) => i.on_time).length;
  const totalEligible = eligibleItems.length;
  const percentage = totalEligible > 0 ? Math.round((onTimeCount / totalEligible) * 100) : null;

  return { items, onTimeCount, totalEligible, percentage };
}

/**
 * Hitung kehadiran kegiatan warga (target 60%):
 * - Penyebut: kegiatan selesai (SELESAI / TERARSIP) yang mengundang warga.
 * - Pembilang: kegiatan selesai tersebut yang dihadiri warga (ada check-in).
 */
export function evaluateAttendance(
  events: Array<{
    id: number;
    title: string;
    category: string;
    date: string;
    start_time: string | null;
    end_time: string | null;
    location: string | null;
    status: string;
    mandatory: number;
    participant_group?: string | null;
  }>,
  rsvpsByEvent: Map<number, string>,
  checkinsByEvent: Map<number, { checked_at: number; method: string | null }>,
  familyId: number | null,
) {
  const invitedEvents = events.filter((e) => !/pengurus/i.test(e.participant_group ?? ""));
  const items: AttendanceMetricRow[] = invitedEvents.map((e) => {
    const chk = checkinsByEvent.get(e.id);
    const proofCode = chk && familyId
      ? `PRS-${String(e.id).padStart(2, "0")}-${String(familyId).padStart(3, "0")}-${String(chk.checked_at).slice(-4)}`
      : null;
    return {
      id: e.id,
      title: e.title,
      category: e.category,
      date: e.date,
      start_time: e.start_time,
      end_time: e.end_time,
      location: e.location,
      status: e.status,
      mandatory: e.mandatory,
      my_rsvp: rsvpsByEvent.get(e.id) ?? null,
      checked_in: Boolean(chk),
      checked_at: chk?.checked_at ?? null,
      checkin_method: chk?.method ?? null,
      checkin_proof_code: proofCode,
    };
  });

  const finished = items.filter((e) => e.status === "SELESAI" || e.status === "TERARSIP");
  const attendedCount = finished.filter((e) => e.checked_in).length;
  const totalFinished = finished.length;
  const percentage = totalFinished > 0 ? Math.round((attendedCount / totalFinished) * 100) : null;

  return { items, finished, attendedCount, totalFinished, percentage };
}

/**
 * Hitung Aduan Selesai Tepat Waktu (target >= 90%):
 * - Pembilang: aduan saya yang selesai <= 7 hari.
 * - Penyebut: aduan saya yang sudah selesai ATAU sudah lewat 7 hari sejak dibuat.
 */
export function evaluateReportsOnTime(
  rows: Array<{
    id: number;
    ticket_code: string;
    title: string;
    category: string;
    urgency: string;
    status: string;
    created_at: number;
    closed_at: number | null;
    sla_due_at: number | null;
  }>,
  nowMs = Date.now(),
) {
  const items: ReportMetricRow[] = rows.map((r) => {
    const isClosed = r.status === "SELESAI" && r.closed_at != null;
    const elapsedMs = isClosed ? Math.max(0, r.closed_at! - r.created_at) : Math.max(0, nowMs - r.created_at);
    const durationDays = Math.max(0, Math.ceil(elapsedMs / DAY_MS));
    const eligible = isClosed || elapsedMs > SEVEN_DAYS_MS;
    const onTime7d = isClosed && elapsedMs <= SEVEN_DAYS_MS;
    return {
      ...r,
      duration_days: durationDays,
      eligible,
      on_time_7d: onTime7d,
    };
  });

  const eligibleItems = items.filter((r) => r.eligible);
  const onTimeCount = eligibleItems.filter((r) => r.on_time_7d).length;
  const totalEligible = eligibleItems.length;
  const percentage = totalEligible > 0 ? Math.round((onTimeCount / totalEligible) * 100) : null;

  return { items, onTimeCount, totalEligible, percentage };
}

/** Sumber data tunggal KPI & rincian untuk satu akun warga. */
export function getWargaMetrics(userId: number, nowMs = Date.now()) {
  const me = db.prepare("SELECT id, family_id FROM residents WHERE id=?").get(userId) as
    | { id: number; family_id: number | null }
    | undefined;
  const familyId = me?.family_id ?? null;

  // 1. Iuran milik keluarga warga ini (tahun berjalan / periode yang sama dengan default rincian).
  const latestPeriodRow = familyId
    ? (db.prepare("SELECT MAX(period) AS p FROM invoices WHERE family_id=?").get(familyId) as any)
    : null;
  const activeYear = latestPeriodRow?.p ? String(latestPeriodRow.p).slice(0, 4) : String(new Date(nowMs).getFullYear());

  const invoiceRows = familyId
    ? (db
        .prepare(
          `SELECT i.id, i.period, i.amount, i.status, i.paid_at,
                  c.name AS campaign_name, c.type AS campaign_type, c.due_date AS campaign_due
           FROM invoices i LEFT JOIN dues_campaigns c ON c.id=i.campaign_id
           WHERE i.family_id=? AND i.period LIKE ?
           ORDER BY i.period DESC`,
        )
        .all(familyId, `${activeYear}-%`) as any[])
    : [];
  const iuran = evaluateInvoicesOnTime(invoiceRows, nowMs);

  // 2. Kehadiran kegiatan milik keluarga warga ini.
  const eventRows = db
    .prepare(
      "SELECT id, title, category, date, start_time, end_time, location, status, mandatory, participant_group FROM events ORDER BY date DESC",
    )
    .all() as any[];
  const rsvpRows = familyId
    ? (db.prepare("SELECT event_id, status FROM event_rsvps WHERE family_id=?").all(familyId) as Array<{ event_id: number; status: string }>)
    : [];
  const checkinRows = familyId
    ? (db.prepare("SELECT event_id, checked_at, method FROM event_checkins WHERE family_id=?").all(familyId) as Array<{ event_id: number; checked_at: number; method: string | null }>)
    : [];
  const rsvpMap = new Map(rsvpRows.map((r) => [r.event_id, r.status]));
  const checkinMap = new Map(checkinRows.map((c) => [c.event_id, { checked_at: c.checked_at, method: c.method }]));
  const kehadiran = evaluateAttendance(eventRows, rsvpMap, checkinMap, familyId);

  // 3. Aduan milik warga ini sendiri (reporter_id = userId).
  const reportRows = db
    .prepare(
      "SELECT id, ticket_code, title, category, urgency, status, created_at, closed_at, sla_due_at FROM reports WHERE reporter_id=? ORDER BY created_at DESC",
    )
    .all(userId) as any[];
  const aduan = evaluateReportsOnTime(reportRows, nowMs);

  return { activeYear, iuran, kehadiran, aduan };
}
