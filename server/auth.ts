import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { ENV } from "./env.ts";

export interface AccessClaims {
  uid: number;
  role: "warga" | "ketua";
  status: string;
  sid?: number;
  typ?: "access";
}

export function hashPassword(pw: string): string {
  return bcrypt.hashSync(pw, 10);
}
export function checkPassword(pw: string, hash: string): boolean {
  return bcrypt.compareSync(pw, hash);
}

// Access token berumur pendek (15 menit) — wajib bertipe "access" agar tidak tertukar dengan challenge token.
export function signAccess(claims: AccessClaims): string {
  return jwt.sign({ ...claims, typ: "access" }, ENV.JWT_SECRET, { expiresIn: "15m" });
}
export function verifyAccess(token: string): AccessClaims | null {
  try {
    const d = jwt.verify(token, ENV.JWT_SECRET) as any;
    if (!d || typeof d.uid !== "number") return null;
    if (d.stage || d.typ === "challenge") return null;
    if (d.typ && d.typ !== "access") return null;
    if (d.role !== "warga" && d.role !== "ketua") return null;
    return {
      uid: d.uid,
      role: d.role,
      status: String(d.status ?? ""),
      sid: typeof d.sid === "number" ? d.sid : undefined,
      typ: "access",
    };
  } catch {
    return null;
  }
}

// Refresh token (dipasang pada cookie HttpOnly).
export function signRefresh(uid: number, sid: number): string {
  return jwt.sign({ uid, sid, typ: "refresh" }, ENV.REFRESH_SECRET, { expiresIn: "7d" });
}
export function verifyRefresh(token: string): { uid: number; sid: number } | null {
  try {
    const d = jwt.verify(token, ENV.REFRESH_SECRET) as any;
    if (!d || typeof d.uid !== "number" || typeof d.sid !== "number") return null;
    if (d.typ && d.typ !== "refresh") return null;
    return { uid: d.uid, sid: d.sid };
  } catch {
    return null;
  }
}

// Challenge token sementara antar langkah login/registrasi (otp, pin, mfa, reg_otp).
export function signChallenge(uid: number, stage: "otp" | "pin" | "mfa" | "reg_otp" = "otp"): string {
  return jwt.sign({ uid, stage, typ: "challenge" }, ENV.JWT_SECRET, { expiresIn: "10m" });
}
export function verifyChallenge(token: string, stage: "otp" | "pin" | "mfa" | "reg_otp" = "otp"): { uid: number } | null {
  try {
    const d = jwt.verify(token, ENV.JWT_SECRET) as any;
    if (d.typ && d.typ !== "challenge") return null;
    return d.stage === stage && typeof d.uid === "number" ? { uid: d.uid } : null;
  } catch {
    return null;
  }
}
