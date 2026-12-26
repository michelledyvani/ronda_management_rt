import { db } from "./db.ts";

export type Rag = "GREEN" | "AMBER" | "RED";

export interface Kpi {
  key: string;
  label: string;
  value: number;
  unit: string;
  display: string;
  status: Rag;
  detail: string;
}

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

export function currentPeriod(): string {
  // Periode "berjalan" untuk demo mengacu ke data seed terbaru (Des 2026).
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
  const inAll = sum("SELECT COALESCE(SUM(amount),0) s FROM cash_ledger WHERE type='IN'");
  const outAll = sum("SELECT COALESCE(SUM(amount),0) s FROM cash_ledger WHERE type='OUT'");

  const pos = db
    .prepare(`SELECT pos, COALESCE(SUM(amount),0) AS spent FROM cash_ledger WHERE type='OUT' GROUP BY pos ORDER BY spent DESC`)
    .all() as any[];

  const months = db
    .prepare(`SELECT substr(occurred_on,1,7) AS m, SUM(amount) AS out FROM cash_ledger WHERE type='OUT' GROUP BY m ORDER BY m DESC LIMIT 6`)
    .all() as any[];
  const avgMonthlyOut = months.length ? months.reduce((a, b) => a + b.out, 0) / months.length : 0;

  return { total, operational, emergency, special, inAll, outAll, pos, avgMonthlyOut, accounts };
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

export function computeKpis(): Kpi[] {
  const period = currentPeriod();
  const totalKK = (db.prepare("SELECT COUNT(*) c FROM families WHERE status='ACTIVE'").get() as any).c || 1;

  // 1. Tingkat Penagihan Iuran
  const paidKK = (
    db
      .prepare(
        `SELECT COUNT(DISTINCT family_id) c FROM invoices WHERE period=? AND status='PAID'`,
      )
      .get(period) as any
  ).c;
  const billing = (paidKK / totalKK) * 100;

  // 2. Risiko Tunggakan (KK dengan >=2 invoice belum lunas)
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

  // 3. Ketahanan Likuiditas
  const cash = cashSummary();
  const liquidity = cash.avgMonthlyOut > 0 ? cash.operational / cash.avgMonthlyOut : 0;

  // 4. Kecukupan Dana Darurat
  const target = (db.prepare("SELECT emergency_target t FROM rt_profile WHERE id=1").get() as any)?.t || 1;
  const emergency = (cash.emergency / target) * 100;

  // 5. Rasio SLA (laporan + surat selesai tepat waktu)
  const closed = db
    .prepare(
      `SELECT closed_at, sla_due_at FROM reports WHERE status='SELESAI' AND closed_at IS NOT NULL`,
    )
    .all() as any[];
  const onTime = closed.filter((r) => !r.sla_due_at || r.closed_at <= r.sla_due_at).length;
  const sla = closed.length ? (onTime / closed.length) * 100 : 100;

  // 6. Indeks Partisipasi
  const activeKK = (db.prepare("SELECT COUNT(DISTINCT family_id) c FROM residents WHERE status='ACTIVE'").get() as any).c;
  const checkinKK = (db.prepare("SELECT COUNT(DISTINCT family_id) c FROM event_checkins").get() as any).c;
  const participation = Math.min(100, ((activeKK + checkinKK) / (totalKK * 2)) * 100);

  const money = (n: number) => "Rp " + Math.round(n).toLocaleString("id-ID");

  return [
    {
      key: "billing",
      label: "Tingkat Penagihan Iuran",
      value: billing,
      unit: "%",
      display: `${billing.toFixed(0)}%`,
      status: rag(billing, 90, 75, true),
      detail: `${paidKK}/${totalKK} KK lunas periode ${period}`,
    },
    {
      key: "arrears",
      label: "Risiko Tunggakan Kas",
      value: arrears,
      unit: "%",
      display: `${arrears.toFixed(0)}%`,
      status: rag(arrears, 5, 15, false),
      detail: `${arrearsKK} KK menunggak ≥ 2 bulan`,
    },
    {
      key: "liquidity",
      label: "Ketahanan Likuiditas Kas",
      value: liquidity,
      unit: " bln",
      display: `${liquidity.toFixed(1)} bln`,
      status: rag(liquidity, 3, 1.5, true),
      detail: `Saldo operasional ${money(cash.operational)} ÷ rata pengeluaran ${money(cash.avgMonthlyOut)}/bln`,
    },
    {
      key: "emergency",
      label: "Kecukupan Dana Darurat",
      value: emergency,
      unit: "%",
      display: `${emergency.toFixed(0)}%`,
      status: rag(emergency, 90, 60, true),
      detail: `${money(cash.emergency)} dari target ${money(target)}`,
    },
    {
      key: "sla",
      label: "Rasio Ketepatan SLA",
      value: sla,
      unit: "%",
      display: `${sla.toFixed(0)}%`,
      status: rag(sla, 85, 65, true),
      detail: `${onTime}/${closed.length} layanan selesai tepat waktu`,
    },
    {
      key: "participation",
      label: "Indeks Partisipasi Warga",
      value: participation,
      unit: "%",
      display: `${participation.toFixed(0)}%`,
      status: rag(participation, 75, 50, true),
      detail: `${activeKK} KK aktif · ${checkinKK} hadir ber-QR`,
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
