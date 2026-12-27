/**
 * Seeder data sintetis deterministik — 1 RT = 120 KK (Gang A–D), histori 12
 * bulan (Jan–Des 2026). Semua angka saling terhubung agar KPI, grafik,
 * drill-down & What-If konsisten. Jalankan: npm run seed
 */
import fs from "node:fs";
import path from "node:path";
import { db, initDb, initSchema, setMeta } from "./db.ts";
import { ENV } from "./env.ts";
import { encrypt, blindIndex, maskId } from "./crypto.ts";
import { hashPassword } from "./auth.ts";
import { appendCash, appendAudit } from "./chain.ts";
import bcrypt from "bcryptjs";

// Hapus database lama agar skema selalu dibuat ulang dari awal (hindari galat kolom).
const dbFile = path.resolve(process.cwd(), ENV.DATABASE_FILE);
for (const suf of ["", "-wal", "-shm"]) { try { fs.rmSync(dbFile + suf, { force: true }); } catch { /* ignore */ } }

await initDb();
db.pausePersist(); // tunda tulis-ke-disk selama operasi massal
initSchema();

// PRNG deterministik (mulberry32).
let _s = 20260101;
function rnd() {
  _s |= 0; _s = (_s + 0x6d2b79f5) | 0;
  let t = Math.imul(_s ^ (_s >>> 15), 1 | _s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = <T,>(arr: T[]) => arr[Math.floor(rnd() * arr.length)];
const randInt = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));

console.log("Menghapus data lama...");
for (const t of [
  "notifications", "audit_logs", "gallery", "announcements", "meeting_minutes",
  "event_checkins", "event_rsvps", "events", "letters", "aspirations",
  "report_timelines", "reports", "cash_ledger", "payments", "invoices",
  "dues_campaigns", "otp_codes", "sessions", "residents", "families",
  "rt_tokens", "rt_profile", "app_meta",
]) {
  db.prepare(`DELETE FROM ${t}`).run();
}
db.prepare("DELETE FROM sqlite_sequence").run();

const now = Date.now();
const DEPAN = ["Budi", "Siti", "Agus", "Dewi", "Eko", "Rina", "Joko", "Wati", "Hadi", "Sri", "Anton", "Yuni", "Bambang", "Lestari", "Dedi", "Nur", "Slamet", "Endang", "Rizki", "Maya"];
const BELAKANG = ["Santoso", "Wijaya", "Pratama", "Lestari", "Nugroho", "Saputra", "Haryanto", "Kusuma", "Permana", "Hidayat", "Wahyudi", "Setiawan", "Gunawan", "Rahmawati", "Firmansyah"];
const GANGS = ["Gang A", "Gang B", "Gang C", "Gang D"];

// ---- RT profile & token ----
db.prepare("INSERT INTO rt_profile (id,rt,rw,kelurahan,kecamatan,kota,emergency_target,rekening,qris) VALUES (1,?,?,?,?,?,?,?,?)")
  .run("14", "13", "Sidotopo Wetan", "Kenjeran", "Surabaya", 10_000_000, "BCA 1234567890 a.n. Kas RT 14", "QRIS statis RT 14 (scan di aplikasi bank)");
db.prepare("INSERT INTO rt_tokens (code,quota,used,expires_at,created_at) VALUES (?,?,?,?,?)")
  .run("RT-DEMO2026", 50, 0, now + 365 * 86400000, now);
setMeta("lockdown", "0");

// ---- Direktori pengurus / seksi (untuk PJ aduan) ----
const insCommittee = db.prepare("INSERT INTO committee (name,role,wa,active,created_at) VALUES (?,?,?,1,?)");
[
  ["Bpk. Hartono", "Seksi Lingkungan & Kebersihan", "08123451001"],
  ["Bpk. Supriyadi", "Seksi Keamanan", "08123451002"],
  ["Bpk. Darmawan", "Seksi Pembangunan", "08123451003"],
  ["Ibu Yulianti", "Sekretaris RT", "08123451004"],
  ["Bpk. Iwan", "Bendahara RT", "08123451005"],
  ["Sdr. Rizal", "Karang Taruna", "08123451006"],
].forEach((c) => insCommittee.run(c[0], c[1], c[2], now));

// ---- Kantong kas (cash_accounts) ----
const insAccount = db.prepare("INSERT INTO cash_accounts (name,kind,target_amount,rekening,qris,active,start_date,closed_at,created_at) VALUES (?,?,?,?,?,?,?,?,?)");
const accRutin = Number(insAccount.run("Kas Rutin RT", "RUTIN", 0, "BCA 1234567890 a.n. Kas RT 14", "QRIS RT 14", 1, "2024-01-01", null, now).lastInsertRowid);
const accDarurat = Number(insAccount.run("Dana Darurat RT", "DARURAT", 10_000_000, "BCA 1234567890 a.n. Kas RT 14", null, 1, "2024-01-01", null, now).lastInsertRowid);
const accSaluran = Number(insAccount.run("Perbaikan Saluran Gang B", "KHUSUS", 20_000_000, "Mandiri 0987654321 a.n. Panitia Saluran", "QRIS Panitia", 1, "2026-09-01", null, now).lastInsertRowid);
// Kantong khusus yang sudah selesai & diarsipkan (riwayat).
const accQurban = Number(insAccount.run("Qurban Idul Adha 2026", "KHUSUS", 15_000_000, null, null, 0, "2026-04-01", now - 120 * 86400000, now).lastInsertRowid);

// ---- Keluarga & warga ----
// 120 KK: 30 per gang. Status: ~98 ACTIVE, 7 PENDING, 15 INACTIVE.
const insFamily = db.prepare("INSERT INTO families (kk_enc,kk_blind,kk_mask,gang,head_name,status) VALUES (?,?,?,?,?,?)");
const insResident = db.prepare(
  `INSERT INTO residents (family_id,full_name,nik_enc,nik_blind,nik_mask,email,password_hash,role,status,nickname,wa,address_block,consent_at,created_at)
   VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
);

function kkNumber(i: number) { return "3374" + String(100000000000 + i * 777).slice(0, 12); }
function nikNumber(i: number) { return "3374" + String(200000000000 + i * 613).slice(0, 12); }

const families: { id: number; status: string; gang: string }[] = [];
const activeFamilyIds: number[] = [];
let demoActiveFamilyId = 0;

for (let i = 0; i < 120; i++) {
  const gang = GANGS[Math.floor(i / 30)];
  const head = `${pick(DEPAN)} ${pick(BELAKANG)}`;
  let status = "ACTIVE";
  if (i >= 98 && i < 105) status = "PENDING";
  else if (i >= 105) status = "INACTIVE";
  const kk = kkNumber(i);
  const fam = insFamily.run(encrypt(kk), blindIndex(kk), maskId(kk), gang, head, status);
  const famId = Number(fam.lastInsertRowid);
  families.push({ id: famId, status, gang });
  if (status === "ACTIVE") activeFamilyIds.push(famId);

  // Buat akun warga (kepala keluarga) untuk KK active & pending.
  if (status !== "INACTIVE") {
    const nik = nikNumber(i);
    insResident.run(
      famId, head, encrypt(nik), blindIndex(nik), maskId(nik),
      `warga${i}@rt.local`, hashPassword("WargaDemo#2026!!"), "warga",
      status === "ACTIVE" ? "ACTIVE" : "PENDING_ACC",
      head.split(" ")[0], "08" + randInt(1000000000, 1999999999),
      `${gang} No.${randInt(1, 30)}`, now, now - randInt(1, 300) * 86400000,
    );
  }
}
demoActiveFamilyId = activeFamilyIds[0];

// ---- Akun demo yang mudah diingat ----
// Ketua RT
const ketuaNik = nikNumber(999);
db.prepare(
  `INSERT INTO residents (family_id,full_name,nik_enc,nik_blind,nik_mask,email,password_hash,role,status,nickname,wa,pin_hash,consent_at,created_at)
   VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
).run(
  activeFamilyIds[1], "Drs. Suryanto Wibowo", encrypt(ketuaNik), blindIndex(ketuaNik), maskId(ketuaNik),
  "ketua@rt.local", hashPassword("KetuaRT#2026!Aman"), "ketua", "ACTIVE", "Pak RT", "08123450000",
  bcrypt.hashSync("135790", 8), now, now,
);
// Warga demo (active) — pakai keluarga pertama
const wargaNik = nikNumber(998);
db.prepare(
  `INSERT INTO residents (family_id,full_name,nik_enc,nik_blind,nik_mask,email,password_hash,role,status,nickname,wa,address_block,consent_at,created_at)
   VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
).run(
  demoActiveFamilyId, "Andi Nugraha", encrypt(wargaNik), blindIndex(wargaNik), maskId(wargaNik),
  "warga@rt.local", hashPassword("WargaAktif#2026!"), "warga", "ACTIVE", "Andi", "08123459999",
  "Gang A No.1", now, now,
);
const demoWargaId = Number((db.prepare("SELECT id FROM residents WHERE email='warga@rt.local'").get() as any).id);

// Warga demo PENDING (mode pratinjau + product tour) — keluarga baru tanpa data.
const pendKk = kkNumber(997);
const pendFam = Number(db.prepare("INSERT INTO families (kk_enc,kk_blind,kk_mask,gang,head_name,status) VALUES (?,?,?,?,?,?)").run(encrypt(pendKk), blindIndex(pendKk), maskId(pendKk), "Gang A", "Calon Warga Baru", "PENDING").lastInsertRowid);
const pendNik = nikNumber(997);
db.prepare(
  `INSERT INTO residents (family_id,full_name,nik_enc,nik_blind,nik_mask,email,password_hash,role,status,nickname,wa,address_block,consent_at,created_at)
   VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
).run(pendFam, "Rani Calon Warga", encrypt(pendNik), blindIndex(pendNik), maskId(pendNik), "pending@rt.local", hashPassword("WargaPending#2026!"), "warga", "PENDING_ACC", "Rani", "08123457777", "Gang A No.2", now, now);

// ---- Iuran & invoices (3 tahun: 2024-2026) ----
const campaign = db.prepare(
  `INSERT INTO dues_campaigns (name,type,description,pos,account_id,target_amount,subsidy_amount,per_kk_amount,scheme,issue_date,due_date,status,created_at)
   VALUES (?,?,?,?,?,?,?,?,?,?,?, 'PUBLISHED', ?)`,
).run("Iuran Rutin Bulanan RT", "RUTIN", "Iuran kebersihan, keamanan & kas operasional", "Iuran Warga", accRutin, 0, 0, 50000, "RATA", "2026-01-01", "2026-12-10", now);
const campaignId = Number(campaign.lastInsertRowid);

db.prepare(
  `INSERT INTO dues_campaigns (name,type,description,pos,account_id,target_amount,subsidy_amount,per_kk_amount,scheme,issue_date,due_date,status,created_at)
   VALUES (?,?,?,?,?,?,?,?,?,?,?, 'PUBLISHED', ?)`,
).run("Perbaikan Saluran Air Gang B", "INSIDENTIL", "Normalisasi drainase mencegah banjir", "Pembangunan & Fasilitas", accSaluran, 20_000_000, 4_000_000, 133334, "CICILAN", "2026-09-01", "2026-11-30", now);

const YEARS = ["2024", "2025", "2026"];
const insInvoice = db.prepare("INSERT INTO invoices (campaign_id,family_id,amount,status,period,created_at,paid_at) VALUES (?,?,?,?,?,?,?)");
const paidTotalByMonth: Record<string, number> = {};
for (const fid of activeFamilyIds) {
  const reliability = rnd();
  for (const year of YEARS) {
    for (let idx = 0; idx < 12; idx++) {
      const period = `${year}-${String(idx + 1).padStart(2, "0")}`;
      let status = "PAID";
      if (year === "2026") {
        if (reliability < 0.12) { if (idx >= 9) status = "UNPAID"; }
        else if (reliability < 0.25) { if (idx === 11) status = "UNPAID"; else if (idx === 10) status = rnd() < 0.5 ? "WAITING" : "PAID"; }
        else { if (idx === 11 && rnd() < 0.1) status = "WAITING"; }
      } else if (reliability < 0.1 && rnd() < 0.3) status = "UNPAID"; // tahun lampau mayoritas lunas
      const paidAt = status === "PAID"
        ? new Date(Number(year), idx, idx === 9 && fid === demoActiveFamilyId ? 13 : 6, 10, 0, 0).getTime()
        : null;
      insInvoice.run(campaignId, fid, 50000, status, period, now, paidAt);
      if (status === "PAID") paidTotalByMonth[period] = (paidTotalByMonth[period] ?? 0) + 50000;
    }
  }
}

// Antrian bukti bayar menunggu verifikasi (AUTO_MATCH & NEEDS_CHECK) untuk demo ketua.
const insPay = db.prepare("INSERT INTO payments (invoice_id,family_id,amount,proof_hash,method,status,receipt_code,verify_flag,ocr_amount,ocr_date,period,created_at) VALUES (?,?,?,?,?, 'WAITING', ?,?,?,?,?,?)");
for (let k = 0; k < 5; k++) {
  const flag = k % 2 === 0 ? "AUTO_MATCH" : "NEEDS_CHECK";
  const ocr = flag === "AUTO_MATCH" ? 50000 : 50000 - randInt(1000, 9000);
  insPay.run(null, activeFamilyIds[10 + k], 50000, "seedhash" + k + "x".repeat(20), pick(["TRANSFER", "QRIS"]), "KW-SEED000" + k, flag, ocr, "2026-12-" + (10 + k), "2026-12", now);
}

// months 2026 untuk entri kas di bawah
const months = Array.from({ length: 12 }, (_, m) => `2026-${String(m + 1).padStart(2, "0")}`);

// ---- Buku Kas Umum (append-only + hash chain) ----
const POS_OUT = ["Pembangunan & Fasilitas", "Kebersihan & Lingkungan", "Keamanan & Penerangan", "Kegiatan & Sosial Warga"];
const OUT_DESC: Record<string, string[]> = {
  "Pembangunan & Fasilitas": ["Semen & material pos ronda", "Perbaikan gapura RT", "Cat ulang balai warga"],
  "Kebersihan & Lingkungan": ["Honor petugas sampah", "Pembelian tong sampah", "Alat kebersihan"],
  "Keamanan & Penerangan": ["Penggantian lampu LED gang", "Honor satpam malam", "Baterai senter ronda"],
  "Kegiatan & Sosial Warga": ["Konsumsi kerja bakti", "Santunan duka warga", "Perlengkapan Posyandu"],
};
months.forEach((period) => {
  appendCash({ type: "IN", pos: "Iuran Warga", account_id: accRutin, description: `Setoran iuran rutin ${period}`, amount: paidTotalByMonth[period] ?? 0, occurred_on: `${period}-10`, created_by: "seed" });
  appendCash({ type: "IN", pos: "Iuran Dana Darurat", account_id: accDarurat, description: `Iuran dana darurat ${period}`, amount: randInt(550000, 700000), occurred_on: `${period}-10`, created_by: "seed" });
  const n = randInt(2, 4);
  for (let k = 0; k < n; k++) {
    const pos = pick(POS_OUT);
    const amount = randInt(50000, 950000);
    appendCash({ type: "OUT", pos, account_id: accRutin, description: pick(OUT_DESC[pos]), amount, occurred_on: `${period}-${String(randInt(12, 26)).padStart(2, "0")}`, note_photo: "nota.jpg", created_by: "seed" });
  }
});
// Pemasukan & pengeluaran kantong darurat dan khusus agar setiap kantong memiliki dana masuk & keluar.
appendCash({ type: "OUT", pos: "Kegiatan & Sosial Warga", account_id: accDarurat, description: "Bantuan darurat perbaikan atap warga terdampak angin kencang", amount: 850_000, occurred_on: "2026-07-19", note_photo: "nota-darurat.jpg", created_by: "seed" });
appendCash({ type: "OUT", pos: "Pembangunan & Fasilitas", account_id: accDarurat, description: "Pengadaan pompa air cadangan antisipasi genangan hujan", amount: 920_000, occurred_on: "2026-11-08", note_photo: "nota-pompa.jpg", created_by: "seed" });
appendCash({ type: "IN", pos: "Iuran Khusus", account_id: accSaluran, description: "Pengumpulan iuran perbaikan saluran Gang B", amount: 11_500_000, occurred_on: "2026-10-05", created_by: "seed" });
appendCash({ type: "OUT", pos: "Pembangunan & Fasilitas", account_id: accSaluran, description: "Termin-1 perbaikan saluran Gang B", amount: 8_500_000, occurred_on: "2026-10-18", note_photo: "nota-saluran.jpg", four_eyes_by: "Bendahara", created_by: "seed" });
appendCash({ type: "IN", pos: "Iuran Khusus", account_id: accQurban, description: "Patungan Qurban Idul Adha 2026 warga RT 14", amount: 15_000_000, occurred_on: "2026-05-20", created_by: "seed" });
appendCash({ type: "OUT", pos: "Kegiatan & Sosial Warga", account_id: accQurban, description: "Pembelian hewan qurban & perlengkapan distribusi warga", amount: 14_750_000, occurred_on: "2026-06-05", note_photo: "nota-qurban.jpg", four_eyes_by: "Bendahara", created_by: "seed" });

// ---- Laporan Warga ----
const CATS = ["Jalan/Infrastruktur", "Kebersihan", "Lampu/Listrik", "Drainase/Banjir", "Keamanan"];
const CAT_DONE_PHOTO: Record<string, string> = {
  "Jalan/Infrastruktur": "/gallery/kerja-bakti.jpg",
  Kebersihan: "/gallery/kerja-bakti.jpg",
  "Lampu/Listrik": "/gallery/ronda.jpg",
  "Drainase/Banjir": "/gallery/kerja-bakti.jpg",
  Keamanan: "/gallery/ronda.jpg",
};
const URG = ["RENDAH", "SEDANG", "TINGGI", "DARURAT"];
const insReport = db.prepare(
  `INSERT INTO reports (ticket_code,kind,category,urgency,title,chronology,location,incident_at,anonymous,family_id,reporter_id,status,pj,supports,sla_due_at,read_at,estimated_done_at,created_at,closed_at)
   VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
);
const insTl = db.prepare("INSERT INTO report_timelines (report_id,status,note,photo,created_at) VALUES (?,?,?,?,?)");
for (let i = 0; i < 32; i++) {
  const cat = pick(CATS); const urg = pick(URG);
  const created = now - randInt(5, 300) * 86400000;
  const slaHours = urg === "DARURAT" ? 24 : urg === "TINGGI" ? 48 : urg === "SEDANG" ? 72 : 168;
  const slaDue = created + slaHours * 3600000;
  const done = i < 22;
  const onTime = done && rnd() < 0.82;
  const closed = done ? (onTime ? slaDue - randInt(1, 10) * 3600000 : slaDue + randInt(1, 30) * 3600000) : null;
  const reporter = i === 0 ? demoWargaId : null;
  const tk = "TKT-" + (100000 + i * 37).toString(36).toUpperCase().slice(0, 8);
  const st = done ? "SELESAI" : pick(["TERKIRIM", "DIBACA", "DIPROSES"]);
  const readAt = st !== "TERKIRIM" ? created + 1800000 : null;
  const estDone = (st === "DIPROSES" || st === "SELESAI") ? new Date(slaDue).toISOString().slice(0, 10) : null;
  const pjName = (st === "DIPROSES" || st === "SELESAI") ? pick(["Seksi Kebersihan", "Satgas Lingkungan"]) : null;
  const r = insReport.run(
    tk, "LAPORAN", cat, urg,
    `${cat} di ${pick(GANGS)}`, "Dilaporkan warga via portal.", `${pick(GANGS)} No.${randInt(1, 30)}`,
    new Date(created).toISOString().slice(0, 10), 0, activeFamilyIds[i % activeFamilyIds.length], reporter,
    st, pjName,
    randInt(0, 12), slaDue, readAt, estDone, created, closed,
  );
  const rid = Number(r.lastInsertRowid);
  insTl.run(rid, "TERKIRIM", "Laporan diterima sistem dan menunggu dibaca Ketua RT.", null, created);
  if (readAt) insTl.run(rid, "DIBACA", "Laporan telah dibaca oleh Ketua RT.", null, readAt);
  if (st === "DIPROSES" || st === "SELESAI") {
    insTl.run(rid, "DIPROSES", `Ditangani oleh: ${pjName} · Estimasi selesai: ${estDone}`, null, created + 3600000);
  }
  if (done) {
    insTl.run(rid, "SELESAI", "Penanganan tuntas, foto kondisi akhir terlampir.", CAT_DONE_PHOTO[cat] ?? "/gallery/kerja-bakti.jpg", closed!);
  }
}

// ---- Aspirasi ----
const ASP = [
  ["Fasilitas Umum", "Tambah lampu jalan Gang C", "Beberapa titik gelap rawan"],
  ["Penghijauan", "Taman mini di lahan kosong", "Manfaatkan lahan sudut Gang A"],
  ["Program Sosial", "Pelatihan UMKM ibu PKK", "Tingkatkan ekonomi warga"],
  ["Kegiatan Lingkungan", "Kerja bakti rutin bulanan", "Jaga kebersihan bersama"],
  ["Tata Tertib", "Jam tamu & portal malam", "Tingkatkan keamanan"],
];
const insAsp = db.prepare("INSERT INTO aspirations (category,scope,title,background,solution,benefit,anonymous,family_id,status,supports,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)");
ASP.forEach((a, i) => insAsp.run(a[0], pick(["GANG", "RT"]), a[1], a[2], "Diusulkan dibahas pada rapat RT.", "Manfaat langsung bagi warga.", 1, activeFamilyIds[i + 5], pick(["DITAMPUNG", "DIBAHAS", "DIADOPSI"]), randInt(3, 45), now - randInt(10, 120) * 86400000));

// ---- Surat ----
const insLetter = db.prepare(
  `INSERT INTO letters (number,code,type,applicant_name,applicant_address,family_id,requester_id,rt_code,purpose,format,data_confirmed,status,qr_hash,issued_by_name,created_at,reviewed_at,issued_at,updated_at)
   VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
);
const l1 = insLetter.run("001/SKet/RT.14-RW.13/XI/2026", "SKet", "Surat Keterangan Domisili", "Andi Nugraha", "Gang A No. 12, RT 14 / RW 13, Kel. Sidotopo Wetan, Surabaya", demoActiveFamilyId, demoWargaId, "RT.14-RW.13", "Pembukaan rekening bank", "FISIK", 1, "TERBIT", "a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4", "Bapak Ketua RT 14", now - 20 * 86400000, now - 20 * 86400000 + 3600000, now - 19 * 86400000, now - 19 * 86400000);
db.prepare("INSERT INTO letter_logs (letter_id,status,note,actor_name,created_at) VALUES (?,?,?,?,?)").run(l1.lastInsertRowid, "DIAJUKAN", "Pengajuan surat diterima sistem.", "Andi Nugraha", now - 20 * 86400000);
db.prepare("INSERT INTO letter_logs (letter_id,status,note,actor_name,created_at) VALUES (?,?,?,?,?)").run(l1.lastInsertRowid, "TERBIT", "Surat diterbitkan dengan nomor 001/SKet/RT.14-RW.13/XI/2026.", "Bapak Ketua RT 14", now - 19 * 86400000);

const l2 = insLetter.run(null, "SPeng", "Surat Pengantar KTP/KK", "Andi Nugraha", "Gang A No. 12, RT 14 / RW 13, Kel. Sidotopo Wetan, Surabaya", demoActiveFamilyId, demoWargaId, "RT.14-RW.13", "Perpanjangan KTP", "FISIK", 1, "DIAJUKAN", null, null, now - 2 * 86400000, null, null, now - 2 * 86400000);
db.prepare("INSERT INTO letter_logs (letter_id,status,note,actor_name,created_at) VALUES (?,?,?,?,?)").run(l2.lastInsertRowid, "DIAJUKAN", "Pengajuan surat diterima sistem.", "Andi Nugraha", now - 2 * 86400000);

// ---- Kegiatan, RSVP, presensi, notulen ----
const EVENTS = [
  ["Rapat Bulanan RT Desember", "Rapat Kerja RT", "2026-12-29", 1, 1],
  ["Kerja Bakti Bersih Gang", "Kerja Bakti Bersama", "2026-11-16", 0, 0],
  ["Posyandu Balita & Lansia", "Posyandu Terpadu", "2026-11-05", 0, 0],
  ["Rapat Panitia 17 Agustus", "Rapat Panitia Khusus", "2026-08-01", 1, 1],
  ["Senam Sehat Minggu Pagi", "Acara Sosial / Olahraga", "2026-10-11", 0, 0],
];
const insEvent = db.prepare(
  `INSERT INTO events (title,category,agenda,date,start_time,end_time,rsvp_deadline,location,participant_group,mandatory,pj_name,pj_role,pj_wa,notulis,qr_enabled,qr_window,requires_minutes,status,created_at)
   VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
);
const insRsvp = db.prepare("INSERT OR IGNORE INTO event_rsvps (event_id,family_id,status) VALUES (?,?,?)");
const insCheckin = db.prepare("INSERT OR IGNORE INTO event_checkins (event_id,family_id,method,checked_at) VALUES (?,?,?,?)");
const insMinutes = db.prepare("INSERT INTO meeting_minutes (event_id,summary,decisions,action_items,checksum,status,created_at,finalized_at) VALUES (?,?,?,?,?,?,?,?)");

EVENTS.forEach(([title, cat, date, mandatory, needMin], idx) => {
  const isToday = date === "2026-12-29";
  const status = isToday ? "TERJADWAL" : "TERARSIP";
  const ev = insEvent.run(
    title, cat, "Agenda pembahasan lingkungan RT.", date, "19:30", "21:30", `${date}T17:00`,
    "Balai Warga RT 14", "Seluruh Warga", mandatory, "Ketua Panitia Warga", "Panitia", "08123456789",
    needMin ? "Sekretaris RT" : null, 1, 45, needMin, status, now - randInt(1, 200) * 86400000,
  );
  const eid = Number(ev.lastInsertRowid);
  // RSVP + check-in untuk acara lampau
  const attend = randInt(40, 85);
  for (let k = 0; k < attend; k++) {
    const fid = activeFamilyIds[k % activeFamilyIds.length];
    insRsvp.run(eid, fid, pick(["HADIR", "HADIR", "MUNGKIN", "TIDAK"]));
    if (!isToday && rnd() < 0.75) insCheckin.run(eid, fid, "QR", now - randInt(1, 200) * 86400000);
  }
  if (!isToday) {
    const cs = "cs" + (idx + 1) + "f".repeat(60);
    const notesByTitle: Record<string, [string, string, string]> = {
      "Kerja Bakti Bersih Gang": [
        "Kerja bakti membersihkan saluran air dan area umum Gang A–D berjalan lancar dengan partisipasi aktif warga.",
        "Saluran air utama bersih dari endapan; 3 titik penutup got yang rusak telah didata untuk perbaikan.",
        "Seksi Pembangunan menjadwalkan perbaikan tutup selokan Gang C pada awal bulan depan.",
      ],
      "Posyandu Balita & Lansia": [
        "Pelayanan penimbangan balita, pemberian PMT, dan pemeriksaan tekanan darah lansia terlaksana tertib.",
        "Seluruh balita terdaftar terpantau tumbuh kembangnya; 18 lansia mengikuti pemeriksaan rutin.",
        "Kader PKK menyiapkan pengadaan vitamin tambahan dan jadwal Posyandu bulan berikutnya.",
      ],
      "Senam Sehat Minggu Pagi": [
        "Kegiatan senam pagi bersama diikuti antusias oleh warga lintas usia di halaman balai RT.",
        "Suasana keakraban antarwarga meningkat dan kegiatan selesai tepat waktu tanpa kendala.",
        "Panitia mengusulkan variasi instruktur serta penambahan stok air mineral untuk agenda berikutnya.",
      ],
    };
    const [summary, decisions, actions] = needMin
      ? [
          "Pembahasan agenda lingkungan, pembagian kepanitiaan, dan rencana anggaran kegiatan bersama.",
          "Disepakati susunan panitia, jadwal pelaksanaan, serta transparansi laporan anggaran melalui portal RT.",
          "PJ: Seksi terkait & Bendahara RT; tenggat laporan persiapan 2 minggu.",
        ]
      : (notesByTitle[title as string] ?? [
          "Kegiatan terlaksana dengan baik dan partisipasi warga berjalan kondusif.",
          "Seluruh rangkaian acara selesai sesuai jadwal.",
          "Evaluasi dicatat sebagai bahan perbaikan pelaksanaan kegiatan selanjutnya.",
        ]);
    insMinutes.run(eid, summary, decisions, actions, cs.slice(0, 64), "FINAL", now, now - randInt(1, 100) * 86400000);
  }
});

// ---- Galeri, pengumuman ----
const insGallery = db.prepare("INSERT INTO gallery (title,caption,emoji,photo,taken_at,created_at) VALUES (?,?,?,?,?,?)");
[
  ["Kerja Bakti Bersih Gang", "Warga bergotong royong membersihkan saluran", "🧹", "/gallery/kerja-bakti.jpg", "2026-11-16 07:30"],
  ["Posyandu Balita", "Pemeriksaan & penimbangan rutin balita", "🩺", "/gallery/posyandu.jpg", "2026-11-05 09:00"],
  ["Senam Sehat Minggu Pagi", "Senam bersama ibu-ibu PKK RT 14", "🤸", "/gallery/senam.jpg", "2026-10-12 06:30"],
  ["Ronda Malam Bergilir", "Jadwal ronda malam antar gang", "🔦", "/gallery/ronda.jpg", "2026-09-20 22:00"],
  ["Peringatan HUT RI ke-81", "Lomba 17 Agustusan warga RT 14 RW 13", "🎉", "/gallery/agustusan.jpg", "2026-08-17 15:00"],
  ["Santunan Anak Yatim", "Berbagi berkah bersama RT 14 RW 13", "🤝", "/gallery/santunan.jpg", "2026-03-25 16:00"],
].forEach((g) => insGallery.run(g[0], g[1], g[2], g[3], g[4], now));

// Tautkan foto dokumentasi ke kegiatannya (agar konsisten dengan daftar kegiatan).
for (const [gtitle, ematch] of [["Kerja Bakti Bersih Gang", "Kerja Bakti"], ["Posyandu Balita", "Posyandu"], ["Senam Sehat Minggu Pagi", "Senam"], ["Peringatan HUT RI ke-81", "17 Agustus"]]) {
  const ev = db.prepare("SELECT id FROM events WHERE title LIKE ? LIMIT 1").get("%" + ematch + "%") as any;
  if (ev) db.prepare("UPDATE gallery SET event_id=? WHERE title=?").run(ev.id, gtitle);
}

const insAnn = db.prepare("INSERT INTO announcements (title,body,category,pinned,expires_at,created_at) VALUES (?,?,?,?,?,?)");
insAnn.run(
  "Jadwal Fogging DBD",
  "Fogging serentak Minggu, 27 Des 2026 pukul 06.00 WIB. Mohon buka pintu & jendela.",
  "Kesehatan",
  1,
  new Date("2026-12-30T23:59:00+07:00").getTime(),
  new Date("2026-12-24T08:00:00+07:00").getTime(),
);
insAnn.run(
  "Pemadaman Listrik Terjadwal",
  "PLN memberitahukan pemeliharaan jaringan Senin, 28 Des 2026 pukul 09.00–12.00 WIB.",
  "Utilitas",
  0,
  new Date("2026-12-29T23:59:00+07:00").getTime(),
  new Date("2026-12-25T09:30:00+07:00").getTime(),
);
insAnn.run(
  "Pengambilan Bansos Kelurahan",
  "Warga penerima bansos mengambil di Balai RW mulai Selasa, 29 Des 2026.",
  "Bansos",
  0,
  new Date("2027-01-05T23:59:00+07:00").getTime(),
  new Date("2026-12-26T10:00:00+07:00").getTime(),
);
insAnn.run(
  "Kerja Bakti Persiapan Musim Hujan",
  "Pembersihan saluran air seluruh gang pada Minggu, 13 Des 2026 pukul 07.00 WIB.",
  "Umum",
  0,
  new Date("2026-12-15T23:59:00+07:00").getTime(),
  new Date("2026-12-09T08:00:00+07:00").getTime(),
);

// Pastikan akun warga demo punya tagihan tertunggak agar alur "Bayar Semua" bisa dicoba.
db.prepare("UPDATE invoices SET status='UNPAID', paid_at=NULL WHERE family_id=? AND period IN ('2026-11','2026-12')").run(demoActiveFamilyId);

// Simulasi riwayat login (IAM): sebagian warga aktif tidak login > 30 hari.
const activeResidents = db.prepare("SELECT id FROM residents WHERE role='warga' AND status='ACTIVE'").all() as any[];
const updLogin = db.prepare("UPDATE residents SET last_login=? WHERE id=?");
for (const r of activeResidents) {
  // ~25% tidak aktif (login terakhir 40–180 hari lalu), sisanya aktif baru-baru ini.
  const daysAgo = rnd() < 0.25 ? randInt(40, 180) : randInt(0, 20);
  updLogin.run(now - daysAgo * 86400000, r.id);
}
db.prepare("UPDATE residents SET last_login=? WHERE email IN ('ketua@rt.local','warga@rt.local')").run(now);

appendAudit("seed", "SEED_DB", "system", "OK");

const counts = (t: string) => (db.prepare(`SELECT COUNT(*) c FROM ${t}`).get() as any).c;
console.log("\n✅ Seed selesai:");
console.log(`   Keluarga (KK)   : ${counts("families")}`);
console.log(`   Warga/akun      : ${counts("residents")}`);
console.log(`   Invoice iuran   : ${counts("invoices")}`);
console.log(`   Baris kas       : ${counts("cash_ledger")}`);
console.log(`   Laporan/aduan   : ${counts("reports")}`);
console.log(`   Kegiatan        : ${counts("events")}`);
console.log(`   Baris presensi  : ${counts("event_checkins")}`);
console.log("\n🔑 Akun demo:");
console.log("   Ketua RT : ketua@rt.local  / KetuaRT#2026!Aman   (PIN 135790)");
console.log("   Warga    : warga@rt.local  / WargaAktif#2026!");
console.log("   Token RT : RT-DEMO2026 (untuk uji pendaftaran)\n");
db.close();
