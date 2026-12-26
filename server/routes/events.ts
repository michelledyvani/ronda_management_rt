import { Router } from "express";
import { z } from "zod";
import { db } from "../db.ts";
import { eventQrToken, verifyEventQr, sha256 } from "../crypto.ts";
import QRCode from "qrcode";
import { appendAudit } from "../chain.ts";
import { authenticate, requireRole, requireActive, requireWarga, type AuthedRequest } from "../middleware.ts";
import { requirePin } from "../pin.ts";

export const eventsRouter = Router();
eventsRouter.use(authenticate);

/** Daftar kegiatan + RSVP milik warga. */
eventsRouter.get("/", requireWarga, (req: AuthedRequest, res) => {
  const me = db.prepare("SELECT family_id FROM residents WHERE id=?").get(req.user!.uid) as any;
  const rows = db.prepare("SELECT * FROM events ORDER BY date DESC").all() as any[];
  const out = rows.map((e) => {
    const rsvp = db.prepare("SELECT status FROM event_rsvps WHERE event_id=? AND family_id=?").get(e.id, me.family_id) as any;
    const checked = db.prepare("SELECT 1 FROM event_checkins WHERE event_id=? AND family_id=?").get(e.id, me.family_id);
    return { ...e, myRsvp: rsvp?.status ?? null, checkedIn: !!checked };
  });
  res.json({ events: out });
});

eventsRouter.post("/:id/rsvp", requireActive, (req: AuthedRequest, res) => {
  const schema = z.object({ status: z.enum(["HADIR", "MUNGKIN", "TIDAK"]) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Status RSVP tidak valid" });
  const me = db.prepare("SELECT family_id FROM residents WHERE id=?").get(req.user!.uid) as any;
  const ev = db.prepare("SELECT status FROM events WHERE id=?").get(Number(req.params.id)) as any;
  if (!ev) return res.status(404).json({ error: "Kegiatan tidak ditemukan" });
  if (ev.status === "BERLANGSUNG" || ev.status === "SELESAI")
    return res.status(409).json({ error: "RSVP terkunci (acara sudah berlangsung)." });
  db.prepare(
    `INSERT INTO event_rsvps (event_id,family_id,status) VALUES (?,?,?)
     ON CONFLICT(event_id,family_id) DO UPDATE SET status=excluded.status`,
  ).run(Number(req.params.id), me.family_id, parsed.data.status);
  res.json({ ok: true });
});

/** Presensi QR: 1 akun = 1 check-in. Menerima token QR dinamis atau kode teks. */
eventsRouter.post("/:id/checkin", requireActive, (req: AuthedRequest, res) => {
  const schema = z.object({ token: z.string().min(4) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Token QR tidak valid" });
  const id = Number(req.params.id);
  const ev = db.prepare("SELECT * FROM events WHERE id=?").get(id) as any;
  if (!ev) return res.status(404).json({ error: "Kegiatan tidak ditemukan" });
  if (ev.status !== "BERLANGSUNG") return res.status(409).json({ error: "Presensi hanya saat acara berlangsung." });
  const raw = parsed.data.token.includes(":") ? parsed.data.token.split(":")[1] : parsed.data.token;
  if (!verifyEventQr(id, raw, ev.qr_window ?? 45))
    return res.status(410).json({ error: "QR kedaluwarsa, pindai ulang kode terbaru." });
  const me = db.prepare("SELECT family_id FROM residents WHERE id=?").get(req.user!.uid) as any;
  const dup = db.prepare("SELECT 1 FROM event_checkins WHERE event_id=? AND family_id=?").get(id, me.family_id);
  if (dup) return res.status(409).json({ error: "Anda sudah check-in untuk acara ini." });
  db.prepare("INSERT INTO event_checkins (event_id,family_id,method,checked_at) VALUES (?,?,?,?)").run(id, me.family_id, "QR", Date.now());
  appendAudit(String(req.user!.uid), "CHECKIN", `event#${id}`, "OK");
  res.json({ ok: true });
});

eventsRouter.get("/:id/attendance", requireWarga, (req, res) => {
  const id = Number(req.params.id);
  const rsvp = (s: string) => (db.prepare("SELECT COUNT(*) c FROM event_rsvps WHERE event_id=? AND status=?").get(id, s) as any).c;
  const checkins = (db.prepare("SELECT COUNT(*) c FROM event_checkins WHERE event_id=?").get(id) as any).c;
  res.json({ hadir: rsvp("HADIR"), mungkin: rsvp("MUNGKIN"), tidak: rsvp("TIDAK"), checkins });
});

// ---- KETUA ----
eventsRouter.post("/", requireRole("ketua"), requirePin, (req: AuthedRequest, res) => {
  const schema = z.object({
    title: z.string().min(3),
    category: z.string().min(2),
    agenda: z.string().optional(),
    outcome: z.string().optional(),
    date: z.string(),
    start_time: z.string().optional(),
    end_time: z.string().optional(),
    rsvp_deadline: z.string().optional(),
    location: z.string().optional(),
    maps_url: z.string().optional(),
    participant_group: z.string().optional(),
    mandatory: z.boolean().default(false),
    quota: z.number().int().optional(),
    pj_name: z.string().min(2),
    pj_role: z.string().optional(),
    pj_wa: z.string().optional(),
    deputy: z.string().optional(),
    notulis: z.string().optional(),
    qr_enabled: z.boolean().default(true),
    qr_window: z.union([z.literal(30), z.literal(45), z.literal(60)]).default(45),
    requires_minutes: z.boolean().default(false),
    aspiration_ids: z.array(z.number().int()).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Data kegiatan tidak valid" });
  const d = parsed.data;
  const info = db
    .prepare(
      `INSERT INTO events (title,category,agenda,outcome,date,start_time,end_time,rsvp_deadline,location,maps_url,participant_group,mandatory,quota,pj_name,pj_role,pj_wa,deputy,notulis,qr_enabled,qr_window,requires_minutes,status,created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?, 'TERJADWAL', ?)`,
    )
    .run(d.title, d.category, d.agenda ?? null, d.outcome ?? null, d.date, d.start_time ?? null, d.end_time ?? null, d.rsvp_deadline ?? null, d.location ?? null, d.maps_url ?? null, d.participant_group ?? null, d.mandatory ? 1 : 0, d.quota ?? null, d.pj_name, d.pj_role ?? null, d.pj_wa ?? null, d.deputy ?? null, d.notulis ?? null, d.qr_enabled ? 1 : 0, d.qr_window, d.requires_minutes ? 1 : 0, Date.now());
  const eventId = Number(info.lastInsertRowid);
  appendAudit(String(req.user!.uid), "CREATE_EVENT", `event#${eventId}`, d.title);

  // Angkat aspirasi warga menjadi agenda rapat: tautkan, tandai DIBAHAS, beri tahu pengusul.
  if (d.aspiration_ids?.length) {
    const when = [d.date, d.start_time].filter(Boolean).join(" ");
    for (const aid of d.aspiration_ids) {
      const a = db.prepare("SELECT family_id, title FROM aspirations WHERE id=?").get(aid) as any;
      if (!a) continue;
      db.prepare("UPDATE aspirations SET status='DIBAHAS', agenda_event_id=? WHERE id=?").run(eventId, aid);
      if (a.family_id)
        db.prepare("INSERT INTO notifications (user_id,tab,title,body,created_at) SELECT id,'INFO',?,?,? FROM residents WHERE family_id=?")
          .run("Aspirasi masuk agenda rapat", `Aspirasi Anda "${a.title}" akan dibahas pada "${d.title}"${when ? " (" + when + ")" : ""}.`, Date.now(), a.family_id);
      appendAudit(String(req.user!.uid), "ASPIRATION_TO_AGENDA", `asp#${aid}`, `event#${eventId}`);
    }
  }
  res.status(201).json({ ok: true, id: eventId });
});

eventsRouter.post("/:id/start", requireRole("ketua"), (req: AuthedRequest, res) => {
  db.prepare("UPDATE events SET status='BERLANGSUNG' WHERE id=?").run(Number(req.params.id));
  appendAudit(String(req.user!.uid), "EVENT_START", `event#${req.params.id}`, "BERLANGSUNG");
  res.json({ ok: true });
});

eventsRouter.post("/:id/stop", requireRole("ketua"), (req: AuthedRequest, res) => {
  db.prepare("UPDATE events SET status='SELESAI' WHERE id=?").run(Number(req.params.id));
  appendAudit(String(req.user!.uid), "EVENT_STOP", `event#${req.params.id}`, "SELESAI");
  res.json({ ok: true });
});

/** Token QR dinamis berotasi (polling tiap beberapa detik oleh layar pengurus). */
eventsRouter.get("/:id/qr", requireRole("ketua"), async (req, res) => {
  const id = Number(req.params.id);
  const ev = db.prepare("SELECT qr_window FROM events WHERE id=?").get(id) as any;
  if (!ev) return res.status(404).json({ error: "Tidak ditemukan" });
  const { token, expiresAt } = eventQrToken(id, ev.qr_window ?? 45);
  const checkins = (db.prepare("SELECT COUNT(*) c FROM event_checkins WHERE event_id=?").get(id) as any).c;
  const qrDataUrl = await QRCode.toDataURL(`${id}:${token}`, { margin: 1, width: 320, color: { dark: "#175B49", light: "#FFFFFF" } });
  res.json({ token, expiresAt, window: ev.qr_window ?? 45, checkins, qrDataUrl });
});

// ---- NOTULEN ----
eventsRouter.get("/:id/minutes", requireActive, (req, res) => {
  const m = db.prepare("SELECT * FROM meeting_minutes WHERE event_id=? ORDER BY id DESC LIMIT 1").get(Number(req.params.id));
  res.json({ minutes: m ?? null });
});

eventsRouter.post("/:id/minutes", requireRole("ketua"), (req: AuthedRequest, res) => {
  const schema = z.object({ summary: z.string().min(3), decisions: z.string().optional(), action_items: z.string().optional() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Ringkasan notulen wajib diisi" });
  const id = Number(req.params.id);
  const existing = db.prepare("SELECT id,status FROM meeting_minutes WHERE event_id=? ORDER BY id DESC LIMIT 1").get(id) as any;
  if (existing?.status === "FINAL") return res.status(409).json({ error: "Notulen sudah final & terkunci." });
  if (existing) {
    db.prepare("UPDATE meeting_minutes SET summary=?, decisions=?, action_items=? WHERE id=?").run(parsed.data.summary, parsed.data.decisions ?? null, parsed.data.action_items ?? null, existing.id);
  } else {
    db.prepare("INSERT INTO meeting_minutes (event_id,summary,decisions,action_items,status,created_at) VALUES (?,?,?,?, 'DRAFT', ?)").run(id, parsed.data.summary, parsed.data.decisions ?? null, parsed.data.action_items ?? null, Date.now());
  }
  res.json({ ok: true });
});

eventsRouter.post("/:id/minutes/finalize", requireRole("ketua"), requirePin, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const m = db.prepare("SELECT * FROM meeting_minutes WHERE event_id=? ORDER BY id DESC LIMIT 1").get(id) as any;
  if (!m) return res.status(404).json({ error: "Notulen belum ada" });
  if (m.status === "FINAL") return res.status(409).json({ error: "Sudah final" });
  const checksum = sha256(`${m.summary}|${m.decisions}|${m.action_items}|${id}`);
  db.prepare("UPDATE meeting_minutes SET status='FINAL', checksum=?, finalized_at=? WHERE id=?").run(checksum, Date.now(), m.id);
  db.prepare("UPDATE events SET status='TERARSIP' WHERE id=?").run(id);
  appendAudit(String(req.user!.uid), "FINALIZE_MINUTES", `event#${id}`, checksum.slice(0, 12));
  res.json({ ok: true, checksum });
});

/** Arsip notulen final (pencarian + filter bulan) untuk warga. */
eventsRouter.get("/minutes/archive", requireWarga, (req, res) => {
  const q = String(req.query.q ?? "").toLowerCase();
  const rows = db
    .prepare(
      `SELECT m.id,m.summary,m.decisions,m.checksum,m.finalized_at,e.title,e.date,e.category
       FROM meeting_minutes m JOIN events e ON e.id=m.event_id
       WHERE m.status='FINAL' ORDER BY m.finalized_at DESC`,
    )
    .all() as any[];
  const filtered = q ? rows.filter((r) => (r.title + r.summary).toLowerCase().includes(q)) : rows;
  res.json({ minutes: filtered });
});
