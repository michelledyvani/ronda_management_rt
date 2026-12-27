import type { Request, Response, NextFunction } from "express";
import rateLimit from "express-rate-limit";
import { verifyAccess, type AccessClaims } from "./auth.ts";
import { db, getMeta } from "./db.ts";

export interface AuthedRequest extends Request {
  user?: AccessClaims;
}

/** Ambil & verifikasi Access JWT dari header Authorization: Bearer <token>, lalu cocokkan sesi & status akun di DB. */
export function authenticate(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ code: "NO_TOKEN", error: "Sesi tidak ditemukan. Silakan masuk kembali." });
  const claims = verifyAccess(token);
  if (!claims) return res.status(401).json({ code: "TOKEN_INVALID", error: "Sesi tidak valid atau kedaluwarsa. Silakan masuk kembali." });

  // Cek sesi masih aktif (agar logout / pemutusan sesi / lockdown langsung mematikan access token)
  if (claims.sid) {
    const sess = db
      .prepare("SELECT active FROM sessions WHERE id=? AND user_id=?")
      .get(claims.sid, claims.uid) as { active: number } | undefined;
    if (!sess || !sess.active) {
      return res.status(401).json({ code: "TOKEN_REVOKED", error: "Sesi Anda telah berakhir. Silakan masuk kembali." });
    }
  }

  // Cek status & peran aktual di DB (agar akun yang dinonaktifkan Ketua RT langsung tertolak)
  const u = db.prepare("SELECT role, status FROM residents WHERE id=?").get(claims.uid) as
    | { role: "warga" | "ketua"; status: string }
    | undefined;
  if (!u) {
    return res.status(401).json({ code: "ACCOUNT_NOT_FOUND", error: "Akun tidak ditemukan. Silakan masuk kembali." });
  }
  if (u.status === "INACTIVE") {
    return res.status(401).json({ code: "ACCOUNT_INACTIVE", error: "Akun Anda dinonaktifkan oleh pengurus RT." });
  }

  req.user = { ...claims, role: u.role, status: u.status };
  next();
}

/** Batasi ke peran tertentu (RBAC). */
export function requireRole(...roles: Array<"warga" | "ketua">) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.user) return res.status(401).json({ error: "Anda belum masuk ke akun." });
    if (!roles.includes(req.user.role))
      return res.status(403).json({ error: "Akses ditolak untuk peran ini." });
    next();
  };
}

/** Hanya warga yang sudah disetujui (ACTIVE) atau Ketua RT — untuk aksi tulis dan data internal RT. */
export function requireActive(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.user) return res.status(401).json({ error: "Anda belum masuk ke akun." });
  if (req.user.status !== "ACTIVE")
    return res.status(403).json({ error: "Fitur ini hanya dapat diakses setelah akun Anda disetujui Ketua RT." });
  next();
}

/**
 * Endpoint baca warga: memblokir akun REJECTED, INACTIVE, dan OTP_PENDING agar
 * data internal RT tidak terbuka bagi pendaftar yang ditolak/belum selesai verifikasi.
 */
export function requireWarga(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.user) return res.status(401).json({ error: "Anda belum masuk ke akun." });
  if (req.user.role === "ketua") return next();
  if (req.user.status !== "ACTIVE") {
    return res.status(403).json({ error: "Data lingkungan RT hanya tersedia setelah akun Anda disetujui Ketua RT." });
  }
  next();
}

/** Mode Kunci Darurat (Read-Only Lockdown): membekukan semua operasi tulis. */
export function lockdownGuard(req: Request, res: Response, next: NextFunction) {
  const locked = getMeta("lockdown") === "1";
  const isWrite = ["POST", "PUT", "PATCH", "DELETE"].includes(req.method);
  const fullPath = `${req.baseUrl}${req.path}`;
  // Saat kunci darurat aktif, hanya izinkan login, refresh, logout, dan mematikan kunci darurat.
  const allow =
    fullPath === "/api/admin/lockdown" ||
    fullPath === "/api/auth/login" ||
    fullPath === "/api/auth/verify-second-factor" ||
    fullPath === "/api/auth/refresh" ||
    fullPath === "/api/auth/logout";
  if (locked && isWrite && !allow) {
    return res.status(423).json({
      code: "READ_ONLY_LOCKDOWN",
      error: "Sistem sedang dalam mode kunci darurat (hanya baca). Perubahan data dibekukan sementara.",
      message: "Sistem sedang dalam mode kunci darurat (hanya baca). Perubahan data dibekukan sementara.",
    });
  }
  next();
}

// Pembatasan laju 5 percobaan gagal per menit untuk endpoint autentikasi (HTTP 429).
export const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Terlalu banyak percobaan gagal, coba lagi dalam 1 menit." },
});

// Limiter umum yang lebih longgar untuk API lain.
export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
});
