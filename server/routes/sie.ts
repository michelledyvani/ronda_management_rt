import { Router } from "express";
import { z } from "zod";
import { db } from "../db.ts";
import { authenticate, requireRole, requireActive, requireWarga, type AuthedRequest } from "../middleware.ts";
import { computeKpis, monthlyTrend, cashSummary, currentPeriod } from "../kpi.ts";

export const sieRouter = Router();
sieRouter.use(authenticate);

sieRouter.get("/kpis", requireRole("ketua"), (_req, res) => {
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

/** Pusat aksi: hal-hal yang butuh keputusan Ketua RT, berurut prioritas. */
sieRouter.get("/action-center", requireRole("ketua"), (_req, res) => {
  const pendingResidents = db.prepare("SELECT id, full_name, created_at FROM residents WHERE status='PENDING_ACC' ORDER BY created_at ASC").all() as any[];
  const waitingPayments = (db.prepare("SELECT COUNT(*) c FROM payments WHERE status='WAITING'").get() as any).c;
  const now = Date.now();
  const openReports = db.prepare("SELECT ticket_code,title,urgency,status,sla_due_at,created_at FROM reports WHERE status!='SELESAI'").all() as any[];
  const urgent = openReports.filter((r) => r.urgency === "DARURAT" || (r.sla_due_at && now > r.sla_due_at)).length;
  const aspirasiBaru = (db.prepare("SELECT COUNT(*) c FROM aspirations WHERE status='DITAMPUNG'").get() as any).c;
  const lettersPending = (db.prepare("SELECT COUNT(*) c FROM letters WHERE status='DIAJUKAN'").get() as any).c;
  const minutesPending = (db.prepare("SELECT COUNT(*) c FROM events WHERE status='SELESAI' AND requires_minutes=1 AND id NOT IN (SELECT event_id FROM meeting_minutes WHERE status='FINAL')").get() as any).c;
  res.json({
    totalTasks: pendingResidents.length + waitingPayments + openReports.length + aspirasiBaru + lettersPending + minutesPending,
    openReports: openReports.length,
    urgentReports: urgent,
    cards: [
      { key: "residents", label: "Warga menunggu persetujuan", count: pendingResidents.length, to: "/rt/warga", tone: "waspada" },
      { key: "payments", label: "Bukti bayar menunggu verifikasi", count: waitingPayments, to: "/rt/iuran", tone: "waspada" },
      { key: "reports", label: "Keluhan/laporan perlu ditindak", count: openReports.length, to: "/rt/layanan", tone: "bahaya" },
      { key: "aspirasi", label: "Aspirasi baru perlu ditanggapi", count: aspirasiBaru, to: "/rt/layanan", tone: "emerald" },
      { key: "letters", label: "Permohonan surat menunggu", count: lettersPending, to: "/rt/layanan", tone: "waspada" },
      { key: "minutes", label: "Notulen rapat belum terbit", count: minutesPending, to: "/rt/kegiatan", tone: "bahaya" },
    ].filter((c) => c.count > 0),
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
  const events = db.prepare("SELECT id,title,category,date FROM events ORDER BY date DESC LIMIT 20").all() as any[];
  const out = events.map((e) => {
    const hadir = (db.prepare("SELECT COUNT(*) c FROM event_rsvps WHERE event_id=? AND status='HADIR'").get(e.id) as any).c;
    const checkins = (db.prepare("SELECT COUNT(*) c FROM event_checkins WHERE event_id=?").get(e.id) as any).c;
    const minutes = db.prepare("SELECT status FROM meeting_minutes WHERE event_id=? ORDER BY id DESC LIMIT 1").get(e.id) as any;
    return { ...e, rsvpHadir: hadir, checkins, minutes: minutes?.status ?? "BELUM" };
  });
  res.json({ events: out });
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

/** KPI RAG pribadi untuk beranda warga. */
sieRouter.get("/warga-scorecard", requireWarga, (req: AuthedRequest, res) => {
  const me = db.prepare("SELECT family_id FROM residents WHERE id=?").get(req.user!.uid) as any;
  const invoices = db.prepare("SELECT status FROM invoices WHERE family_id=?").all(me.family_id) as any[];
  const total = invoices.length || 1;
  const paid = invoices.filter((i) => i.status === "PAID").length;
  const ratio = (paid / total) * 100;

  const cash = cashSummary();
  const target = (db.prepare("SELECT emergency_target t FROM rt_profile WHERE id=1").get() as any)?.t || 1;
  const emergencyPct = Math.min(100, (cash.emergency / target) * 100);

  const closed = db.prepare("SELECT closed_at,sla_due_at FROM reports WHERE status='SELESAI'").all() as any[];
  const onTime = closed.filter((r) => !r.sla_due_at || r.closed_at <= r.sla_due_at).length;
  const sla = closed.length ? (onTime / closed.length) * 100 : 100;

  const rag = (v: number, g: number, a: number) => (v >= g ? "GREEN" : v >= a ? "AMBER" : "RED");
  res.json({
    cards: [
      { key: "iuran", label: "Kepatuhan Iuran Pribadi", display: `${paid}/${total} bulan`, status: rag(ratio, 90, 75), sub: "lunas tahun ini" },
      { key: "darurat", label: "Target Dana Darurat RT", display: `${emergencyPct.toFixed(0)}%`, status: rag(emergencyPct, 90, 60), sub: "tercapai bersama" },
      { key: "sla", label: "SLA Layanan Lingkungan", display: `${sla.toFixed(0)}%`, status: rag(sla, 85, 65), sub: "aduan tuntas tepat waktu" },
    ],
  });
});
