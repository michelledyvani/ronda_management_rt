import { Router } from "express";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { db } from "../db.ts";
import { decrypt, randomToken } from "../crypto.ts";
import { checkPassword } from "../auth.ts";
import { appendAudit } from "../chain.ts";
import { authenticate, requireRole, type AuthedRequest } from "../middleware.ts";
import type { Response, NextFunction } from "express";

export const residentsRouter = Router();

/** Middleware: wajib PIN otorisasi 6 digit (header x-pin) untuk aksi sensitif. */
function requirePin(req: AuthedRequest, res: Response, next: NextFunction) {
  const pin = req.header("x-pin") ?? "";
  const u = db.prepare("SELECT pin_hash FROM residents WHERE id = ?").get(req.user!.uid) as any;
  if (!u?.pin_hash || !bcrypt.compareSync(pin, u.pin_hash)) {
    appendAudit(String(req.user!.uid), "PIN_FAIL", req.path, "401");
    return res.status(401).json({ error: "PIN otorisasi pengurus salah / belum diisi" });
  }
  next();
}

residentsRouter.use(authenticate);

/** Ringkasan Today's Focus. */
residentsRouter.get("/summary", requireRole("ketua"), (_req, res) => {
  const count = (status: string) =>
    (db.prepare("SELECT COUNT(*) c FROM residents WHERE status = ?").get(status) as any).c;
  res.json({
    active: count("ACTIVE"),
    pending: count("PENDING_ACC"),
    inactive: count("INACTIVE") + count("REJECTED"),
    waitingPayments: (db.prepare("SELECT COUNT(*) c FROM payments WHERE status='WAITING'").get() as any).c,
    openReports: (db.prepare("SELECT COUNT(*) c FROM reports WHERE status IN ('TERKIRIM','VERIFIKASI','DIPROSES')").get() as any).c,
    minutesPending: (db.prepare("SELECT COUNT(*) c FROM events WHERE status='SELESAI' AND requires_minutes=1 AND id NOT IN (SELECT event_id FROM meeting_minutes WHERE status='FINAL')").get() as any).c,
  });
});

/** Daftar warga ter-ACC (pending ada di antrian verifikasi, bukan di sini). */
residentsRouter.get("/", requireRole("ketua"), (req, res) => {
  const status = String(req.query.status ?? "");
  const where = status ? "WHERE r.status = ?" : "WHERE r.status != 'PENDING_ACC'";
  const rows = db
    .prepare(
      `SELECT r.id, r.full_name, r.nik_mask, r.email, r.wa, r.status, r.last_login, r.created_at,
              f.gang, f.kk_mask
       FROM residents r LEFT JOIN families f ON f.id = r.family_id
       ${where} ORDER BY r.created_at DESC`,
    )
    .all(...(status ? [status] : [])) as any[];
  res.json({ residents: rows });
});

/** Access Control / IAM: akun aktif yang tidak login ≥ 30 hari. */
residentsRouter.get("/inactive", requireRole("ketua"), (_req, res) => {
  const cutoff = Date.now() - 30 * 86400000;
  const rows = db
    .prepare(
      `SELECT r.id, r.full_name, r.nik_mask, r.last_login, f.gang
       FROM residents r LEFT JOIN families f ON f.id=r.family_id
       WHERE r.role='warga' AND r.status='ACTIVE' AND (r.last_login IS NULL OR r.last_login < ?)
       ORDER BY r.last_login ASC`,
    )
    .all(cutoff) as any[];
  res.json({ inactive: rows, cutoffDays: 30 });
});

residentsRouter.get("/pending", requireRole("ketua"), (_req, res) => {
  const rows = db
    .prepare(
      `SELECT r.id, r.full_name, r.nik_mask, r.email, r.created_at, f.gang, f.kk_mask
       FROM residents r LEFT JOIN families f ON f.id=r.family_id
       WHERE r.status='PENDING_ACC' ORDER BY r.created_at ASC`,
    )
    .all() as any[];
  res.json({ pending: rows });
});

residentsRouter.patch("/:id/approve", requireRole("ketua"), requirePin, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const u = db.prepare("SELECT * FROM residents WHERE id=?").get(id) as any;
  if (!u) return res.status(404).json({ error: "Warga tidak ditemukan" });
  db.prepare("UPDATE residents SET status='ACTIVE' WHERE id=?").run(id);
  db.prepare("UPDATE families SET status='ACTIVE' WHERE id=?").run(u.family_id);
  db.prepare("INSERT INTO notifications (user_id, tab, title, body, created_at) VALUES (?,?,?,?,?)").run(
    id, "INFO", "Akun disetujui", "Akun Anda telah di-ACC Ketua RT. Akses penuh portal kini terbuka.", Date.now(),
  );
  appendAudit(String(req.user!.uid), "APPROVE_RESIDENT", `resident#${id}`, "ACTIVE");
  res.json({ ok: true });
});

residentsRouter.patch("/:id/reject", requireRole("ketua"), requirePin, (req: AuthedRequest, res) => {
  const schema = z.object({ reason: z.string().min(3) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Alasan penolakan wajib diisi" });
  const id = Number(req.params.id);
  db.prepare("UPDATE residents SET status='REJECTED', reject_reason=? WHERE id=?").run(parsed.data.reason, id);
  appendAudit(String(req.user!.uid), "REJECT_RESIDENT", `resident#${id}`, "REJECTED");
  res.json({ ok: true });
});

/** Buka masking NIK/KK: wajib re-auth kata sandi, terbuka 60 detik, tercatat audit. */
residentsRouter.post("/:id/reveal-nik", requireRole("ketua"), (req: AuthedRequest, res) => {
  const schema = z.object({ password: z.string().min(1) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Kata sandi wajib diisi" });
  const me = db.prepare("SELECT password_hash, email FROM residents WHERE id=?").get(req.user!.uid) as any;
  if (!checkPassword(parsed.data.password, me.password_hash)) {
    appendAudit(me.email, "REVEAL_NIK_FAIL", `resident#${req.params.id}`, "401");
    return res.status(401).json({ error: "Kata sandi salah" });
  }
  // Deteksi pembukaan massal (>5 dalam 2 menit) -> blokir sementara.
  const recent = (db
    .prepare("SELECT COUNT(*) c FROM audit_logs WHERE action='REVEAL_NIK' AND actor=? AND created_at > ?")
    .get(me.email, Date.now() - 2 * 60 * 1000) as any).c;
  if (recent >= 5) {
    appendAudit(me.email, "REVEAL_NIK_BLOCKED", "mass-reveal", "429");
    return res.status(429).json({ error: "Deteksi pembukaan data massal. Jeda sementara + OTP ulang diperlukan." });
  }
  const r = db.prepare("SELECT nik_enc, family_id FROM residents WHERE id=?").get(Number(req.params.id)) as any;
  if (!r) return res.status(404).json({ error: "Tidak ditemukan" });
  const fam = db.prepare("SELECT kk_enc FROM families WHERE id=?").get(r.family_id) as any;
  appendAudit(me.email, "REVEAL_NIK", `resident#${req.params.id}`, "OK");
  res.json({ nik: decrypt(r.nik_enc), kk: fam ? decrypt(fam.kk_enc) : null, ttl: 60 });
});

/** Detail lengkap seorang warga: iuran, pembayaran, kehadiran, keluhan. */
residentsRouter.get("/:id/detail", requireRole("ketua"), (req, res) => {
  const r = db.prepare("SELECT r.*, f.gang, f.kk_mask FROM residents r LEFT JOIN families f ON f.id=r.family_id WHERE r.id=?").get(Number(req.params.id)) as any;
  if (!r) return res.status(404).json({ error: "Tidak ditemukan" });
  const fid = r.family_id;
  const invoices = db.prepare("SELECT i.period,i.amount,i.status,c.name FROM invoices i LEFT JOIN dues_campaigns c ON c.id=i.campaign_id WHERE i.family_id=? ORDER BY i.period DESC LIMIT 36").all(fid) as any[];
  const paidCount = invoices.filter((i) => i.status === "PAID").length;
  const outstanding = invoices.filter((i) => i.status === "UNPAID" || i.status === "LATE");
  const payments = db.prepare("SELECT amount,method,status,receipt_code,created_at FROM payments WHERE family_id=? ORDER BY created_at DESC LIMIT 12").all(fid);
  const attendance = db.prepare("SELECT e.title,e.date,ec.checked_at FROM event_checkins ec JOIN events e ON e.id=ec.event_id WHERE ec.family_id=? ORDER BY ec.checked_at DESC").all(fid);
  const reports = db.prepare("SELECT ticket_code,title,status,urgency,created_at FROM reports WHERE reporter_id=? ORDER BY created_at DESC").all(Number(req.params.id));
  const contributed = (db.prepare("SELECT COALESCE(SUM(amount),0) s FROM payments WHERE family_id=? AND status='VERIFIED'").get(fid) as any).s;
  res.json({
    resident: { id: r.id, full_name: r.full_name, nickname: r.nickname, email: r.email, wa: r.wa, status: r.status, gang: r.gang, kk_mask: r.kk_mask, nik_mask: r.nik_mask, address_block: r.address_block },
    iuran: { paidCount, total: invoices.length, outstandingCount: outstanding.length, outstandingTotal: outstanding.reduce((a, b) => a + b.amount, 0), contributed, invoices: invoices.slice(0, 12) },
    payments, attendance, reports,
  });
});

/** CRUD: aktif/nonaktifkan warga (soft). */
residentsRouter.post("/:id/set-status", requireRole("ketua"), requirePin, (req: AuthedRequest, res) => {
  const schema = z.object({ status: z.enum(["ACTIVE", "INACTIVE"]) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Status tidak valid" });
  db.prepare("UPDATE residents SET status=? WHERE id=?").run(parsed.data.status, Number(req.params.id));
  appendAudit(String(req.user!.uid), "SET_RESIDENT_STATUS", `resident#${req.params.id}`, parsed.data.status);
  res.json({ ok: true });
});

// ---- Manajemen Token Pendaftaran RT ----
residentsRouter.get("/tokens/list", requireRole("ketua"), (_req, res) => {
  const rows = db.prepare("SELECT * FROM rt_tokens ORDER BY created_at DESC").all();
  res.json({ tokens: rows });
});

residentsRouter.post("/tokens", requireRole("ketua"), requirePin, (req: AuthedRequest, res) => {
  const schema = z.object({ quota: z.number().int().min(1).max(500).default(10), days: z.number().int().min(1).max(365).default(30) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Kuota/masa berlaku tidak valid" });
  const code = "RT-" + randomToken(4).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  const info = db
    .prepare("INSERT INTO rt_tokens (code, quota, used, expires_at, created_at) VALUES (?,?,0,?,?)")
    .run(code, parsed.data.quota, Date.now() + parsed.data.days * 86400000, Date.now());
  appendAudit(String(req.user!.uid), "CREATE_TOKEN", code, "OK");
  res.status(201).json({ id: info.lastInsertRowid, code });
});

residentsRouter.post("/tokens/:id/revoke", requireRole("ketua"), requirePin, (req: AuthedRequest, res) => {
  db.prepare("UPDATE rt_tokens SET revoked=1 WHERE id=?").run(Number(req.params.id));
  appendAudit(String(req.user!.uid), "REVOKE_TOKEN", `token#${req.params.id}`, "OK");
  res.json({ ok: true });
});
