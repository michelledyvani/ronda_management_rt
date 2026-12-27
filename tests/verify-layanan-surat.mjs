/**
 * Pengujian otomatis Layanan Warga (Laporan, Aspirasi, dan Pengajuan Surat Warga & Ketua RT).
 * Menjalankan server sementara terhadap salinan database (tidak mengotori data/rt.db asli).
 */
import fs from "node:fs";
import path from "node:path";
import { spawn, execSync } from "node:child_process";
import assert from "node:assert/strict";

const ROOT = process.cwd();
const SRC_DB = path.join(ROOT, "data", "rt.db");
const TMP_DB = path.join(ROOT, "data", `test-layanan-${Date.now()}.db`);
const PORT = 4399;
const BASE = `http://127.0.0.1:${PORT}/api`;

fs.copyFileSync(SRC_DB, TMP_DB);

function killProc(p) {
  try {
    if (process.platform === "win32") execSync(`taskkill /PID ${p.pid} /T /F`, { stdio: "ignore" });
    else p.kill("SIGKILL");
  } catch { /* ignore */ }
}

// Sisipkan akun warga lain & ketua RT lain ke salinan DB sementara
const seedExtraCode = `
import bcrypt from "bcryptjs";
import { initDb, initSchema, db } from "../server/db.ts";
(async () => {
  await initDb();
  initSchema();
  const pw = bcrypt.hashSync("WargaTest2026!Aman", 8);
  const pin = bcrypt.hashSync("654321", 8);
  const fam2 = db.prepare("SELECT id FROM families WHERE id != (SELECT family_id FROM residents WHERE email='warga@rt.local') LIMIT 1").get();
  db.prepare(
    "INSERT INTO residents (family_id,full_name,nik_enc,nik_blind,nik_mask,email,password_hash,role,status,wa,address_block,rt_code,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)"
  ).run(fam2.id, "Budi Tetangga", "enc", "blind_budi", "3578********0099", "warga_test2@rt.local", pw, "warga", "ACTIVE", "081299990002", "Gang B No. 7", "RT.14-RW.13", Date.now());
  db.prepare(
    "INSERT INTO residents (family_id,full_name,nik_enc,nik_blind,nik_mask,email,password_hash,role,status,wa,address_block,pin_hash,rt_code,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)"
  ).run(null, "Ketua RT 99 Tetangga", "enc", "blind_rt99", "3578********9999", "ketua@rt99.local", pw, "ketua", "ACTIVE", "081299990099", "RT 99", pin, "RT.99-RW.01", Date.now());
  process.exit(0);
})();
`;
const helperPath = path.join(ROOT, "data", `prep-${Date.now()}.ts`);
fs.writeFileSync(helperPath, seedExtraCode);
try {
  execSync(`"${process.execPath}" "${path.resolve(ROOT, "node_modules/tsx/dist/cli.mjs")}" "${helperPath}"`, {
    env: { ...process.env, DATABASE_FILE: TMP_DB },
    stdio: "inherit",
  });
} finally {
  try { fs.unlinkSync(helperPath); } catch { /* ignore */ }
}

let logs = "";
const server = spawn(
  process.execPath,
  [path.resolve(ROOT, "node_modules/tsx/dist/cli.mjs"), path.resolve(ROOT, "server/index.ts")],
  {
    env: { ...process.env, PORT: String(PORT), DATABASE_FILE: TMP_DB, NODE_ENV: "development" },
    stdio: ["ignore", "pipe", "pipe"],
  },
);
server.stdout.on("data", (d) => { logs += d.toString(); });
server.stderr.on("data", (d) => { logs += d.toString(); });

async function waitHealth() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`${BASE}/health`);
      if (r.ok) return;
    } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("Server tidak siap:\n" + logs);
}

async function req(method, url, { token, pin, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (pin) headers["x-pin"] = pin;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(`${BASE}${url}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

function lastOtpFromLogs() {
  const matches = [...logs.matchAll(/OTP[^0-9]*([0-9]{6})/gi)];
  return matches.length ? matches[matches.length - 1][1] : null;
}

async function loginWarga(email, password) {
  const r = await req("POST", "/auth/login", { body: { email, password } });
  assert.equal(r.status, 200, `Login warga ${email} gagal: ${JSON.stringify(r.json)}`);
  return r.json.access;
}

async function loginKetua(email, password, pin) {
  const r1 = await req("POST", "/auth/login", { body: { email, password } });
  assert.equal(r1.status, 200, `Login ketua step 1 gagal: ${JSON.stringify(r1.json)}`);
  assert.equal(r1.json.requiresSecondFactor, true);
  const otp = r1.json.otp_dev;
  assert.ok(otp, `OTP 2FA ketua tidak ditemukan: ${JSON.stringify(r1.json)}`);
  const r2 = await req("POST", "/auth/verify-second-factor", {
    body: { challengeToken: r1.json.challengeToken, pin, otp },
  });
  assert.equal(r2.status, 200, `Login ketua step 2 gagal: ${JSON.stringify(r2.json)}`);
  return r2.json.access;
}

const results = [];
const pass = (name, detail = "") => {
  results.push({ name, ok: true, detail });
  console.log(`PASS: ${name}${detail ? " — " + detail : ""}`);
};

try {
  await waitHealth();

  const warga1 = await loginWarga("warga@rt.local", "WargaAktif#2026!");
  const warga2 = await loginWarga("warga_test2@rt.local", "WargaTest2026!Aman");
  const ketua14 = await loginKetua("ketua@rt.local", "KetuaRT#2026!Aman", "135790");
  const ketua99 = await loginKetua("ketua@rt99.local", "WargaTest2026!Aman", "654321");

  // ================= 1. PENGAJUAN SURAT BERHASIL =================
  const ctxRes = await req("GET", "/services/letters/form-context", { token: warga1 });
  assert.equal(ctxRes.status, 200);
  assert.ok(ctxRes.json.me.full_name && ctxRes.json.me.address, "Nama & alamat otomatis harus terisi dari DB");
  assert.ok(Array.isArray(ctxRes.json.members) && ctxRes.json.members.length >= 1, "Daftar anggota KK harus tersedia");

  // Lampiran valid PNG 1x1
  const tinyPng = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
  const badMime = await req("POST", "/services/letters", {
    token: warga1,
    body: {
      code: "SPeng",
      type: "Surat Pengantar KTP/KK",
      applicant_name: ctxRes.json.me.full_name,
      purpose: "Perpanjangan KTP elektronik",
      attachment_name: "script.exe",
      attachment_mime: "application/x-msdownload",
      attachment_data: "data:application/x-msdownload;base64,AAAA",
      data_confirmed: true,
    },
  });
  assert.equal(badMime.status, 400, "Lampiran dengan tipe terlarang harus ditolak");

  const createOk = await req("POST", "/services/letters", {
    token: warga1,
    body: {
      code: "SKet",
      type: "Surat Keterangan Domisili",
      applicant_name: ctxRes.json.me.full_name,
      purpose: "Persyaratan pembukaan rekening bank",
      needed_date: "2026-12-30",
      notes: "Mohon dibantu sebelum tanggal 30",
      attachment_name: "ktp.png",
      attachment_mime: "image/png",
      attachment_data: tinyPng,
      data_confirmed: true,
    },
  });
  assert.equal(createOk.status, 201, `Pengajuan berhasil gagal: ${JSON.stringify(createOk.json)}`);
  const letterId = createOk.json.id;
  pass("1. Pengajuan surat berhasil", `ID=${letterId}, status=${createOk.json.status}, lampiran valid diterima & tipe terlarang ditolak`);

  // ================= 2. KEPERLUAN KOSONG =================
  const emptyPurpose = await req("POST", "/services/letters", {
    token: warga1,
    body: {
      code: "SKet",
      type: "Surat Keterangan Domisili",
      applicant_name: ctxRes.json.me.full_name,
      purpose: "   ",
      data_confirmed: true,
    },
  });
  assert.equal(emptyPurpose.status, 400, "Keperluan kosong harus ditolak 400");
  pass("2. Keperluan kosong ditolak", `HTTP ${emptyPurpose.status}: ${emptyPurpose.json.error}`);

  // ================= 3. DIKEMBALIKAN LALU DIKIRIM ULANG =================
  const revStep = await req("POST", `/services/letters/${letterId}/review`, { token: ketua14 });
  assert.equal(revStep.status, 200);
  assert.equal(revStep.json.status, "DIPERIKSA");

  const emptyRevisi = await req("POST", `/services/letters/${letterId}/revisi`, { token: ketua14, body: { reason: "" } });
  assert.equal(emptyRevisi.status, 400, "Alasan revisi kosong harus ditolak");

  const revisiOk = await req("POST", `/services/letters/${letterId}/revisi`, {
    token: ketua14,
    body: { reason: "Mohon sebutkan nama bank tujuan pada keperluan." },
  });
  assert.equal(revisiOk.status, 200);
  assert.equal(revisiOk.json.status, "PERLU_DIPERBAIKI");

  const resubmitOk = await req("PUT", `/services/letters/${letterId}/resubmit`, {
    token: warga1,
    body: {
      code: "SKet",
      type: "Surat Keterangan Domisili",
      applicant_name: ctxRes.json.me.full_name,
      purpose: "Persyaratan pembukaan rekening Bank Jatim",
      needed_date: "2026-12-30",
      keep_existing_attachment: true,
      data_confirmed: true,
    },
  });
  assert.equal(resubmitOk.status, 200);
  assert.equal(resubmitOk.json.status, "DIAJUKAN");
  pass("3. Dikembalikan lalu dikirim ulang", "DIAJUKAN -> DIPERIKSA -> PERLU_DIPERBAIKI -> DIAJUKAN");

  // ================= 4. DITOLAK =================
  const forReject = await req("POST", "/services/letters", {
    token: warga1,
    body: {
      code: "SKet",
      type: "Surat Keterangan Khusus Lainnya",
      applicant_name: ctxRes.json.me.full_name,
      purpose: "Permohonan keterangan yang tidak sesuai kewenangan RT",
      data_confirmed: true,
    },
  });
  assert.equal(forReject.status, 201);
  const rejectId = forReject.json.id;

  const emptyReject = await req("POST", `/services/letters/${rejectId}/reject`, { token: ketua14, body: { reason: "" } });
  assert.equal(emptyReject.status, 400, "Alasan penolakan kosong harus ditolak");

  const rejectOk = await req("POST", `/services/letters/${rejectId}/reject`, {
    token: ketua14,
    body: { reason: "Jenis surat di luar kewenangan pengurus RT." },
  });
  assert.equal(rejectOk.status, 200);
  assert.equal(rejectOk.json.status, "DITOLAK");
  pass("4. Pengajuan ditolak (alasan wajib)", `ID=${rejectId} status=DITOLAK`);

  // ================= 5. PIN SALAH =================
  const wrongPin = await req("POST", `/services/letters/${letterId}/issue`, { token: ketua14, pin: "000000" });
  assert.equal(wrongPin.status, 401, "PIN salah harus ditolak 401");
  pass("5. Penerbitan dengan PIN salah ditolak", `HTTP ${wrongPin.status}: ${wrongPin.json.error}`);

  // ================= 6. RT LAIN MENCOBA AKSES =================
  const listRt99 = await req("GET", "/services/letters", { token: ketua99 });
  assert.equal(listRt99.status, 200);
  assert.equal(listRt99.json.letters.some((l) => l.id === letterId), false, "RT lain tidak boleh melihat surat RT 14");

  const detailRt99 = await req("GET", `/services/letters/${letterId}`, { token: ketua99 });
  assert.equal(detailRt99.status, 403, "RT lain tidak boleh membuka detail surat RT 14");

  const attRt99 = await req("GET", `/services/letters/${letterId}/attachment`, { token: ketua99 });
  assert.equal(attRt99.status, 403, "RT lain tidak boleh membuka lampiran surat RT 14");

  const issueRt99 = await req("POST", `/services/letters/${letterId}/issue`, { token: ketua99, pin: "654321" });
  assert.equal(issueRt99.status, 403, "RT lain tidak boleh menerbitkan surat RT 14");
  pass("6. RT lain mencoba akses ditolak", "List kosong & detail/lampiran/issue -> HTTP 403");

  // ================= 7. WARGA LAIN MEMBUKA SURAT =================
  const otherDetail = await req("GET", `/services/letters/${letterId}`, { token: warga2 });
  assert.equal(otherDetail.status, 403, "Warga lain tidak boleh membuka detail surat");

  const otherAtt = await req("GET", `/services/letters/${letterId}/attachment`, { token: warga2 });
  assert.equal(otherAtt.status, 403, "Warga lain tidak boleh membuka lampiran surat");

  const otherResubmit = await req("PUT", `/services/letters/${letterId}/resubmit`, {
    token: warga2,
    body: { purpose: "Coba ubah surat orang lain", data_confirmed: true },
  });
  assert.equal(otherResubmit.status, 403, "Warga lain tidak boleh mengubah surat");
  pass("7. Warga lain membuka surat ditolak", "Detail/lampiran/resubmit -> HTTP 403");

  // ================= TERBITKAN SURAT + CEK NOMOR, KUNCI, & QR VALID =================
  const issued = await req("POST", `/services/letters/${letterId}/issue`, { token: ketua14, pin: "135790" });
  assert.equal(issued.status, 200, `Terbit gagal: ${JSON.stringify(issued.json)}`);
  assert.ok(issued.json.number && issued.json.qr_hash && issued.json.issued_by_name, "Nomor, QR token, dan nama Ketua RT wajib terisi");

  // Pastikan terkunci (tidak bisa terbit ulang atau revisi)
  const lockCheck = await req("POST", `/services/letters/${letterId}/revisi`, {
    token: ketua14,
    body: { reason: "Coba edit surat terbit" },
  });
  assert.equal(lockCheck.status, 409, "Surat terbit harus terkunci (409)");

  // Verifikasi publik QR VALID (tanpa auth, tanpa NIK, tanpa alamat)
  const verifyValid = await req("GET", `/public/letters/verify/${issued.json.qr_hash}`);
  assert.equal(verifyValid.status, 200);
  assert.equal(verifyValid.json.valid, true);
  assert.equal(verifyValid.json.status, "VALID");
  assert.equal(verifyValid.json.number, issued.json.number);
  assert.ok(verifyValid.json.applicant_masked.includes("*"), "Nama pemohon harus tersamar");
  assert.equal("nik" in verifyValid.json, false, "Verifikasi publik tidak boleh memuat NIK");
  assert.equal("address" in verifyValid.json, false, "Verifikasi publik tidak boleh memuat alamat");
  assert.equal("applicant_address" in verifyValid.json, false, "Verifikasi publik tidak boleh memuat applicant_address");
  pass("7b. Surat terbit terkunci & QR Valid tanpa NIK/alamat", `No=${issued.json.number}, Pemohon=${verifyValid.json.applicant_masked}`);

  // ================= 8. QR SURAT YANG DICABUT =================
  const revokeRes = await req("POST", `/services/letters/${letterId}/revoke`, {
    token: ketua14,
    pin: "135790",
    body: { reason: "Koreksi ejaan instansi tujuan", create_replacement: true },
  });
  assert.equal(revokeRes.status, 200);
  assert.equal(revokeRes.json.status, "DICABUT");
  assert.ok(revokeRes.json.replacement_id, "Pengajuan pengganti harus dibuat otomatis");

  const verifyRevoked = await req("GET", `/public/letters/verify/${issued.json.qr_hash}`);
  assert.equal(verifyRevoked.status, 200);
  assert.equal(verifyRevoked.json.valid, false);
  assert.equal(verifyRevoked.json.status, "DICABUT");
  assert.equal(verifyRevoked.json.revoked_reason, "Koreksi ejaan instansi tujuan");
  pass("8. QR surat yang dicabut tampil status DICABUT", `Replacement ID=${revokeRes.json.replacement_id}`);

  // ================= 9. VERIFIKASI LAPORAN (ANONIM WA, TAHAPAN PAK RT) & ASPIRASI (1x SETUJU) =================
  const repAnon = await req("POST", "/services/reports", {
    token: warga1,
    body: {
      category: "Lampu/Listrik",
      urgency: "TINGGI",
      title: "Lampu gang pojok padam total",
      chronology: "Sudah 2 malam gelap gulita dekat pos ronda.",
      location: "Gang A Pojok",
      anonymous: true,
      case_details: { sub_jenis: "Lampu PJU mati total", titik_tiang: "Depan No. 9" },
    },
  });
  assert.equal(repAnon.status, 201);
  const anonTrackKetua = await req("GET", `/services/reports/track/${repAnon.json.ticket_code}`, { token: ketua14 });
  assert.equal(anonTrackKetua.json.report.wa, null, "Laporan anonim TIDAK boleh menampilkan WA ke Ketua RT");
  assert.equal(anonTrackKetua.json.report.reporter_name, null, "Laporan anonim TIDAK boleh menampilkan nama pelapor");

  const repRead = await req("POST", `/services/reports/${anonTrackKetua.json.report.id}/read`, { token: ketua14 });
  assert.equal(repRead.status, 200);
  assert.equal(repRead.json.status, "DIBACA");

  const repAssign = await req("POST", `/services/reports/${anonTrackKetua.json.report.id}/assign`, {
    token: ketua14,
    body: { pj: "Seksi Keamanan", estimated_done_at: "2026-12-29", note: "Cek bohlam sore ini" },
  });
  assert.equal(repAssign.status, 200);
  const trackAfter = await req("GET", `/services/reports/track/${repAnon.json.ticket_code}`, { token: warga1 });
  assert.equal(trackAfter.json.report.estimated_done_at, "2026-12-29");
  assert.equal(trackAfter.json.timeline.some((t) => t.status === "DIBACA"), true);
  pass("9. Laporan anonim (WA tersembunyi) & alur Dibaca -> Diproses + Estimasi");

  // Aspirasi: anonim, tidak bisa setujui sendiri, warga lain hanya 1x
  const aspCreate = await req("POST", "/services/aspirations", {
    token: warga1,
    body: {
      category: "Fasilitas Umum",
      scope: "RT",
      title: "Tempat duduk lansia di taman RT",
      background: "Lansia kesulitan istirahat saat jalan pagi di sekitar taman.",
      solution: "Pasang 2 bangku taman dari dana kas rutin.",
    },
  });
  assert.equal(aspCreate.status, 201);
  const aspId = aspCreate.json.id;

  const selfVote = await req("POST", `/services/aspirations/${aspId}/support`, { token: warga1 });
  assert.equal(selfVote.status, 403, "Pembuat aspirasi tidak boleh memberi jempol pada aspirasi sendiri");

  const vote1 = await req("POST", `/services/aspirations/${aspId}/support`, { token: warga2 });
  assert.equal(vote1.status, 200);
  const vote2 = await req("POST", `/services/aspirations/${aspId}/support`, { token: warga2 });
  assert.equal(vote2.status, 409, "Warga tidak boleh menyetujui aspirasi lebih dari sekali");
  pass("10. Aspirasi anonim (blokir jempol sendiri & 1x setuju permanen)");

  // Scoped audit logs
  const audLap = await req("GET", "/me/activity?scope=laporan", { token: warga1 });
  const audAsp = await req("GET", "/me/activity?scope=aspirasi", { token: warga1 });
  const audSur = await req("GET", "/me/activity?scope=surat", { token: warga1 });
  assert.ok(audLap.json.activity.every((a) => a.action.includes("REPORT")));
  assert.ok(audAsp.json.activity.every((a) => a.action.includes("ASPIRATION")));
  assert.ok(audSur.json.activity.every((a) => a.action.includes("LETTER")));
  pass("11. Jejak audit terfokus per scope (laporan, aspirasi, surat)");

  console.log(`\nSEMUA ${results.length} SKENARIO PENGUJIAN LULUS!`);
} finally {
  killProc(server);
  try { fs.unlinkSync(TMP_DB); } catch { /* ignore */ }
}
process.exit(0);
