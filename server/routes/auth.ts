import { Router } from "express";
import { z } from "zod";
import { db } from "../db.ts";
import {
  encrypt,
  blindIndex,
  maskId,
  numericCode,
  randomToken,
} from "../crypto.ts";
import {
  hashPassword,
  checkPassword,
  signAccess,
  signRefresh,
  verifyRefresh,
  signChallenge,
  verifyChallenge,
} from "../auth.ts";
import { appendAudit } from "../chain.ts";
import { authLimiter, authenticate, type AuthedRequest } from "../middleware.ts";
import { ENV } from "../env.ts";
import bcrypt from "bcryptjs";

export const authRouter = Router();

function maskName(name: string): string {
  const parts = name.trim().split(/\s+/);
  return parts
    .map((p) => (p.length <= 2 ? p : p.slice(0, 2) + "•".repeat(Math.max(2, p.length - 2))))
    .join(" ");
}

function setRefreshCookie(res: any, token: string) {
  res.cookie("rt_refresh", token, {
    httpOnly: true,
    sameSite: "strict",
    secure: ENV.NODE_ENV === "production",
    maxAge: 7 * 24 * 3600 * 1000,
    path: "/api/auth",
  });
}

function userToJson(u: any) {
  return {
    id: u.id,
    full_name: u.full_name,
    nickname: u.nickname,
    email: u.email,
    role: u.role,
    status: u.status,
    wa: u.wa,
    address_block: u.address_block,
    text_size: u.text_size,
    nik_mask: u.nik_mask,
    family_id: u.family_id,
  };
}

/** Step 2 registrasi: cek NIK→KK (blind index) dan tampilkan anggota tersamar. */
authRouter.post("/kk-preview", authLimiter, (req, res) => {
  const schema = z.object({
    nik: z.string().regex(/^\d{16}$/),
    kk: z.string().regex(/^\d{16}$/),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "NIK & No. KK harus 16 digit angka" });
  const { kk } = parsed.data;
  const fam = db.prepare("SELECT * FROM families WHERE kk_blind = ?").get(blindIndex(kk)) as any;
  if (!fam) {
    return res.json({
      found: false,
      message: "No. KK belum terdaftar di basis data RT. Anda tetap dapat mendaftar; data akan diverifikasi fisik oleh pengurus.",
    });
  }
  const members = db
    .prepare("SELECT full_name FROM residents WHERE family_id = ?")
    .all(fam.id) as any[];
  const names = members.length ? members.map((m) => m.full_name) : [fam.head_name];
  return res.json({
    found: true,
    gang: fam.gang,
    head_name: maskName(fam.head_name),
    members: names.map((n) => maskName(n)),
    kk_mask: fam.kk_mask,
  });
});

/** Registrasi warga (Consent Gate + Token RT + pencocokan NIK/KK). */
authRouter.post("/register", authLimiter, (req, res) => {
  const schema = z.object({
    consent: z.literal(true, { errorMap: () => ({ message: "Persetujuan UU PDP wajib dicentang" }) }),
    full_name: z.string().min(3),
    nik: z.string().regex(/^\d{16}$/, "NIK harus 16 digit"),
    email: z.string().email(),
    password: z.string().min(15, "Kata sandi minimal 15 karakter"),
    kk: z.string().regex(/^\d{16}$/, "No. KK harus 16 digit"),
    token: z.string().min(1, "Token Pendaftaran RT wajib diisi"),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success)
    return res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Data tidak valid" });
  const { full_name, nik, email, password, kk, token } = parsed.data;

  const tok = db.prepare("SELECT * FROM rt_tokens WHERE code = ?").get(token) as any;
  if (!tok || tok.revoked || (tok.expires_at && tok.expires_at < Date.now()) || tok.used >= tok.quota) {
    return res.status(400).json({ error: "Token Pendaftaran RT tidak valid / sudah kedaluwarsa" });
  }

  if (db.prepare("SELECT 1 FROM residents WHERE email = ?").get(email))
    return res.status(409).json({ error: "Email sudah terdaftar" });
  const nikBlind = blindIndex(nik);
  if (db.prepare("SELECT 1 FROM residents WHERE nik_blind = ?").get(nikBlind))
    return res.status(409).json({ error: "NIK sudah terdaftar" });

  let fam = db.prepare("SELECT * FROM families WHERE kk_blind = ?").get(blindIndex(kk)) as any;
  if (!fam) {
    const info = db
      .prepare(
        "INSERT INTO families (kk_enc, kk_blind, kk_mask, gang, head_name, status) VALUES (?,?,?,?,?,?)",
      )
      .run(encrypt(kk), blindIndex(kk), maskId(kk), "Baru", full_name, "PENDING");
    fam = { id: info.lastInsertRowid };
  }

  const info = db
    .prepare(
      `INSERT INTO residents
       (family_id, full_name, nik_enc, nik_blind, nik_mask, email, password_hash, role, status, nickname, consent_at, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    )
    .run(
      fam.id,
      full_name,
      encrypt(nik),
      nikBlind,
      maskId(nik),
      email,
      hashPassword(password),
      "warga",
      "PENDING_ACC",
      full_name.split(/\s+/)[0],
      Date.now(),
      Date.now(),
    );
  db.prepare("UPDATE rt_tokens SET used = used + 1 WHERE id = ?").run(tok.id);
  appendAudit(email, "REGISTER", `resident#${info.lastInsertRowid}`, "PENDING_ACC");

  return res.status(201).json({
    ok: true,
    status: "PENDING_ACC",
    message: "Pendaftaran berhasil. Menunggu persetujuan (ACC) Ketua RT.",
  });
});

/** Login langkah 1. */
authRouter.post("/login", authLimiter, (req, res) => {
  const schema = z.object({
    email: z.string().email(),
    password: z.string().min(1),
    role: z.enum(["warga", "ketua"]).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Email/kata sandi tidak valid" });
  const { email, password } = parsed.data;

  const u = db.prepare("SELECT * FROM residents WHERE email = ?").get(email) as any;
  if (!u || !checkPassword(password, u.password_hash)) {
    appendAudit(email, "LOGIN_FAIL", "auth", "401");
    return res.status(401).json({ error: "Email atau kata sandi salah" });
  }

  // Ketua RT & warga: wajib OTP (adaptive). Untuk demo, selalu kirim OTP.
  const code = numericCode(6);
  db.prepare(
    "INSERT INTO otp_codes (user_id, code_hash, purpose, expires_at) VALUES (?,?,?,?)",
  ).run(u.id, bcrypt.hashSync(code, 8), "login", Date.now() + 5 * 60 * 1000);
  console.log(`[OTP] login untuk ${email}: ${code}`);
  appendAudit(email, "LOGIN_STEP1", "auth", "OTP_SENT");

  return res.json({
    challenge: signChallenge(u.id),
    role: u.role,
    // Mode dev: tanpa email transaksional, OTP dikembalikan agar demo bisa lanjut.
    otp_dev: ENV.RESEND_API_KEY ? undefined : code,
    message: "Kode OTP 6 digit dikirim ke email terdaftar.",
  });
});

function issueSession(req: any, res: any, u: any) {
  db.prepare("UPDATE residents SET last_login = ? WHERE id = ?").run(Date.now(), u.id);
  if (u.role === "ketua") {
    db.prepare("UPDATE sessions SET active = 0 WHERE user_id = ?").run(u.id); // Single Active Session
  }
  const sess = db
    .prepare("INSERT INTO sessions (user_id, refresh_hash, device, active, created_at, last_seen) VALUES (?,?,?,?,?,?)")
    .run(u.id, randomToken(), req.headers["user-agent"] ?? "unknown", 1, Date.now(), Date.now());
  const refresh = signRefresh(u.id, Number(sess.lastInsertRowid));
  setRefreshCookie(res, refresh);
  appendAudit(u.email, "LOGIN_OK", "auth", u.role);
  return { access: signAccess({ uid: u.id, role: u.role, status: u.status }), user: userToJson(u) };
}

/** Login langkah 2: verifikasi OTP. Warga → sesi terbit. Ketua → lanjut ke PIN. */
authRouter.post("/verify-otp", authLimiter, (req, res) => {
  const schema = z.object({ challenge: z.string(), code: z.string().regex(/^\d{6}$/) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Kode OTP harus 6 digit" });
  const ch = verifyChallenge(parsed.data.challenge);
  if (!ch) return res.status(401).json({ error: "Sesi tantangan kedaluwarsa, ulangi login" });

  const otp = db
    .prepare("SELECT * FROM otp_codes WHERE user_id = ? AND purpose = 'login' AND used = 0 ORDER BY id DESC LIMIT 1")
    .get(ch.uid) as any;
  if (!otp || otp.expires_at < Date.now() || !bcrypt.compareSync(parsed.data.code, otp.code_hash)) {
    return res.status(401).json({ error: "Kode OTP salah atau kedaluwarsa" });
  }
  db.prepare("UPDATE otp_codes SET used = 1 WHERE id = ?").run(otp.id);
  const u = db.prepare("SELECT * FROM residents WHERE id = ?").get(ch.uid) as any;

  // Ketua RT: wajib PIN Otorisasi sebagai lapis ke-3 sebelum sesi terbit.
  if (u.role === "ketua") {
    appendAudit(u.email, "LOGIN_OTP_OK", "auth", "NEED_PIN");
    return res.json({ pinRequired: true, pinChallenge: signChallenge(u.id, "pin") });
  }
  return res.json(issueSession(req, res, u));
});

/** Login langkah 3 (ketua): verifikasi PIN Otorisasi 6 digit, terbitkan sesi. */
authRouter.post("/verify-login-pin", authLimiter, (req, res) => {
  const schema = z.object({ pinChallenge: z.string(), pin: z.string().regex(/^\d{6}$/) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "PIN harus 6 digit" });
  const ch = verifyChallenge(parsed.data.pinChallenge, "pin");
  if (!ch) return res.status(401).json({ error: "Sesi PIN kedaluwarsa, ulangi login" });
  const u = db.prepare("SELECT * FROM residents WHERE id = ?").get(ch.uid) as any;
  if (!u?.pin_hash || !bcrypt.compareSync(parsed.data.pin, u.pin_hash)) {
    appendAudit(u?.email ?? String(ch.uid), "LOGIN_PIN_FAIL", "auth", "401");
    return res.status(401).json({ error: "PIN Otorisasi salah" });
  }
  return res.json(issueSession(req, res, u));
});

/** Verifikasi PIN 6 digit pengurus untuk aksi sensitif. */
authRouter.post("/verify-pin", authenticate, (req: AuthedRequest, res) => {
  if (req.user!.role !== "ketua") return res.status(403).json({ error: "Hanya pengurus" });
  const schema = z.object({ pin: z.string().regex(/^\d{6}$/) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "PIN harus 6 digit" });
  const u = db.prepare("SELECT pin_hash FROM residents WHERE id = ?").get(req.user!.uid) as any;
  if (!u?.pin_hash || !bcrypt.compareSync(parsed.data.pin, u.pin_hash)) {
    appendAudit(String(req.user!.uid), "PIN_FAIL", "auth", "401");
    return res.status(401).json({ error: "PIN otorisasi salah" });
  }
  return res.json({ ok: true });
});

/** Tukar refresh cookie dengan access token baru. */
authRouter.post("/refresh", (req, res) => {
  const token = req.cookies?.rt_refresh;
  if (!token) return res.status(401).json({ error: "Tidak ada sesi" });
  const payload = verifyRefresh(token);
  if (!payload) return res.status(401).json({ error: "Sesi tidak valid" });
  const sess = db.prepare("SELECT * FROM sessions WHERE id = ? AND active = 1").get(payload.sid) as any;
  if (!sess) return res.status(401).json({ error: "Sesi sudah berakhir" });
  const u = db.prepare("SELECT * FROM residents WHERE id = ?").get(payload.uid) as any;
  if (!u) return res.status(401).json({ error: "Pengguna tidak ditemukan" });
  db.prepare("UPDATE sessions SET last_seen = ? WHERE id = ?").run(Date.now(), sess.id);
  return res.json({
    access: signAccess({ uid: u.id, role: u.role, status: u.status }),
    user: userToJson(u),
  });
});

authRouter.post("/logout", (req, res) => {
  const token = req.cookies?.rt_refresh;
  const payload = token ? verifyRefresh(token) : null;
  if (payload) db.prepare("UPDATE sessions SET active = 0 WHERE id = ?").run(payload.sid);
  res.clearCookie("rt_refresh", { path: "/api/auth" });
  return res.json({ ok: true });
});

authRouter.get("/me", authenticate, (req: AuthedRequest, res) => {
  const u = db.prepare("SELECT * FROM residents WHERE id = ?").get(req.user!.uid) as any;
  if (!u) return res.status(404).json({ error: "Tidak ditemukan" });
  return res.json({ user: userToJson(u) });
});

/** Zero-Clutter Gate: cek status persetujuan akun. */
authRouter.get("/check-status", authenticate, (req: AuthedRequest, res) => {
  const u = db.prepare("SELECT status, full_name, nik_mask FROM residents WHERE id = ?").get(req.user!.uid) as any;
  return res.json({ status: u.status, full_name: u.full_name, nik_mask: u.nik_mask });
});
