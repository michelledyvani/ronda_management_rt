import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import initSqlJs from "sql.js";
import type { Database as RawDB } from "sql.js";
import { ENV } from "./env.ts";
import { hashInviteCode } from "./crypto.ts";

/**
 * Lapisan database berbasis sql.js (SQLite WebAssembly, murni JS).
 * TANPA native build / Visual Studio — jalan di Node versi berapa pun.
 *
 * Adapter ini meniru API better-sqlite3 (prepare().get()/all()/run(),
 * exec(), transaction(), close()) sehingga seluruh kode route tidak berubah.
 * Database disimpan ke file (DATABASE_FILE) setiap kali ada perubahan.
 */

const require = createRequire(import.meta.url);
const dbPath = path.resolve(process.cwd(), ENV.DATABASE_FILE);

type Params = unknown[];
const clean = (args: Params) => args.map((a) => (a === undefined ? null : a));

class Statement {
  constructor(private raw: RawDB, private sql: string, private persist: () => void) {}

  get(...args: Params): any {
    const s = this.raw.prepare(this.sql);
    try {
      s.bind(clean(args) as any);
      return s.step() ? s.getAsObject() : undefined;
    } finally {
      s.free();
    }
  }

  all(...args: Params): any[] {
    const s = this.raw.prepare(this.sql);
    const out: any[] = [];
    try {
      s.bind(clean(args) as any);
      while (s.step()) out.push(s.getAsObject());
      return out;
    } finally {
      s.free();
    }
  }

  run(...args: Params): { changes: number; lastInsertRowid: number } {
    const s = this.raw.prepare(this.sql);
    try {
      s.bind(clean(args) as any);
      s.step();
    } finally {
      s.free();
    }
    const changes = this.raw.getRowsModified();
    const res = this.raw.exec("SELECT last_insert_rowid() AS id");
    const lastInsertRowid = Number(res[0]?.values?.[0]?.[0] ?? 0);
    this.persist();
    return { changes, lastInsertRowid };
  }
}

class Adapter {
  private persistEnabled = true;
  constructor(private raw: RawDB) {}

  prepare(sql: string) {
    return new Statement(this.raw, sql, () => this.persist());
  }

  exec(sql: string) {
    this.raw.run(sql);
    this.persist();
  }

  transaction(fn: (...a: any[]) => any) {
    return (...args: any[]) => {
      const prev = this.persistEnabled;
      this.persistEnabled = false; // jangan tulis ke disk di tengah transaksi
      this.raw.run("BEGIN");
      try {
        const r = fn(...args);
        this.raw.run("COMMIT");
        this.persistEnabled = prev;
        this.persist();
        return r;
      } catch (e) {
        this.raw.run("ROLLBACK");
        this.persistEnabled = prev;
        throw e;
      }
    };
  }

  /** Tunda penulisan ke disk (dipakai seeder untuk operasi massal). */
  pausePersist() { this.persistEnabled = false; }
  resumePersist() { this.persistEnabled = true; this.flush(); }

  persist() { if (this.persistEnabled) this.flush(); }

  flush() {
    const data = Buffer.from(this.raw.export());
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    // Atomic write: tulis ke berkas sementara lalu rename agar tidak korup jika proses berhenti mendadak.
    const tmpPath = `${dbPath}.tmp.${process.pid}`;
    fs.writeFileSync(tmpPath, data);
    try {
      fs.renameSync(tmpPath, dbPath);
    } catch {
      // Fallback di Windows bila file sedang dibaca singkat oleh antivirus/proses lain
      fs.writeFileSync(dbPath, data);
      try { fs.unlinkSync(tmpPath); } catch { /* ignore */ }
    }
  }

  close() {
    this.flush();
    this.raw.close();
  }
}

// `db` adalah live-binding: diisi setelah initDb() selesai. Route memakainya
// saat runtime (di dalam handler), jadi aman selama initDb dipanggil dulu.
export let db: Adapter;

export async function initDb() {
  const SQL = await initSqlJs({ locateFile: () => require.resolve("sql.js/dist/sql-wasm.wasm") });
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const raw: RawDB = fs.existsSync(dbPath) ? new SQL.Database(fs.readFileSync(dbPath)) : new SQL.Database();
  raw.run("PRAGMA foreign_keys = ON");
  db = new Adapter(raw);
}

/** Buat seluruh skema bila belum ada. Idempotent. Panggil setelah initDb(). */
export function initSchema() {
  db.exec(`
  CREATE TABLE IF NOT EXISTS app_meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS rt_profile (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    rt TEXT, rw TEXT, kelurahan TEXT, kecamatan TEXT, kota TEXT,
    emergency_target INTEGER DEFAULT 0,
    rekening TEXT, qris TEXT
  );

  -- Kantong kas (rutin bulanan, iuran khusus/insidentil, dana darurat)
  CREATE TABLE IF NOT EXISTS cash_accounts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'KHUSUS',   -- RUTIN | KHUSUS | DARURAT
    target_amount INTEGER DEFAULT 0,
    rekening TEXT,
    qris TEXT,
    active INTEGER DEFAULT 1,
    baseline_at INTEGER DEFAULT 0,         -- saldo dihitung dari transaksi setelah waktu ini
    start_date TEXT,
    closed_at INTEGER,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS rt_tokens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT UNIQUE NOT NULL,
    quota INTEGER DEFAULT 10,
    used INTEGER DEFAULT 0,
    expires_at INTEGER,
    revoked INTEGER DEFAULT 0,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS families (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kk_enc TEXT NOT NULL,
    kk_blind TEXT NOT NULL,
    kk_mask TEXT NOT NULL,
    gang TEXT NOT NULL,
    head_name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'ACTIVE'
  );
  CREATE INDEX IF NOT EXISTS idx_families_kkblind ON families(kk_blind);

  CREATE TABLE IF NOT EXISTS residents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    family_id INTEGER REFERENCES families(id),
    full_name TEXT NOT NULL,
    nik_enc TEXT NOT NULL,
    nik_blind TEXT NOT NULL,
    nik_mask TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'warga',
    status TEXT NOT NULL DEFAULT 'PENDING_ACC',
    nickname TEXT,
    wa TEXT,
    address_block TEXT,
    text_size TEXT DEFAULT 'normal',
    pin_hash TEXT,
    consent_at INTEGER,
    reject_reason TEXT,
    last_login INTEGER,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_residents_nikblind ON residents(nik_blind);
  CREATE INDEX IF NOT EXISTS idx_residents_status ON residents(status);

  CREATE TABLE IF NOT EXISTS sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES residents(id),
    refresh_hash TEXT NOT NULL,
    device TEXT,
    active INTEGER DEFAULT 1,
    created_at INTEGER NOT NULL,
    last_seen INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS otp_codes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES residents(id),
    code_hash TEXT NOT NULL,
    purpose TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    used INTEGER DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS dues_campaigns (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    description TEXT,
    pos TEXT NOT NULL,
    account_id INTEGER REFERENCES cash_accounts(id),
    target_amount INTEGER DEFAULT 0,
    subsidy_amount INTEGER DEFAULT 0,
    per_kk_amount INTEGER DEFAULT 0,
    scheme TEXT DEFAULT 'RATA',
    issue_date TEXT,
    due_date TEXT,
    rab_note TEXT,
    status TEXT DEFAULT 'PUBLISHED',
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS invoices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    campaign_id INTEGER REFERENCES dues_campaigns(id),
    family_id INTEGER NOT NULL REFERENCES families(id),
    amount INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'UNPAID',
    period TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    paid_at INTEGER
  );
  CREATE INDEX IF NOT EXISTS idx_invoices_family ON invoices(family_id);
  CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(status, period);

  CREATE TABLE IF NOT EXISTS payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    invoice_id INTEGER REFERENCES invoices(id),
    family_id INTEGER REFERENCES families(id),
    amount INTEGER NOT NULL,
    proof_hash TEXT,
    method TEXT DEFAULT 'TRANSFER',
    status TEXT DEFAULT 'WAITING',
    ocr_amount INTEGER,
    ocr_date TEXT,
    receipt_code TEXT,
    verify_flag TEXT DEFAULT 'AUTO_MATCH',  -- AUTO_MATCH | NEEDS_CHECK
    period TEXT,
    created_at INTEGER NOT NULL,
    verified_at INTEGER,
    verified_by TEXT
  );
  CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_proofhash ON payments(proof_hash) WHERE proof_hash IS NOT NULL;

  CREATE TABLE IF NOT EXISTS cash_ledger (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    seq INTEGER NOT NULL,
    type TEXT NOT NULL,              -- IN | OUT
    pos TEXT NOT NULL,               -- kategori transaksi (pos pengeluaran / sumber pemasukan)
    account_id INTEGER REFERENCES cash_accounts(id),
    description TEXT NOT NULL,
    amount INTEGER NOT NULL,
    note_photo TEXT,
    four_eyes_by TEXT,
    occurred_on TEXT NOT NULL,       -- tanggal transaksi (bisa diatur)
    prev_hash TEXT NOT NULL,
    hash TEXT NOT NULL,
    created_by TEXT NOT NULL,
    created_at INTEGER NOT NULL      -- watermark waktu unggah (sistem)
  );

  CREATE TABLE IF NOT EXISTS reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ticket_code TEXT UNIQUE NOT NULL,
    kind TEXT NOT NULL,
    category TEXT NOT NULL,
    urgency TEXT NOT NULL,
    title TEXT NOT NULL,
    chronology TEXT,
    location TEXT,
    incident_at TEXT,
    wa TEXT,
    photo TEXT,
    anonymous INTEGER DEFAULT 0,
    family_id INTEGER REFERENCES families(id),
    reporter_id INTEGER REFERENCES residents(id),
    status TEXT NOT NULL DEFAULT 'TERKIRIM',
    pj TEXT,
    pj_wa TEXT,
    supports INTEGER DEFAULT 0,
    sla_due_at INTEGER,
    created_at INTEGER NOT NULL,
    closed_at INTEGER
  );
  CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status, category);

  CREATE TABLE IF NOT EXISTS report_timelines (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    report_id INTEGER NOT NULL REFERENCES reports(id),
    status TEXT NOT NULL,
    note TEXT,
    photo TEXT,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS aspirations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category TEXT NOT NULL,
    scope TEXT NOT NULL,
    title TEXT NOT NULL,
    background TEXT,
    solution TEXT,
    benefit TEXT,
    wa TEXT,
    anonymous INTEGER DEFAULT 0,
    family_id INTEGER REFERENCES families(id),
    status TEXT NOT NULL DEFAULT 'DITAMPUNG',
    supports INTEGER DEFAULT 0,
    agenda_event_id INTEGER REFERENCES events(id),
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS letters (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    number TEXT,
    code TEXT NOT NULL,
    type TEXT NOT NULL,
    applicant_name TEXT NOT NULL,
    family_id INTEGER REFERENCES families(id),
    requester_id INTEGER REFERENCES residents(id),
    purpose TEXT,
    needed_date TEXT,
    format TEXT DEFAULT 'PDF',
    status TEXT NOT NULL DEFAULT 'DIAJUKAN',
    qr_hash TEXT,
    created_at INTEGER NOT NULL,
    issued_at INTEGER
  );

  CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    agenda TEXT,
    outcome TEXT,
    date TEXT NOT NULL,
    start_time TEXT,
    end_time TEXT,
    rsvp_deadline TEXT,
    location TEXT,
    maps_url TEXT,
    participant_group TEXT,
    mandatory INTEGER DEFAULT 0,
    quota INTEGER,
    equipment TEXT,
    pj_name TEXT,
    pj_role TEXT,
    pj_wa TEXT,
    deputy TEXT,
    notulis TEXT,
    qr_enabled INTEGER DEFAULT 1,
    qr_window INTEGER DEFAULT 45,
    requires_minutes INTEGER DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'TERJADWAL',
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS event_rsvps (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER NOT NULL REFERENCES events(id),
    family_id INTEGER NOT NULL REFERENCES families(id),
    status TEXT NOT NULL,
    UNIQUE(event_id, family_id)
  );

  CREATE TABLE IF NOT EXISTS event_checkins (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER NOT NULL REFERENCES events(id),
    family_id INTEGER NOT NULL REFERENCES families(id),
    method TEXT DEFAULT 'QR',
    checked_at INTEGER NOT NULL,
    UNIQUE(event_id, family_id)
  );

  CREATE TABLE IF NOT EXISTS meeting_minutes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER REFERENCES events(id),
    summary TEXT,
    decisions TEXT,
    action_items TEXT,
    checksum TEXT,
    status TEXT NOT NULL DEFAULT 'DRAFT',
    created_at INTEGER NOT NULL,
    finalized_at INTEGER
  );

  -- Direktori pengurus / seksi (untuk penunjukan PJ aduan otomatis + kontak)
  CREATE TABLE IF NOT EXISTS committee (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    role TEXT NOT NULL,
    wa TEXT,
    active INTEGER DEFAULT 1,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS announcements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    body TEXT,
    category TEXT,
    pinned INTEGER DEFAULT 0,
    expires_at INTEGER,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS gallery (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    caption TEXT,
    emoji TEXT,
    photo TEXT,
    event_id INTEGER REFERENCES events(id),
    taken_at TEXT,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    seq INTEGER NOT NULL,
    actor TEXT NOT NULL,
    action TEXT NOT NULL,
    target TEXT,
    status TEXT NOT NULL,
    prev_hash TEXT NOT NULL,
    hash TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER REFERENCES residents(id),
    tab TEXT NOT NULL DEFAULT 'INFO',
    title TEXT NOT NULL,
    body TEXT,
    read INTEGER DEFAULT 0,
    created_at INTEGER NOT NULL
  );
  `);

  runAdditiveMigrations();
}

function addColumnIfMissing(table: string, column: string, definition: string) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

/**
 * Migration additive (idempotent) untuk alur pendaftaran berbasis kode undangan,
 * pencocokan data KK, dan batas percobaan OTP. Tidak mengubah/menghapus kolom lama.
 */
export function runAdditiveMigrations() {
  addColumnIfMissing("rt_tokens", "code_hash", "TEXT");
  db.exec("CREATE INDEX IF NOT EXISTS idx_rt_tokens_codehash ON rt_tokens(code_hash)");

  // Backfill code_hash untuk token legacy yang sudah ada di database (tetap kompatibel).
  const legacyTokens = db.prepare("SELECT id, code FROM rt_tokens WHERE code_hash IS NULL AND code IS NOT NULL").all() as Array<{ id: number; code: string }>;
  for (const t of legacyTokens) {
    db.prepare("UPDATE rt_tokens SET code_hash = ? WHERE id = ?").run(hashInviteCode(t.code), t.id);
  }

  addColumnIfMissing("residents", "birth_date", "TEXT");
  addColumnIfMissing("residents", "family_member_input", "TEXT");
  addColumnIfMissing("residents", "match_status", "TEXT");
  addColumnIfMissing("residents", "matched_family_id", "INTEGER");

  addColumnIfMissing("otp_codes", "attempts", "INTEGER DEFAULT 0");
  addColumnIfMissing("otp_codes", "target_phone", "TEXT");

  // Tabel additive untuk pengajuan ganti nomor HP (wajib verifikasi tatap muka Ketua RT).
  db.exec(`
    CREATE TABLE IF NOT EXISTS phone_change_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      resident_id INTEGER REFERENCES residents(id),
      identifier TEXT NOT NULL,
      old_phone TEXT,
      new_phone TEXT NOT NULL,
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'MENUNGGU_TATAP_MUKA',
      reject_reason TEXT,
      created_at INTEGER NOT NULL,
      resolved_at INTEGER,
      resolved_by TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_phone_change_status ON phone_change_requests(status);

    CREATE TABLE IF NOT EXISTS announcement_reads (
      announcement_id INTEGER NOT NULL REFERENCES announcements(id),
      user_id INTEGER NOT NULL REFERENCES residents(id),
      read_at INTEGER NOT NULL,
      PRIMARY KEY (announcement_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS aspiration_supports (
      aspiration_id INTEGER NOT NULL REFERENCES aspirations(id),
      user_id INTEGER NOT NULL REFERENCES residents(id),
      created_at INTEGER NOT NULL,
      PRIMARY KEY (aspiration_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS letter_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      letter_id INTEGER NOT NULL REFERENCES letters(id),
      status TEXT NOT NULL,
      note TEXT,
      actor_name TEXT,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_letter_logs_letter ON letter_logs(letter_id);

    CREATE TABLE IF NOT EXISTS family_members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      family_id INTEGER NOT NULL REFERENCES families(id),
      full_name TEXT NOT NULL,
      birth_date TEXT,
      relation TEXT,
      nik_enc TEXT,
      nik_blind TEXT,
      nik_mask TEXT,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_family_members_family ON family_members(family_id);

    CREATE TABLE IF NOT EXISTS payment_invoices (
      payment_id INTEGER NOT NULL REFERENCES payments(id),
      invoice_id INTEGER NOT NULL REFERENCES invoices(id),
      PRIMARY KEY (payment_id, invoice_id)
    );
    CREATE INDEX IF NOT EXISTS idx_payment_invoices_inv ON payment_invoices(invoice_id);

    CREATE TABLE IF NOT EXISTS idempotency_keys (
      key TEXT PRIMARY KEY,
      user_id INTEGER,
      method TEXT,
      path TEXT,
      status INTEGER,
      response TEXT,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS rt_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_feedback (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES residents(id),
      rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
      category TEXT NOT NULL DEFAULT 'Kemudahan Penggunaan',
      message TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
  `);

  // Kolom additive untuk isolasi Multi-RT & Layanan Warga (Laporan, Aspirasi, Surat Resmi).
  addColumnIfMissing("residents", "rt_code", "TEXT DEFAULT 'RT.14-RW.13'");
  addColumnIfMissing("families", "rt_code", "TEXT DEFAULT 'RT.14-RW.13'");
  addColumnIfMissing("cash_accounts", "rt_code", "TEXT DEFAULT 'RT.14-RW.13'");
  addColumnIfMissing("reports", "rt_code", "TEXT DEFAULT 'RT.14-RW.13'");
  addColumnIfMissing("aspirations", "rt_code", "TEXT DEFAULT 'RT.14-RW.13'");
  addColumnIfMissing("events", "rt_code", "TEXT DEFAULT 'RT.14-RW.13'");
  addColumnIfMissing("announcements", "rt_code", "TEXT DEFAULT 'RT.14-RW.13'");
  addColumnIfMissing("rt_tokens", "rt_code", "TEXT DEFAULT 'RT.14-RW.13'");
  addColumnIfMissing("audit_logs", "rt_code", "TEXT DEFAULT 'RT.14-RW.13'");
  addColumnIfMissing("phone_change_requests", "rt_code", "TEXT DEFAULT 'RT.14-RW.13'");

  addColumnIfMissing("reports", "case_details", "TEXT");
  addColumnIfMissing("reports", "read_at", "INTEGER");
  addColumnIfMissing("reports", "estimated_done_at", "TEXT");

  addColumnIfMissing("aspirations", "author_id", "INTEGER");
  addColumnIfMissing("aspirations", "response_note", "TEXT");
  addColumnIfMissing("aspirations", "updated_at", "INTEGER");

  addColumnIfMissing("event_rsvps", "reason", "TEXT");
  addColumnIfMissing("event_rsvps", "remind_me", "INTEGER DEFAULT 0");
  addColumnIfMissing("event_rsvps", "updated_at", "INTEGER");

  addColumnIfMissing("sessions", "ip_address", "TEXT");
  addColumnIfMissing("sessions", "location", "TEXT");
  addColumnIfMissing("sessions", "device_label", "TEXT");

  addColumnIfMissing("letters", "rt_code", "TEXT DEFAULT 'RT.14-RW.13'");
  addColumnIfMissing("letters", "applicant_address", "TEXT");
  addColumnIfMissing("letters", "notes", "TEXT");
  addColumnIfMissing("letters", "attachment_name", "TEXT");
  addColumnIfMissing("letters", "attachment_mime", "TEXT");
  addColumnIfMissing("letters", "attachment_data", "TEXT");
  addColumnIfMissing("letters", "data_confirmed", "INTEGER DEFAULT 0");
  addColumnIfMissing("letters", "status_reason", "TEXT");
  addColumnIfMissing("letters", "reviewed_at", "INTEGER");
  addColumnIfMissing("letters", "rejected_at", "INTEGER");
  addColumnIfMissing("letters", "revoked_at", "INTEGER");
  addColumnIfMissing("letters", "revoked_reason", "TEXT");
  addColumnIfMissing("letters", "replaced_by_id", "INTEGER");
  addColumnIfMissing("letters", "issued_by_name", "TEXT");
  addColumnIfMissing("letters", "updated_at", "INTEGER");

  db.exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_letters_number ON letters(number) WHERE number IS NOT NULL");
  db.exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_letters_qrhash ON letters(qr_hash) WHERE qr_hash IS NOT NULL");
}

export function getMeta(key: string): string | null {
  const row = db.prepare("SELECT value FROM app_meta WHERE key = ?").get(key) as { value: string } | undefined;
  return row?.value ?? null;
}

export function setMeta(key: string, value: string) {
  db.prepare(
    "INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
  ).run(key, value);
}

export function getSetting(key: string, fallback: string): string {
  if (!db) return fallback;
  try {
    const row = db.prepare("SELECT value FROM rt_settings WHERE key = ?").get(key) as { value: string } | undefined;
    return row?.value ?? fallback;
  } catch {
    return fallback;
  }
}

export function getNumericSetting(key: string, fallback: number): number {
  const raw = getSetting(key, "");
  if (!raw) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

export function setSetting(key: string, value: string) {
  db.prepare(
    "INSERT INTO rt_settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
  ).run(key, value, Date.now());
}

export function getDatabaseFilePath(): string {
  return dbPath;
}
