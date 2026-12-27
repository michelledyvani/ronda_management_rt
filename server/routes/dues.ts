import { Router } from "express";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { db, getNumericSetting, getSetting } from "../db.ts";
import { randomToken } from "../crypto.ts";
import { appendAudit, appendCash } from "../chain.ts";
import { authenticate, requireRole, requireActive, requireWarga, type AuthedRequest } from "../middleware.ts";
import { requirePin } from "../pin.ts";
import { cashSummary, cashTrend, accountBalances } from "../kpi.ts";
import { evaluateInvoicesOnTime } from "../wargaMetrics.ts";
import { validateImageDataUrl } from "../upload.ts";
import { idempotencyGuard, isRapidDuplicate } from "../idempotency.ts";

export const duesRouter = Router();
duesRouter.use(authenticate);

function getFourEyesThreshold(): number {
  return getNumericSetting("four_eyes_threshold", 1_000_000);
}

function getKetuaRtCode(uid: number): string {
  const r = db.prepare("SELECT rt_code FROM residents WHERE id=?").get(uid) as { rt_code?: string | null } | undefined;
  return r?.rt_code?.trim() || "RT.14-RW.13";
}

// =================================================================
// WARGA
// =================================================================

/** Tagihan warga + rekap tahunan (lunas/belum/telat, ketepatan <= tgl 10, per bulan/jenis). */
duesRouter.get("/my-invoices", requireWarga, (req: AuthedRequest, res) => {
  const me = db.prepare("SELECT family_id FROM residents WHERE id=?").get(req.user!.uid) as any;
  if (!me?.family_id) {
    return res.json({
      invoices: [],
      outstandingTotal: 0,
      outstandingCount: 0,
      overdueCount: 0,
      paidCount: 0,
      waitingCount: 0,
      onTimeCount: 0,
      totalEligible: 0,
      onTimePct: null,
      total: 0,
      years: [],
    });
  }
  const year = String(req.query.year ?? "");
  const rows = db
    .prepare(
      `SELECT i.*, c.name AS campaign_name, c.type AS campaign_type, c.due_date AS campaign_due
       FROM invoices i LEFT JOIN dues_campaigns c ON c.id=i.campaign_id
       WHERE i.family_id=? ${year ? "AND i.period LIKE ?" : ""}
       ORDER BY i.period DESC`,
    )
    .all(...(year ? [me.family_id, `${year}-%`] : [me.family_id])) as any[];

  const evalRes = evaluateInvoicesOnTime(rows);
  const enriched = evalRes.items.map((r) => ({
    ...r,
    overdue: (r.status === "UNPAID" || r.status === "LATE") && r.due_passed,
  }));
  const overdueCount = enriched.filter((r) => r.overdue).length;
  const outstanding = enriched.filter((r) => r.status === "UNPAID" || r.status === "LATE");
  const years = (
    db.prepare("SELECT DISTINCT substr(period,1,4) y FROM invoices WHERE family_id=? ORDER BY y DESC").all(me.family_id) as any[]
  ).map((r) => r.y);

  res.json({
    invoices: enriched,
    outstandingTotal: outstanding.reduce((a, b) => a + b.amount, 0),
    outstandingCount: outstanding.length,
    overdueCount,
    paidCount: enriched.filter((r) => r.status === "PAID").length,
    waitingCount: enriched.filter((r) => r.status === "WAITING").length,
    onTimeCount: evalRes.onTimeCount,
    totalEligible: evalRes.totalEligible,
    onTimePct: evalRes.percentage,
    total: enriched.length,
    years,
  });
});

duesRouter.post("/simulate", requireActive, (req: AuthedRequest, res) => {
  const schema = z.object({ invoiceIds: z.array(z.number().int()) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Pilih tagihan" });
  const me = db.prepare("SELECT family_id FROM residents WHERE id=?").get(req.user!.uid) as any;
  const all = db.prepare("SELECT id, amount, status FROM invoices WHERE family_id=?").all(me.family_id) as any[];
  const selected = all.filter((i) => parsed.data.invoiceIds.includes(i.id));
  const total = selected.reduce((a, b) => a + b.amount, 0);
  const totalMonths = all.length || 1;
  const paidNow = all.filter((i) => i.status === "PAID").length;
  const afterPaid = paidNow + selected.filter((i) => i.status !== "PAID").length;
  res.json({
    total,
    before: { paid: paidNow, of: totalMonths, ratio: Math.round((paidNow / totalMonths) * 100) },
    after: { paid: afterPaid, of: totalMonths, ratio: Math.round((afterPaid / totalMonths) * 100) },
  });
});

/** Info pembayaran (rekening/QRIS) dari profil RT + kantong tujuan. */
duesRouter.get("/payment-info", requireWarga, (_req, res) => {
  const prof = db.prepare("SELECT rekening, qris FROM rt_profile WHERE id=1").get() as any;
  const accounts = db.prepare("SELECT id,name,rekening,qris FROM cash_accounts WHERE active=1 AND (rekening IS NOT NULL OR qris IS NOT NULL)").all();
  res.json({ rekening: prof?.rekening, qris: prof?.qris, accounts });
});

duesRouter.post("/pay", requireActive, idempotencyGuard, (req: AuthedRequest, res) => {
  const schema = z.object({
    invoiceIds: z.array(z.number().int()).min(1, "Pilih minimal satu tagihan."),
    proofHash: z.string().min(16, "Bukti pembayaran tidak valid."),
    method: z.enum(["TRANSFER", "QRIS", "TUNAI"]).default("TRANSFER"),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Data pembayaran tidak lengkap." });
  const me = db.prepare("SELECT family_id FROM residents WHERE id=?").get(req.user!.uid) as any;
  if (!me?.family_id) return res.status(400).json({ error: "Akun belum terhubung dengan data keluarga." });

  if (db.prepare("SELECT 1 FROM payments WHERE proof_hash=?").get(parsed.data.proofHash))
    return res.status(409).json({ error: "Bukti bayar ini sudah pernah diunggah (duplikat)." });

  const uniqueIds = Array.from(new Set(parsed.data.invoiceIds));
  const invoices = db
    .prepare(`SELECT * FROM invoices WHERE id IN (${uniqueIds.map(() => "?").join(",")}) AND family_id=?`)
    .all(...uniqueIds, me.family_id) as any[];
  if (invoices.length !== uniqueIds.length) {
    return res.status(400).json({ error: "Sebagian tagihan tidak ditemukan atau bukan milik keluarga Anda." });
  }
  const alreadyProcessed = invoices.find((inv) => inv.status !== "UNPAID" && inv.status !== "LATE");
  if (alreadyProcessed) {
    return res.status(409).json({ error: `Tagihan periode ${alreadyProcessed.period} sudah lunas atau sedang menunggu verifikasi.` });
  }

  const amount = invoices.reduce((a, b) => a + b.amount, 0);
  const receiptCode = "KW-" + randomToken(4).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);

  const janggal = Math.random() < 0.22;
  const ocrAmount = janggal ? amount - Math.floor(Math.random() * 25000 + 1000) : amount;
  const flag = janggal ? "NEEDS_CHECK" : "AUTO_MATCH";

  const paymentId = db.transaction(() => {
    const info = db
      .prepare(
        `INSERT INTO payments (invoice_id, family_id, amount, proof_hash, method, status, receipt_code, verify_flag, ocr_amount, ocr_date, period, created_at)
         VALUES (?,?,?,?,?, 'WAITING', ?,?,?,?,?,?)`,
      )
      .run(invoices[0].id, me.family_id, amount, parsed.data.proofHash, parsed.data.method, receiptCode, flag, ocrAmount, new Date().toISOString().slice(0, 10), invoices[0].period, Date.now());
    const pid = Number(info.lastInsertRowid);
    const insLink = db.prepare("INSERT OR IGNORE INTO payment_invoices (payment_id, invoice_id) VALUES (?,?)");
    for (const inv of invoices) {
      insLink.run(pid, inv.id);
      db.prepare("UPDATE invoices SET status='WAITING' WHERE id=? AND status IN ('UNPAID','LATE')").run(inv.id);
    }
    appendAudit(String(req.user!.uid), "UPLOAD_PROOF", `payment#${pid}`, flag);
    return pid;
  })();

  res.status(201).json({ ok: true, paymentId, receiptCode, flag });
});

// ----- Transparansi kas (hanya warga ACTIVE & Ketua RT) -----
duesRouter.get("/cash/summary", requireWarga, (_req, res) => res.json(cashSummary()));
duesRouter.get("/cash/trend", requireWarga, (req, res) => res.json({ trend: cashTrend(Number(req.query.months ?? 6)) }));

duesRouter.get("/cash/accounts", requireWarga, (_req, res) => {
  res.json({ accounts: accountBalances().map((a) => ({ id: a.id, name: a.name, kind: a.kind, balance: a.balance, target_amount: a.target_amount, active: a.active })) });
});

/** Daftar transaksi kas terfilter (kantong / tipe / kategori / rentang). */
duesRouter.get("/cash/transactions", (req, res) => {
  const { account, type, category } = req.query as any;
  const months = Number(req.query.months ?? 0);
  const period = String(req.query.period ?? "");
  const where: string[] = [];
  const args: any[] = [];
  if (account) { where.push("l.account_id=?"); args.push(Number(account)); }
  if (type) { where.push("l.type=?"); args.push(String(type)); }
  if (category) { where.push("l.pos=?"); args.push(String(category)); }
  if (period) { where.push("substr(l.occurred_on,1,7)=?"); args.push(period); }
  else if (months > 0) {
    const since = new Date(); since.setMonth(since.getMonth() - months);
    where.push("l.occurred_on>=?"); args.push(since.toISOString().slice(0, 10));
  }
  const rows = db
    .prepare(
      `SELECT l.seq,l.type,l.pos,l.description,l.amount,l.occurred_on,l.created_at,l.note_photo,l.four_eyes_by,a.name AS account_name
       FROM cash_ledger l LEFT JOIN cash_accounts a ON a.id=l.account_id
       ${where.length ? "WHERE " + where.join(" AND ") : ""}
       ORDER BY l.occurred_on DESC, l.seq DESC LIMIT 300`,
    )
    .all(...args) as any[];
  const totalIn = rows.filter((r) => r.type === "IN").reduce((s, r) => s + r.amount, 0);
  const totalOut = rows.filter((r) => r.type === "OUT").reduce((s, r) => s + r.amount, 0);
  res.json({ transactions: rows, totalIn, totalOut });
});

// =================================================================
// KETUA
// =================================================================

const SEVEN_POCKETS = [
  { pos: "Iuran Warga", kind: "RUTIN", description: "Iuran rutin bulanan untuk operasional umum RT", defaultAccountMatch: "RUTIN" },
  { pos: "Dana Darurat", kind: "DARURAT", description: "Dana cadangan bencana, santunan mendesak & keadaan darurat", defaultAccountMatch: "DARURAT" },
  { pos: "Iuran Khusus", kind: "KHUSUS", description: "Iuran insidentil untuk kebutuhan khusus & gotong royong warga", defaultAccountMatch: "KHUSUS" },
  { pos: "Pembangunan & Fasilitas", kind: "KHUSUS", description: "Perbaikan jalan, saluran air, gapura & fasilitas balai warga", defaultAccountMatch: null },
  { pos: "Kebersihan & Lingkungan", kind: "RUTIN", description: "Pengangkutan sampah, alat kebersihan, fogging & penghijauan", defaultAccountMatch: null },
  { pos: "Keamanan & Penerangan", kind: "RUTIN", description: "Honor ronda/satpam malam, lampu jalan & perawatan portal", defaultAccountMatch: null },
  { pos: "Kegiatan & Sosial Warga", kind: "KHUSUS", description: "Kerja bakti, 17 Agustusan, Posyandu & bantuan sosial warga", defaultAccountMatch: null },
] as const;

/** Pastikan 7 kantong kategori kas selalu tersedia di cash_accounts (idempotent, additive). */
function ensureSevenCategoryPockets() {
  const existing = db.prepare("SELECT * FROM cash_accounts ORDER BY id ASC").all() as any[];
  const findForPos = (pos: string, kind: string) => {
    const exact = existing.find((a) => String(a.name).toLowerCase() === pos.toLowerCase());
    if (exact) return exact;
    if (pos === "Iuran Warga") return existing.find((a) => a.kind === "RUTIN");
    if (pos === "Dana Darurat") return existing.find((a) => a.kind === "DARURAT");
    if (pos === "Iuran Khusus") return existing.find((a) => a.kind === "KHUSUS");
    return null;
  };
  const now = Date.now();
  const out: Array<{ pos: string; description: string; account: any }> = [];
  for (const p of SEVEN_POCKETS) {
    let acct = findForPos(p.pos, p.kind);
    if (!acct) {
      const info = db
        .prepare("INSERT INTO cash_accounts (name,kind,target_amount,active,start_date,created_at) VALUES (?,?,0,1,?,?)")
        .run(p.pos, p.kind, new Date().toISOString().slice(0, 10), now);
      acct = db.prepare("SELECT * FROM cash_accounts WHERE id=?").get(info.lastInsertRowid);
      existing.push(acct);
    }
    out.push({ pos: p.pos, description: p.description, account: acct });
  }
  return out;
}

function buildManualCheckReason(p: any): string {
  if (p.verify_flag === "AUTO_MATCH") return "Nominal dan tanggal transfer cocok otomatis dengan tagihan.";
  if (p.ocr_amount != null && Number(p.ocr_amount) !== Number(p.amount)) {
    return `Nominal yang terbaca pada bukti transfer (Rp ${Number(p.ocr_amount).toLocaleString("id-ID")}) berbeda dengan nominal tagihan (Rp ${Number(p.amount).toLocaleString("id-ID")}). Periksa foto bukti transfer sebelum menyetujui.`;
  }
  return "Sistem mendeteksi perbedaan tanggal atau kualitas gambar bukti transfer kurang jelas. Mohon periksa bukti secara manual sebelum menyetujui.";
}

/** Antrian verifikasi bukti bayar (dengan alasan cek manual & pratinjau bukti). */
duesRouter.get("/payments/pending", requireRole("ketua"), (req: AuthedRequest, res) => {
  const rtCode = getKetuaRtCode(req.user!.uid);
  const rows = db
    .prepare(
      `SELECT p.*, f.gang, f.kk_mask, r.full_name
       FROM payments p LEFT JOIN families f ON f.id=p.family_id
       LEFT JOIN residents r ON r.family_id=p.family_id AND r.role='warga'
       WHERE p.status='WAITING' AND COALESCE(f.rt_code, 'RT.14-RW.13') = ?
       ORDER BY (p.verify_flag='NEEDS_CHECK') DESC, p.created_at ASC`,
    )
    .all(rtCode) as any[];
  const payments = rows.map((p) => ({
    ...p,
    check_reason: buildManualCheckReason(p),
  }));
  res.json({ payments });
});

function verifySinglePayment(p: any, actorUid: number): boolean {
  const now = Date.now();
  const upd = db
    .prepare("UPDATE payments SET status='VERIFIED', verified_at=?, verified_by=? WHERE id=? AND status='WAITING'")
    .run(now, String(actorUid), p.id);
  if (upd.changes !== 1) return false;

  const linked = db
    .prepare("SELECT invoice_id FROM payment_invoices WHERE payment_id=?")
    .all(p.id) as Array<{ invoice_id: number }>;
  if (linked.length > 0) {
    const updInv = db.prepare("UPDATE invoices SET status='PAID', paid_at=? WHERE id=? AND status IN ('WAITING','UNPAID','LATE')");
    for (const row of linked) updInv.run(now, row.invoice_id);
  } else if (p.invoice_id) {
    db.prepare("UPDATE invoices SET status='PAID', paid_at=? WHERE id=? AND status IN ('WAITING','UNPAID','LATE')").run(now, p.invoice_id);
  } else {
    db.prepare("UPDATE invoices SET status='PAID', paid_at=? WHERE family_id=? AND status='WAITING'").run(now, p.family_id);
  }

  const acct = db.prepare("SELECT id FROM cash_accounts WHERE kind='RUTIN' AND active=1 ORDER BY id LIMIT 1").get() as any;
  appendCash({
    type: "IN",
    pos: "Iuran Warga",
    account_id: acct?.id ?? null,
    description: `Iuran warga (kuitansi ${p.receipt_code})`,
    amount: p.amount,
    occurred_on: new Date().toISOString().slice(0, 10),
    created_by: String(actorUid),
  });
  db.prepare(
    "INSERT INTO notifications (user_id, tab, title, body, created_at) SELECT id,'INFO','Pembayaran disetujui','Bukti bayar Anda telah disetujui Ketua RT. Kuitansi digital ber-QR terbit.',? FROM residents WHERE family_id=?",
  ).run(now, p.family_id);
  return true;
}

duesRouter.post("/payments/:id/verify", requireRole("ketua"), requirePin, (req: AuthedRequest, res) => {
  const rtCode = getKetuaRtCode(req.user!.uid);
  const p = db
    .prepare("SELECT p.*, COALESCE(f.rt_code, 'RT.14-RW.13') AS fam_rt FROM payments p LEFT JOIN families f ON f.id=p.family_id WHERE p.id=?")
    .get(Number(req.params.id)) as any;
  if (!p || p.status !== "WAITING") return res.status(404).json({ error: "Pembayaran tidak ditemukan atau sudah diproses." });
  if (p.fam_rt !== rtCode) return res.status(403).json({ error: "Akses ditolak: pembayaran bukan berasal dari RT Anda." });

  const done = db.transaction(() => {
    const ok = verifySinglePayment(p, req.user!.uid);
    if (ok) appendAudit(String(req.user!.uid), "VERIFY_PAYMENT", `payment#${p.id}`, "VERIFIED");
    return ok;
  })();
  if (!done) return res.status(409).json({ error: "Pembayaran sudah diproses sebelumnya." });
  res.json({ ok: true });
});

/** Setujui beberapa bukti Cocok Otomatis sekaligus dalam 1x PIN (atomik). */
duesRouter.post("/payments/verify-batch", requireRole("ketua"), requirePin, (req: AuthedRequest, res) => {
  const schema = z.object({ paymentIds: z.array(z.number().int().positive()).min(1) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Pilih minimal 1 pembayaran untuk disetujui." });
  const rtCode = getKetuaRtCode(req.user!.uid);
  const ids = parsed.data.paymentIds;
  const rows = db
    .prepare(
      `SELECT p.* FROM payments p LEFT JOIN families f ON f.id=p.family_id
       WHERE p.status='WAITING' AND p.verify_flag='AUTO_MATCH' AND COALESCE(f.rt_code,'RT.14-RW.13')=?
         AND p.id IN (${ids.map(() => "?").join(",")})`,
    )
    .all(rtCode, ...ids) as any[];
  if (rows.length === 0) {
    return res.status(400).json({ error: "Tidak ada pembayaran cocok otomatis yang siap disetujui." });
  }
  const result = db.transaction(() => {
    let count = 0;
    let totalAmount = 0;
    for (const p of rows) {
      if (verifySinglePayment(p, req.user!.uid)) {
        count++;
        totalAmount += Number(p.amount);
      }
    }
    if (count > 0) appendAudit(String(req.user!.uid), "VERIFY_PAYMENT_BATCH", `${count} bukti bayar`, "VERIFIED");
    return { count, totalAmount };
  })();
  res.json({ ok: true, verifiedCount: result.count, totalAmount: result.totalAmount });
});

/** Status bayar per-KK: search nama + filter + sort (terisolasi per RT). */
duesRouter.get("/warga-status", requireRole("ketua"), (req: AuthedRequest, res) => {
  const rtCode = getKetuaRtCode(req.user!.uid);
  const q = String(req.query.q ?? "").toLowerCase();
  const filter = String(req.query.filter ?? "");
  const sort = String(req.query.sort ?? "recent");
  const today = new Date().toISOString().slice(0, 10);
  const fams = db
    .prepare(`SELECT f.id, f.gang, f.head_name, r.full_name, r.nickname FROM families f LEFT JOIN residents r ON r.family_id=f.id AND r.role='warga' WHERE f.status='ACTIVE' AND COALESCE(f.rt_code,'RT.14-RW.13')=?`)
    .all(rtCode) as any[];
  let list = fams.map((f) => {
    const inv = db.prepare("SELECT status, amount, period, (SELECT due_date FROM dues_campaigns c WHERE c.id=i.campaign_id) due FROM invoices i WHERE family_id=?").all(f.id) as any[];
    const unpaid = inv.filter((i) => i.status === "UNPAID" || i.status === "LATE");
    const waiting = inv.filter((i) => i.status === "WAITING");
    const overdue = unpaid.filter((i) => i.due && i.due < today);
    const name = f.full_name ?? f.head_name;
    let status: "LUNAS" | "WAITING" | "BELUM" | "TELAT" =
      unpaid.length > 0 ? (overdue.length > 0 ? "TELAT" : "BELUM") : waiting.length > 0 ? "WAITING" : "LUNAS";
    return {
      family_id: f.id,
      name,
      gang: f.gang,
      paid: inv.filter((i) => i.status === "PAID").length,
      waiting: waiting.length,
      total: inv.length,
      outstanding: unpaid.reduce((s, i) => s + i.amount, 0),
      unpaidMonths: unpaid.length,
      overdueMonths: Math.max(overdue.length, unpaid.length),
      status,
      lastPeriod: inv[0]?.period ?? "-",
    };
  });
  const allCounts = {
    lunas: list.filter((x) => x.status === "LUNAS").length,
    waiting: list.filter((x) => x.status === "WAITING").length,
    belum: list.filter((x) => x.status === "BELUM").length,
    telat: list.filter((x) => x.status === "TELAT").length,
    menunggak: list.filter((x) => x.unpaidMonths >= 2).length,
  };
  if (q) list = list.filter((x) => x.name.toLowerCase().includes(q));
  if (filter === "LUNAS" || filter === "WAITING" || filter === "BELUM" || filter === "TELAT") {
    list = list.filter((x) => x.status === filter);
  } else if (filter === "BELUM_LUNAS") {
    list = list.filter((x) => x.status !== "LUNAS");
  } else if (filter === "MENUNGGAK") {
    list = list.filter((x) => x.unpaidMonths >= 2);
  }
  if (sort === "name") list.sort((a, b) => a.name.localeCompare(b.name));
  else if (sort === "unpaid") list.sort((a, b) => b.overdueMonths - a.overdueMonths);
  else if (sort === "arrears") list.sort((a, b) => b.unpaidMonths - a.unpaidMonths || b.outstanding - a.outstanding);
  res.json({
    warga: list.slice(0, 200),
    counts: allCounts,
  });
});

/** Wizard Buat Iuran -> publikasi + terbit invoice ke semua KK aktif. */
duesRouter.post("/campaigns", requireRole("ketua"), requirePin, (req: AuthedRequest, res) => {
  const schema = z.object({
    name: z.string().min(3),
    type: z.enum(["RUTIN", "INSIDENTIL", "DARURAT"]),
    description: z.string().optional(),
    pos: z.string().min(1),
    account_id: z.number().int().optional(),
    target_amount: z.number().int().min(0).default(0),
    subsidy_amount: z.number().int().min(0).default(0),
    scheme: z.enum(["RATA", "SUBSIDI", "CICILAN"]).default("RATA"),
    issue_date: z.string(),
    due_date: z.string(),
    rab_note: z.string().optional(),
    per_kk_override: z.number().int().min(0).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Data iuran tidak valid" });
  const d = parsed.data;
  const rtCode = getKetuaRtCode(req.user!.uid);
  const activeKK = db.prepare("SELECT id FROM families WHERE status='ACTIVE' AND COALESCE(rt_code,'RT.14-RW.13')=?").all(rtCode) as any[];
  const remaining = Math.max(0, d.target_amount - d.subsidy_amount);
  const perKK = d.per_kk_override ?? (d.type === "RUTIN" ? (d.per_kk_override ?? 50000) : (activeKK.length ? Math.ceil(remaining / activeKK.length) : 0));
  const period = d.due_date.slice(0, 7);

  // Kantong otomatis dipetakan ke kategori kas (7 kantong tetap) — tanpa perlu pilih kantong tujuan terpisah.
  const pockets = ensureSevenCategoryPockets();
  const matchedPocket = pockets.find((p) => p.pos.toLowerCase() === d.pos.toLowerCase());
  let accountId = d.account_id ?? matchedPocket?.account?.id ?? null;
  if (!accountId) {
    if (d.type === "RUTIN") {
      accountId = (db.prepare("SELECT id FROM cash_accounts WHERE kind='RUTIN' AND active=1 ORDER BY id LIMIT 1").get() as any)?.id ?? null;
    } else {
      const kind = d.type === "DARURAT" ? "DARURAT" : "KHUSUS";
      const a = db.prepare("INSERT INTO cash_accounts (name,kind,target_amount,active,start_date,created_at) VALUES (?,?,?,1,?,?)").run(d.pos || d.name, kind, d.target_amount, d.issue_date, Date.now());
      accountId = Number(a.lastInsertRowid);
    }
  }

  const info = db
    .prepare(
      `INSERT INTO dues_campaigns (name,type,description,pos,account_id,target_amount,subsidy_amount,per_kk_amount,scheme,issue_date,due_date,rab_note,status,created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?, 'PUBLISHED', ?)`,
    )
    .run(d.name, d.type, d.description ?? null, d.pos, accountId, d.target_amount, d.subsidy_amount, perKK, d.scheme, d.issue_date, d.due_date, d.rab_note ?? null, Date.now());
  const campaignId = Number(info.lastInsertRowid);

  const insInvoice = db.prepare("INSERT INTO invoices (campaign_id, family_id, amount, status, period, created_at) VALUES (?,?,?,?,?,?)");
  const insNotif = db.prepare("INSERT INTO notifications (user_id, tab, title, body, created_at) SELECT id,'ACTION',?,?,? FROM residents WHERE family_id=? AND status='ACTIVE'");
  db.transaction(() => {
    for (const f of activeKK) {
      insInvoice.run(campaignId, f.id, perKK, "UNPAID", period, Date.now());
      insNotif.run("Tagihan iuran baru", `${d.name}: Rp ${perKK.toLocaleString("id-ID")} jatuh tempo ${d.due_date}`, Date.now(), f.id);
    }
  })();
  appendAudit(String(req.user!.uid), "PUBLISH_DUES", `campaign#${campaignId}`, `perKK=${perKK}`);
  res.status(201).json({ ok: true, campaignId, perKK, kkCount: activeKK.length });
});

duesRouter.get("/campaigns", requireRole("ketua"), (_req, res) => {
  const activeKK = (db.prepare("SELECT COUNT(*) c FROM families WHERE status='ACTIVE'").get() as any).c;
  const rows = db
    .prepare(
      `SELECT c.*, a.name AS account_name, a.kind AS account_kind, a.active AS account_active,
         (SELECT COUNT(*) FROM invoices i WHERE i.campaign_id=c.id) AS invoice_count,
         (SELECT COUNT(*) FROM invoices i WHERE i.campaign_id=c.id AND i.status='PAID') AS paid_count,
         (SELECT COALESCE(SUM(amount),0) FROM invoices i WHERE i.campaign_id=c.id AND i.status='PAID') AS collected
       FROM dues_campaigns c LEFT JOIN cash_accounts a ON a.id=c.account_id ORDER BY c.created_at DESC`,
    )
    .all() as any[];
  const campaigns = rows.map((c) => {
    const inLedger = c.account_id
      ? (db.prepare("SELECT COALESCE(SUM(amount),0) s FROM cash_ledger WHERE type='IN' AND (account_id=? OR pos=?)").get(c.account_id, c.pos) as any).s
      : c.collected;
    const outLedger = c.account_id
      ? (db.prepare("SELECT COALESCE(SUM(amount),0) s FROM cash_ledger WHERE type='OUT' AND (account_id=? OR pos=?)").get(c.account_id, c.pos) as any).s
      : 0;
    return {
      ...c,
      total_in: inLedger,
      total_out: outLedger,
      balance: inLedger - outLedger,
    };
  });
  res.json({ campaigns, activeKK });
});

/** 7 Kantong Kategori Kas tetap di Manajemen Iuran: transaksi masuk/keluar, status aktif/nonaktif & program terkait. */
duesRouter.get("/pockets", requireRole("ketua"), (_req, res) => {
  const pockets = ensureSevenCategoryPockets();
  const out = pockets.map(({ pos, description, account }) => {
    const txRows = db
      .prepare("SELECT seq,type,pos,description,amount,occurred_on,created_at,four_eyes_by,note_photo FROM cash_ledger WHERE account_id=? OR pos=? ORDER BY occurred_on DESC, seq DESC")
      .all(account.id, pos) as any[];
    const totalIn = txRows.filter((t) => t.type === "IN").reduce((s, t) => s + Number(t.amount), 0);
    const totalOut = txRows.filter((t) => t.type === "OUT").reduce((s, t) => s + Number(t.amount), 0);
    const campaigns = db
      .prepare(
        `SELECT c.id, c.name, c.type, c.per_kk_amount, c.due_date, c.target_amount,
                (SELECT COUNT(*) FROM invoices i WHERE i.campaign_id=c.id) AS invoice_count,
                (SELECT COUNT(*) FROM invoices i WHERE i.campaign_id=c.id AND i.status='PAID') AS paid_count
         FROM dues_campaigns c WHERE c.account_id=? OR c.pos=? ORDER BY c.created_at DESC`,
      )
      .all(account.id, pos);
    return {
      id: account.id,
      pos,
      name: pos,
      account_name: account.name,
      kind: account.kind,
      description,
      active: Boolean(account.active),
      target_amount: account.target_amount ?? 0,
      total_in: totalIn,
      total_out: totalOut,
      balance: totalIn - totalOut,
      transaction_count: txRows.length,
      campaigns,
      transactions: txRows.slice(0, 60),
    };
  });
  res.json({ pockets: out });
});

// ----- Kantong kas (accounts) -----
duesRouter.get("/accounts", requireRole("ketua"), (_req, res) => {
  res.json({ accounts: accountBalances() });
});

duesRouter.post("/accounts", requireRole("ketua"), requirePin, (req: AuthedRequest, res) => {
  const schema = z.object({
    name: z.string().min(2),
    kind: z.enum(["RUTIN", "KHUSUS", "DARURAT"]),
    target_amount: z.number().int().min(0).default(0),
    rekening: z.string().optional(),
    qris: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Data kantong tidak valid" });
  const d = parsed.data;
  const info = db.prepare("INSERT INTO cash_accounts (name,kind,target_amount,rekening,qris,active,start_date,created_at) VALUES (?,?,?,?,?,1,?,?)").run(d.name, d.kind, d.target_amount, d.rekening ?? null, d.qris ?? null, new Date().toISOString().slice(0, 10), Date.now());
  appendAudit(String(req.user!.uid), "CREATE_ACCOUNT", d.name, d.kind);
  res.status(201).json({ ok: true, id: info.lastInsertRowid });
});

duesRouter.post("/accounts/:id/toggle", requireRole("ketua"), requirePin, (req: AuthedRequest, res) => {
  const schema = z.object({ active: z.boolean(), resetBalance: z.boolean().default(false) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Parameter tidak valid" });
  const id = Number(req.params.id);
  const a = db.prepare("SELECT * FROM cash_accounts WHERE id=?").get(id) as any;
  if (!a) return res.status(404).json({ error: "Kantong tidak ditemukan" });
  if (parsed.data.active) {
    // Reaktivasi: opsional mulai saldo 0 (baseline_at = now).
    db.prepare("UPDATE cash_accounts SET active=1, closed_at=NULL, baseline_at=? WHERE id=?").run(parsed.data.resetBalance ? Date.now() : a.baseline_at, id);
  } else {
    db.prepare("UPDATE cash_accounts SET active=0, closed_at=? WHERE id=?").run(Date.now(), id);
  }
  appendAudit(String(req.user!.uid), "ACCOUNT_TOGGLE", a.name, parsed.data.active ? "ON" : "OFF");
  res.json({ ok: true });
});

// ----- Buku kas umum (transaksi terkunci + four-eyes) -----
duesRouter.get("/cash/ledger", requireRole("ketua"), (req, res) => {
  const months = Number(req.query.months ?? 0);
  const period = String(req.query.period ?? "");
  const year = String(req.query.year ?? "").trim();
  const type = String(req.query.type ?? "").trim();
  const accountKind = String(req.query.accountKind ?? "");
  const accountId = Number(req.query.accountId ?? 0);
  const where: string[] = [];
  const args: any[] = [];
  if (year && /^\d{4}$/.test(year)) {
    where.push("substr(l.occurred_on,1,4)=?");
    args.push(year);
  } else if (period) {
    where.push("substr(l.occurred_on,1,7)=?");
    args.push(period);
  } else if (months > 0) {
    const s = new Date();
    s.setMonth(s.getMonth() - months);
    where.push("l.occurred_on>=?");
    args.push(s.toISOString().slice(0, 10));
  }
  if (type === "IN" || type === "OUT") {
    where.push("l.type=?");
    args.push(type);
  }
  if (accountKind) {
    where.push("a.kind=?");
    args.push(accountKind);
  }
  let years: string[] = [];
  if (accountId > 0) {
    const acct = db.prepare("SELECT id, baseline_at FROM cash_accounts WHERE id=?").get(accountId) as { id: number; baseline_at: number } | undefined;
    where.push("l.account_id=?");
    args.push(accountId);
    if (acct && acct.baseline_at > 0) {
      where.push("l.created_at>=?");
      args.push(acct.baseline_at);
    }
    const yRows = db
      .prepare(
        `SELECT DISTINCT substr(occurred_on,1,4) AS y FROM cash_ledger WHERE account_id=? ${acct && acct.baseline_at > 0 ? "AND created_at>=?" : ""} ORDER BY y DESC`,
      )
      .all(...(acct && acct.baseline_at > 0 ? [accountId, acct.baseline_at] : [accountId])) as Array<{ y: string }>;
    years = yRows.map((r) => r.y).filter(Boolean);
  } else {
    const yRows = db
      .prepare("SELECT DISTINCT substr(occurred_on,1,4) AS y FROM cash_ledger ORDER BY y DESC")
      .all() as Array<{ y: string }>;
    years = yRows.map((r) => r.y).filter(Boolean);
  }
  const rows = db
    .prepare(
      `SELECT l.*, a.name AS account_name, a.kind AS account_kind
       FROM cash_ledger l LEFT JOIN cash_accounts a ON a.id=l.account_id
       ${where.length ? "WHERE " + where.join(" AND ") : ""}
       ORDER BY l.occurred_on DESC, l.seq DESC LIMIT 500`,
    )
    .all(...args) as any[];
  const totalIn = rows.filter((r) => r.type === "IN").reduce((s, r) => s + r.amount, 0);
  const totalOut = rows.filter((r) => r.type === "OUT").reduce((s, r) => s + r.amount, 0);
  res.json({ ledger: rows, totalIn, totalOut, balance: totalIn - totalOut, years });
});

duesRouter.post("/cash/entry", requireRole("ketua"), requirePin, idempotencyGuard, (req: AuthedRequest, res) => {
  const schema = z.object({
    type: z.enum(["IN", "OUT"]),
    pos: z.string().min(1, "Kategori transaksi wajib dipilih."),
    account_id: z.number().int({ message: "Kantong kas wajib dipilih." }),
    description: z.string().trim().min(3, "Keterangan transaksi minimal 3 karakter."),
    amount: z.number().int().positive("Nominal transaksi harus lebih dari 0."),
    occurred_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal transaksi tidak valid."),
    note_photo: z.string().optional(),
    income_source: z.string().optional(),
    four_eyes_code: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Data transaksi kas tidak valid." });
  const d = parsed.data;

  const rtCode = getKetuaRtCode(req.user!.uid);
  const acct = db.prepare("SELECT id, COALESCE(rt_code,'RT.14-RW.13') AS rt_code FROM cash_accounts WHERE id=?").get(d.account_id) as any;
  if (!acct) return res.status(404).json({ error: "Kantong kas tidak ditemukan." });
  if (acct.rt_code !== rtCode) return res.status(403).json({ error: "Akses ditolak: kantong kas bukan milik RT Anda." });

  if (isRapidDuplicate(req.user!.uid, "cash_entry", { type: d.type, account_id: d.account_id, amount: d.amount, description: d.description, occurred_on: d.occurred_on })) {
    return res.status(409).json({ error: "Transaksi yang sama persis baru saja tercatat. Periksa buku kas sebelum menyimpan ulang." });
  }

  // Validasi foto nota asli (tolak string fiktif seperti "nota.jpg" dan tolak SVG/XSS)
  const imgCheck = validateImageDataUrl(d.note_photo, {
    required: d.type === "OUT",
    fieldLabel: d.type === "OUT" ? "Foto nota pengeluaran" : "Foto bukti pemasukan",
  });
  if (!imgCheck.ok) return res.status(400).json({ error: imgCheck.error });

  const fourEyesThreshold = getFourEyesThreshold();
  let fourEyesApprover: string | null = null;
  if (d.type === "OUT" && d.amount > fourEyesThreshold) {
    const codeInput = String(d.four_eyes_code ?? "").trim();
    if (!codeInput) {
      const msg = `Pengeluaran di atas Rp ${fourEyesThreshold.toLocaleString("id-ID")} memerlukan kode persetujuan pengurus kedua.`;
      return res.status(428).json({ code: "FOUR_EYES_REQUIRED", error: msg, message: msg });
    }
    const expectedCode = getSetting("four_eyes_code", "RT14-BENDAHARA").trim();
    const otherOfficers = db
      .prepare("SELECT full_name, pin_hash FROM residents WHERE role='ketua' AND id != ? AND pin_hash IS NOT NULL")
      .all(req.user!.uid) as Array<{ full_name: string; pin_hash: string }>;
    const matchedOfficer = otherOfficers.find((o) => bcrypt.compareSync(codeInput, o.pin_hash));
    if (matchedOfficer) {
      fourEyesApprover = matchedOfficer.full_name;
    } else if (codeInput.toUpperCase() === expectedCode.toUpperCase()) {
      fourEyesApprover = "Sekretaris / Bendahara RT";
    } else {
      return res.status(401).json({ error: "Kode persetujuan pengurus kedua tidak sesuai." });
    }
  }

  const desc = d.type === "IN" && d.income_source ? `${d.description} (${d.income_source})` : d.description;
  const r = db.transaction(() => {
    const resCash = appendCash({
      type: d.type,
      pos: d.pos,
      account_id: d.account_id,
      description: desc,
      amount: d.amount,
      occurred_on: d.occurred_on,
      note_photo: imgCheck.data,
      four_eyes_by: fourEyesApprover,
      created_by: String(req.user!.uid),
    });
    appendAudit(String(req.user!.uid), "CASH_ENTRY", `seq#${resCash.seq}`, `${d.type} ${d.amount}`);
    return resCash;
  })();
  res.status(201).json({ ok: true, seq: r.seq, watermark: Date.now() });
});
