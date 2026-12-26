import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { ENV } from "./env.ts";

export interface AccessClaims {
  uid: number;
  role: "warga" | "ketua";
  status: string;
}

export function hashPassword(pw: string): string {
  return bcrypt.hashSync(pw, 10);
}
export function checkPassword(pw: string, hash: string): boolean {
  return bcrypt.compareSync(pw, hash);
}

// Access token berumur pendek (15 menit) sesuai blueprint.
export function signAccess(claims: AccessClaims): string {
  return jwt.sign(claims, ENV.JWT_SECRET, { expiresIn: "15m" });
}
export function verifyAccess(token: string): AccessClaims | null {
  try {
    return jwt.verify(token, ENV.JWT_SECRET) as AccessClaims;
  } catch {
    return null;
  }
}

// Refresh token (dipasang pada cookie HttpOnly).
export function signRefresh(uid: number, sid: number): string {
  return jwt.sign({ uid, sid }, ENV.REFRESH_SECRET, { expiresIn: "7d" });
}
export function verifyRefresh(token: string): { uid: number; sid: number } | null {
  try {
    return jwt.verify(token, ENV.REFRESH_SECRET) as { uid: number; sid: number };
  } catch {
    return null;
  }
}

// Challenge token sementara antar langkah login (otp, lalu pin untuk ketua).
export function signChallenge(uid: number, stage: "otp" | "pin" = "otp"): string {
  return jwt.sign({ uid, stage }, ENV.JWT_SECRET, { expiresIn: "10m" });
}
export function verifyChallenge(token: string, stage: "otp" | "pin" = "otp"): { uid: number } | null {
  try {
    const d = jwt.verify(token, ENV.JWT_SECRET) as { uid: number; stage: string };
    return d.stage === stage ? { uid: d.uid } : null;
  } catch {
    return null;
  }
}
