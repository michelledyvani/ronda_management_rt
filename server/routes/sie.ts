import { Router } from "express";
import { z } from "zod";
import { db } from "../db.ts";
import { authenticate, requireRole, requireActive, requireWarga, type AuthedRequest } from "../middleware.ts";
import { computeKpis, monthlyTrend, cashSummary, currentPeriod } from "../kpi.ts";
import { getWargaMetrics } from "../wargaMetrics.ts";

export const sieRouter = Router();
sieRouter.use(authenticate);

function getKetuaRt(uid: number): string {
  const r = db.prepare("SELECT rt_code FROM residents WHERE id=?").get(uid) as { rt_code?: string | null } | undefined;
  return r?.rt_code?.trim() || "RT.14-RW.13";
}

function getDefaultRt(): string {
  const p = (db.prepare("SELECT rt, rw FROM rt_profile WHERE id=1").get() as any) ?? { rt: "14", rw: "13" };
  return `RT.${p.rt}-RW.${p.rw}`;
}

sieRouter.get("/kpis", requireRole("ketua"), (req: AuthedRequest, res) => {
  if (getKetuaRt(req.user!.uid) !== getDefaultRt()) {
    return res.status(403).json({ error: "Akses ditolak: Anda tidak memiliki izin melihat ringkasan kinerja RT lain." });
  }
  res.json({ kpis: computeKpis(), cash: cashSummary(), period: currentPeriod() });
});

sieRouter.get("/trend", requireRole("ketua"), (_req, res) => {
  res.json({ trend: monthlyTrend() });
});

/** Distribusi status pembayaran periode berjalan (untuk diagram bulat). */
sieRouter.get("/payment-pie", requireRole("ketua"), (_req, res) => {
  const period = currentPeriod();
  const today = new Date().toISOString().slice(0, 10);
  const rows = db
    .prepare(`SELECT i.status, c.due_date FROM invoices i LEFT JOIN dues_campaigns c ON c.id=i.campaign_id WHERE i.period=?`)
    .all(period) as any[];
  let lunas = 0, menunggu = 0, telat = 0, belum = 0;
  for (const r of rows) {
    if (r.status === "PAID") lunas++;
    else if (r.status === "WAITING") menunggu++;
    else if (r.due_date && r.due_date < today) telat++;
    else belum++;
  }
  res.json({ period, data: [
    { name: "Lunas", value: lunas, color: "#1b7a5a" },
    { name: "Menunggu", value: menunggu, color: "#c47d18" },
    { name: "Belum Bayar", value: belum, color: "#9aa39d" },
    { name: "Telat", value: telat, color: "#b84a39" },
  ] });
});

/** Pusat aksi: tepat 5 kartu prioritas dengan tujuan masing-masing (notulen otomatis saat rapat selesai). */
sieRouter.get("/action-center", requireRole("ketua"), (req: AuthedRequest, res) => {
  const rtCode = getKetuaRt(req.user!.uid);
  const pendingResidents = db
    .prepare("SELECT id, full_name, created_at FROM residents WHERE status IN ('MENUNGGU','PENDING_ACC') AND COALESCE(rt_code,'RT.14-RW.13')=? ORDER BY created_at ASC")
    .all(rtCode) as any[];
  const waitingPayments = (db.prepare("SELECT COUNT(*) c FROM payments p LEFT JOIN families f ON f.id=p.family_id WHERE p.status='WAITING' AND COALESCE(f.rt_code,'RT.14-RW.13')=?").get(rtCode) as any).c;
  const now = Date.now();
  const openReports = db
    .prepare("SELECT ticket_code,title,urgency,status,sla_due_at,created_at FROM reports WHERE status!='SELESAI' AND COALESCE(rt_code,'RT.14-RW.13')=?")
    .all(rtCode) as any[];
  const urgent = openReports.filter((r) => r.urgency === "DARURAT" || (r.sla_due_at && now > r.sla_due_at)).length;
  const aspirasiBaru = (db.prepare("SELECT COUNT(*) c FROM aspirations WHERE status='DITAMPUNG' AND COALESCE(rt_code,'RT.14-RW.13')=?").get(rtCode) as any).c;
  const lettersPending = (db.prepare("SELECT COUNT(*) c FROM letters WHERE status IN ('DIAJUKAN','DIPERIKSA') AND COALESCE(rt_code,'RT.14-RW.13')=?").get(rtCode) as any).c;

  const cards = [
    { key: "residents", label: "Warga menunggu disetujui", count: pendingResidents.length, to: "/rt/warga", tone: pendingResidents.length > 0 ? "waspada" : "aman" },
    { key: "payments", label: "Bukti bayar perlu verifikasi", count: waitingPayments, to: "/rt/iuran?tab=verif", tone: waitingPayments > 0 ? "waspada" : "aman" },
    { key: "reports", label: "Laporan perlu ditindak", count: openReports.length, to: "/rt/layanan?tab=reports", tone: openReports.length > 0 ? "bahaya" : "aman" },
    { key: "aspirasi", label: "Aspirasi baru perlu ditanggapi", count: aspirasiBaru, to: "/rt/layanan?tab=aspirasi", tone: aspirasiBaru > 0 ? "emerald" : "aman" },
    { key: "letters", label: "Permohonan surat menunggu", count: lettersPending, to: "/rt/layanan?tab=surat", tone: lettersPending > 0 ? "waspada" : "aman" },
  ];

  res.json({
    totalTasks: pendingResidents.length + waitingPayments + openReports.length + aspirasiBaru + lettersPending,
    openReports: openReports.length,
    urgentReports: urgent,
    cards,
  });
});

/** Drill-down finansial: 4 pos + daftar gang penunggak (tanpa nama warga). */
sieRouter.get("/drilldown/finance", requireRole("ketua"), (_req, res) => {
  const cash = cashSummary();
  const arrearsByGang = db
    .prepare(
      `SELECT f.gang, COUNT(DISTINCT i.family_id) kk
       FROM invoices i JOIN families f ON f.id=i.family_id
       WHERE i.status IN ('UNPAID','LATE') GROUP BY f.gang ORDER BY f.gang`,
    )
    .all() as any[];
  res.json({ pos: cash.pos, total: cash.total, operational: cash.operational, emergency: cash.emergency, arrearsByGang });
});

sieRouter.get("/drilldown/participation", requireRole("ketua"), (_req, res) => {
  const totalKK = (db.prepare("SELECT COUNT(*) c FROM families WHERE status='ACTIVE'").get() as any).c || 1;
  const events = db.prepare("SELECT id,title,category,date,status,location,participant_group FROM events ORDER BY date DESC LIMIT 30").all() as any[];
  const out = events.map((e) => {
    const rsvp = (statuses: string[]) => {
      const ph = statuses.map(() => "?").join(",");
      return (db.prepare(`SELECT COUNT(*) c FROM event_rsvps WHERE event_id=? AND status IN (${ph})`).get(e.id, ...statuses) as any).c;
    };
    const hadir = rsvp(["HADIR"]);
    const telat = rsvp(["TELAT"]);
    const belum = rsvp(["BELUM_PASTIKAN", "MUNGKIN"]);
    const tidak = rsvp(["TIDAK"]);
    const checkins = (db.prepare("SELECT COUNT(DISTINCT family_id) c FROM event_checkins WHERE event_id=?").get(e.id) as any).c;
    const minutes = db.prepare("SELECT status FROM meeting_minutes WHERE event_id=? ORDER BY id DESC LIMIT 1").get(e.id) as any;
    const invitedKK = totalKK;
    const pct = invitedKK > 0 ? Math.min(100, Math.round((checkins / invitedKK) * 100)) : 0;
    return { ...e, rsvpHadir: hadir, rsvpTelat: telat, rsvpBelum: belum, rsvpTidak: tidak, checkins, invitedKK, pct, minutes: minutes?.status ?? "BELUM" };
  });
  res.json({ events: out, totalKK });
});

sieRouter.get("/drilldown/sla", requireRole("ketua"), (_req, res) => {
  const byCat = db
    .prepare(
      `SELECT category,
              COUNT(*) total,
              SUM(CASE WHEN status='SELESAI' THEN 1 ELSE 0 END) done,
              SUM(CASE WHEN status='SELESAI' AND closed_at<=sla_due_at THEN 1 ELSE 0 END) ontime
       FROM reports GROUP BY category`,
    )
    .all();
  const critical = db
    .prepare("SELECT ticket_code,title,category,urgency,pj,sla_due_at,status FROM reports WHERE status!='SELESAI' ORDER BY sla_due_at ASC LIMIT 10")
    .all();
  res.json({ byCategory: byCat, critical });
});

/** Simulator What-If Keuangan (agregat-only). */
sieRouter.post("/whatif", requireRole("ketua"), (req, res) => {
  const schema = z.object({
    source: z.enum(["RUTIN", "DARURAT"]),
    budget: z.number().int().min(0),
    collectionRate: z.number().min(0.6).max(1.0),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Parameter simulasi tidak valid" });
  const { source, budget, collectionRate } = parsed.data;
  const cash = cashSummary();
  const totalKK = (db.prepare("SELECT COUNT(*) c FROM families WHERE status='ACTIVE'").get() as any).c || 1;
  const perKK = (db.prepare("SELECT per_kk_amount a FROM dues_campaigns WHERE type='RUTIN' ORDER BY created_at DESC LIMIT 1").get() as any)?.a ?? 50000;

  const expectedMonthlyIncome = Math.round(perKK * totalKK * collectionRate);
  const startBalance = source === "RUTIN" ? cash.operational : cash.emergency;
  const endBalance = startBalance - budget + expectedMonthlyIncome;
  const liquidityAfter = cash.avgMonthlyOut > 0 ? (endBalance / cash.avgMonthlyOut) : 0;

  let ragAfter: "GREEN" | "AMBER" | "RED" = "GREEN";
  if (liquidityAfter < 1.5) ragAfter = "RED";
  else if (liquidityAfter < 3) ragAfter = "AMBER";

  const safe = endBalance >= cash.avgMonthlyOut * 1.5;
  res.json({
    startBalance,
    budget,
    expectedMonthlyIncome,
    endBalance,
    liquidityAfter: Number(liquidityAfter.toFixed(1)),
    ragAfter,
    recommendation: safe
      ? "Aman. Setelah belanja ini, kas RT masih cukup untuk kebutuhan rutin beberapa bulan ke depan."
      : "Hati-hati. Belanja sebesar ini membuat kas menipis — sebaiknya kurangi nominal, cari sumbangan, atau tunda sebagian.",
  });
});

/** Ringkasan capaian pribadi untuk beranda warga (sumber data tunggal bersama rincian). */
sieRouter.get("/warga-scorecard", requireWarga, (req: AuthedRequest, res) => {
  const { activeYear, iuran, kehadiran, aduan } = getWargaMetrics(req.user!.uid);
  const rag = (v: number | null, g: number, a: number) =>
    v === null ? "NEUTRAL" : v >= g ? "GREEN" : v >= a ? "AMBER" : "RED";

  res.json({
    activeYear,
    cards: [
      {
        key: "iuran",
        label: "Iuran Tepat Waktu",
        display: iuran.percentage === null ? "Belum ada data" : `${iuran.percentage}%`,
        status: rag(iuran.percentage, 90, 75),
        sub:
          iuran.percentage === null
            ? "Belum ada bulan wajib bayar"
            : `${iuran.onTimeCount}/${iuran.totalEligible} bulan tepat waktu (≤ tgl 10)`,
        to: `/app/kas?tab=iuran&year=${activeYear}`,
        numerator: iuran.onTimeCount,
        denominator: iuran.totalEligible,
        percentage: iuran.percentage,
      },
      {
        key: "kehadiran",
        label: "Kehadiran Kegiatan",
        display: kehadiran.percentage === null ? "Belum ada data" : `${kehadiran.percentage}%`,
        status: rag(kehadiran.percentage, 60, 40),
        sub:
          kehadiran.percentage === null
            ? "Belum ada kegiatan selesai"
            : `${kehadiran.attendedCount} dari ${kehadiran.totalFinished} kegiatan selesai (target 60%)`,
        to: "/app/kegiatan?tab=kehadiran",
        numerator: kehadiran.attendedCount,
        denominator: kehadiran.totalFinished,
        percentage: kehadiran.percentage,
      },
      {
        key: "aduan",
        label: "Aduan Selesai Tepat Waktu",
        display: aduan.percentage === null ? "Belum ada data" : `${aduan.percentage}%`,
        status: rag(aduan.percentage, 90, 70),
        sub:
          aduan.percentage === null
            ? "Kinerja pengurus atas aduan Anda"
            : `Kinerja pengurus atas aduan Anda · ${aduan.onTimeCount}/${aduan.totalEligible} (≤ 7 hari)`,
        to: "/app/layanan?tab=lacak",
        numerator: aduan.onTimeCount,
        denominator: aduan.totalEligible,
        percentage: aduan.percentage,
      },
    ],
  });
});
