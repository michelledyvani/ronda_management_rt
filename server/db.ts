import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import initSqlJs from "sql.js";
import type { Database as RawDB } from "sql.js";
import { ENV } from "./env.ts";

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
    fs.writeFileSync(dbPath, data);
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
