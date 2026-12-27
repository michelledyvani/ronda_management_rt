import { Router } from "express";
import { z } from "zod";
import rateLimit from "express-rate-limit";
import { db } from "../db.ts";
import {
  hashInviteCode,
  maskPhone,
  numericCode,
  randomToken,
} from "../crypto.ts";
import {
  hashPassword,
  checkPassword,
  signAccess,
  verifyAccess,
  signRefresh,
  verifyRefresh,
  signChallenge,
  verifyChallenge,
} from "../auth.ts";
import { appendAudit } from "../chain.ts";
import { authLimiter, authenticate, type AuthedRequest } from "../middleware.ts";
import { ENV } from "../env.ts";
import { sendOtpEmail } from "../mailer.ts";
import bcrypt from "bcryptjs";

export const authRouter = Router();

const MAX_OTP_ATTEMPTS = 5;
const OTP_TTL_MS = 5 * 60 * 1000;

// Limiter khusus alur OTP pendaftaran agar batas 5x salah OTP di DB dapat bekerja deterministik.
const regOtpLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Terlalu banyak percobaan OTP, coba lagi dalam 1 menit." },
});

function isDevMode(): boolean {
  return process.env.NODE_ENV !== "production";
}

function normalizeName(s: string | null | undefined): string {
  return String(s ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

function setRefreshCookie(res: any, token: string) {
  res.cookie("rt_refresh", token, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    maxAge: 7 * 24 * 3600 * 1000,
    path: "/api/auth",
  });
}

function userToJson(u: any) {
  const base: Record<string, any> = {
    id: u.id,
    full_name: u.full_name,
    nickname: u.nickname,
    email: u.email,
    role: u.role,
    status: u.status,
    wa: u.wa,
    address_block: u.address_block,
    text_size: u.text_size,
    family_id: u.family_id ?? null,
    birth_date: u.birth_date ?? null,
    match_status: u.match_status ?? null,
    reject_reason: u.reject_reason ?? null,
  };
  // Privasi sisi warga: jangan pernah kembalikan data NIK/KK ke akun warga.
  if (u.role === "ketua") {
    base.nik_mask = u.nik_mask;
  }
  return base;
}

/**
 * Cocokkan input pendaftaran warga (nama lengkap, tanggal lahir, nama anggota keluarga)
 * terhadap data KK/warga yang sudah dicatat RT.
 * Tidak membocorkan data KK/NIK ke sisi warga.
 */
function matchResidentToFamily(fullName: string, birthDate: string, familyMemberName: string) {
  const normName = normalizeName(fullName);
  const normMember = normalizeName(familyMemberName);
  const normDob = birthDate.trim();

  const families = db
    .prepare("SELECT id, gang, head_name, status FROM families WHERE status != 'REJECTED'")
    .all() as Array<{ id: number; gang: string; head_name: string; status: string }>;

  for (const fam of families) {
    const members = db
      .prepare(
        "SELECT id, full_name, birth_date, wa FROM residents WHERE family_id = ? AND status = 'ACTIVE'",
      )
      .all(fam.id) as Array<{ id: number; full_name: string; birth_date: string | null; wa: string | null }>;
    const regMembers = db
      .prepare("SELECT full_name, birth_date FROM family_members WHERE family_id = ?")
      .all(fam.id) as Array<{ full_name: string; birth_date: string | null }>;

    const knownNames = new Set<string>();
    if (fam.head_name) knownNames.add(normalizeName(fam.head_name));
    for (const m of members) {
      if (m.full_name) knownNames.add(normalizeName(m.full_name));
    }
    for (const m of regMembers) {
      if (m.full_name) knownNames.add(normalizeName(m.full_name));
    }

    const nameMatches = knownNames.has(normName);
    const memberMatches = knownNames.has(normMember);
    if (!nameMatches || !memberMatches) continue;

    // Jika tanggal lahir tercatat pada data RT untuk warga tsb, wajib cocok.
    const matchedResident = members.find((m) => normalizeName(m.full_name) === normName);
    const matchedReg = regMembers.find((m) => normalizeName(m.full_name) === normName);
    const recordedDob = matchedResident?.birth_date ?? matchedReg?.birth_date ?? null;
    if (recordedDob && recordedDob.trim() !== normDob) {
      continue;
    }

    const phone = matchedResident?.wa ?? members.find((m) => m.wa)?.wa ?? null;
    return {
      matchStatus: "COCOK" as const,
      matchedFamilyId: fam.id,
      targetPhone: phone,
    };
  }

  return {
    matchStatus: "TIDAK_DITEMUKAN" as const,
    matchedFamilyId: null,
    targetPhone: null,
  };
}

/** Endpoint lama pratinjau KK via NIK/No. KK dinonaktifkan demi privasi warga. */
authRouter.post("/kk-preview", (_req, res) => {
  return res.status(410).json({
    error: "Pendaftaran kini menggunakan Kode Undangan RT dan pencocokan nama tanpa input NIK/No. KK.",
  });
});

/**
 * Pendaftaran / klaim akun warga berbasis Kode Undangan RT + pencocokan data KK.
 * Form warga hanya meminta: Kode Undangan, Nama Lengkap, Tanggal Lahir, dan Nama Anggota Keluarga.
 */
authRouter.post("/register", regOtpLimiter, async (req, res) => {
  const rawBody = {
    ...req.body,
    invite_code: req.body?.invite_code ?? req.body?.token ?? "",
  };
  const schema = z.object({
    invite_code: z.string().trim().min(1, "Kode undangan wajib diisi"),
    full_name: z.string().trim().min(2, "Nama lengkap wajib diisi"),
    birth_date: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal lahir wajib berformat YYYY-MM-DD"),
    family_member_name: z.string().trim().min(2, "Nama anggota keluarga wajib diisi"),
    consent: z.boolean().optional(),
    email: z.string().trim().email("Format email tidak valid").optional().or(z.literal("")),
    password: z.string().min(15, "Kata sandi minimal 15 karakter").optional().or(z.literal("")),
  });
  const parsed = schema.safeParse(rawBody);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Data pendaftaran tidak valid" });
  }

  const { invite_code, full_name, birth_date, family_member_name } = parsed.data;
  const codeHash = hashInviteCode(invite_code);
  const tok = db.prepare("SELECT * FROM rt_tokens WHERE code_hash = ?").get(codeHash) as any;

  if (!tok) {
    return res.status(400).json({ error: "Kode undangan tidak valid" });
  }
  if (tok.revoked) {
    return res.status(400).json({ error: "Kode undangan telah dicabut oleh pengurus RT" });
  }
  if (tok.expires_at && tok.expires_at < Date.now()) {
    return res.status(400).json({ error: "Kode undangan sudah kedaluwarsa" });
  }
  if (tok.used >= tok.quota) {
    return res.status(400).json({ error: "Kuota kode undangan sudah habis" });
  }

  const email = parsed.data.email || `warga-${randomToken(6).toLowerCase()}@klaim.rt.local`;
  if (parsed.data.email && db.prepare("SELECT 1 FROM residents WHERE email = ?").get(email)) {
    return res.status(409).json({ error: "Email sudah terdaftar" });
  }

  const match = matchResidentToFamily(full_name, birth_date, family_member_name);

  // Nomor HP pengiriman OTP selalu diambil dari data yang dicatat RT (bukan nomor bebas warga).
  const ketuaRow = !match.targetPhone
    ? (db.prepare("SELECT wa FROM residents WHERE role='ketua' AND wa IS NOT NULL ORDER BY id ASC LIMIT 1").get() as any)
    : null;
  const otpTargetPhone: string = match.targetPhone ?? ketuaRow?.wa ?? "08123450000";

  const now = Date.now();
  const pwHash = hashPassword(parsed.data.password || randomToken(18));

  const info = db
    .prepare(
      `INSERT INTO residents
       (family_id, full_name, nik_enc, nik_blind, nik_mask, email, password_hash, role, status, nickname, wa, birth_date, family_member_input, match_status, matched_family_id, consent_at, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    )
    .run(
      null,
      full_name,
      "",
      "",
      "",
      email,
      pwHash,
      "warga",
      "OTP_PENDING",
      full_name.split(/\s+/)[0],
      match.targetPhone,
      birth_date,
      family_member_name,
      match.matchStatus,
      match.matchedFamilyId,
      now,
      now,
    );

  const residentId = Number(info.lastInsertRowid);
  db.prepare("UPDATE rt_tokens SET used = used + 1 WHERE id = ?").run(tok.id);

  // Buat OTP 6 digit berlaku 5 menit, disimpan dalam bentuk hash di otp_codes.
  const otpCode = numericCode(6);
  const maskedPhone = maskPhone(otpTargetPhone);
  db.prepare(
    "INSERT INTO otp_codes (user_id, code_hash, purpose, expires_at, used, attempts, target_phone) VALUES (?,?,?,?,0,0,?)",
  ).run(residentId, bcrypt.hashSync(otpCode, 8), "register", now + OTP_TTL_MS, maskedPhone);

  appendAudit(email, "REGISTER_INVITE", `resident#${residentId}`, match.matchStatus);

  // Kirim OTP via email Resend jika RESEND_API_KEY terpasang; simulasi hanya saat dev.
  await sendOtpEmail({ to: email, code: otpCode, purpose: "register", recipientName: full_name });
  if (isDevMode()) {
    console.log(`[OTP-DEV] pendaftaran resident#${residentId} (${full_name}) ke ${otpTargetPhone}: ${otpCode}`);
  }

  return res.status(201).json({
    ok: true,
    challenge: signChallenge(residentId, "reg_otp"),
    phone_mask: maskedPhone,
    expires_in_seconds: 300,
    ...(isDevMode() && !ENV.RESEND_API_KEY ? { otp_dev: otpCode } : {}),
    message: `Kode OTP 6 digit telah dikirim. Berlaku 5 menit.`,
  });
});

/** Verifikasi OTP pendaftaran (maksimal 5x salah -> kunci/hanguskan OTP). */
authRouter.post("/register/verify-otp", regOtpLimiter, (req, res) => {
  const schema = z.object({
    challenge: z.string().min(1, "Sesi OTP tidak valid"),
    code: z.string().regex(/^\d{6}$/, "Kode OTP harus 6 digit angka"),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Kode OTP harus 6 digit" });
  }

  const ch = verifyChallenge(parsed.data.challenge, "reg_otp");
  if (!ch) {
    return res.status(401).json({ error: "Sesi verifikasi OTP kedaluwarsa, silakan ulangi pendaftaran" });
  }

  const otp = db
    .prepare("SELECT * FROM otp_codes WHERE user_id = ? AND purpose = 'register' ORDER BY id DESC LIMIT 1")
    .get(ch.uid) as any;

  if (!otp) {
    return res.status(401).json({ error: "Kode OTP tidak ditemukan" });
  }
  const currentAttempts = Number(otp.attempts ?? 0);
  if (currentAttempts >= MAX_OTP_ATTEMPTS) {
    if (!otp.used) db.prepare("UPDATE otp_codes SET used = 1 WHERE id = ?").run(otp.id);
    return res.status(423).json({
      error: "Kode OTP telah dikunci karena 5 kali percobaan salah. Silakan ajukan pendaftaran ulang.",
      locked: true,
      attempts: currentAttempts,
    });
  }
  if (otp.used) {
    return res.status(401).json({ error: "Kode OTP sudah tidak berlaku atau telah digunakan." });
  }
  if (otp.expires_at < Date.now()) {
    db.prepare("UPDATE otp_codes SET used = 1 WHERE id = ?").run(otp.id);
    return res.status(401).json({ error: "Kode OTP sudah kedaluwarsa (melebihi 5 menit)." });
  }

  if (!bcrypt.compareSync(parsed.data.code, otp.code_hash)) {
    const nextAttempts = currentAttempts + 1;
    const locked = nextAttempts >= MAX_OTP_ATTEMPTS;
    db.prepare("UPDATE otp_codes SET attempts = ?, used = CASE WHEN ? >= ? THEN 1 ELSE used END WHERE id = ?").run(
      nextAttempts,
      nextAttempts,
      MAX_OTP_ATTEMPTS,
      otp.id,
    );
    appendAudit(String(ch.uid), locked ? "REGISTER_OTP_LOCKED" : "REGISTER_OTP_FAIL", `resident#${ch.uid}`, `attempt#${nextAttempts}`);
    if (locked) {
      return res.status(423).json({
        error: "Kode OTP dikunci karena 5 kali percobaan salah. Kode tidak dapat digunakan lagi.",
        locked: true,
        attempts: nextAttempts,
        remaining: 0,
      });
    }
    return res.status(401).json({
      error: `Kode OTP salah. Sisa percobaan: ${MAX_OTP_ATTEMPTS - nextAttempts} kali.`,
      locked: false,
      attempts: nextAttempts,
      remaining: MAX_OTP_ATTEMPTS - nextAttempts,
    });
  }

  db.prepare("UPDATE otp_codes SET used = 1 WHERE id = ?").run(otp.id);
  db.prepare("UPDATE residents SET status = 'MENUNGGU' WHERE id = ?").run(ch.uid);
  const u = db.prepare("SELECT * FROM residents WHERE id = ?").get(ch.uid) as any;
  appendAudit(u.email, "REGISTER_OTP_OK", `resident#${u.id}`, "MENUNGGU");

  const session = issueSession(req, res, u);
  return res.json({
    ...session,
    status: "MENUNGGU",
    message: "Verifikasi OTP berhasil. Pengajuan Anda berstatus MENUNGGU persetujuan Ketua RT.",
  });
});

/** Login satu portal tunggal untuk semua peran (Warga & Ketua RT). */
authRouter.post("/login", authLimiter, async (req, res) => {
  const schema = z.object({
    email: z.string().trim().email(),
    password: z.string().min(1),
  });
  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) return res.status(401).json({ error: "Email atau kata sandi salah" });
  const { email, password } = parsed.data;

  const u = db.prepare("SELECT * FROM residents WHERE lower(email) = lower(?)").get(email) as any;
  if (!u || !checkPassword(password, u.password_hash)) {
    appendAudit(email, "LOGIN_FAIL", "auth", "401");
    return res.status(401).json({ error: "Email atau kata sandi salah" });
  }
  if (u.status === "INACTIVE") {
    appendAudit(u.email, "LOGIN_FAIL", "auth", "INACTIVE");
    return res.status(403).json({ error: "Akun Anda sedang dinonaktifkan oleh pengurus RT." });
  }

  // Percabangan otomatis berdasarkan role (hanya setelah kata sandi benar):
  // 1) KETUA RT / PENGURUS -> wajib PIN + OTP 2FA sebelum sesi penuh terbit.
  if (u.role === "ketua") {
    const code = numericCode(6);
    db.prepare(
      "INSERT INTO otp_codes (user_id, code_hash, purpose, expires_at, used, attempts) VALUES (?,?,?,?,0,0)",
    ).run(u.id, bcrypt.hashSync(code, 8), "login_2fa", Date.now() + OTP_TTL_MS);
    await sendOtpEmail({ to: u.email, code, purpose: "login_2fa", recipientName: u.full_name });
    if (isDevMode()) {
      console.log(`[OTP-DEV] 2FA pengurus untuk ${u.email}: ${code}`);
    }
    appendAudit(u.email, "LOGIN_STEP1", "auth", "MFA_REQUIRED");

    return res.json({
      requiresSecondFactor: true,
      challengeToken: signChallenge(u.id, "mfa"),
      expires_in_seconds: 300,
      ...(isDevMode() && !ENV.RESEND_API_KEY ? { otp_dev: code } : {}),
      message: "Masukkan PIN Otorisasi dan kode verifikasi (OTP) untuk melanjutkan.",
    });
  }

  // 2) WARGA -> langsung terbitkan sesi sesuai status akun tanpa PIN/2FA.
  return res.json({
    requiresSecondFactor: false,
    ...issueSession(req, res, u),
  });
});

/** Verifikasi faktor ke-2 Ketua RT: wajib PIN (pin_hash) DAN OTP 2FA valid (maks 5x salah). */
authRouter.post("/verify-second-factor", regOtpLimiter, (req, res) => {
  const schema = z.object({
    challengeToken: z.string().min(1, "Sesi verifikasi tidak valid"),
    pin: z.string().regex(/^\d{6}$/, "PIN harus 6 digit angka"),
    otp: z.string().regex(/^\d{6}$/, "Kode OTP harus 6 digit angka"),
  });
  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.errors[0]?.message ?? "PIN dan kode OTP harus 6 digit" });
  }

  const ch = verifyChallenge(parsed.data.challengeToken, "mfa");
  if (!ch) {
    return res.status(401).json({ error: "Sesi verifikasi kedaluwarsa, silakan masuk ulang." });
  }

  const u = db.prepare("SELECT * FROM residents WHERE id = ?").get(ch.uid) as any;
  if (!u || u.role !== "ketua") {
    return res.status(401).json({ error: "Sesi verifikasi tidak valid." });
  }

  const otpRow = db
    .prepare("SELECT * FROM otp_codes WHERE user_id = ? AND purpose = 'login_2fa' ORDER BY id DESC LIMIT 1")
    .get(u.id) as any;
  if (!otpRow) {
    return res.status(401).json({ error: "Kode OTP 2FA tidak ditemukan. Silakan masuk ulang." });
  }

  const currentAttempts = Number(otpRow.attempts ?? 0);
  if (currentAttempts >= MAX_OTP_ATTEMPTS) {
    if (!otpRow.used) db.prepare("UPDATE otp_codes SET used = 1 WHERE id = ?").run(otpRow.id);
    return res.status(423).json({
      error: "Verifikasi dikunci karena 5 kali percobaan salah. Silakan masuk ulang.",
      locked: true,
      attempts: currentAttempts,
    });
  }
  if (otpRow.used) {
    return res.status(401).json({ error: "Sesi verifikasi sudah tidak berlaku. Silakan masuk ulang." });
  }
  if (otpRow.expires_at < Date.now()) {
    db.prepare("UPDATE otp_codes SET used = 1 WHERE id = ?").run(otpRow.id);
    return res.status(401).json({ error: "Kode OTP 2FA sudah kedaluwarsa (melebihi 5 menit). Silakan masuk ulang." });
  }

  const pinValid = Boolean(u.pin_hash && bcrypt.compareSync(parsed.data.pin, u.pin_hash));
  const otpValid = bcrypt.compareSync(parsed.data.otp, otpRow.code_hash);
  if (!pinValid || !otpValid) {
    const nextAttempts = currentAttempts + 1;
    const locked = nextAttempts >= MAX_OTP_ATTEMPTS;
    db.prepare("UPDATE otp_codes SET attempts = ?, used = CASE WHEN ? >= ? THEN 1 ELSE used END WHERE id = ?").run(
      nextAttempts,
      nextAttempts,
      MAX_OTP_ATTEMPTS,
      otpRow.id,
    );
    appendAudit(u.email, locked ? "LOGIN_2FA_LOCKED" : "LOGIN_2FA_FAIL", "auth", `attempt#${nextAttempts}`);
    if (locked) {
      return res.status(423).json({
        error: "Verifikasi dikunci karena 5 kali percobaan salah. Silakan masuk ulang.",
        locked: true,
        attempts: nextAttempts,
        remaining: 0,
      });
    }
    return res.status(401).json({
      error: `PIN atau kode OTP 2FA salah. Sisa percobaan: ${MAX_OTP_ATTEMPTS - nextAttempts} kali.`,
      locked: false,
      attempts: nextAttempts,
      remaining: MAX_OTP_ATTEMPTS - nextAttempts,
    });
  }

  db.prepare("UPDATE otp_codes SET used = 1 WHERE id = ?").run(otpRow.id);
  return res.json(issueSession(req, res, u));
});

/** Jalur Cadangan A — Langkah 1: Minta OTP reset kata sandi (respons selalu generik anti-enumeration). */
authRouter.post("/forgot-password", regOtpLimiter, async (req, res) => {
  const schema = z.object({ email: z.string().trim().email("Format email tidak valid") });
  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Email tidak valid" });
  }

  const genericMsg = "Jika email terdaftar, kode OTP reset telah dikirim.";
  const u = db.prepare("SELECT id, email FROM residents WHERE lower(email) = lower(?)").get(parsed.data.email) as any;
  let devCode: string | undefined;

  if (u) {
    const code = numericCode(6);
    db.prepare(
      "INSERT INTO otp_codes (user_id, code_hash, purpose, expires_at, used, attempts) VALUES (?,?,?,?,0,0)",
    ).run(u.id, bcrypt.hashSync(code, 8), "RESET_PASSWORD", Date.now() + OTP_TTL_MS);
    await sendOtpEmail({ to: u.email, code, purpose: "RESET_PASSWORD" });
    appendAudit(u.email, "PASSWORD_RESET_REQ", `resident#${u.id}`, "OTP_SENT");
    if (isDevMode()) {
      console.log(`[OTP-DEV] reset kata sandi untuk ${u.email}: ${code}`);
      if (!ENV.RESEND_API_KEY) devCode = code;
    }
  }

  return res.json({
    ok: true,
    message: genericMsg,
    ...(isDevMode() && devCode ? { otp_dev: devCode } : {}),
  });
});

/** Jalur Cadangan A — Langkah 2: Verifikasi OTP reset + simpan kata sandi baru (min 15 karakter) + cabut sesi lama. */
authRouter.post("/reset-password", regOtpLimiter, (req, res) => {
  const rawBody = {
    ...req.body,
    newPassword: req.body?.newPassword ?? req.body?.new_password ?? "",
    confirmPassword: req.body?.confirmPassword ?? req.body?.confirm_password,
  };
  const schema = z.object({
    email: z.string().trim().email("Format email tidak valid"),
    code: z.string().regex(/^\d{6}$/, "Kode OTP harus 6 digit angka"),
    newPassword: z.string().min(15, "Kata sandi baru minimal 15 karakter"),
    confirmPassword: z.string().optional(),
  });
  const parsed = schema.safeParse(rawBody);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Data reset tidak valid" });
  }
  if (parsed.data.confirmPassword !== undefined && parsed.data.confirmPassword !== parsed.data.newPassword) {
    return res.status(400).json({ error: "Konfirmasi kata sandi tidak cocok" });
  }

  const u = db.prepare("SELECT id, email FROM residents WHERE lower(email) = lower(?)").get(parsed.data.email) as any;
  if (!u) {
    return res.status(401).json({ error: "Kode OTP tidak valid atau sudah kedaluwarsa." });
  }

  const otpRow = db
    .prepare("SELECT * FROM otp_codes WHERE user_id = ? AND purpose = 'RESET_PASSWORD' ORDER BY id DESC LIMIT 1")
    .get(u.id) as any;
  if (!otpRow) {
    return res.status(401).json({ error: "Kode OTP tidak valid atau sudah kedaluwarsa." });
  }

  const currentAttempts = Number(otpRow.attempts ?? 0);
  if (currentAttempts >= MAX_OTP_ATTEMPTS) {
    if (!otpRow.used) db.prepare("UPDATE otp_codes SET used = 1 WHERE id = ?").run(otpRow.id);
    return res.status(423).json({
      error: "Kode OTP reset dikunci karena 5 kali percobaan salah. Silakan minta kode baru.",
      locked: true,
      attempts: currentAttempts,
    });
  }
  if (otpRow.used) {
    return res.status(401).json({ error: "Kode OTP reset sudah digunakan atau tidak berlaku." });
  }
  if (otpRow.expires_at < Date.now()) {
    db.prepare("UPDATE otp_codes SET used = 1 WHERE id = ?").run(otpRow.id);
    return res.status(401).json({ error: "Kode OTP reset sudah kedaluwarsa (melebihi 5 menit). Silakan minta kode baru." });
  }

  if (!bcrypt.compareSync(parsed.data.code, otpRow.code_hash)) {
    const nextAttempts = currentAttempts + 1;
    const locked = nextAttempts >= MAX_OTP_ATTEMPTS;
    db.prepare("UPDATE otp_codes SET attempts = ?, used = CASE WHEN ? >= ? THEN 1 ELSE used END WHERE id = ?").run(
      nextAttempts,
      nextAttempts,
      MAX_OTP_ATTEMPTS,
      otpRow.id,
    );
    appendAudit(u.email, locked ? "PASSWORD_RESET_OTP_LOCKED" : "PASSWORD_RESET_OTP_FAIL", `resident#${u.id}`, `attempt#${nextAttempts}`);
    if (locked) {
      return res.status(423).json({
        error: "Kode OTP reset dikunci karena 5 kali percobaan salah. Silakan minta kode baru.",
        locked: true,
        attempts: nextAttempts,
        remaining: 0,
      });
    }
    return res.status(401).json({
      error: `Kode OTP reset salah. Sisa percobaan: ${MAX_OTP_ATTEMPTS - nextAttempts} kali.`,
      locked: false,
      attempts: nextAttempts,
      remaining: MAX_OTP_ATTEMPTS - nextAttempts,
    });
  }

  // Perbarui sandi, hanguskan OTP, cabut seluruh sesi lama, dan catat audit hash-chain.
  db.prepare("UPDATE residents SET password_hash = ? WHERE id = ?").run(hashPassword(parsed.data.newPassword), u.id);
  db.prepare("UPDATE otp_codes SET used = 1 WHERE id = ?").run(otpRow.id);
  db.prepare("UPDATE sessions SET active = 0 WHERE user_id = ?").run(u.id);
  appendAudit(u.email, "PASSWORD_RESET", `resident#${u.id}`, "OK");

  return res.json({
    ok: true,
    message: "Kata sandi berhasil diperbarui. Seluruh sesi lama telah dicabut; silakan masuk dengan kata sandi baru.",
  });
});

/** Jalur Cadangan B: Ajukan ganti nomor HP (verifikasi tatap muka Ketua RT, TIDAK mengubah residents.wa dulu). */
authRouter.post("/phone-change-request", regOtpLimiter, (req, res) => {
  const schema = z.object({
    identifier: z.string().trim().min(2, "Email atau nama lengkap wajib diisi"),
    new_phone: z.string().trim().regex(/^[0-9+\-\s]{8,20}$/, "Nomor HP baru tidak valid (8–20 digit)"),
    reason: z.string().trim().min(3, "Alasan singkat wajib diisi"),
  });
  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Data pengajuan tidak valid" });
  }

  const { identifier, new_phone, reason } = parsed.data;
  const cleanPhone = new_phone.replace(/[^\d+]/g, "");
  const normId = normalizeName(identifier);

  // Cocokkan warga berdasarkan email atau nama lengkap (tanpa mengubah residents.wa).
  let resident = db.prepare("SELECT id, full_name, email, wa FROM residents WHERE lower(email) = ?").get(normId) as any;
  if (!resident) {
    const allRes = db.prepare("SELECT id, full_name, email, wa FROM residents").all() as any[];
    resident = allRes.find((r) => normalizeName(r.full_name) === normId) ?? null;
  }

  const now = Date.now();
  const info = db
    .prepare(
      `INSERT INTO phone_change_requests (resident_id, identifier, old_phone, new_phone, reason, status, created_at)
       VALUES (?,?,?,?,?,'MENUNGGU_TATAP_MUKA',?)`,
    )
    .run(resident?.id ?? null, identifier, resident?.wa ?? null, cleanPhone, reason, now);

  const reqId = Number(info.lastInsertRowid);
  appendAudit(resident?.email ?? identifier, "PHONE_CHANGE_REQUEST", `phone_req#${reqId}`, "MENUNGGU_TATAP_MUKA");

  return res.status(201).json({
    ok: true,
    id: reqId,
    status: "MENUNGGU_TATAP_MUKA",
    message:
      "Pengajuan ganti nomor HP tercatat. Silakan temui Ketua RT secara tatap muka dengan membawa identitas asli (KTP/KK) untuk verifikasi sebelum nomor HP diperbarui.",
  });
});

function parseDeviceLabel(uaRaw: string | undefined): string {
  const ua = String(uaRaw ?? "");
  if (!ua || ua === "unknown") return "Perangkat Tidak Dikenal";
  let browser = "Browser";
  if (/Edg\//i.test(ua)) browser = "Microsoft Edge";
  else if (/OPR\/|Opera/i.test(ua)) browser = "Opera";
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = "Google Chrome";
  else if (/Firefox\//i.test(ua)) browser = "Mozilla Firefox";
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = "Safari";

  let os = "Perangkat";
  let form = "Desktop";
  if (/iPhone/i.test(ua)) { os = "iPhone (iOS)"; form = "Mobile"; }
  else if (/iPad/i.test(ua)) { os = "iPad (iPadOS)"; form = "Tablet"; }
  else if (/Android/i.test(ua)) { os = "Android"; form = /Mobile/i.test(ua) ? "Mobile" : "Tablet"; }
  else if (/Windows NT/i.test(ua)) { os = "Windows"; form = "Desktop"; }
  else if (/Mac OS X|Macintosh/i.test(ua)) { os = "macOS"; form = "Komputer"; }
  else if (/Linux/i.test(ua)) { os = "Linux"; form = "Komputer"; }
  return `${browser} · ${os} (${form})`;
}

function resolveClientMeta(req: any): { ip: string; location: string; deviceLabel: string; rawUa: string } {
  const rawUa = String(req.headers["user-agent"] ?? "unknown");
  const rawIp = String(req.ip ?? req.socket?.remoteAddress ?? "");
  const ip = rawIp.replace(/^::ffff:/, "") || "127.0.0.1";
  const isLocal = ip === "127.0.0.1" || ip === "::1" || ip.startsWith("192.168.") || ip.startsWith("10.") || ip.startsWith("172.");
  const location = isLocal ? `Jaringan Lokal (${ip})` : `Akses Internet (${ip})`;
  return { ip, location, deviceLabel: parseDeviceLabel(rawUa), rawUa };
}

function issueSession(req: any, res: any, u: any) {
  const now = Date.now();
  db.prepare("UPDATE residents SET last_login = ? WHERE id = ?").run(now, u.id);
  if (u.role === "ketua") {
    db.prepare("UPDATE sessions SET active = 0 WHERE user_id = ?").run(u.id); // Single Active Session
  }
  const meta = resolveClientMeta(req);
  const seenBefore = db
    .prepare("SELECT id FROM sessions WHERE user_id = ? AND device_label = ? AND ip_address = ? LIMIT 1")
    .get(u.id, meta.deviceLabel, meta.ip);
  const sess = db
    .prepare(
      "INSERT INTO sessions (user_id, refresh_hash, device, device_label, ip_address, location, active, created_at, last_seen) VALUES (?,?,?,?,?,?,?,?,?)",
    )
    .run(u.id, randomToken(), meta.rawUa, meta.deviceLabel, meta.ip, meta.location, 1, now, now);
  const sid = Number(sess.lastInsertRowid);
  const refresh = signRefresh(u.id, sid);
  setRefreshCookie(res, refresh);
  // Anti pencurian identitas: kirim notifikasi masuk (terutama saat perangkat/jaringan baru terdeteksi).
  db.prepare("INSERT INTO notifications (user_id, tab, title, body, created_at) VALUES (?,?,?,?,?)").run(
    u.id,
    seenBefore ? "INFO" : "ACTION",
    seenBefore ? "Aktivitas masuk akun" : "Masuk dari perangkat baru terdeteksi",
    `Akun Anda baru saja masuk melalui ${meta.deviceLabel} (${meta.location}). Jika ini bukan Anda, segera putus sesi perangkat lain dan ubah kata sandi di menu Profil.`,
    now,
  );
  appendAudit(u.email, "LOGIN_OK", meta.deviceLabel, u.role);
  return { access: signAccess({ uid: u.id, role: u.role, status: u.status, sid }), user: userToJson(u) };
}

/** Login langkah 2: verifikasi OTP (batas 5x salah). Warga → sesi terbit. Ketua → lanjut ke PIN. */
authRouter.post("/verify-otp", authLimiter, (req, res) => {
  const schema = z.object({ challenge: z.string(), code: z.string().regex(/^\d{6}$/) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Kode OTP harus 6 digit" });
  const ch = verifyChallenge(parsed.data.challenge);
  if (!ch) return res.status(401).json({ error: "Sesi tantangan kedaluwarsa, ulangi login" });

  const otp = db
    .prepare("SELECT * FROM otp_codes WHERE user_id = ? AND purpose = 'login' ORDER BY id DESC LIMIT 1")
    .get(ch.uid) as any;
  if (!otp) return res.status(401).json({ error: "Kode OTP tidak ditemukan" });

  const currentAttempts = Number(otp.attempts ?? 0);
  if (currentAttempts >= MAX_OTP_ATTEMPTS) {
    if (!otp.used) db.prepare("UPDATE otp_codes SET used = 1 WHERE id = ?").run(otp.id);
    return res.status(423).json({ error: "Kode OTP dikunci karena 5 kali percobaan salah. Ulangi login." });
  }
  if (otp.used || otp.expires_at < Date.now()) {
    return res.status(401).json({ error: "Kode OTP salah atau kedaluwarsa" });
  }
  if (!bcrypt.compareSync(parsed.data.code, otp.code_hash)) {
    const nextAttempts = currentAttempts + 1;
    const locked = nextAttempts >= MAX_OTP_ATTEMPTS;
    db.prepare("UPDATE otp_codes SET attempts = ?, used = CASE WHEN ? >= ? THEN 1 ELSE used END WHERE id = ?").run(
      nextAttempts,
      nextAttempts,
      MAX_OTP_ATTEMPTS,
      otp.id,
    );
    if (locked) {
      return res.status(423).json({ error: "Kode OTP dikunci karena 5 kali percobaan salah. Ulangi login." });
    }
    return res.status(401).json({ error: `Kode OTP salah. Sisa percobaan: ${MAX_OTP_ATTEMPTS - nextAttempts} kali.` });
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
  if (!token) return res.status(401).json({ code: "NO_SESSION", error: "Sesi tidak ditemukan. Silakan masuk kembali." });
  const payload = verifyRefresh(token);
  if (!payload) return res.status(401).json({ code: "SESSION_INVALID", error: "Sesi tidak valid. Silakan masuk kembali." });
  const sess = db
    .prepare("SELECT * FROM sessions WHERE id = ? AND user_id = ? AND active = 1")
    .get(payload.sid, payload.uid) as any;
  if (!sess) return res.status(401).json({ code: "SESSION_EXPIRED", error: "Sesi Anda sudah berakhir. Silakan masuk kembali." });
  const u = db.prepare("SELECT * FROM residents WHERE id = ?").get(payload.uid) as any;
  if (!u || u.status === "INACTIVE") {
    db.prepare("UPDATE sessions SET active = 0 WHERE id = ?").run(sess.id);
    return res.status(401).json({ code: "ACCOUNT_INACTIVE", error: "Akun Anda dinonaktifkan oleh pengurus RT." });
  }
  db.prepare("UPDATE sessions SET last_seen = ? WHERE id = ?").run(Date.now(), sess.id);
  return res.json({
    access: signAccess({ uid: u.id, role: u.role, status: u.status, sid: sess.id }),
    user: userToJson(u),
  });
});

authRouter.post("/logout", (req, res) => {
  const refreshTok = req.cookies?.rt_refresh;
  const refreshPayload = refreshTok ? verifyRefresh(refreshTok) : null;
  const authHeader = req.headers.authorization ?? "";
  const accessTok = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
  const accessPayload = accessTok ? verifyAccess(accessTok) : null;

  const sid = refreshPayload?.sid ?? accessPayload?.sid;
  const uid = refreshPayload?.uid ?? accessPayload?.uid;
  if (sid) {
    db.prepare("UPDATE sessions SET active = 0 WHERE id = ?").run(sid);
  }
  if (uid) {
    appendAudit(String(uid), "LOGOUT", "auth", "OK");
  }
  res.clearCookie("rt_refresh", {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/api/auth",
  });
  return res.json({ ok: true });
});

authRouter.get("/me", authenticate, (req: AuthedRequest, res) => {
  const u = db.prepare("SELECT * FROM residents WHERE id = ?").get(req.user!.uid) as any;
  if (!u) return res.status(404).json({ error: "Tidak ditemukan" });
  return res.json({ user: userToJson(u) });
});

/** Zero-Clutter Gate: cek status persetujuan akun & alasan penolakan (tanpa NIK/KK). */
authRouter.get("/check-status", authenticate, (req: AuthedRequest, res) => {
  const u = db
    .prepare("SELECT status, full_name, reject_reason, match_status, family_id FROM residents WHERE id = ?")
    .get(req.user!.uid) as any;
  if (!u) return res.status(404).json({ error: "Tidak ditemukan" });
  return res.json({
    status: u.status,
    full_name: u.full_name,
    reject_reason: u.reject_reason ?? null,
    match_status: u.match_status ?? null,
    family_id: u.family_id ?? null,
  });
});
