import fs from "node:fs";
import { Router } from "express";
import { z } from "zod";
import { db, getMeta, setMeta, getSetting, getNumericSetting, setSetting, getDatabaseFilePath } from "../db.ts";
import { appendAudit, verifyAuditChain, verifyCashChain } from "../chain.ts";
import { sha256 } from "../crypto.ts";
import { runCryptoComparison } from "../classicCrypto.ts";
import { authenticate, requireRole, type AuthedRequest } from "../middleware.ts";
import { requirePin } from "../pin.ts";

export const adminRouter = Router();
adminRouter.use(authenticate, requireRole("ketua"));

function getKetuaRt(uid: number): string {
  const r = db.prepare("SELECT rt_code FROM residents WHERE id=?").get(uid) as { rt_code?: string | null } | undefined;
  return r?.rt_code?.trim() || "RT.14-RW.13";
}

adminRouter.get("/audit-logs", (req: AuthedRequest, res) => {
  const rtCode = getKetuaRt(req.user!.uid);
  const limit = Math.min(500, Number(req.query.limit ?? 100));
  const rows = db
    .prepare("SELECT seq,actor,action,target,status,hash,created_at FROM audit_logs WHERE COALESCE(rt_code,'RT.14-RW.13')=? ORDER BY seq DESC LIMIT ?")
    .all(rtCode, limit) as any[];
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
    let safeActor = l.actor;
    let isAnonymous = false;
    if (l.action === "CREATE_REPORT") {
      const rep = db.prepare("SELECT anonymous FROM reports WHERE ticket_code=?").get(l.target) as any;
      if (rep?.anonymous) {
        actor_name = "Warga (anonim)";
        safeActor = "anonim";
        isAnonymous = true;
      }
    } else if (l.action === "CREATE_ASPIRATION") {
      const asp = db.prepare("SELECT anonymous FROM aspirations WHERE title=? ORDER BY id DESC LIMIT 1").get(l.target) as any;
      if (asp?.anonymous) {
        actor_name = "Warga (anonim)";
        safeActor = "anonim";
        isAnonymous = true;
      }
    }
    return { ...l, actor: safeActor, actor_name, anonymous: isAnonymous };
  });
  res.json({ logs });
});

adminRouter.get("/audit-logs/verify-chain", (_req, res) => {
  const result = verifyAuditChain();
  const cashResult = verifyCashChain();
  const ok = result.ok && cashResult.ok;
  res.json(
    ok
      ? { status: "CHAIN_OK", total: result.total, cashTotal: cashResult.total }
      : {
          status: "INTEGRITY_BREACH",
          brokenAt: result.ok ? cashResult.brokenAt : result.brokenAt,
          total: result.total,
          cashOk: cashResult.ok,
        },
  );
});

adminRouter.get("/cash/verify-chain", (_req, res) => {
  const result = verifyCashChain();
  res.json(result.ok ? { status: "CHAIN_OK", total: result.total } : { status: "INTEGRITY_BREACH", brokenAt: result.brokenAt, total: result.total });
});

/** Unduh salinan cadangan (backup) database + checksum SHA-256 (khusus Ketua RT + wajib PIN). */
adminRouter.get("/backup", requirePin, (req: AuthedRequest, res) => {
  db.flush();
  const filePath = getDatabaseFilePath();
  const buf = fs.readFileSync(filePath);
  const checksum = sha256(buf);
  appendAudit(String(req.user!.uid), "DB_BACKUP", "database", checksum.slice(0, 12));
  res.json({
    ok: true,
    filename: `rt-backup-${new Date().toISOString().slice(0, 10)}.db`,
    size_bytes: buf.length,
    checksum_sha256: checksum,
    created_at: Date.now(),
    data_base64: buf.toString("base64"),
  });
});

/** Pengaturan RT dinamis (tarif iuran, jatuh tempo, batas persetujuan ganda, target kinerja, profil RT). */
adminRouter.get("/settings", (_req, res) => {
  const profile = (db.prepare("SELECT * FROM rt_profile WHERE id=1").get() as any) ?? {};
  res.json({
    settings: {
      dues_default_amount: getNumericSetting("dues_default_amount", 50000),
      dues_due_day: getNumericSetting("dues_due_day", 10),
      four_eyes_threshold: getNumericSetting("four_eyes_threshold", 1000000),
      kpi_billing_target: getNumericSetting("kpi_billing_target", 85),
      kpi_arrears_max: getNumericSetting("kpi_arrears_max", 5),
      kpi_liquidity_months: getNumericSetting("kpi_liquidity_months", 6),
      kpi_emergency_target: getNumericSetting("kpi_emergency_target", 80),
      kpi_service_target: getNumericSetting("kpi_service_target", 90),
      kpi_participation_target: getNumericSetting("kpi_participation_target", 60),
      report_target_days: getNumericSetting("report_target_days", 7),
      letter_target_days: getNumericSetting("letter_target_days", 3),
    },
    profile: {
      rt: profile.rt ?? "14",
      rw: profile.rw ?? "13",
      kelurahan: profile.kelurahan ?? "Sidotopo Wetan",
      kecamatan: profile.kecamatan ?? "Kenjeran",
      kota: profile.kota ?? "Surabaya",
      rekening: profile.rekening ?? "",
    },
  });
});

adminRouter.patch("/settings", requirePin, (req: AuthedRequest, res) => {
  const schema = z.object({
    dues_default_amount: z.number().int().min(1000).max(50000000).optional(),
    dues_due_day: z.number().int().min(1).max(28).optional(),
    four_eyes_threshold: z.number().int().min(100000).max(100000000).optional(),
    four_eyes_code: z.string().trim().min(6).max(64).optional(),
    kpi_billing_target: z.number().int().min(1).max(100).optional(),
    kpi_arrears_max: z.number().int().min(0).max(100).optional(),
    kpi_liquidity_months: z.number().int().min(1).max(36).optional(),
    kpi_emergency_target: z.number().int().min(1).max(100).optional(),
    kpi_service_target: z.number().int().min(1).max(100).optional(),
    kpi_participation_target: z.number().int().min(1).max(100).optional(),
    report_target_days: z.number().int().min(1).max(60).optional(),
    letter_target_days: z.number().int().min(1).max(30).optional(),
    rt: z.string().trim().min(1).max(10).optional(),
    rw: z.string().trim().min(1).max(10).optional(),
    kelurahan: z.string().trim().min(2).max(80).optional(),
    kecamatan: z.string().trim().min(2).max(80).optional(),
    kota: z.string().trim().min(2).max(80).optional(),
    rekening: z.string().trim().max(120).optional(),
  });
  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) return res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Pengaturan tidak valid." });
  const d = parsed.data;
  const settingKeys = [
    "dues_default_amount", "dues_due_day", "four_eyes_threshold", "four_eyes_code",
    "kpi_billing_target", "kpi_arrears_max", "kpi_liquidity_months", "kpi_emergency_target",
    "kpi_service_target", "kpi_participation_target", "report_target_days", "letter_target_days",
  ] as const;

  db.transaction(() => {
    for (const k of settingKeys) {
      if (d[k] !== undefined) setSetting(k, String(d[k]));
    }
    const profFields: Record<string, string | undefined> = {
      rt: d.rt, rw: d.rw, kelurahan: d.kelurahan, kecamatan: d.kecamatan, kota: d.kota, rekening: d.rekening,
    };
    const sets: string[] = [];
    const vals: any[] = [];
    for (const [k, v] of Object.entries(profFields)) {
      if (v !== undefined) { sets.push(`${k}=?`); vals.push(v); }
    }
    if (sets.length) {
      db.prepare(`UPDATE rt_profile SET ${sets.join(",")} WHERE id=1`).run(...vals);
    }
    appendAudit(String(req.user!.uid), "UPDATE_RT_SETTINGS", "settings", "OK");
  })();
  res.json({ ok: true });
});

adminRouter.get("/lockdown/status", (_req, res) => {
  res.json({
    locked: getMeta("lockdown") === "1",
    reason: getMeta("lockdown_reason") ?? null,
    updated_at: getMeta("lockdown_updated_at") ? Number(getMeta("lockdown_updated_at")) : null,
  });
});

adminRouter.post("/lockdown", requirePin, (req: AuthedRequest, res) => {
  const schema = z.object({
    enabled: z.boolean(),
    reason: z.string().trim().min(5, "Alasan wajib diisi minimal 5 karakter."),
    confirmed: z.literal(true, { errorMap: () => ({ message: "Konfirmasi persetujuan wajib dicentang." }) }),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Parameter tidak valid" });
  const now = Date.now();
  setMeta("lockdown", parsed.data.enabled ? "1" : "0");
  setMeta("lockdown_reason", parsed.data.reason);
  setMeta("lockdown_updated_at", String(now));
  if (parsed.data.enabled) db.prepare("UPDATE sessions SET active=0 WHERE user_id != ?").run(req.user!.uid);
  appendAudit(String(req.user!.uid), "LOCKDOWN", "system", `${parsed.data.enabled ? "ON" : "OFF"} (${parsed.data.reason})`);
  res.json({ ok: true, locked: parsed.data.enabled, reason: parsed.data.reason, updated_at: now });
});

/** Pencarian global lintas modul (terisolasi per RT). */
adminRouter.get("/search", (req: AuthedRequest, res) => {
  const rtCode = getKetuaRt(req.user!.uid);
  const q = String(req.query.q ?? "").trim().toLowerCase();
  if (!q) return res.json({ results: [] });
  const like = `%${q}%`;
  const statusMap: Record<string, string> = {
    ACTIVE: "Aktif", INACTIVE: "Nonaktif", MENUNGGU: "Menunggu", REJECTED: "Ditolak",
    TERKIRIM: "Terkirim", DIBACA: "Dibaca", DIPROSES: "Diproses", SELESAI: "Selesai",
    DIAJUKAN: "Diajukan", DIPERIKSA: "Diperiksa", TERBIT: "Terbit", DICABUT: "Dicabut",
    TERJADWAL: "Terjadwal", BERLANGSUNG: "Berlangsung", TERARSIP: "Selesai",
  };
  const results: any[] = [];
  for (const r of db.prepare("SELECT id,full_name,nik_mask,status FROM residents WHERE COALESCE(rt_code,'RT.14-RW.13')=? AND lower(full_name) LIKE ? LIMIT 5").all(rtCode, like) as any[])
    results.push({ type: "Warga", id: r.id, label: r.full_name, meta: `${r.nik_mask ?? "—"} · ${statusMap[r.status] ?? r.status}` });
  for (const r of db.prepare("SELECT ticket_code,title,status FROM reports WHERE COALESCE(rt_code,'RT.14-RW.13')=? AND (lower(title) LIKE ? OR lower(ticket_code) LIKE ?) LIMIT 5").all(rtCode, like, like) as any[])
    results.push({ type: "Aduan", code: r.ticket_code, label: `${r.ticket_code} — ${r.title}`, meta: statusMap[r.status] ?? r.status });
  for (const r of db.prepare("SELECT number,type,status FROM letters WHERE COALESCE(rt_code,'RT.14-RW.13')=? AND (lower(type) LIKE ? OR lower(IFNULL(number,'')) LIKE ?) LIMIT 5").all(rtCode, like, like) as any[])
    results.push({ type: "Surat", label: r.number ?? r.type, meta: statusMap[r.status] ?? r.status });
  for (const r of db.prepare("SELECT id,title,date,status FROM events WHERE COALESCE(rt_code,'RT.14-RW.13')=? AND lower(title) LIKE ? LIMIT 5").all(rtCode, like) as any[])
    results.push({ type: "Kegiatan", id: r.id, label: r.title, meta: `${r.date} · ${statusMap[r.status] ?? r.status}` });
  res.json({ results });
});

/** Lab / Demo Kriptografi (Klasik vs Modern AES-256-GCM vs Kombinasi Super-Encryption — hanya teks simulasi). */
adminRouter.post("/crypto-lab", (req: AuthedRequest, res) => {
  const schema = z.object({
    sample_text: z.string().trim().min(3, "Teks simulasi minimal 3 karakter.").max(400, "Teks simulasi maksimal 400 karakter."),
    key: z.string().trim().min(2, "Kata kunci minimal 2 huruf.").max(32).default("RONDA"),
    shift: z.number().int().min(1).max(25).default(5),
  });
  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) return res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Input simulasi tidak valid." });
  try {
    const result = runCryptoComparison(parsed.data.sample_text, parsed.data.key, parsed.data.shift);
    res.json(result);
  } catch (e: any) {
    res.status(400).json({ error: e?.message ?? "Gagal menjalankan simulasi kriptografi." });
  }
});

/** Rekap masukan aplikasi / pengalaman pengguna (UX Feedback) dari warga. */
adminRouter.get("/feedback", (req: AuthedRequest, res) => {
  const rtCode = getKetuaRt(req.user!.uid);
  const rows = db
    .prepare(
      `SELECT f.id, f.rating, f.category, f.message, f.created_at, r.full_name AS user_name
       FROM app_feedback f LEFT JOIN residents r ON r.id = f.user_id
       WHERE COALESCE(r.rt_code, 'RT.14-RW.13') = ?
       ORDER BY f.created_at DESC LIMIT 50`,
    )
    .all(rtCode) as any[];
  const avgRating = rows.length ? Number((rows.reduce((s, x) => s + Number(x.rating), 0) / rows.length).toFixed(1)) : null;
  res.json({ feedback: rows, total: rows.length, avgRating });
});
