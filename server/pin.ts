import bcrypt from "bcryptjs";
import type { Response, NextFunction } from "express";
import { db } from "./db.ts";
import { appendAudit } from "./chain.ts";
import type { AuthedRequest } from "./middleware.ts";

const MAX_PIN_ATTEMPTS = 5;
const PIN_LOCK_WINDOW_MS = 15 * 60 * 1000; // 15 menit
const pinAttempts = new Map<number, { count: number; lockedUntil: number }>();

/** Middleware: wajib PIN otorisasi pengurus 6 digit via header x-pin (maks 5x salah -> kunci 15 menit). */
export function requirePin(req: AuthedRequest, res: Response, next: NextFunction) {
  const uid = req.user!.uid;
  const now = Date.now();
  const state = pinAttempts.get(uid);
  if (state && state.lockedUntil > now) {
    const mins = Math.max(1, Math.ceil((state.lockedUntil - now) / 60000));
    return res.status(429).json({
      error: `Terlalu banyak percobaan PIN salah. Silakan coba lagi dalam ${mins} menit.`,
    });
  }

  const pin = req.header("x-pin") ?? "";
  const u = db.prepare("SELECT pin_hash FROM residents WHERE id = ?").get(uid) as any;
  if (!u?.pin_hash || !bcrypt.compareSync(pin, u.pin_hash)) {
    const nextCount = (state && state.lockedUntil > 0 && state.lockedUntil <= now ? 0 : (state?.count ?? 0)) + 1;
    const lockedUntil = nextCount >= MAX_PIN_ATTEMPTS ? now + PIN_LOCK_WINDOW_MS : 0;
    pinAttempts.set(uid, { count: nextCount, lockedUntil });
    appendAudit(String(uid), "PIN_FAIL", req.path, lockedUntil ? "LOCKED" : "401");
    if (lockedUntil) {
      return res.status(429).json({
        error: "PIN otorisasi terkunci selama 15 menit karena 5 kali percobaan salah.",
      });
    }
    return res.status(401).json({
      error: `PIN otorisasi pengurus salah atau belum diisi (sisa ${MAX_PIN_ATTEMPTS - nextCount} percobaan).`,
    });
  }

  pinAttempts.delete(uid);
  next();
}
