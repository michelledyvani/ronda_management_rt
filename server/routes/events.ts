import { Router } from "express";
import { z } from "zod";
import { db } from "../db.ts";
import { eventQrToken, verifyEventQr, sha256 } from "../crypto.ts";
import QRCode from "qrcode";
import { appendAudit } from "../chain.ts";
import { authenticate, requireRole, requireActive, requireWarga, type AuthedRequest } from "../middleware.ts";
import { requirePin } from "../pin.ts";
import { getWargaMetrics } from "../wargaMetrics.ts";

export const eventsRouter = Router();
eventsRouter.use(authenticate);

function getEventAttendanceCounts(eventId: number) {
  const countRsvp = (statuses: string[]) => {
    const placeholders = statuses.map(() => "?").join(",");
    return Number(
      (db.prepare(`SELECT COUNT(*) c FROM event_rsvps WHERE event_id=? AND status IN (${placeholders})`).get(eventId, ...statuses) as any)?.c ?? 0,
    );
  };
  const hadir = countRsvp(["HADIR"]);
  const telat = countRsvp(["TELAT"]);
  const belum = countRsvp(["BELUM_PASTIKAN", "MUNGKIN"]);
  const tidak = countRsvp(["TIDAK"]);
  const checkins = Number((db.prepare("SELECT COUNT(*) c FROM event_checkins WHERE event_id=?").get(eventId) as any)?.c ?? 0);
  return {
    hadir,
    telat,
    belum,
    mungkin: belum,
    tidak,
    totalRsvp: hadir + telat + belum + tidak,
    checkins,
  };
}

/** Daftar kegiatan + konfirmasi kehadiran (alasan & pengingat) + bukti presensi & statistik kehadiran (terisolasi per RT). */
eventsRouter.get("/", requireWarga, (req: AuthedRequest, res) => {
  const me = db.prepare("SELECT family_id, rt_code FROM residents WHERE id=?").get(req.user!.uid) as any;
  const fid = me?.family_id ?? null;
  const rtCode = me?.rt_code?.trim() || "RT.14-RW.13";
  const totalKK = Number((db.prepare("SELECT COUNT(*) c FROM families WHERE status='ACTIVE' AND COALESCE(rt_code,'RT.14-RW.13')=?").get(rtCode) as any)?.c ?? 0);
  const rows = db.prepare("SELECT * FROM events WHERE COALESCE(rt_code,'RT.14-RW.13')=? ORDER BY date DESC").all(rtCode) as any[];
  const out = rows.map((e) => {
    const rsvp = fid ? (db.prepare("SELECT status, reason, remind_me FROM event_rsvps WHERE event_id=? AND family_id=?").get(e.id, fid) as any) : null;
    const chk = fid ? (db.prepare("SELECT checked_at, method FROM event_checkins WHERE event_id=? AND family_id=?").get(e.id, fid) as any) : null;
    const min = db.prepare("SELECT status, summary FROM meeting_minutes WHERE event_id=? ORDER BY id DESC LIMIT 1").get(e.id) as any;
    const docCount = Number((db.prepare("SELECT COUNT(*) c FROM gallery WHERE event_id=?").get(e.id) as any)?.c ?? 0);
    const proofCode = chk && fid
      ? `PRS-${String(e.id).padStart(2, "0")}-${String(fid).padStart(3, "0")}-${String(chk.checked_at).slice(-4)}`
      : null;
    const myRsvpNorm = rsvp?.status === "MUNGKIN" ? "BELUM_PASTIKAN" : (rsvp?.status ?? null);
    return {
      ...e,
      myRsvp: myRsvpNorm,
      myRsvpReason: rsvp?.reason ?? null,
      myRemindMe: Boolean(rsvp?.remind_me),
      checkedIn: !!chk,
      checkedAt: chk?.checked_at ?? null,
      checkinMethod: chk?.method ?? null,
      checkinProofCode: proofCode,
      minutesStatus: min?.status ?? null,
      hasMinutes: Boolean(min?.status === "FINAL"),
      docCount,
      invitedKK: totalKK,
      attendance: getEventAttendanceCounts(e.id),
    };
  });
  res.json({ events: out });
});

/** Rekap kehadiran kegiatan pribadi warga (sumber data sama dengan kartu KPI Kehadiran Kegiatan). */
eventsRouter.get("/my-attendance", requireWarga, (req: AuthedRequest, res) => {
  const { kehadiran } = getWargaMetrics(req.user!.uid);
  const me = db.prepare("SELECT family_id FROM residents WHERE id=?").get(req.user!.uid) as any;
  const fid = me?.family_id ?? null;
  const enriched = kehadiran.items.map((item) => {
    const evFull = db.prepare("SELECT agenda, pj_name, pj_role, requires_minutes FROM events WHERE id=?").get(item.id) as any;
    const rsvp = fid
      ? (db.prepare("SELECT status, reason, remind_me FROM event_rsvps WHERE event_id=? AND family_id=?").get(item.id, fid) as any)
      : null;
    return {
      ...item,
      agenda: evFull?.agenda ?? null,
      pj_name: evFull?.pj_name ?? null,
      pj_role: evFull?.pj_role ?? null,
      requires_minutes: evFull?.requires_minutes ?? 0,
      my_rsvp: rsvp?.status === "MUNGKIN" ? "BELUM_PASTIKAN" : (rsvp?.status ?? item.my_rsvp),
      my_rsvp_reason: rsvp?.reason ?? null,
      my_remind_me: Boolean(rsvp?.remind_me),
      attendance: getEventAttendanceCounts(item.id),
    };
  });
  res.json({
    attendedCount: kehadiran.attendedCount,
    totalFinished: kehadiran.totalFinished,
    percentage: kehadiran.percentage,
    targetPct: 60,
    events: enriched,
  });
});

eventsRouter.post("/:id/rsvp", requireActive, (req: AuthedRequest, res) => {
  const schema = z.object({
    status: z.enum(["HADIR", "TELAT", "TIDAK", "BELUM_PASTIKAN", "MUNGKIN"]),
    reason: z.string().trim().max(300).optional(),
    remind_me: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Status konfirmasi kehadiran tidak valid" });
  const rawStatus = parsed.data.status;
  const normStatus = rawStatus === "MUNGKIN" ? "BELUM_PASTIKAN" : rawStatus;
  const reason = (parsed.data.reason ?? "").trim();

  if ((normStatus === "TIDAK" || normStatus === "BELUM_PASTIKAN") && reason.length < 3) {
    return res.status(400).json({
      error: normStatus === "TIDAK"
        ? "Mohon tuliskan alasan tidak hadir (minimal 3 karakter)."
        : "Mohon tuliskan alasan belum bisa menentukan kehadiran (minimal 3 karakter).",
    });
  }

  const me = db.prepare("SELECT family_id FROM residents WHERE id=?").get(req.user!.uid) as any;
  const eventId = Number(req.params.id);
  const ev = db.prepare("SELECT id, title, date, start_time, status FROM events WHERE id=?").get(eventId) as any;
  if (!ev) return res.status(404).json({ error: "Kegiatan tidak ditemukan" });
  if (ev.status === "BERLANGSUNG" || ev.status === "SELESAI" || ev.status === "TERARSIP") {
    return res.status(409).json({ error: "Konfirmasi kehadiran terkunci (kegiatan sudah berlangsung/selesai)." });
  }

  // Fitur "Ingatkan Saya" hanya berlaku bila warga memilih selain Tidak Hadir.
  const remindMe = normStatus === "TIDAK" ? 0 : (parsed.data.remind_me ? 1 : 0);
  const now = Date.now();
  db.prepare(
    `INSERT INTO event_rsvps (event_id,family_id,status,reason,remind_me,updated_at) VALUES (?,?,?,?,?,?)
     ON CONFLICT(event_id,family_id) DO UPDATE SET status=excluded.status, reason=excluded.reason, remind_me=excluded.remind_me, updated_at=excluded.updated_at`,
  ).run(eventId, me.family_id, normStatus, reason || null, remindMe, now);

  if (remindMe) {
    db.prepare("INSERT INTO notifications (user_id,tab,title,body,created_at) VALUES (?,?,?,?,?)").run(
      req.user!.uid,
      "INFO",
      `Pengingat kegiatan: ${ev.title}`,
      `Pengingat aktif untuk "${ev.title}" pada ${ev.date}${ev.start_time ? ` pukul ${ev.start_time} WIB` : ""}.`,
      now,
    );
  }

  appendAudit(String(req.user!.uid), "RSVP_EVENT", `event#${eventId}`, normStatus);
  res.json({ ok: true, status: normStatus, reason: reason || null, remind_me: Boolean(remindMe) });
});

/** Presensi QR / Kode Teks: 1 keluarga = 1 check-in, status otomatis menjadi Hadir. */
eventsRouter.post("/:id/checkin", requireActive, (req: AuthedRequest, res) => {
  const schema = z.object({
    token: z.string().trim().min(4, "Kode presensi wajib diisi"),
    method: z.enum(["QR", "KODE"]).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Kode presensi tidak valid" });
  const id = Number(req.params.id);
  const ev = db.prepare("SELECT * FROM events WHERE id=?").get(id) as any;
  if (!ev) return res.status(404).json({ error: "Kegiatan tidak ditemukan" });
  if (ev.status !== "BERLANGSUNG") return res.status(409).json({ error: "Presensi hanya tersedia saat kegiatan sedang berlangsung." });
  const raw = parsed.data.token.includes(":") ? parsed.data.token.split(":")[1] : parsed.data.token;
  if (!verifyEventQr(id, raw, ev.qr_window ?? 45)) {
    return res.status(410).json({ error: "QR / kode presensi kedaluwarsa, pindai ulang atau minta kode terbaru dari pengurus." });
  }
  const me = db.prepare("SELECT family_id FROM residents WHERE id=?").get(req.user!.uid) as any;
  const dup = db.prepare("SELECT 1 FROM event_checkins WHERE event_id=? AND family_id=?").get(id, me.family_id);
  if (dup) return res.status(409).json({ error: "Anda sudah tercatat hadir untuk kegiatan ini." });
  const now = Date.now();
  const method = parsed.data.method ?? (parsed.data.token.includes(":") ? "QR" : "KODE");
  db.prepare("INSERT INTO event_checkins (event_id,family_id,method,checked_at) VALUES (?,?,?,?)").run(id, me.family_id, method, now);
  const proofCode = `PRS-${String(id).padStart(2, "0")}-${String(me.family_id).padStart(3, "0")}-${String(now).slice(-4)}`;
  appendAudit(String(req.user!.uid), "CHECKIN", `event#${id}`, method);
  res.json({ ok: true, checkedIn: true, method, proofCode, checkedAt: now });
});

eventsRouter.get("/:id/attendance", requireWarga, (req, res) => {
  res.json(getEventAttendanceCounts(Number(req.params.id)));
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
    pj_name: z.string().trim().optional(),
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
  const ketuaRow = db.prepare("SELECT full_name FROM residents WHERE id=?").get(req.user!.uid) as { full_name?: string } | undefined;
  const effectivePj = (d.pj_name && d.pj_name.length >= 2) ? d.pj_name : (ketuaRow?.full_name ?? "Ketua RT");
  const info = db
    .prepare(
      `INSERT INTO events (title,category,agenda,outcome,date,start_time,end_time,rsvp_deadline,location,maps_url,participant_group,mandatory,quota,pj_name,pj_role,pj_wa,deputy,notulis,qr_enabled,qr_window,requires_minutes,status,created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?, 'TERJADWAL', ?)`,
    )
    .run(d.title, d.category, d.agenda ?? null, d.outcome ?? null, d.date, d.start_time ?? null, d.end_time ?? null, d.rsvp_deadline ?? null, d.location ?? null, d.maps_url ?? null, d.participant_group ?? null, d.mandatory ? 1 : 0, d.quota ?? null, effectivePj, d.pj_role ?? null, d.pj_wa ?? null, d.deputy ?? null, d.notulis ?? null, d.qr_enabled ? 1 : 0, d.qr_window, d.requires_minutes ? 1 : 0, Date.now());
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
  const id = Number(req.params.id);
  const ev = db.prepare("SELECT id, title, category, requires_minutes FROM events WHERE id=?").get(id) as any;
  if (!ev) return res.status(404).json({ error: "Kegiatan tidak ditemukan" });
  db.prepare("UPDATE events SET status='SELESAI' WHERE id=?").run(id);
  // Otomatis siapkan draf notulensi / evaluasi begitu acara/QR selesai agar langsung siap diisi Ketua RT.
  const hasMin = db.prepare("SELECT id FROM meeting_minutes WHERE event_id=? LIMIT 1").get(id);
  if (!hasMin) {
    db.prepare(
      "INSERT INTO meeting_minutes (event_id, summary, decisions, action_items, status, created_at) VALUES (?, '', '', '', 'DRAFT', ?)",
    ).run(id, Date.now());
  }
  appendAudit(String(req.user!.uid), "EVENT_STOP", `event#${id}`, "SELESAI");
  res.json({ ok: true, draftCreated: !hasMin });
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

// ---- NOTULEN / EVALUASI ----
eventsRouter.get("/:id/minutes", requireWarga, (req: AuthedRequest, res) => {
  const m = db.prepare("SELECT * FROM meeting_minutes WHERE event_id=? ORDER BY id DESC LIMIT 1").get(Number(req.params.id)) as any;
  if (!m) return res.json({ minutes: null });
  if (req.user!.role !== "ketua" && m.status !== "FINAL") return res.json({ minutes: null });
  res.json({ minutes: m });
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
