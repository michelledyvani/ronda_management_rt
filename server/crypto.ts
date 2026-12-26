import crypto from "node:crypto";
import { ENV } from "./env.ts";

/**
 * Kriptografi inti sesuai Matriks KSI (CIA Triad):
 *  - AES-256-GCM  : enkripsi kolom sensitif NIK & No. KK.
 *  - HMAC-SHA256  : blind index agar NIK/KK bisa dicari tanpa didekripsi.
 *  - SHA-256      : hash berkas bukti bayar (anti-duplikat), checksum dokumen,
 *                   dan rantai Log Audit (tamper-evident).
 */

function aesKey(): Buffer {
  const hex = ENV.NIK_ENCRYPTION_KEY;
  const buf = Buffer.from(hex, "hex");
  if (buf.length !== 32) {
    // Pastikan selalu 32 byte; turunkan via SHA-256 bila format tidak sesuai.
    return crypto.createHash("sha256").update(hex).digest();
  }
  return buf;
}

/** Enkripsi teks (NIK/KK) -> string "iv:tag:ciphertext" base64. */
export function encrypt(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", aesKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv.toString("base64"), tag.toString("base64"), enc.toString("base64")].join(":");
}

/** Dekripsi string hasil encrypt(). */
export function decrypt(payload: string): string {
  const [ivB64, tagB64, dataB64] = payload.split(":");
  const iv = Buffer.from(ivB64, "base64");
  const tag = Buffer.from(tagB64, "base64");
  const data = Buffer.from(dataB64, "base64");
  const decipher = crypto.createDecipheriv("aes-256-gcm", aesKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

/** Mask NIK/KK: tampilkan 4 digit terakhir, sisanya •. */
export function maskId(plain: string): string {
  if (!plain) return "";
  const tail = plain.slice(-4);
  return "•".repeat(Math.max(0, plain.length - 4)) + tail;
}

/** Blind index deterministik untuk pencarian cepat (HMAC-SHA256). */
export function blindIndex(plain: string): string {
  return crypto.createHmac("sha256", ENV.BLIND_INDEX_HMAC_KEY).update(plain.trim()).digest("hex");
}

/** SHA-256 hex dari string atau buffer. */
export function sha256(input: string | Buffer): string {
  return crypto.createHash("sha256").update(input).digest("hex");
}

/** Token acak url-safe (default 16 byte). */
export function randomToken(bytes = 16): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

/** Kode numerik n digit (OTP/PIN), zero-padded. */
export function numericCode(digits = 6): string {
  const max = 10 ** digits;
  const n = crypto.randomInt(0, max);
  return n.toString().padStart(digits, "0");
}

/**
 * Token QR presensi dinamis yang berotasi tiap `windowSec` detik.
 * Dihitung dari eventId + jendela waktu + secret, sehingga server dapat
 * memverifikasi tanpa menyimpan setiap token.
 */
export function eventQrToken(eventId: number, windowSec = 45, at = Date.now()): { token: string; expiresAt: number } {
  const windowIndex = Math.floor(at / 1000 / windowSec);
  const raw = crypto
    .createHmac("sha256", ENV.QR_SIGNING_SECRET)
    .update(`${eventId}:${windowIndex}`)
    .digest("hex")
    .slice(0, 12)
    .toUpperCase();
  const expiresAt = (windowIndex + 1) * windowSec * 1000;
  return { token: raw, expiresAt };
}

/** Verifikasi token QR; menerima jendela saat ini & sebelumnya (toleransi jeda). */
export function verifyEventQr(eventId: number, token: string, windowSec = 45): boolean {
  const now = Date.now();
  for (const at of [now, now - windowSec * 1000]) {
    if (eventQrToken(eventId, windowSec, at).token === token.toUpperCase()) return true;
  }
  return false;
}
