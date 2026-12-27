import { db } from "./db.ts";
import { sha256 } from "./crypto.ts";

const GENESIS = "0".repeat(64);

/**
 * Log Audit Berantai (tamper-evident): setiap baris mengikat SHA-256 baris
 * sebelumnya. Perubahan historis akan merusak rantai dan terdeteksi oleh
 * verifyAuditChain().
 */
export function appendAudit(actor: string, action: string, target: string, status = "OK") {
  const last = db.prepare("SELECT seq, hash FROM audit_logs ORDER BY seq DESC LIMIT 1").get() as
    | { seq: number; hash: string }
    | undefined;
  const seq = (last?.seq ?? 0) + 1;
  const prev_hash = last?.hash ?? GENESIS;
  const created_at = Date.now();
  const payload = `${seq}|${actor}|${action}|${target}|${status}|${created_at}|${prev_hash}`;
  const hash = sha256(payload);
  db.prepare(
    `INSERT INTO audit_logs (seq, actor, action, target, status, prev_hash, hash, created_at)
     VALUES (?,?,?,?,?,?,?,?)`,
  ).run(seq, actor, action, target, status, prev_hash, hash, created_at);
  return { seq, hash };
}

export function verifyAuditChain(): { ok: boolean; brokenAt?: number; total: number } {
  const rows = db
    .prepare("SELECT seq, actor, action, target, status, prev_hash, hash, created_at FROM audit_logs ORDER BY seq ASC")
    .all() as any[];
  let prev = GENESIS;
  let expectedSeq = 1;
  for (const r of rows) {
    if (Number(r.seq) !== expectedSeq) return { ok: false, brokenAt: r.seq, total: rows.length };
    if (r.prev_hash !== prev) return { ok: false, brokenAt: r.seq, total: rows.length };
    const payload = `${r.seq}|${r.actor}|${r.action}|${r.target}|${r.status}|${r.created_at}|${r.prev_hash}`;
    if (sha256(payload) !== r.hash) return { ok: false, brokenAt: r.seq, total: rows.length };
    prev = r.hash;
    expectedSeq++;
  }
  return { ok: true, total: rows.length };
}

/**
 * Buku Kas Umum Permanen: transaksi tidak boleh dihapus/diubah. Tiap baris
 * dirantai SHA-256 dengan baris sebelumnya untuk mendeteksi perubahan tidak sah.
 */
export function appendCash(entry: {
  type: "IN" | "OUT";
  pos: string;
  account_id?: number | null;
  description: string;
  amount: number;
  occurred_on: string;
  note_photo?: string | null;
  four_eyes_by?: string | null;
  created_by: string;
}) {
  const last = db.prepare("SELECT seq, hash FROM cash_ledger ORDER BY seq DESC LIMIT 1").get() as
    | { seq: number; hash: string }
    | undefined;
  const seq = (last?.seq ?? 0) + 1;
  const prev_hash = last?.hash ?? GENESIS;
  const created_at = Date.now();
  const payload = `${seq}|${entry.type}|${entry.pos}|${entry.account_id ?? ""}|${entry.description}|${entry.amount}|${entry.occurred_on}|${entry.created_by}|${created_at}|${prev_hash}`;
  const hash = sha256(payload);
  db.prepare(
    `INSERT INTO cash_ledger (seq, type, pos, account_id, description, amount, note_photo, four_eyes_by, occurred_on, prev_hash, hash, created_by, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  ).run(
    seq,
    entry.type,
    entry.pos,
    entry.account_id ?? null,
    entry.description,
    entry.amount,
    entry.note_photo ?? null,
    entry.four_eyes_by ?? null,
    entry.occurred_on,
    prev_hash,
    hash,
    entry.created_by,
    created_at,
  );
  return { seq, hash };
}

export function verifyCashChain(): { ok: boolean; brokenAt?: number; total: number } {
  const rows = db
    .prepare(
      "SELECT seq, type, pos, account_id, description, amount, occurred_on, created_by, prev_hash, hash, created_at FROM cash_ledger ORDER BY seq ASC",
    )
    .all() as any[];
  let prev = GENESIS;
  let expectedSeq = 1;
  for (const r of rows) {
    if (Number(r.seq) !== expectedSeq) return { ok: false, brokenAt: r.seq, total: rows.length };
    if (r.prev_hash !== prev) return { ok: false, brokenAt: r.seq, total: rows.length };
    const v1 = `${r.seq}|${r.type}|${r.pos}|${r.amount}|${r.occurred_on}|${r.created_at}|${r.prev_hash}`;
    const v2 = `${r.seq}|${r.type}|${r.pos}|${r.account_id ?? ""}|${r.description}|${r.amount}|${r.occurred_on}|${r.created_by}|${r.created_at}|${r.prev_hash}`;
    if (sha256(v1) !== r.hash && sha256(v2) !== r.hash) {
      return { ok: false, brokenAt: r.seq, total: rows.length };
    }
    prev = r.hash;
    expectedSeq++;
  }
  return { ok: true, total: rows.length };
}
