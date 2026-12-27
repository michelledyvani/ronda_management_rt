import crypto from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { db } from "../db.ts";
import { hashPassword, checkPassword, verifyRefresh } from "../auth.ts";
import { sha256 } from "../crypto.ts";
import { ENV, IS_PROD } from "../env.ts";
import { sendOtpEmail } from "../mailer.ts";
import { appendAudit } from "../chain.ts";
import { authenticate, requireActive, requireWarga, type AuthedRequest } from "../middleware.ts";

// ---- Public router (tanpa autentikasi) untuk Landing Page ----
export const publicRouter = Router();

function maskApplicantName(name: string | null | undefined): string {
  const clean = String(name ?? "").trim();
  if (!clean) return "***";
  return clean
    .split(/\s+/)
    .map((part) => {
      if (part.length <= 1) return "*";
      if (part.length === 2) return `${part[0]}*`;
      return `${part.slice(0, 2)}${"*".repeat(Math.min(6, part.length - 2))}`;
    })
    .join(" ");
}

publicRouter.get("/profile", (_req, res) => {
  const p = (db.prepare("SELECT rt,rw,kelurahan,kecamatan,kota FROM rt_profile WHERE id=1").get() as any) ?? {};
  const ketua = db.prepare("SELECT full_name FROM residents WHERE role='ketua' ORDER BY id ASC LIMIT 1").get() as { full_name?: string } | undefined;
  res.json({ profile: { ...p, ketua_name: ketua?.full_name ?? "Ketua RT" } });
});

publicRouter.get("/gallery", (_req, res) => {
  const rows = db.prepare("SELECT title,caption,emoji,photo,taken_at FROM gallery ORDER BY taken_at DESC").all();
  res.json({ gallery: rows });
});

publicRouter.get("/stats", (_req, res) => {
  const kk = (db.prepare("SELECT COUNT(*) c FROM families WHERE status='ACTIVE'").get() as any).c;
  const events = (db.prepare("SELECT COUNT(*) c FROM events").get() as any).c;
  const letters = (db.prepare("SELECT COUNT(*) c FROM letters WHERE status='TERBIT'").get() as any).c;
  const inSum = (
    db
      .prepare("SELECT COALESCE(SUM(l.amount),0) s FROM cash_ledger l LEFT JOIN cash_accounts a ON a.id=l.account_id WHERE l.type='IN' AND COALESCE(a.active,1)=1")
      .get() as any
  ).s;
  const outSum = (
    db
      .prepare("SELECT COALESCE(SUM(l.amount),0) s FROM cash_ledger l LEFT JOIN cash_accounts a ON a.id=l.account_id WHERE l.type='OUT' AND COALESCE(a.active,1)=1")
      .get() as any
  ).s;
  const cashTotal = Math.max(0, Number(inSum) - Number(outSum));
  const activePockets = db
    .prepare("SELECT name, kind FROM cash_accounts WHERE active=1 ORDER BY id ASC LIMIT 4")
    .all();
  res.json({ kk, events, letters, cashTotal, activePockets });
});

/** Verifikasi publik surat ber-QR: nomor, jenis, tanggal, nama tersamar, status Valid/Dicabut. TANPA NIK & alamat. */
publicRouter.get("/letters/verify/:hash", (req, res) => {
  const l = db
    .prepare("SELECT number,type,applicant_name,issued_at,status,revoked_at,revoked_reason,issued_by_name,rt_code FROM letters WHERE qr_hash=?")
    .get(req.params.hash) as any;
  if (!l || (l.status !== "TERBIT" && l.status !== "DICABUT")) {
    return res.status(404).json({ found: false, valid: false, status: "TIDAK_DITEMUKAN" });
  }
  const prof = (db.prepare("SELECT rt,rw FROM rt_profile WHERE id=1").get() as any) ?? { rt: "14", rw: "13" };
  const isValid = l.status === "TERBIT";
  res.json({
    found: true,
    valid: isValid,
    status: isValid ? "VALID" : "DICABUT",
    number: l.number,
    type: l.type,
    issued_at: l.issued_at,
    revoked_at: l.status === "DICABUT" ? (l.revoked_at ?? null) : null,
    revoked_reason: l.status === "DICABUT" ? (l.revoked_reason ?? null) : null,
    applicant_masked: maskApplicantName(l.applicant_name),
    issuer: l.issued_by_name
      ? `${l.issued_by_name} (Ketua ${l.rt_code ?? `RT.${prof.rt}-RW.${prof.rw}`})`
      : `Ketua ${l.rt_code ?? `RT.${prof.rt}-RW.${prof.rw}`}`,
  });
});

// ---- Authenticated misc: notifications, announcements, calendar, profile ----
export const meRouter = Router();
meRouter.use(authenticate);

const AUDIT_SCOPES: Record<string, string[]> = {
  kas: ["UPLOAD_PROOF", "VERIFY_PAYMENT", "VERIFY_PAYMENT_BATCH", "PUBLISH_DUES", "CASH_ENTRY", "ACCOUNT_TOGGLE", "CREATE_ACCOUNT"],
  iuran_verif: ["VERIFY_PAYMENT", "VERIFY_PAYMENT_BATCH"],
  iuran_status: ["UPLOAD_PROOF", "VERIFY_PAYMENT", "VERIFY_PAYMENT_BATCH"],
  iuran_program: ["PUBLISH_DUES", "CASH_ENTRY", "ACCOUNT_TOGGLE", "CREATE_ACCOUNT"],
  laporan: ["CREATE_REPORT", "READ_REPORT", "ASSIGN_REPORT", "REPORT_PROGRESS", "CLOSE_REPORT"],
  aspirasi: ["CREATE_ASPIRATION", "SUPPORT_ASPIRATION", "UPDATE_ASPIRATION"],
  surat: ["REQUEST_LETTER", "RESUBMIT_LETTER", "REVIEW_LETTER", "ISSUE_LETTER", "LETTER_REVISI", "REJECT_LETTER", "REVOKE_LETTER"],
  kegiatan: ["CREATE_EVENT", "EVENT_START", "EVENT_STOP", "RSVP_EVENT", "CHECKIN", "FINALIZE_MINUTES", "ADD_GALLERY", "ASPIRATION_TO_AGENDA"],
  pengumuman: ["ANNOUNCE", "READ_ANNOUNCEMENT"],
  profil: ["LOGIN_OK", "PASSWORD_CHANGE_OTP", "PASSWORD_CHANGED", "PASSWORD_RESET", "SESSION_REVOKE"],
  warga: ["APPROVE_RESIDENT", "REJECT_RESIDENT", "REVEAL_NIK", "REVEAL_NIK_FAIL", "SET_RESIDENT_STATUS", "APPROVE_PHONE_CHANGE", "REJECT_PHONE_CHANGE"],
};

/** Jejak Audit: seluruh aktivitas milik pengguna sendiri (warga) / seluruh sistem (ketua).
 *  Mendukung ?scope=kas|laporan|aspirasi|surat untuk memfilter khusus modul terkait. */
meRouter.get("/activity", (req: AuthedRequest, res) => {
  const limit = Math.min(20, Number(req.query.limit ?? 8));
  const scope = String(req.query.scope ?? "");
  const target = String(req.query.target ?? "").trim();
  const scopeActions = AUDIT_SCOPES[scope] ?? null;

  const clauses: string[] = [];
  const args: any[] = [];

  if (scopeActions) {
    clauses.push(`action IN (${scopeActions.map(() => "?").join(",")})`);
    args.push(...scopeActions);
  }
  if (target) {
    clauses.push("target = ?");
    args.push(target);
  }

  let rows: any[];
  if (req.user!.role === "ketua") {
    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    rows = db
      .prepare(`SELECT actor, action, target, status, created_at FROM audit_logs ${where} ORDER BY seq DESC LIMIT ?`)
      .all(...args, limit) as any[];
  } else {
    const me = db.prepare("SELECT email FROM residents WHERE id=?").get(req.user!.uid) as { email?: string } | undefined;
    const actors = [String(req.user!.uid), ...(me?.email ? [me.email] : [])];
    clauses.unshift(`actor IN (${actors.map(() => "?").join(",")})`);
    const where = `WHERE ${clauses.join(" AND ")}`;
    rows = db
      .prepare(`SELECT actor, action, target, status, created_at FROM audit_logs ${where} ORDER BY seq DESC LIMIT ?`)
      .all(...actors, ...args, limit) as any[];
  }
  // Non-repudiation (CIA): setiap jejak diberi pelaku + waktu presisi; anonimitas pelapor tetap dijaga.
  const cache = new Map<string, string>();
  const resolveName = (actor: string) => {
    if (cache.has(actor)) return cache.get(actor)!;
    let r: any;
    if (/^\d+$/.test(actor)) r = db.prepare("SELECT full_name, role FROM residents WHERE id=?").get(Number(actor));
    else if (actor.includes("@")) r = db.prepare("SELECT full_name, role FROM residents WHERE email=?").get(actor);
    const name = !r ? "Sistem" : r.role === "ketua" ? `${r.full_name} (Ketua RT)` : r.full_name;
    cache.set(actor, name);
    return name;
  };
  const activity = rows.map((r) => {
    let actor_name = resolveName(r.actor);
    if (r.action === "CREATE_REPORT") {
      const rep = db.prepare("SELECT anonymous FROM reports WHERE ticket_code=?").get(r.target) as any;
      if (rep?.anonymous) actor_name = "Warga (anonim)";
    } else if (r.action === "CREATE_ASPIRATION") {
      const asp = db.prepare("SELECT anonymous FROM aspirations WHERE title=? ORDER BY id DESC LIMIT 1").get(r.target) as any;
      if (asp?.anonymous) actor_name = "Warga (anonim)";
    }
    return { action: r.action, target: r.target, status: r.status, created_at: r.created_at, actor_name };
  });
  res.json({ activity });
});

meRouter.get("/notifications", (req: AuthedRequest, res) => {
  const rows = db.prepare("SELECT id,tab,title,body,read,created_at FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 50").all(req.user!.uid);
  res.json({ notifications: rows });
});

meRouter.post("/notifications/:id/read", (req: AuthedRequest, res) => {
  db.prepare("UPDATE notifications SET read=1 WHERE id=? AND user_id=?").run(Number(req.params.id), req.user!.uid);
  res.json({ ok: true });
});

function calcAge(birthDate?: string | null): number | null {
  if (!birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return null;
  const [y, m, d] = birthDate.split("-").map(Number);
  const now = new Date();
  let age = now.getFullYear() - y;
  const monthDiff = now.getMonth() + 1 - m;
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < d)) age--;
  return age >= 0 && age <= 130 ? age : null;
}

function parseSessionDeviceLabel(uaRaw?: string | null): string {
  const ua = String(uaRaw ?? "");
  if (!ua || ua === "unknown") return "Perangkat Tidak Dikenal";
  let browser = "Peramban";
  if (/Edg\//i.test(ua)) browser = "Microsoft Edge";
  else if (/OPR\/|Opera/i.test(ua)) browser = "Opera";
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = "Google Chrome";
  else if (/Firefox\//i.test(ua)) browser = "Mozilla Firefox";
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = "Safari";

  let os = "Perangkat";
  let form = "Komputer";
  if (/iPhone/i.test(ua)) { os = "iPhone (iOS)"; form = "Ponsel"; }
  else if (/iPad/i.test(ua)) { os = "iPad (iPadOS)"; form = "Tablet"; }
  else if (/Android/i.test(ua)) { os = "Android"; form = /Mobile/i.test(ua) ? "Ponsel" : "Tablet"; }
  else if (/Windows NT/i.test(ua)) { os = "Windows"; form = "Komputer"; }
  else if (/Mac OS X|Macintosh/i.test(ua)) { os = "macOS"; form = "Komputer"; }
  else if (/Linux/i.test(ua)) { os = "Linux"; form = "Komputer"; }
  return `${browser} · ${os} (${form})`;
}

/** Data keluarga milik warga sendiri: HANYA alamat rumah, nama anggota, dan usia (tanpa NIK & No. KK). */
meRouter.get("/family", requireWarga, (req: AuthedRequest, res) => {
  const me = db.prepare("SELECT family_id, address_block FROM residents WHERE id=?").get(req.user!.uid) as any;
  const prof = (db.prepare("SELECT rt, rw, kelurahan, kota FROM rt_profile WHERE id=1").get() as any) ?? {
    rt: "14",
    rw: "13",
    kelurahan: "Sidotopo Wetan",
    kota: "Surabaya",
  };
  if (!me?.family_id) {
    const address = [me?.address_block, `RT ${prof.rt} / RW ${prof.rw}`, prof.kelurahan ? `Kel. ${prof.kelurahan}` : null, prof.kota]
      .filter(Boolean)
      .join(", ");
    return res.json({ address, family: null, members: [] });
  }
  const fam = db.prepare("SELECT id, gang, head_name FROM families WHERE id=?").get(me.family_id) as any;
  const address = [
    me?.address_block || fam?.gang,
    `RT ${prof.rt} / RW ${prof.rw}`,
    prof.kelurahan ? `Kel. ${prof.kelurahan}` : null,
    prof.kota,
  ]
    .filter(Boolean)
    .join(", ");
  const rows = db
    .prepare("SELECT id, full_name, birth_date FROM residents WHERE family_id=? AND (status='ACTIVE' OR id=?) ORDER BY id ASC")
    .all(me.family_id, req.user!.uid) as Array<{ id: number; full_name: string; birth_date: string | null }>;
  const regRows = db
    .prepare("SELECT id, full_name, birth_date FROM family_members WHERE family_id=? ORDER BY id ASC")
    .all(me.family_id) as Array<{ id: number; full_name: string; birth_date: string | null }>;
  const seen = new Set(rows.map((m) => String(m.full_name ?? "").trim().toLowerCase()));
  const members: Array<{ id: number; full_name: string; age: number | null }> = rows.map((m) => ({
    id: m.id,
    full_name: m.full_name,
    age: calcAge(m.birth_date),
  }));
  for (const rm of regRows) {
    const k = String(rm.full_name ?? "").trim().toLowerCase();
    if (k && !seen.has(k)) {
      seen.add(k);
      members.push({ id: 100000 + rm.id, full_name: rm.full_name, age: calcAge(rm.birth_date) });
    }
  }
  if (fam?.head_name && !seen.has(String(fam.head_name).trim().toLowerCase())) {
    members.unshift({ id: 0, full_name: fam.head_name, age: null });
  }
  res.json({ address, family: fam ? { gang: fam.gang } : null, members });
});

meRouter.get("/announcements", requireWarga, (req: AuthedRequest, res) => {
  const now = Date.now();
  const includeExpired = req.query.include_expired === "1" || req.user!.role === "ketua";
  const whereClause = includeExpired ? "" : "WHERE a.expires_at IS NULL OR a.expires_at > ?";
  const params = includeExpired ? [req.user!.uid] : [req.user!.uid, now];
  const rows = db
    .prepare(
      `SELECT a.id, a.title, a.body, a.category, a.pinned, a.created_at, a.expires_at,
              ar.read_at,
              (SELECT COUNT(*) FROM announcement_reads r WHERE r.announcement_id = a.id) AS read_count
       FROM announcements a
       LEFT JOIN announcement_reads ar ON ar.announcement_id = a.id AND ar.user_id = ?
       ${whereClause}
       ORDER BY a.pinned DESC, a.created_at DESC`,
    )
    .all(...params) as any[];
  const announcements = rows.map((r) => ({
    ...r,
    read_count: Number(r.read_count ?? 0),
    is_read: r.read_at != null,
    is_expired: r.expires_at != null && Number(r.expires_at) <= now,
  }));
  res.json({ announcements });
});

meRouter.post("/announcements/:id/read", (req: AuthedRequest, res) => {
  const annId = Number(req.params.id);
  const ann = db.prepare("SELECT id, title FROM announcements WHERE id=?").get(annId) as any;
  if (!ann) return res.status(404).json({ error: "Pengumuman tidak ditemukan" });
  const markRead = req.body?.read !== false;
  if (markRead) {
    db.prepare(
      "INSERT INTO announcement_reads (announcement_id, user_id, read_at) VALUES (?,?,?) ON CONFLICT(announcement_id, user_id) DO UPDATE SET read_at=excluded.read_at",
    ).run(annId, req.user!.uid, Date.now());
    appendAudit(String(req.user!.uid), "READ_ANNOUNCEMENT", `pengumuman#${annId}`, "READ");
  } else {
    db.prepare("DELETE FROM announcement_reads WHERE announcement_id=? AND user_id=?").run(annId, req.user!.uid);
  }
  res.json({ ok: true, is_read: markRead });
});

/** Kalender terpadu: kegiatan + jatuh tempo iuran + pengumuman (dengan detail interaktif untuk warga). */
meRouter.get("/calendar", requireWarga, (req: AuthedRequest, res) => {
  const events = db
    .prepare("SELECT id,title,date,start_time,end_time,location,category,mandatory,status FROM events ORDER BY date ASC")
    .all() as any[];

  const me = req.user!.role === "warga"
    ? (db.prepare("SELECT family_id FROM residents WHERE id=?").get(req.user!.uid) as any)
    : null;
  const fid = me?.family_id ?? null;

  const items: any[] = events.map((e) => {
    const rsvp = fid ? (db.prepare("SELECT status FROM event_rsvps WHERE event_id=? AND family_id=?").get(e.id, fid) as any) : null;
    const chk = fid ? (db.prepare("SELECT checked_at, method FROM event_checkins WHERE event_id=? AND family_id=?").get(e.id, fid) as any) : null;
    const proofCode = chk && fid
      ? `PRS-${String(e.id).padStart(2, "0")}-${String(fid).padStart(3, "0")}-${String(chk.checked_at).slice(-4)}`
      : null;
    return {
      kind: "KEGIATAN",
      id: e.id,
      date: e.date,
      title: e.title,
      meta: [e.location, e.start_time ? `${e.start_time} WIB` : null].filter(Boolean).join(" · "),
      location: e.location,
      start_time: e.start_time,
      end_time: e.end_time,
      category: e.category,
      mandatory: !!e.mandatory,
      status: e.status,
      myRsvp: rsvp?.status ?? null,
      checkedIn: !!chk,
      checkedAt: chk?.checked_at ?? null,
      checkinMethod: chk?.method ?? null,
      checkinProofCode: proofCode,
    };
  });

  if (req.user!.role === "warga") {
    if (fid) {
      const dues = db
        .prepare(
          `SELECT i.id AS invoice_id, i.period, c.name, c.due_date, i.amount, i.status
           FROM invoices i JOIN dues_campaigns c ON c.id=i.campaign_id
           WHERE i.family_id=? AND i.status IN ('UNPAID','LATE','WAITING')
           ORDER BY i.period ASC`,
        )
        .all(fid) as any[];
      for (const d of dues) {
        const dueDate = /^\d{4}-\d{2}$/.test(d.period) ? `${d.period}-10` : d.due_date;
        items.push({
          kind: "IURAN",
          invoiceId: d.invoice_id,
          period: d.period,
          date: dueDate,
          title: `${d.name} (${d.period})`,
          meta: `Rp ${d.amount.toLocaleString("id-ID")}`,
          amount: d.amount,
          status: d.status,
        });
      }
    }

    const anns = db
      .prepare(
        `SELECT a.id, a.title, a.body, a.category, a.pinned, a.created_at, ar.read_at
         FROM announcements a
         LEFT JOIN announcement_reads ar ON ar.announcement_id = a.id AND ar.user_id = ?
         WHERE a.expires_at IS NULL OR a.expires_at > ?`,
      )
      .all(req.user!.uid, Date.now()) as any[];
    for (const a of anns) {
      const d = new Date(a.created_at);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      items.push({
        kind: "PENGUMUMAN",
        announcementId: a.id,
        date: iso,
        title: a.title,
        meta: a.category ?? "Pengumuman RT",
        body: a.body,
        pinned: !!a.pinned,
        is_read: a.read_at != null,
        status: a.read_at != null ? "READ" : "UNREAD",
      });
    }
  } else {
    const dues = db.prepare("SELECT name,due_date FROM dues_campaigns ORDER BY due_date DESC LIMIT 12").all() as any[];
    for (const d of dues) items.push({ kind: "IURAN", date: d.due_date, title: `Tempo: ${d.name}`, meta: "Jatuh tempo iuran", status: "" });
  }
  res.json({ items: items.filter((i) => i.date).sort((a, b) => a.date.localeCompare(b.date)) });
});

/** Beranda warga: ringkasan pusat aksi. */
meRouter.get("/home", requireWarga, (req: AuthedRequest, res) => {
  const me = db.prepare("SELECT * FROM residents WHERE id=?").get(req.user!.uid) as any;
  const outstanding = db.prepare("SELECT COALESCE(SUM(amount),0) s, COUNT(*) c FROM invoices WHERE family_id=? AND status IN ('UNPAID','LATE')").get(me.family_id) as any;
  const agenda = db.prepare("SELECT id,title,date,start_time,location,status FROM events WHERE status IN ('TERJADWAL','BERLANGSUNG') ORDER BY date ASC LIMIT 3").all();
  const reports = db.prepare("SELECT status, COUNT(*) c FROM reports WHERE reporter_id=? GROUP BY status").all(req.user!.uid) as any[];
  const liveEvent = db.prepare("SELECT id,title FROM events WHERE status='BERLANGSUNG' ORDER BY date DESC LIMIT 1").get();
  res.json({
    nickname: me.nickname ?? me.full_name,
    outstandingTotal: outstanding.s,
    outstandingCount: outstanding.c,
    agenda,
    reports,
    liveEvent: liveEvent ?? null,
  });
});

meRouter.patch("/profile", (req: AuthedRequest, res) => {
  // Warga (dan peran selain ketua) hanya boleh mengubah ukuran teks; ganti kata sandi warga wajib OTP.
  if (req.user!.role !== "ketua") {
    const schema = z.object({ text_size: z.enum(["normal", "besar"]) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(403).json({ error: "Data diri warga hanya dapat diubah oleh Ketua RT. Ganti kata sandi wajib melalui verifikasi OTP." });
    }
    db.prepare("UPDATE residents SET text_size=? WHERE id=?").run(parsed.data.text_size, req.user!.uid);
    return res.json({ ok: true });
  }

  const schema = z.object({
    nickname: z.string().optional(),
    wa: z.string().optional(),
    address_block: z.string().optional(),
    text_size: z.enum(["normal", "besar"]).optional(),
    current_password: z.string().optional(),
    password: z.string().min(15, "Kata sandi baru minimal 15 karakter.").optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Data profil tidak valid (sandi minimal 15 karakter)." });
  const d = parsed.data;
  const sets: string[] = [];
  const vals: any[] = [];
  for (const [k, v] of Object.entries({ nickname: d.nickname, wa: d.wa, address_block: d.address_block, text_size: d.text_size })) {
    if (v !== undefined) { sets.push(`${k}=?`); vals.push(v); }
  }
  if (d.password) {
    const me = db.prepare("SELECT password_hash FROM residents WHERE id=?").get(req.user!.uid) as { password_hash: string } | undefined;
    if (!d.current_password || !me || !checkPassword(d.current_password, me.password_hash)) {
      return res.status(401).json({ error: "Kata sandi saat ini wajib diisi dan harus sesuai untuk mengganti kata sandi." });
    }
    sets.push("password_hash=?");
    vals.push(hashPassword(d.password));
  }
  if (sets.length) {
    vals.push(req.user!.uid);
    db.prepare(`UPDATE residents SET ${sets.join(",")} WHERE id=?`).run(...vals);
  }
  if (d.password) {
    if (req.user!.sid) {
      db.prepare("UPDATE sessions SET active=0 WHERE user_id=? AND id!=?").run(req.user!.uid, req.user!.sid);
    }
    appendAudit(String(req.user!.uid), "PASSWORD_CHANGED", `resident#${req.user!.uid}`, "OK");
  }
  res.json({ ok: true });
});

/** Langkah 1 ganti kata sandi (keamanan ekstra): kirim OTP 6 digit ber-hash (berlaku 5 menit, maks 5x salah). */
meRouter.post("/password/request-otp", requireActive, async (req: AuthedRequest, res) => {
  const me = db.prepare("SELECT id, email, wa FROM residents WHERE id=?").get(req.user!.uid) as any;
  if (!me) return res.status(404).json({ error: "Akun tidak ditemukan" });
  // Hanguskan OTP ganti sandi sebelumnya yang belum terpakai.
  db.prepare("UPDATE otp_codes SET used=1 WHERE user_id=? AND purpose='CHANGE_PASSWORD' AND used=0").run(me.id);
  const code = String(crypto.randomInt(100000, 1000000));
  const expiresAt = Date.now() + 5 * 60 * 1000;
  db.prepare(
    "INSERT INTO otp_codes (user_id, code_hash, purpose, expires_at, used, attempts, target_phone) VALUES (?,?,?,?,0,0,?)",
  ).run(me.id, sha256(code), "CHANGE_PASSWORD", expiresAt, me.wa ?? null);
  appendAudit(String(me.id), "PASSWORD_CHANGE_OTP", `resident#${me.id}`, "SENT");
  await sendOtpEmail({ to: me.email, code, purpose: "CHANGE_PASSWORD" });

  if (!IS_PROD) {
    console.log(`[DEV OTP GANTI SANDI] user=${me.email} otp=${code} (berlaku 5 menit)`);
  }
  const resp: Record<string, any> = {
    ok: true,
    expiresInSeconds: 300,
    message: "Kode OTP 6 digit telah dikirim untuk memverifikasi perubahan kata sandi Anda.",
  };
  if (!IS_PROD && !ENV.RESEND_API_KEY) resp.otp_dev = code;
  res.json(resp);
});

/** Langkah 2 ganti kata sandi: verifikasi OTP (maks 5x salah) + sandi baru minimal 15 karakter. */
meRouter.post("/password/confirm", requireActive, (req: AuthedRequest, res) => {
  const schema = z.object({
    otp: z.string().trim().regex(/^\d{6}$/, "Kode OTP wajib 6 digit angka."),
    newPassword: z.string().min(15, "Kata sandi baru minimal 15 karakter."),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Input tidak valid" });

  const otpRow = db
    .prepare("SELECT * FROM otp_codes WHERE user_id=? AND purpose='CHANGE_PASSWORD' AND used=0 ORDER BY id DESC LIMIT 1")
    .get(req.user!.uid) as any;

  if (!otpRow) return res.status(400).json({ error: "Belum ada kode OTP aktif. Silakan kirim ulang kode OTP." });
  if (otpRow.expires_at < Date.now()) {
    db.prepare("UPDATE otp_codes SET used=1 WHERE id=?").run(otpRow.id);
    return res.status(400).json({ error: "Kode OTP sudah kedaluwarsa. Silakan minta kode baru." });
  }
  if ((otpRow.attempts ?? 0) >= 5) {
    db.prepare("UPDATE otp_codes SET used=1 WHERE id=?").run(otpRow.id);
    return res.status(429).json({ error: "Percobaan OTP telah mencapai batas 5 kali. Minta kode OTP baru." });
  }

  if (sha256(parsed.data.otp) !== otpRow.code_hash) {
    const nextAttempts = (otpRow.attempts ?? 0) + 1;
    const locked = nextAttempts >= 5;
    db.prepare("UPDATE otp_codes SET attempts=?, used=? WHERE id=?").run(nextAttempts, locked ? 1 : 0, otpRow.id);
    return res.status(locked ? 429 : 400).json({
      error: locked
        ? "Kode OTP salah 5 kali dan telah hangus. Silakan kirim ulang kode OTP."
        : `Kode OTP salah (${nextAttempts}/5 percobaan).`,
    });
  }

  db.prepare("UPDATE residents SET password_hash=? WHERE id=?").run(hashPassword(parsed.data.newPassword), req.user!.uid);
  db.prepare("UPDATE otp_codes SET used=1 WHERE id=?").run(otpRow.id);

  // Cabut seluruh sesi perangkat lain (biarkan perangkat saat ini tetap aktif).
  const refreshTok = req.cookies?.rt_refresh;
  const payload = refreshTok ? verifyRefresh(refreshTok) : null;
  if (payload?.sid) {
    db.prepare("UPDATE sessions SET active=0 WHERE user_id=? AND id!=?").run(req.user!.uid, payload.sid);
  } else {
    db.prepare("UPDATE sessions SET active=0 WHERE user_id=?").run(req.user!.uid);
  }

  appendAudit(String(req.user!.uid), "PASSWORD_CHANGED", `resident#${req.user!.uid}`, "OK");
  res.json({ ok: true, message: "Kata sandi berhasil diperbarui dan sesi perangkat lain telah diputus." });
});

meRouter.get("/sessions", (req: AuthedRequest, res) => {
  const refreshTok = req.cookies?.rt_refresh;
  const payload = refreshTok ? verifyRefresh(refreshTok) : null;
  const currentSid = payload?.uid === req.user!.uid ? payload.sid : null;
  const rows = db
    .prepare(
      "SELECT id,device,device_label,ip_address,location,created_at,last_seen,active FROM sessions WHERE user_id=? ORDER BY active DESC, last_seen DESC LIMIT 20",
    )
    .all(req.user!.uid) as any[];
  const sessions = rows.map((s) => ({
    id: s.id,
    device: s.device,
    device_label: s.device_label || parseSessionDeviceLabel(s.device),
    ip_address: s.ip_address || "127.0.0.1",
    location: s.location || "Jaringan Lokal",
    created_at: s.created_at,
    last_seen: s.last_seen,
    active: Boolean(s.active),
    is_current: currentSid != null && s.id === currentSid,
  }));
  res.json({ sessions });
});

meRouter.post("/sessions/:id/revoke", (req: AuthedRequest, res) => {
  const sid = Number(req.params.id);
  db.prepare("UPDATE sessions SET active=0 WHERE id=? AND user_id=?").run(sid, req.user!.uid);
  appendAudit(String(req.user!.uid), "SESSION_REVOKE", `session#${sid}`, "REVOKED");
  res.json({ ok: true });
});

meRouter.post("/sessions/logout-others", (req: AuthedRequest, res) => {
  const refreshTok = req.cookies?.rt_refresh;
  const payload = refreshTok ? verifyRefresh(refreshTok) : null;
  if (payload?.uid === req.user!.uid && payload.sid) {
    db.prepare("UPDATE sessions SET active=0 WHERE user_id=? AND id!=?").run(req.user!.uid, payload.sid);
  } else {
    db.prepare("UPDATE sessions SET active=0 WHERE user_id=?").run(req.user!.uid);
  }
  appendAudit(String(req.user!.uid), "SESSION_REVOKE", "other_sessions", "REVOKED");
  res.json({ ok: true });
});

/** Kanal Masukan Aplikasi (UX Feedback — rating & saran peningkatan portal). */
meRouter.post("/feedback", requireActive, (req: AuthedRequest, res) => {
  const schema = z.object({
    rating: z.number().int().min(1).max(5),
    category: z.string().trim().min(2).max(60).default("Kemudahan Penggunaan"),
    message: z.string().trim().min(5, "Masukan minimal 5 karakter.").max(1000),
  });
  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) return res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Data masukan tidak valid." });
  const now = Date.now();
  const info = db
    .prepare("INSERT INTO app_feedback (user_id, rating, category, message, created_at) VALUES (?,?,?,?,?)")
    .run(req.user!.uid, parsed.data.rating, parsed.data.category, parsed.data.message, now);
  appendAudit(String(req.user!.uid), "APP_FEEDBACK", `feedback#${info.lastInsertRowid}`, `rating=${parsed.data.rating}`);
  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});

meRouter.get("/feedback/mine", requireActive, (req: AuthedRequest, res) => {
  const rows = db
    .prepare("SELECT id, rating, category, message, created_at FROM app_feedback WHERE user_id=? ORDER BY created_at DESC LIMIT 10")
    .all(req.user!.uid);
  res.json({ feedback: rows });
});
