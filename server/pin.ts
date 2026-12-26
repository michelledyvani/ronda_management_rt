import bcrypt from "bcryptjs";
import type { Response, NextFunction } from "express";
import { db } from "./db.ts";
import { appendAudit } from "./chain.ts";
import type { AuthedRequest } from "./middleware.ts";

/** Middleware: wajib PIN otorisasi pengurus 6 digit via header x-pin. */
export function requirePin(req: AuthedRequest, res: Response, next: NextFunction) {
  const pin = req.header("x-pin") ?? "";
  const u = db.prepare("SELECT pin_hash FROM residents WHERE id = ?").get(req.user!.uid) as any;
  if (!u?.pin_hash || !bcrypt.compareSync(pin, u.pin_hash)) {
    appendAudit(String(req.user!.uid), "PIN_FAIL", req.path, "401");
    return res.status(401).json({ error: "PIN otorisasi pengurus salah / belum diisi" });
  }
  next();
}
