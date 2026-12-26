import type { Request, Response, NextFunction } from "express";
import rateLimit from "express-rate-limit";
import { verifyAccess, type AccessClaims } from "./auth.ts";
import { getMeta } from "./db.ts";

export interface AuthedRequest extends Request {
  user?: AccessClaims;
}

/** Ambil & verifikasi Access JWT dari header Authorization: Bearer <token>. */
export function authenticate(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Tidak ada token akses" });
  const claims = verifyAccess(token);
  if (!claims) return res.status(401).json({ error: "Token tidak valid / kedaluwarsa" });
  req.user = claims;
  next();
}

/** Batasi ke peran tertentu (RBAC). */
export function requireRole(...roles: Array<"warga" | "ketua">) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.user) return res.status(401).json({ error: "Belum login" });
    if (!roles.includes(req.user.role))
      return res.status(403).json({ error: "Akses ditolak untuk peran ini" });
    next();
  };
}

/** Hanya warga yang sudah ACC (ACTIVE) — untuk aksi tulis. */
export function requireActive(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.user) return res.status(401).json({ error: "Belum login" });
  if (req.user.status !== "ACTIVE")
    return res.status(403).json({ error: "Mode pratinjau — fitur ini aktif setelah akun Anda disetujui Ketua RT." });
  next();
}

/**
 * Endpoint baca bersama: boleh diakses warga mana pun (termasuk PENDING untuk
 * mode pratinjau) DAN ketua RT. Hanya menolak yang belum login.
 */
export function requireWarga(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.user) return res.status(401).json({ error: "Belum login" });
  next();
}

/** Mode Read-Only Lockdown: membekukan semua operasi tulis. */
export function lockdownGuard(req: Request, res: Response, next: NextFunction) {
  const locked = getMeta("lockdown") === "1";
  const isWrite = ["POST", "PUT", "PATCH", "DELETE"].includes(req.method);
  // Izinkan endpoint untuk mematikan lockdown & login tetap jalan terbatas.
  const allow = req.path === "/api/admin/lockdown" || req.path.startsWith("/api/auth/");
  if (locked && isWrite && !allow) {
    return res.status(423).json({ error: "READ_ONLY_LOCKDOWN", message: "Sistem dalam mode kunci darurat (hanya baca)." });
  }
  next();
}

// Pembatasan laju 5 permintaan per menit untuk endpoint autentikasi (HTTP 429).
export const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Terlalu banyak percobaan, coba lagi dalam 1 menit." },
});

// Limiter umum yang lebih longgar untuk API lain.
export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
});
