import type { Response, NextFunction } from "express";
import { db } from "./db.ts";
import { sha256 } from "./crypto.ts";
import type { AuthedRequest } from "./middleware.ts";

const IDEM_TTL_MS = 10 * 60 * 1000; // 10 menit

/**
 * Middleware Idempotency-Key untuk mencegah kirim ganda (double submit) pada aksi tulis.
 * Jika klien mengirim header `Idempotency-Key`, respons pertama disimpan dan dikirim ulang
 * bila permintaan identik diulang dalam 10 menit.
 */
export function idempotencyGuard(req: AuthedRequest, res: Response, next: NextFunction) {
  const rawKey = String(req.header("Idempotency-Key") ?? req.header("X-Idempotency-Key") ?? "").trim();
  if (!rawKey) return next();

  const uid = req.user?.uid ?? 0;
  const scopedKey = sha256(`${uid}:${req.method}:${req.baseUrl}${req.path}:${rawKey}`);
  const now = Date.now();

  const existing = db
    .prepare("SELECT status, response, created_at FROM idempotency_keys WHERE key=?")
    .get(scopedKey) as { status: number; response: string; created_at: number } | undefined;

  if (existing && now - existing.created_at < IDEM_TTL_MS) {
    try {
      return res.status(existing.status).json(JSON.parse(existing.response));
    } catch {
      return res.status(existing.status).send(existing.response);
    }
  }

  const origJson = res.json.bind(res);
  res.json = ((body: any) => {
    if (res.statusCode >= 200 && res.statusCode < 300) {
      try {
        db.prepare(
          "INSERT OR REPLACE INTO idempotency_keys (key, user_id, method, path, status, response, created_at) VALUES (?,?,?,?,?,?,?)",
        ).run(scopedKey, uid, req.method, `${req.baseUrl}${req.path}`, res.statusCode, JSON.stringify(body), now);
      } catch {
        // jangan gagalkan respons utama bila cache gagal ditulis
      }
    }
    return origJson(body);
  }) as any;

  next();
}

/**
 * Proteksi cepat terhadap klik ganda tanpa header Idempotency-Key:
 * mendeteksi payload identik dari pengguna yang sama dalam jendela waktu singkat (default 15 detik).
 */
const recentFingerprints = new Map<string, number>();

export function isRapidDuplicate(userId: number, scope: string, payload: unknown, windowMs = 15_000): boolean {
  const now = Date.now();
  const fp = sha256(`${userId}:${scope}:${JSON.stringify(payload)}`);
  const prev = recentFingerprints.get(fp);
  // Bersihkan entri lama secara berkala
  if (recentFingerprints.size > 500) {
    for (const [k, ts] of recentFingerprints) {
      if (now - ts > windowMs) recentFingerprints.delete(k);
    }
  }
  if (prev && now - prev < windowMs) return true;
  recentFingerprints.set(fp, now);
  return false;
}
