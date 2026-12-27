import { db, getNumericSetting } from "./db.ts";

export type Rag = "GREEN" | "AMBER" | "RED";

export interface Kpi {
  key: string;
  label: string;
  value: number;
  unit: string;
  display: string;
  status: Rag;
  detail: string;
  targetLabel: string;
  to: string;
}

const DAY_MS = 86_400_000;
const SEVEN_DAYS_MS = 7 * DAY_MS;

function rag(value: number, green: number, amber: number, higherIsBetter = true): Rag {
  if (higherIsBetter) {
    if (value >= green) return "GREEN";
    if (value >= amber) return "AMBER";
    return "RED";
  } else {
    if (value <= green) return "GREEN";
    if (value <= amber) return "AMBER";
    return "RED";
  }
}

/** Hitung jumlah hari kerja (Senin-Jumat) antara startMs dan endMs. */
function countWorkingDays(startMs: number, endMs: number): number {
  if (!startMs || endMs <= startMs) return 0;
  const start = new Date(startMs);
  const end = new Date(endMs);
  const cur = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const last = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  if (cur.getTime() === last.getTime()) {
    const day = cur.getDay();
    return day === 0 || day === 6 ? 0 : 1;
  }
  let count = 0;
  while (cur < last) {
    cur.setDate(cur.getDate() + 1);
    const day = cur.getDay();
    if (day !== 0 && day !== 6) count++;
  }
  return count;
}

export function currentPeriod(): string {
  const latest = db.prepare("SELECT MAX(period) AS p FROM invoices").get() as any;
  return latest?.p ?? new Date().toISOString().slice(0, 7);
}

/** Saldo tiap kantong kas (IN - OUT) dengan info targetnya. */
export function accountBalances() {
  const accts = db.prepare("SELECT * FROM cash_accounts ORDER BY kind, id").all() as any[];
  return accts.map((a) => {
    const inSum = (db.prepare("SELECT COALESCE(SUM(amount),0) s FROM cash_ledger WHERE type='IN' AND account_id=? AND created_at>=?").get(a.id, a.baseline_at) as any).s;
    const outSum = (db.prepare("SELECT COALESCE(SUM(amount),0) s FROM cash_ledger WHERE type='OUT' AND account_id=? AND created_at>=?").get(a.id, a.baseline_at) as any).s;
    return { ...a, balance: inSum - outSum, inSum, outSum };
  });
}

export function cashSummary() {
  const sum = (sql: string, ...args: any[]) => (db.prepare(sql).get(...args) as any)?.s ?? 0;
  const accounts = accountBalances();
  const activeAccts = accounts.filter((a) => a.active);
  const operational = activeAccts.filter((a) => a.kind === "RUTIN").reduce((s, a) => s + a.balance, 0);
  const emergency = activeAccts.filter((a) => a.kind === "DARURAT").reduce((s, a) => s + a.balance, 0);
  const special = activeAccts.filter((a) => a.kind === "KHUSUS").reduce((s, a) => s + a.balance, 0);
  const total = operational + emergency + special;
  const inActive = activeAccts.reduce((s, a) => s + a.inSum, 0);
  const outActive = activeAccts.reduce((s, a) => s + a.outSum, 0);
  const inAll = sum("SELECT COALESCE(SUM(amount),0) s FROM cash_ledger WHERE type='IN'");
  const outAll = sum("SELECT COALESCE(SUM(amount),0) s FROM cash_ledger WHERE type='OUT'");

  const pos = db
    .prepare(`SELECT pos, COALESCE(SUM(amount),0) AS spent FROM cash_ledger WHERE type='OUT' GROUP BY pos ORDER BY spent DESC`)
    .all() as any[];

  const months = db
    .prepare(`SELECT substr(occurred_on,1,7) AS m, SUM(amount) AS out FROM cash_ledger WHERE type='OUT' GROUP BY m ORDER BY m DESC LIMIT 6`)
    .all() as any[];
  const avgMonthlyOut = months.length ? months.reduce((a, b) => a + b.out, 0) / months.length : 0;

  return { total, operational, emergency, special, inActive, outActive, inAll, outAll, pos, avgMonthlyOut, accounts };
}

/** Tren pemasukan vs pengeluaran per bulan (n bulan terakhir). */
export function cashTrend(n = 6) {
  const rows = db
    .prepare(
      `SELECT substr(occurred_on,1,7) AS period,
              COALESCE(SUM(CASE WHEN type='IN' THEN amount END),0) AS masuk,
              COALESCE(SUM(CASE WHEN type='OUT' THEN amount END),0) AS keluar
       FROM cash_ledger GROUP BY period ORDER BY period DESC LIMIT ?`,
    )
    .all(n) as any[];
  return rows.reverse().map((r) => ({ period: r.period, masuk: r.masuk, keluar: r.keluar, selisih: r.masuk - r.keluar }));
}

/**
 * 6 Ringkasan Kinerja RT:
 * 1. Iuran Lunas Bulan Ini: KK lunas / KK wajib (aman >= 85%) -> /rt/iuran?tab=status&filter=BELUM_LUNAS
 * 2. KK Menunggak: KK nunggak >= 2 bulan / KK wajib (aman <= 5%) -> /rt/iuran?tab=status&filter=MENUNGGAK&sort=arrears
 * 3. Kas Cukup Untuk: saldo operasional / rata-rata keluar 6 bulan (aman > 6 bulan) -> /rt/kas?tab=buku
 * 4. Dana Darurat: dana terkumpul / target (aman >= 80%) -> /rt/kas?tab=buku&accountKind=DARURAT
 * 5. Layanan Tepat Waktu: selesai dalam batas / (selesai + lewat batas) (aman >= 90%) -> /rt/layanan?tab=reports&sort=late
 *    - Aduan: 7 hari | Surat: 3 hari kerja | Aspirasi: ditanggapi dalam 7 hari
 * 6. Kehadiran Warga: KK hadir / KK diundang (aman >= 60%) -> /rt/kegiatan?tab=rekap
 */
export function computeKpis(): Kpi[] {
  const period = currentPeriod();
  const now = Date.now();
  const totalKK = (db.prepare("SELECT COUNT(*) c FROM families WHERE status='ACTIVE'").get() as any).c || 1;

  // 1. Iuran Lunas Bulan Ini (KK lunas / KK wajib, aman >= 85%)
  const paidKK = (
    db
      .prepare(`SELECT COUNT(DISTINCT family_id) c FROM invoices WHERE period=? AND status='PAID'`)
      .get(period) as any
  ).c;
  const billing = (paidKK / totalKK) * 100;

  // 2. KK Menunggak (KK nunggak >= 2 bulan / KK wajib, aman <= 5%)
  const arrearsKK = (
    db
      .prepare(
        `SELECT COUNT(*) c FROM (
           SELECT family_id, COUNT(*) n FROM invoices
           WHERE status IN ('UNPAID','LATE') GROUP BY family_id HAVING n >= 2)`,
      )
      .get() as any
  ).c;
  const arrears = (arrearsKK / totalKK) * 100;

  // 3. Kas Cukup Untuk (saldo operasional / rata keluar 6 bulan, aman > 6 bulan)
  const cash = cashSummary();
  const liquidity = cash.avgMonthlyOut > 0 ? cash.operational / cash.avgMonthlyOut : 0;
  const liquidityStatus: Rag = liquidity > 6 ? "GREEN" : liquidity >= 3 ? "AMBER" : "RED";

  // 4. Dana Darurat (dana terkumpul / target, aman >= 80%)
  const target = (db.prepare("SELECT emergency_target t FROM rt_profile WHERE id=1").get() as any)?.t || 1;
  const emergency = (cash.emergency / target) * 100;

  // 5. Layanan Tepat Waktu: selesai dalam batas / (selesai + lewat batas), aman >= 90%
  //    Aduan: 7 hari | Surat: 3 hari kerja | Aspirasi: ditanggapi dalam 7 hari
  let onTimeServices = 0;
  let totalEligibleServices = 0;

  const allReports = db.prepare("SELECT status, created_at, closed_at FROM reports").all() as any[];
  for (const r of allReports) {
    const isClosed = r.status === "SELESAI" && r.closed_at != null;
    const elapsed = isClosed ? Math.max(0, r.closed_at - r.created_at) : Math.max(0, now - r.created_at);
    if (isClosed) {
      totalEligibleServices++;
      if (elapsed <= SEVEN_DAYS_MS) onTimeServices++;
    } else if (elapsed > SEVEN_DAYS_MS) {
      totalEligibleServices++;
    }
  }

  const allLetters = db.prepare("SELECT status, created_at, issued_at, rejected_at FROM letters").all() as any[];
  for (const l of allLetters) {
    const isDone = l.status === "TERBIT" || l.status === "DITOLAK" || l.status === "DICABUT";
    const endMs = l.issued_at ?? l.rejected_at ?? now;
    const wd = countWorkingDays(l.created_at, isDone ? endMs : now);
    if (isDone) {
      totalEligibleServices++;
      if (wd <= 3) onTimeServices++;
    } else if (wd > 3) {
      totalEligibleServices++;
    }
  }

  const letterTargetDays = getNumericSetting("letter_target_days", 3);
  const reportTargetDays = getNumericSetting("report_target_days", 7);
  const reportTargetMs = reportTargetDays * DAY_MS;

  const allAspirations = db.prepare("SELECT id, title, status, updated_at, created_at FROM aspirations").all() as any[];
  for (const a of allAspirations) {
    const responded = a.status !== "DITAMPUNG";
    const elapsed = Math.max(0, now - a.created_at);
    if (responded) {
      totalEligibleServices++;
      // Gunakan kolom updated_at resmi (fallback ke audit_logs dengan target asp#id atau title)
      let respondedAt = a.updated_at ? Number(a.updated_at) : 0;
      if (!respondedAt) {
        const upd = db
          .prepare("SELECT created_at FROM audit_logs WHERE action='UPDATE_ASPIRATION' AND (target=? OR target=?) ORDER BY id ASC LIMIT 1")
          .get(`asp#${a.id}`, a.title) as { created_at?: number } | undefined;
        respondedAt = upd?.created_at ?? 0;
      }
      if (!respondedAt || respondedAt - a.created_at <= reportTargetMs) {
        onTimeServices++;
      }
    } else if (elapsed > reportTargetMs) {
      totalEligibleServices++;
    }
  }

  const serviceOnTimePct = totalEligibleServices > 0 ? (onTimeServices / totalEligibleServices) * 100 : 100;

  // 6. Kehadiran Warga: KK hadir / KK diundang di seluruh kegiatan selesai yang mengundang warga (aman >= 60%)
  const finishedEvents = db
    .prepare("SELECT id, participant_group FROM events WHERE status IN ('SELESAI','TERARSIP')")
    .all() as Array<{ id: number; participant_group: string | null }>;
  const invitedEvents = finishedEvents.filter((e) => !/pengurus/i.test(e.participant_group ?? ""));
  let totalAttended = 0;
  let totalInvited = 0;
  for (const ev of invitedEvents) {
    const chk = (db.prepare("SELECT COUNT(DISTINCT family_id) c FROM event_checkins WHERE event_id=?").get(ev.id) as any).c;
    totalAttended += chk;
    totalInvited += totalKK;
  }
  const attendancePct = totalInvited > 0 ? Math.min(100, (totalAttended / totalInvited) * 100) : 0;
  const avgAttendedPerEvent = invitedEvents.length > 0 ? Math.round(totalAttended / invitedEvents.length) : 0;

  const money = (n: number) => "Rp " + Math.round(n).toLocaleString("id-ID");

  const billingTarget = getNumericSetting("kpi_billing_target", 85);
  const arrearsMax = getNumericSetting("kpi_arrears_max", 5);
  const liquidityMonths = getNumericSetting("kpi_liquidity_months", 6);
  const emergencyTarget = getNumericSetting("kpi_emergency_target", 80);
  const serviceTarget = getNumericSetting("kpi_service_target", 90);
  const participationTarget = getNumericSetting("kpi_participation_target", 60);

  return [
    {
      key: "billing",
      label: "Iuran Lunas Bulan Ini",
      value: billing,
      unit: "%",
      display: `${Math.round(billing)}%`,
      status: rag(billing, billingTarget, Math.max(0, billingTarget - 15), true),
      detail: `${paidKK}/${totalKK} KK lunas periode ${period}`,
      targetLabel: `Aman ≥ ${billingTarget}%`,
      to: "/rt/iuran?tab=status&filter=BELUM_LUNAS",
    },
    {
      key: "arrears",
      label: "KK Menunggak",
      value: arrears,
      unit: "%",
      display: `${Math.round(arrears)}%`,
      status: rag(arrears, arrearsMax, arrearsMax + 10, false),
      detail: `${arrearsKK}/${totalKK} KK menunggak ≥ 2 bulan`,
      targetLabel: `Aman ≤ ${arrearsMax}%`,
      to: "/rt/iuran?tab=status&filter=MENUNGGAK&sort=arrears",
    },
    {
      key: "liquidity",
      label: "Kas Cukup Untuk",
      value: liquidity,
      unit: " bulan",
      display: `${liquidity.toFixed(1)} bulan`,
      status: liquidity > liquidityMonths ? "GREEN" : liquidity >= Math.max(1, Math.floor(liquidityMonths / 2)) ? "AMBER" : "RED",
      detail: `Operasional ${money(cash.operational)} ÷ rata-rata pengeluaran ${money(cash.avgMonthlyOut)}/bulan`,
      targetLabel: `Aman > ${liquidityMonths} bulan`,
      to: "/rt/kas?tab=buku",
    },
    {
      key: "emergency",
      label: "Dana Darurat",
      value: emergency,
      unit: "%",
      display: `${Math.round(emergency)}%`,
      status: rag(emergency, emergencyTarget, Math.max(0, emergencyTarget - 30), true),
      detail: `${money(cash.emergency)} dari target ${money(target)}`,
      targetLabel: `Aman ≥ ${emergencyTarget}%`,
      to: "/rt/kas?tab=buku&accountKind=DARURAT",
    },
    {
      key: "sla",
      label: "Layanan Tepat Waktu",
      value: serviceOnTimePct,
      unit: "%",
      display: `${Math.round(serviceOnTimePct)}%`,
      status: rag(serviceOnTimePct, serviceTarget, Math.max(0, serviceTarget - 20), true),
      detail: `${onTimeServices}/${totalEligibleServices} layanan dalam batas (aduan ${reportTargetDays} hari · surat ${letterTargetDays} hari kerja · aspirasi ${reportTargetDays} hari)`,
      targetLabel: `Aman ≥ ${serviceTarget}%`,
      to: "/rt/layanan?tab=reports&sort=late",
    },
    {
      key: "participation",
      label: "Kehadiran Warga",
      value: attendancePct,
      unit: "%",
      display: `${Math.round(attendancePct)}%`,
      status: rag(attendancePct, participationTarget, Math.max(0, participationTarget - 20), true),
      detail: invitedEvents.length > 0
        ? `Rata-rata ${avgAttendedPerEvent}/${totalKK} KK hadir di ${invitedEvents.length} kegiatan selesai`
        : "Belum ada kegiatan selesai",
      targetLabel: `Aman ≥ ${participationTarget}%`,
      to: "/rt/kegiatan?tab=rekap",
    },
  ];
}

/** Tren 12 bulan untuk grafik. */
export function monthlyTrend() {
  const rows = db
    .prepare(
      `SELECT period,
              COUNT(*) total,
              SUM(CASE WHEN status='PAID' THEN 1 ELSE 0 END) paid
       FROM invoices GROUP BY period ORDER BY period ASC`,
    )
    .all() as any[];
  return rows.map((r) => ({
    period: r.period,
    collection: r.total ? Math.round((r.paid / r.total) * 100) : 0,
  }));
}
