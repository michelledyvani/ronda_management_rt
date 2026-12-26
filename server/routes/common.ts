import { Router } from "express";
import { z } from "zod";
import { db } from "../db.ts";
import { hashPassword } from "../auth.ts";
import { authenticate, requireActive, requireWarga, type AuthedRequest } from "../middleware.ts";

// ---- Public router (tanpa autentikasi) untuk Landing Page ----
export const publicRouter = Router();

publicRouter.get("/profile", (_req, res) => {
  const p = db.prepare("SELECT rt,rw,kelurahan,kecamatan,kota FROM rt_profile WHERE id=1").get();
  res.json({ profile: p ?? {} });
});

publicRouter.get("/gallery", (_req, res) => {
  const rows = db.prepare("SELECT title,caption,emoji,photo,taken_at FROM gallery ORDER BY taken_at DESC").all();
  res.json({ gallery: rows });
});

publicRouter.get("/stats", (_req, res) => {
  const kk = (db.prepare("SELECT COUNT(*) c FROM families WHERE status='ACTIVE'").get() as any).c;
  const events = (db.prepare("SELECT COUNT(*) c FROM events").get() as any).c;
  const letters = (db.prepare("SELECT COUNT(*) c FROM letters WHERE status='TERBIT'").get() as any).c;
  res.json({ kk, events, letters });
});

publicRouter.get("/letters/verify/:hash", (req, res) => {
  const l = db.prepare("SELECT number,type,issued_at,status FROM letters WHERE qr_hash=?").get(req.params.hash) as any;
  if (!l || l.status !== "TERBIT") return res.status(404).json({ valid: false });
  res.json({ valid: true, number: l.number, type: l.type, issued_at: l.issued_at, issuer: "Pengurus RT" });
});

// ---- Authenticated misc: notifications, announcements, calendar, profile ----
export const meRouter = Router();
meRouter.use(authenticate);

/** Jejak Audit kecil: aksi terbaru milik pengguna (warga) / seluruh sistem (ketua). */
meRouter.get("/activity", (req: AuthedRequest, res) => {
  const limit = Math.min(10, Number(req.query.limit ?? 5));
  let rows: any[];
  if (req.user!.role === "ketua") {
    rows = db.prepare("SELECT actor, action, target, status, created_at FROM audit_logs ORDER BY seq DESC LIMIT ?").all(limit) as any[];
  } else {
    rows = db
      .prepare("SELECT actor, action, target, status, created_at FROM audit_logs WHERE actor = ? ORDER BY seq DESC LIMIT ?")
      .all(String(req.user!.uid), limit) as any[];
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

/** Data Kartu Keluarga milik warga sendiri (anggota ter-masking). */
meRouter.get("/family", requireWarga, (req: AuthedRequest, res) => {
  const me = db.prepare("SELECT family_id FROM residents WHERE id=?").get(req.user!.uid) as any;
  const fam = db.prepare("SELECT kk_mask, gang, head_name, status FROM families WHERE id=?").get(me.family_id) as any;
  const members = db.prepare("SELECT full_name, nik_mask, role, status FROM residents WHERE family_id=?").all(me.family_id) as any[];
  res.json({ family: fam ?? null, members });
});

meRouter.get("/announcements", (_req, res) => {
  const rows = db.prepare("SELECT id,title,body,category,pinned,created_at FROM announcements WHERE expires_at IS NULL OR expires_at>? ORDER BY pinned DESC, created_at DESC").all(Date.now());
  res.json({ announcements: rows });
});

/** Kalender terpadu: kegiatan + jatuh tempo iuran (warga) / agenda RT (ketua). */
meRouter.get("/calendar", (req: AuthedRequest, res) => {
  const events = db.prepare("SELECT id,title,date,start_time,location,category,mandatory,status FROM events ORDER BY date ASC").all() as any[];
  const items: any[] = events.map((e) => ({ kind: "KEGIATAN", date: e.date, title: e.title, meta: e.location, mandatory: !!e.mandatory, status: e.status }));
  if (req.user!.role === "warga") {
    const me = db.prepare("SELECT family_id FROM residents WHERE id=?").get(req.user!.uid) as any;
    if (me) {
      const dues = db
        .prepare(`SELECT c.name,c.due_date,i.amount,i.status FROM invoices i JOIN dues_campaigns c ON c.id=i.campaign_id WHERE i.family_id=? AND i.status IN ('UNPAID','LATE','WAITING') ORDER BY c.due_date ASC`)
        .all(me.family_id) as any[];
      for (const d of dues) items.push({ kind: "IURAN", date: d.due_date, title: d.name, meta: `Rp ${d.amount.toLocaleString("id-ID")}`, status: d.status });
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
  const schema = z.object({
    nickname: z.string().optional(),
    wa: z.string().optional(),
    address_block: z.string().optional(),
    text_size: z.enum(["normal", "besar"]).optional(),
    password: z.string().min(15).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Data profil tidak valid (sandi min 15 karakter)" });
  const d = parsed.data;
  const sets: string[] = [];
  const vals: any[] = [];
  for (const [k, v] of Object.entries({ nickname: d.nickname, wa: d.wa, address_block: d.address_block, text_size: d.text_size })) {
    if (v !== undefined) { sets.push(`${k}=?`); vals.push(v); }
  }
  if (d.password) { sets.push("password_hash=?"); vals.push(hashPassword(d.password)); }
  if (sets.length) { vals.push(req.user!.uid); db.prepare(`UPDATE residents SET ${sets.join(",")} WHERE id=?`).run(...vals); }
  res.json({ ok: true });
});

meRouter.get("/sessions", (req: AuthedRequest, res) => {
  const rows = db.prepare("SELECT id,device,created_at,last_seen,active FROM sessions WHERE user_id=? ORDER BY last_seen DESC").all(req.user!.uid);
  res.json({ sessions: rows });
});

meRouter.post("/sessions/logout-others", (req: AuthedRequest, res) => {
  db.prepare("UPDATE sessions SET active=0 WHERE user_id=?").run(req.user!.uid);
  res.json({ ok: true });
});
