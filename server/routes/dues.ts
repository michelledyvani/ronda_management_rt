import { Router } from "express";
import { z } from "zod";
import { db } from "../db.ts";
import { randomToken } from "../crypto.ts";
import { appendAudit, appendCash } from "../chain.ts";
import { authenticate, requireRole, requireActive, requireWarga, type AuthedRequest } from "../middleware.ts";
import { requirePin } from "../pin.ts";
import { cashSummary, cashTrend, accountBalances } from "../kpi.ts";

export const duesRouter = Router();
duesRouter.use(authenticate);

const FOUR_EYES_THRESHOLD = 1_000_000;

// =================================================================
// WARGA
// =================================================================

/** Tagihan warga + rekap tahunan (lunas/belum/telat, tunggakan, per bulan/jenis). */
duesRouter.get("/my-invoices", requireWarga, (req: AuthedRequest, res) => {
  const me = db.prepare("SELECT family_id FROM residents WHERE id=?").get(req.user!.uid) as any;
  const year = String(req.query.year ?? "");
  const rows = db
    .prepare(
      `SELECT i.*, c.name AS campaign_name, c.type AS campaign_type, c.due_date AS campaign_due
       FROM invoices i LEFT JOIN dues_campaigns c ON c.id=i.campaign_id
       WHERE i.family_id=? ${year ? "AND i.period LIKE ?" : ""}
       ORDER BY i.period DESC`,
    )
    .all(...(year ? [me.family_id, `${year}-%`] : [me.family_id])) as any[];

  const today = new Date().toISOString().slice(0, 10);
  let overdueCount = 0;
  for (const r of rows) {
    r.overdue = (r.status === "UNPAID" || r.status === "LATE") && r.campaign_due && r.campaign_due < today;
    if (r.overdue) overdueCount++;
  }
  const outstanding = rows.filter((r) => r.status === "UNPAID" || r.status === "LATE");
  const years = (db.prepare("SELECT DISTINCT substr(period,1,4) y FROM invoices WHERE family_id=? ORDER BY y DESC").all(me.family_id) as any[]).map((r) => r.y);

  res.json({
    invoices: rows,
    outstandingTotal: outstanding.reduce((a, b) => a + b.amount, 0),
    outstandingCount: outstanding.length,
    overdueCount,
    paidCount: rows.filter((r) => r.status === "PAID").length,
    waitingCount: rows.filter((r) => r.status === "WAITING").length,
    total: rows.length,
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

duesRouter.post("/pay", requireActive, (req: AuthedRequest, res) => {
  const schema = z.object({
    invoiceIds: z.array(z.number().int()).min(1),
    proofHash: z.string().min(16),
    method: z.enum(["TRANSFER", "QRIS", "TUNAI"]).default("TRANSFER"),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Data pembayaran tidak lengkap" });
  const me = db.prepare("SELECT family_id FROM residents WHERE id=?").get(req.user!.uid) as any;

  if (db.prepare("SELECT 1 FROM payments WHERE proof_hash=?").get(parsed.data.proofHash))
    return res.status(409).json({ error: "Bukti bayar ini sudah pernah diunggah (duplikat)." });

  const invoices = db
    .prepare(`SELECT * FROM invoices WHERE id IN (${parsed.data.invoiceIds.map(() => "?").join(",")}) AND family_id=?`)
    .all(...parsed.data.invoiceIds, me.family_id) as any[];
  if (!invoices.length) return res.status(400).json({ error: "Tagihan tidak ditemukan" });
  const amount = invoices.reduce((a, b) => a + b.amount, 0);
  const receiptCode = "KW-" + randomToken(4).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);

  // Simulasi Smart Receipt OCR + pencocokan: mayoritas "cocok otomatis",
  // sebagian terdeteksi janggal -> "perlu cek manual".
  const janggal = Math.random() < 0.22;
  const ocrAmount = janggal ? amount - Math.floor(Math.random() * 25000 + 1000) : amount;
  const flag = janggal ? "NEEDS_CHECK" : "AUTO_MATCH";

  const info = db
    .prepare(
      `INSERT INTO payments (invoice_id, family_id, amount, proof_hash, method, status, receipt_code, verify_flag, ocr_amount, ocr_date, period, created_at)
       VALUES (?,?,?,?,?, 'WAITING', ?,?,?,?,?,?)`,
    )
    .run(invoices[0].id, me.family_id, amount, parsed.data.proofHash, parsed.data.method, receiptCode, flag, ocrAmount, new Date().toISOString().slice(0, 10), invoices[0].period, Date.now());
  for (const inv of invoices) db.prepare("UPDATE invoices SET status='WAITING' WHERE id=?").run(inv.id);
  appendAudit(String(req.user!.uid), "UPLOAD_PROOF", `payment#${info.lastInsertRowid}`, flag);
  res.status(201).json({ ok: true, paymentId: info.lastInsertRowid, receiptCode, flag });
});

// ----- Transparansi kas (read-only utk warga & ketua) -----
duesRouter.get("/cash/summary", (_req, res) => res.json(cashSummary()));
duesRouter.get("/cash/trend", (req, res) => res.json({ trend: cashTrend(Number(req.query.months ?? 6)) }));

duesRouter.get("/cash/accounts", (_req, res) => {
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

/** Antrian verifikasi bukti bayar (dengan hasil pengecekan sistem). */
duesRouter.get("/payments/pending", requireRole("ketua"), (_req, res) => {
  const rows = db
    .prepare(
      `SELECT p.*, f.gang, f.kk_mask, r.full_name
       FROM payments p LEFT JOIN families f ON f.id=p.family_id
       LEFT JOIN residents r ON r.family_id=p.family_id AND r.role='warga'
       WHERE p.status='WAITING' ORDER BY (p.verify_flag='NEEDS_CHECK') DESC, p.created_at ASC`,
    )
    .all() as any[];
  res.json({ payments: rows });
});

duesRouter.post("/payments/:id/verify", requireRole("ketua"), requirePin, (req: AuthedRequest, res) => {
  const p = db.prepare("SELECT * FROM payments WHERE id=?").get(Number(req.params.id)) as any;
  if (!p || p.status !== "WAITING") return res.status(404).json({ error: "Pembayaran tidak ditemukan / sudah diproses" });
  db.prepare("UPDATE payments SET status='VERIFIED', verified_at=?, verified_by=? WHERE id=?").run(Date.now(), String(req.user!.uid), p.id);
  db.prepare("UPDATE invoices SET status='PAID', paid_at=? WHERE family_id=? AND status='WAITING'").run(Date.now(), p.family_id);
  // Catat pemasukan ke kantong iuran rutin (kantong kind RUTIN pertama yang aktif).
  const acct = db.prepare("SELECT id FROM cash_accounts WHERE kind='RUTIN' AND active=1 ORDER BY id LIMIT 1").get() as any;
  appendCash({ type: "IN", pos: "Iuran Warga", account_id: acct?.id ?? null, description: `Iuran warga (kuitansi ${p.receipt_code})`, amount: p.amount, occurred_on: new Date().toISOString().slice(0, 10), created_by: String(req.user!.uid) });
  db.prepare("INSERT INTO notifications (user_id, tab, title, body, created_at) SELECT id,'INFO','Pembayaran terverifikasi','Bukti bayar Anda diverifikasi. Kuitansi digital ber-QR terbit.',? FROM residents WHERE family_id=?").run(Date.now(), p.family_id);
  appendAudit(String(req.user!.uid), "VERIFY_PAYMENT", `payment#${p.id}`, "VERIFIED");
  res.json({ ok: true });
});

/** Status bayar per-KK: search nama + filter + sort. */
duesRouter.get("/warga-status", requireRole("ketua"), (req, res) => {
  const q = String(req.query.q ?? "").toLowerCase();
  const filter = String(req.query.filter ?? "");
  const sort = String(req.query.sort ?? "recent");
  const today = new Date().toISOString().slice(0, 10);
  const fams = db
    .prepare(`SELECT f.id, f.gang, f.head_name, r.full_name, r.nickname FROM families f LEFT JOIN residents r ON r.family_id=f.id AND r.role='warga' WHERE f.status='ACTIVE'`)
    .all() as any[];
  let list = fams.map((f) => {
    const inv = db.prepare("SELECT status, amount, period, (SELECT due_date FROM dues_campaigns c WHERE c.id=i.campaign_id) due FROM invoices i WHERE family_id=?").all(f.id) as any[];
    const unpaid = inv.filter((i) => i.status === "UNPAID" || i.status === "LATE");
    const overdue = unpaid.filter((i) => i.due && i.due < today);
    const name = f.full_name ?? f.head_name;
    let status: "LUNAS" | "BELUM" | "TELAT" = unpaid.length === 0 ? "LUNAS" : overdue.length > 0 ? "TELAT" : "BELUM";
    return { family_id: f.id, name, gang: f.gang, paid: inv.filter((i) => i.status === "PAID").length, total: inv.length, outstanding: unpaid.reduce((s, i) => s + i.amount, 0), overdueMonths: overdue.length, status, lastPeriod: inv[0]?.period ?? "-" };
  });
  if (q) list = list.filter((x) => x.name.toLowerCase().includes(q));
  if (filter === "LUNAS" || filter === "BELUM" || filter === "TELAT") list = list.filter((x) => x.status === filter);
  if (sort === "name") list.sort((a, b) => a.name.localeCompare(b.name));
  else if (sort === "unpaid") list.sort((a, b) => b.overdueMonths - a.overdueMonths);
  else if (sort === "arrears") list.sort((a, b) => b.outstanding - a.outstanding);
  res.json({ warga: list.slice(0, 200), counts: { lunas: list.filter((x) => x.status === "LUNAS").length, belum: list.filter((x) => x.status === "BELUM").length, telat: list.filter((x) => x.status === "TELAT").length } });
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
  const activeKK = db.prepare("SELECT id FROM families WHERE status='ACTIVE'").all() as any[];
  const remaining = Math.max(0, d.target_amount - d.subsidy_amount);
  const perKK = d.per_kk_override ?? (d.type === "RUTIN" ? (d.per_kk_override ?? 50000) : (activeKK.length ? Math.ceil(remaining / activeKK.length) : 0));
  const period = d.due_date.slice(0, 7);

  // Kantong: pakai yang dipilih, atau buat kantong KHUSUS baru untuk iuran insidentil/darurat.
  let accountId = d.account_id ?? null;
  if (!accountId) {
    if (d.type === "RUTIN") {
      accountId = (db.prepare("SELECT id FROM cash_accounts WHERE kind='RUTIN' AND active=1 ORDER BY id LIMIT 1").get() as any)?.id ?? null;
    } else {
      const kind = d.type === "DARURAT" ? "DARURAT" : "KHUSUS";
      const a = db.prepare("INSERT INTO cash_accounts (name,kind,target_amount,active,start_date,created_at) VALUES (?,?,?,1,?,?)").run(d.name, kind, d.target_amount, d.issue_date, Date.now());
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
  const rows = db
    .prepare(
      `SELECT c.*, a.name AS account_name, a.kind AS account_kind,
         (SELECT COUNT(*) FROM invoices i WHERE i.campaign_id=c.id) AS invoice_count,
         (SELECT COUNT(*) FROM invoices i WHERE i.campaign_id=c.id AND i.status='PAID') AS paid_count,
         (SELECT COALESCE(SUM(amount),0) FROM invoices i WHERE i.campaign_id=c.id AND i.status='PAID') AS collected
       FROM dues_campaigns c LEFT JOIN cash_accounts a ON a.id=c.account_id ORDER BY c.created_at DESC`,
    )
    .all() as any[];
  res.json({ campaigns: rows });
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

// ----- Buku kas umum (append-only + four-eyes) -----
duesRouter.get("/cash/ledger", requireRole("ketua"), (req, res) => {
  const months = Number(req.query.months ?? 0);
  const period = String(req.query.period ?? "");
  const where: string[] = [];
  const args: any[] = [];
  if (period) { where.push("substr(l.occurred_on,1,7)=?"); args.push(period); }
  else if (months > 0) { const s = new Date(); s.setMonth(s.getMonth() - months); where.push("l.occurred_on>=?"); args.push(s.toISOString().slice(0, 10)); }
  const rows = db
    .prepare(`SELECT l.*, a.name AS account_name FROM cash_ledger l LEFT JOIN cash_accounts a ON a.id=l.account_id ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY l.seq DESC LIMIT 300`)
    .all(...args) as any[];
  const totalIn = (db.prepare("SELECT COALESCE(SUM(amount),0) s FROM cash_ledger WHERE type='IN'").get() as any).s;
  const totalOut = (db.prepare("SELECT COALESCE(SUM(amount),0) s FROM cash_ledger WHERE type='OUT'").get() as any).s;
  res.json({ ledger: rows, totalIn, totalOut });
});

duesRouter.post("/cash/entry", requireRole("ketua"), requirePin, (req: AuthedRequest, res) => {
  const schema = z.object({
    type: z.enum(["IN", "OUT"]),
    pos: z.string().min(1),
    account_id: z.number().int(),
    description: z.string().min(3),
    amount: z.number().int().positive(),
    occurred_on: z.string(),
    note_photo: z.string().optional(),
    income_source: z.string().optional(),
    four_eyes_code: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Data kas tidak valid" });
  const d = parsed.data;
  if (d.type === "OUT" && d.amount > FOUR_EYES_THRESHOLD && !d.four_eyes_code)
    return res.status(428).json({ error: "FOUR_EYES_REQUIRED", message: `Pengeluaran di atas Rp ${FOUR_EYES_THRESHOLD.toLocaleString("id-ID")} wajib otorisasi pengurus kedua (Four-Eyes).` });
  if (d.type === "OUT" && !d.note_photo) return res.status(400).json({ error: "Foto nota fisik wajib untuk pengeluaran." });
  const desc = d.type === "IN" && d.income_source ? `${d.description} (${d.income_source})` : d.description;
  const r = appendCash({
    type: d.type, pos: d.pos, account_id: d.account_id, description: desc, amount: d.amount,
    occurred_on: d.occurred_on, note_photo: d.note_photo ?? null,
    four_eyes_by: d.four_eyes_code ? "Sekretaris/Bendahara" : null, created_by: String(req.user!.uid),
  });
  appendAudit(String(req.user!.uid), "CASH_ENTRY", `seq#${r.seq}`, `${d.type} ${d.amount}`);
  res.status(201).json({ ok: true, seq: r.seq, watermark: Date.now() });
});
