import { Router } from "express";
import { z } from "zod";
import { db, getMeta, setMeta } from "../db.ts";
import { appendAudit, verifyAuditChain } from "../chain.ts";
import { authenticate, requireRole, type AuthedRequest } from "../middleware.ts";
import { requirePin } from "../pin.ts";

export const adminRouter = Router();
adminRouter.use(authenticate, requireRole("ketua"));

adminRouter.get("/audit-logs", (req, res) => {
  const limit = Math.min(500, Number(req.query.limit ?? 100));
  const rows = db.prepare("SELECT seq,actor,action,target,status,hash,created_at FROM audit_logs ORDER BY seq DESC LIMIT ?").all(limit) as any[];
  // Non-repudiation (CIA): resolve pelaku; anonimitas pelapor/pengusul tetap dijaga.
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
  const logs = rows.map((l) => {
    let actor_name = resolveName(l.actor);
    if (l.action === "CREATE_REPORT") {
      const rep = db.prepare("SELECT anonymous FROM reports WHERE ticket_code=?").get(l.target) as any;
      if (rep?.anonymous) actor_name = "Warga (anonim)";
    } else if (l.action === "CREATE_ASPIRATION") {
      const asp = db.prepare("SELECT anonymous FROM aspirations WHERE title=? ORDER BY id DESC LIMIT 1").get(l.target) as any;
      if (asp?.anonymous) actor_name = "Warga (anonim)";
    }
    return { ...l, actor_name };
  });
  res.json({ logs });
});

adminRouter.get("/audit-logs/verify-chain", (_req, res) => {
  const result = verifyAuditChain();
  res.json(result.ok ? { status: "CHAIN_OK", total: result.total } : { status: "INTEGRITY_BREACH", brokenAt: result.brokenAt, total: result.total });
});

adminRouter.get("/lockdown/status", (_req, res) => {
  res.json({ locked: getMeta("lockdown") === "1" });
});

adminRouter.post("/lockdown", requirePin, (req: AuthedRequest, res) => {
  const schema = z.object({ enabled: z.boolean() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Parameter tidak valid" });
  setMeta("lockdown", parsed.data.enabled ? "1" : "0");
  if (parsed.data.enabled) db.prepare("UPDATE sessions SET active=0 WHERE user_id != ?").run(req.user!.uid);
  appendAudit(String(req.user!.uid), "LOCKDOWN", "system", parsed.data.enabled ? "ON" : "OFF");
  res.json({ ok: true, locked: parsed.data.enabled });
});

/** Global Search (Ctrl+K) lintas modul — identitas tetap ter-masking. */
adminRouter.get("/search", (req, res) => {
  const q = String(req.query.q ?? "").trim().toLowerCase();
  if (!q) return res.json({ results: [] });
  const like = `%${q}%`;
  const results: any[] = [];
  for (const r of db.prepare("SELECT id,full_name,nik_mask,status FROM residents WHERE lower(full_name) LIKE ? LIMIT 5").all(like) as any[])
    results.push({ type: "Warga", id: r.id, label: r.full_name, meta: `${r.nik_mask} · ${r.status}` });
  for (const r of db.prepare("SELECT ticket_code,title,status FROM reports WHERE lower(title) LIKE ? OR lower(ticket_code) LIKE ? LIMIT 5").all(like, like) as any[])
    results.push({ type: "Aduan", code: r.ticket_code, label: `${r.ticket_code} — ${r.title}`, meta: r.status });
  for (const r of db.prepare("SELECT number,type,status FROM letters WHERE lower(type) LIKE ? OR lower(IFNULL(number,'')) LIKE ? LIMIT 5").all(like, like) as any[])
    results.push({ type: "Surat", label: r.number ?? r.type, meta: r.status });
  for (const r of db.prepare("SELECT id,title,date,status FROM events WHERE lower(title) LIKE ? LIMIT 5").all(like) as any[])
    results.push({ type: "Kegiatan", id: r.id, label: r.title, meta: `${r.date} · ${r.status}` });
  res.json({ results });
});
