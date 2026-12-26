import { Router } from "express";
import { z } from "zod";
import { db } from "../db.ts";
import { randomToken, sha256 } from "../crypto.ts";
import { appendAudit } from "../chain.ts";
import { authenticate, requireRole, requireActive, requireWarga, type AuthedRequest } from "../middleware.ts";
import { requirePin } from "../pin.ts";

export const servicesRouter = Router();
servicesRouter.use(authenticate);

const SLA_HOURS: Record<string, number> = { DARURAT: 24, TINGGI: 48, SEDANG: 72, RENDAH: 168 };
const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

function rtProfile() {
  return (db.prepare("SELECT * FROM rt_profile WHERE id=1").get() as any) ?? { rt: "14", rw: "13" };
}

// ================= KELUHAN / LAPORAN =================

servicesRouter.post("/reports", requireActive, (req: AuthedRequest, res) => {
  const schema = z.object({
    kind: z.enum(["KELUHAN", "LAPORAN"]),
    category: z.string().min(1),
    urgency: z.enum(["RENDAH", "SEDANG", "TINGGI", "DARURAT"]),
    title: z.string().min(5),
    chronology: z.string().min(1),
    location: z.string().min(1),
    incident_at: z.string().optional(),
    wa: z.string().optional(),
    photo: z.string().optional(),
    anonymous: z.boolean().default(false),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Data laporan tidak valid" });
  const d = parsed.data;
  const me = db.prepare("SELECT family_id FROM residents WHERE id=?").get(req.user!.uid) as any;
  const ticket = "TKT-" + randomToken(4).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  const slaDue = Date.now() + (SLA_HOURS[d.urgency] ?? 72) * 3600 * 1000;
  const info = db
    .prepare(
      `INSERT INTO reports (ticket_code,kind,category,urgency,title,chronology,location,incident_at,wa,photo,anonymous,family_id,reporter_id,status,sla_due_at,created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?, 'TERKIRIM', ?, ?)`,
    )
    .run(ticket, d.kind, d.category, d.urgency, d.title, d.chronology, d.location, d.incident_at ?? null, d.wa ?? null, d.photo ?? null, d.anonymous ? 1 : 0, me.family_id, req.user!.uid, slaDue, Date.now());
  db.prepare("INSERT INTO report_timelines (report_id,status,note,photo,created_at) VALUES (?,?,?,?,?)").run(
    info.lastInsertRowid, "TERKIRIM", "Laporan diterima sistem", d.photo ?? null, Date.now(),
  );
  appendAudit(String(req.user!.uid), "CREATE_REPORT", ticket, d.urgency);
  res.status(201).json({ ok: true, ticket_code: ticket });
});

servicesRouter.get("/reports/mine", requireWarga, (req: AuthedRequest, res) => {
  const rows = db.prepare("SELECT id,ticket_code,title,category,urgency,status,created_at,sla_due_at FROM reports WHERE reporter_id=? ORDER BY created_at DESC").all(req.user!.uid);
  res.json({ reports: rows });
});

servicesRouter.get("/reports/track/:code", (req, res) => {
  const r = db.prepare("SELECT * FROM reports WHERE ticket_code=?").get(req.params.code) as any;
  if (!r) return res.status(404).json({ error: "Kode tiket tidak ditemukan" });
  const timeline = db.prepare("SELECT status,note,photo,created_at FROM report_timelines WHERE report_id=? ORDER BY created_at ASC").all(r.id);
  res.json({
    report: {
      ticket_code: r.ticket_code, title: r.title, category: r.category, urgency: r.urgency, kind: r.kind,
      status: r.status, pj: r.pj, pj_wa: r.pj_wa, location: r.location, chronology: r.chronology, supports: r.supports,
      incident_at: r.incident_at, wa: r.wa, anonymous: r.anonymous,
      sla_due_at: r.sla_due_at, created_at: r.created_at, closed_at: r.closed_at,
    },
    timeline,
  });
});

servicesRouter.post("/reports/:id/support", requireActive, (req, res) => {
  db.prepare("UPDATE reports SET supports = supports + 1 WHERE id=?").run(Number(req.params.id));
  res.json({ ok: true });
});

servicesRouter.get("/reports", requireRole("ketua"), (req, res) => {
  const status = String(req.query.status ?? "");
  const now = Date.now();
  const rows = db
    .prepare(`SELECT * FROM reports ${status ? "WHERE status=?" : ""} ORDER BY sla_due_at ASC`)
    .all(...(status ? [status] : [])) as any[];
  // Hitung status SLA (eskalasi).
  const withSla = rows.map((r) => {
    const total = (r.sla_due_at ?? now) - r.created_at;
    const elapsed = now - r.created_at;
    const ratio = total > 0 ? elapsed / total : 1;
    let slaState: "GREEN" | "AMBER" | "RED" = "GREEN";
    if (r.status !== "SELESAI") {
      if (ratio >= 1) slaState = "RED";
      else if (ratio >= 0.75) slaState = "AMBER";
    }
    return { ...r, slaState };
  });
  res.json({ reports: withSla });
});

function notifyReporter(reportId: number, title: string, body: string) {
  const r = db.prepare("SELECT reporter_id FROM reports WHERE id=?").get(reportId) as any;
  if (r?.reporter_id) db.prepare("INSERT INTO notifications (user_id,tab,title,body,created_at) VALUES (?,?,?,?,?)").run(r.reporter_id, "INFO", title, body, Date.now());
}

servicesRouter.post("/reports/:id/assign", requireRole("ketua"), (req: AuthedRequest, res) => {
  const schema = z.object({ pj: z.string().min(2), pj_wa: z.string().optional(), note: z.string().optional() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Nama PJ wajib diisi" });
  const id = Number(req.params.id);
  db.prepare("UPDATE reports SET status='DIPROSES', pj=?, pj_wa=? WHERE id=?").run(parsed.data.pj, parsed.data.pj_wa ?? null, id);
  db.prepare("INSERT INTO report_timelines (report_id,status,note,created_at) VALUES (?,?,?,?)").run(id, "DIPROSES", `Ditangani oleh: ${parsed.data.pj}${parsed.data.note ? " — " + parsed.data.note : ""}`, Date.now());
  const r = db.prepare("SELECT ticket_code FROM reports WHERE id=?").get(id) as any;
  notifyReporter(id, "Laporan Anda sedang diproses", `Tiket ${r.ticket_code} ditangani oleh ${parsed.data.pj}.`);
  appendAudit(String(req.user!.uid), "ASSIGN_REPORT", `report#${id}`, parsed.data.pj);
  res.json({ ok: true });
});

servicesRouter.post("/reports/:id/progress", requireRole("ketua"), (req: AuthedRequest, res) => {
  const schema = z.object({ note: z.string().min(2), photo: z.string().optional() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Catatan progres wajib diisi" });
  const id = Number(req.params.id);
  db.prepare("INSERT INTO report_timelines (report_id,status,note,photo,created_at) VALUES (?,?,?,?,?)").run(id, "DIPROSES", parsed.data.note, parsed.data.photo ?? null, Date.now());
  notifyReporter(id, "Ada progres penanganan", parsed.data.note);
  appendAudit(String(req.user!.uid), "REPORT_PROGRESS", `report#${id}`, "OK");
  res.json({ ok: true });
});

// Direktori pengurus / seksi
servicesRouter.get("/committee", requireRole("ketua"), (_req, res) => {
  res.json({ committee: db.prepare("SELECT id,name,role,wa FROM committee WHERE active=1 ORDER BY id").all() });
});
servicesRouter.post("/committee", requireRole("ketua"), (req: AuthedRequest, res) => {
  const schema = z.object({ name: z.string().min(2), role: z.string().min(2), wa: z.string().optional() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Nama & peran wajib" });
  db.prepare("INSERT INTO committee (name,role,wa,active,created_at) VALUES (?,?,?,1,?)").run(parsed.data.name, parsed.data.role, parsed.data.wa ?? null, Date.now());
  res.status(201).json({ ok: true });
});

servicesRouter.post("/reports/:id/close", requireRole("ketua"), requirePin, (req: AuthedRequest, res) => {
  const schema = z.object({ decision: z.string().min(3), photo: z.string().optional() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Pernyataan keputusan resmi wajib diisi" });
  const id = Number(req.params.id);
  db.prepare("UPDATE reports SET status='SELESAI', closed_at=? WHERE id=?").run(Date.now(), id);
  db.prepare("INSERT INTO report_timelines (report_id,status,note,photo,created_at) VALUES (?,?,?,?,?)").run(id, "SELESAI", parsed.data.decision, parsed.data.photo ?? null, Date.now());
  const rc = db.prepare("SELECT ticket_code FROM reports WHERE id=?").get(id) as any;
  notifyReporter(id, "Laporan Anda selesai ditangani", `Tiket ${rc.ticket_code}: ${parsed.data.decision}`);
  appendAudit(String(req.user!.uid), "CLOSE_REPORT", `report#${id}`, "SELESAI");
  res.json({ ok: true });
});

// ================= ASPIRASI =================

servicesRouter.post("/aspirations", requireActive, (req: AuthedRequest, res) => {
  const schema = z.object({
    category: z.string().min(1),
    scope: z.enum(["PRIBADI", "GANG", "RT"]),
    title: z.string().min(3),
    background: z.string().min(1),
    solution: z.string().min(1),
    benefit: z.string().optional(),
    wa: z.string().optional(),
    anonymous: z.boolean().default(false),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Data aspirasi tidak valid" });
  const d = parsed.data;
  const me = db.prepare("SELECT family_id FROM residents WHERE id=?").get(req.user!.uid) as any;
  db.prepare(
    `INSERT INTO aspirations (category,scope,title,background,solution,benefit,wa,anonymous,family_id,status,created_at)
     VALUES (?,?,?,?,?,?,?,?,?, 'DITAMPUNG', ?)`,
  ).run(d.category, d.scope, d.title, d.background, d.solution, d.benefit ?? null, d.wa ?? null, d.anonymous ? 1 : 0, me.family_id, Date.now());
  appendAudit(String(req.user!.uid), "CREATE_ASPIRATION", d.title, d.scope);
  res.status(201).json({ ok: true });
});

servicesRouter.get("/aspirations", requireWarga, (_req, res) => {
  const rows = db.prepare("SELECT id,category,scope,title,background,solution,status,supports,agenda_event_id,created_at FROM aspirations ORDER BY supports DESC, created_at DESC").all();
  res.json({ aspirations: rows });
});

servicesRouter.post("/aspirations/:id/support", requireActive, (req, res) => {
  db.prepare("UPDATE aspirations SET supports = supports + 1 WHERE id=?").run(Number(req.params.id));
  res.json({ ok: true });
});

servicesRouter.post("/aspirations/:id/status", requireRole("ketua"), (req: AuthedRequest, res) => {
  const schema = z.object({ status: z.enum(["DITAMPUNG", "DIBAHAS", "DIADOPSI", "DIARSIPKAN"]), note: z.string().optional() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Status tidak valid" });
  const id = Number(req.params.id);
  db.prepare("UPDATE aspirations SET status=? WHERE id=?").run(parsed.data.status, id);
  const a = db.prepare("SELECT family_id, title FROM aspirations WHERE id=?").get(id) as any;
  if (a) db.prepare("INSERT INTO notifications (user_id,tab,title,body,created_at) SELECT id,'INFO',?,?,? FROM residents WHERE family_id=?").run(`Aspirasi: ${parsed.data.status}`, `"${a.title}"${parsed.data.note ? " — " + parsed.data.note : ""}`, Date.now(), a.family_id);
  appendAudit(String(req.user!.uid), "UPDATE_ASPIRATION", `asp#${id}`, parsed.data.status);
  res.json({ ok: true });
});

// ================= SURAT RESMI =================

servicesRouter.post("/letters", requireActive, (req: AuthedRequest, res) => {
  const schema = z.object({
    code: z.enum(["SPeng", "SKet", "SR"]),
    type: z.string().min(2),
    applicant_name: z.string().min(2),
    purpose: z.string().min(2),
    needed_date: z.string().optional(),
    format: z.enum(["PDF", "FISIK"]).default("PDF"),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Data surat tidak valid" });
  const d = parsed.data;
  const me = db.prepare("SELECT family_id FROM residents WHERE id=?").get(req.user!.uid) as any;
  db.prepare(
    `INSERT INTO letters (code,type,applicant_name,family_id,requester_id,purpose,needed_date,format,status,created_at)
     VALUES (?,?,?,?,?,?,?,?, 'DIAJUKAN', ?)`,
  ).run(d.code, d.type, d.applicant_name, me.family_id, req.user!.uid, d.purpose, d.needed_date ?? null, d.format, Date.now());
  appendAudit(String(req.user!.uid), "REQUEST_LETTER", d.type, "DIAJUKAN");
  res.status(201).json({ ok: true });
});

servicesRouter.get("/letters/mine", requireWarga, (req: AuthedRequest, res) => {
  const rows = db.prepare("SELECT id,number,code,type,status,format,qr_hash,created_at,issued_at FROM letters WHERE requester_id=? ORDER BY created_at DESC").all(req.user!.uid);
  res.json({ letters: rows });
});

servicesRouter.get("/letters", requireRole("ketua"), (_req, res) => {
  const rows = db.prepare("SELECT * FROM letters ORDER BY created_at DESC").all();
  res.json({ letters: rows });
});

servicesRouter.post("/letters/:id/issue", requireRole("ketua"), requirePin, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const l = db.prepare("SELECT * FROM letters WHERE id=?").get(id) as any;
  if (!l) return res.status(404).json({ error: "Surat tidak ditemukan" });
  const prof = rtProfile();
  const year = new Date().getFullYear();
  const seq = ((db.prepare("SELECT COUNT(*) c FROM letters WHERE status='TERBIT' AND strftime('%Y', datetime(issued_at/1000,'unixepoch'))=?").get(String(year)) as any).c) + 1;
  const month = ROMAN[new Date().getMonth() + 1];
  const number = `${String(seq).padStart(3, "0")}/${l.code}/RT.${prof.rt}-RW.${prof.rw}/${month}/${year}`;
  const qrHash = sha256(`${number}|${l.applicant_name}|${Date.now()}`).slice(0, 32);
  db.prepare("UPDATE letters SET status='TERBIT', number=?, qr_hash=?, issued_at=? WHERE id=?").run(number, qrHash, Date.now(), id);
  db.prepare("INSERT INTO notifications (user_id,tab,title,body,created_at) VALUES (?,?,?,?,?)").run(l.requester_id, "INFO", "Surat terbit", `${l.type} No. ${number} siap diunduh (PDF ber-QR).`, Date.now());
  appendAudit(String(req.user!.uid), "ISSUE_LETTER", number, "TERBIT");
  res.json({ ok: true, number, qr_hash: qrHash });
});

// ================= DOKUMENTASI KEGIATAN (GALERI) =================
servicesRouter.get("/gallery", requireWarga, (_req, res) => {
  const rows = db.prepare("SELECT id,title,caption,emoji,photo,event_id,taken_at FROM gallery ORDER BY taken_at DESC").all();
  res.json({ gallery: rows });
});

servicesRouter.post("/gallery", requireRole("ketua"), (req: AuthedRequest, res) => {
  const schema = z.object({
    title: z.string().min(2),
    caption: z.string().optional(),
    photo: z.string().min(10), // data URL foto terkompresi
    taken_at: z.string().optional(),
    event_id: z.number().int().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Judul & foto wajib" });
  const d = parsed.data;
  db.prepare("INSERT INTO gallery (title,caption,photo,event_id,taken_at,created_at) VALUES (?,?,?,?,?,?)")
    .run(d.title, d.caption ?? null, d.photo, d.event_id ?? null, d.taken_at ?? new Date().toISOString().slice(0, 16).replace("T", " "), Date.now());
  appendAudit(String(req.user!.uid), "ADD_GALLERY", d.title, "OK");
  res.status(201).json({ ok: true });
});

// ================= PENGUMUMAN RT =================
servicesRouter.post("/announcements", requireRole("ketua"), (req: AuthedRequest, res) => {
  const schema = z.object({
    title: z.string().min(3),
    body: z.string().min(3),
    category: z.string().optional(),
    pinned: z.boolean().default(false),
    days: z.number().int().min(1).max(90).default(14),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Judul & isi pengumuman wajib" });
  const d = parsed.data;
  db.prepare("INSERT INTO announcements (title,body,category,pinned,expires_at,created_at) VALUES (?,?,?,?,?,?)")
    .run(d.title, d.body, d.category ?? "Umum", d.pinned ? 1 : 0, Date.now() + d.days * 86400000, Date.now());
  // Sebar notifikasi info ke seluruh warga aktif.
  db.prepare("INSERT INTO notifications (user_id,tab,title,body,created_at) SELECT id,'INFO',?,?,? FROM residents WHERE role='warga' AND status='ACTIVE'").run(`📢 ${d.title}`, d.body, Date.now());
  appendAudit(String(req.user!.uid), "ANNOUNCE", d.title, "OK");
  res.status(201).json({ ok: true });
});

/** Minta revisi berkas surat (kembalikan ke pemohon dgn alasan). */
servicesRouter.post("/letters/:id/revisi", requireRole("ketua"), (req: AuthedRequest, res) => {
  const schema = z.object({ reason: z.string().min(3) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Alasan revisi wajib diisi" });
  const id = Number(req.params.id);
  const l = db.prepare("SELECT requester_id, type FROM letters WHERE id=?").get(id) as any;
  if (!l) return res.status(404).json({ error: "Surat tidak ditemukan" });
  db.prepare("UPDATE letters SET status='REVISI' WHERE id=?").run(id);
  db.prepare("INSERT INTO notifications (user_id,tab,title,body,created_at) VALUES (?,?,?,?,?)").run(l.requester_id, "ACTION", "Surat perlu revisi", `${l.type}: ${parsed.data.reason}`, Date.now());
  appendAudit(String(req.user!.uid), "LETTER_REVISI", `letter#${id}`, "REVISI");
  res.json({ ok: true });
});

/** Verifikasi publik dokumen ber-QR (Zero-Trust, tanpa NIK/KK). */
servicesRouter.get("/letters/verify/:hash", (req, res) => {
  const l = db.prepare("SELECT number,type,issued_at,status FROM letters WHERE qr_hash=?").get(req.params.hash) as any;
  if (!l || l.status !== "TERBIT") return res.status(404).json({ valid: false });
  res.json({ valid: true, number: l.number, type: l.type, issued_at: l.issued_at, issuer: "Pengurus RT" });
});
