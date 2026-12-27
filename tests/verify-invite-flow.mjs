/**
 * Pengujian otomatis 5 skenario wajib + validasi privasi & mode produksi
 * untuk alur pendaftaran berbasis kode undangan, OTP (maks 5x), dan verifikasi Ketua RT.
 *
 * Jalankan: node tests/verify-invite-flow.mjs
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const srcDb = path.resolve("data/rt.db");
const tmpDb = path.join(os.tmpdir(), `rt-invite-test-${Date.now()}.db`);
fs.copyFileSync(srcDb, tmpDb);

async function startServer(port, extraEnv = {}) {
  const tsxCli = path.resolve("node_modules/tsx/dist/cli.mjs");
  const srv = spawn(process.execPath, [tsxCli, "server/index.ts"], {
    env: {
      ...process.env,
      PORT: String(port),
      DATABASE_FILE: tmpDb,
      NODE_ENV: "development",
      ...extraEnv,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let logs = "";
  srv.stdout.on("data", (d) => (logs += d.toString()));
  srv.stderr.on("data", (d) => (logs += d.toString()));
  for (let i = 0; i < 80; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/api/health`);
      if (r.ok) return srv;
    } catch { /* wait */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("Server gagal start:\n" + logs);
}

function stopServer(srv) {
  return new Promise((resolve) => {
    if (!srv?.pid) return resolve();
    try { srv.kill(); } catch {}
    setTimeout(resolve, 350);
  });
}

async function req(port, p, opts = {}) {
  const headers = { "Content-Type": "application/json", ...(opts.headers ?? {}) };
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  if (opts.pin) headers["x-pin"] = opts.pin;
  const res = await fetch(`http://127.0.0.1:${port}/api${p}`, {
    method: opts.method ?? "GET",
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}

function assert(cond, msg) {
  if (!cond) throw new Error(`FAIL: ${msg}`);
}

async function loginKetua(port) {
  const k1 = await req(port, "/auth/login", {
    method: "POST",
    body: { email: "ketua@rt.local", password: "KetuaRT#2026!Aman" },
  });
  assert(k1.status === 200 && k1.data?.requiresSecondFactor && k1.data?.otp_dev, `Login ketua step1 gagal: ${JSON.stringify(k1)}`);
  const k2 = await req(port, "/auth/verify-second-factor", {
    method: "POST",
    body: { challengeToken: k1.data.challengeToken, pin: "135790", otp: k1.data.otp_dev },
  });
  assert(k2.status === 200 && k2.data?.access, `Login ketua 2FA gagal: ${JSON.stringify(k2)}`);
  return k2.data.access;
}

const PORT_DEV = 4111;
const PORT_PROD = 4112;
let srv = null;

try {
  srv = await startServer(PORT_DEV, {
    NODE_ENV: "development",
    BLIND_INDEX_HMAC_KEY: "test-prod-blind-index-hmac-strong-0003",
  });
  const ketuaToken = await loginKetua(PORT_DEV);

  // =========================================================================
  // SKENARIO 1: Berhasil (Kode undangan valid -> cocok -> OTP -> MENUNGGU ->
  //             RT lihat COCOK -> Setujui -> terhubung family_id & privasi)
  // =========================================================================
  const tokRes = await req(PORT_DEV, "/residents/tokens", {
    method: "POST",
    token: ketuaToken,
    pin: "135790",
    body: { quota: 10, days: 7 },
  });
  assert(tokRes.status === 201 && tokRes.data?.code && tokRes.data?.once === true, `Buat token gagal: ${JSON.stringify(tokRes)}`);
  const inviteCode = tokRes.data.code;

  // Pastikan daftar token tidak menampilkan plaintext kode undangan
  const listRes = await req(PORT_DEV, "/residents/tokens/list", { token: ketuaToken });
  assert(listRes.status === 200, "List token gagal");
  const createdItem = listRes.data.tokens.find((t) => t.id === tokRes.data.id);
  assert(createdItem && createdItem.code !== inviteCode && createdItem.code.includes("••••"), `Plaintext bocor di list token: ${JSON.stringify(createdItem)}`);
  assert(createdItem.code_hash === undefined, "code_hash tidak boleh dikembalikan di list");

  // Warga daftar dengan variasi spasi & huruf besar/kecil (normalisasi) tanpa NIK/No. KK
  const reg1 = await req(PORT_DEV, "/auth/register", {
    method: "POST",
    body: {
      invite_code: `  ${inviteCode.toLowerCase()}  `,
      full_name: "  rina   permana  ",
      birth_date: "1990-05-12",
      family_member_name: "  ANDI   nugraha ",
    },
  });
  assert(reg1.status === 201 && reg1.data?.challenge && reg1.data?.otp_dev, `Register skenario 1 gagal: ${JSON.stringify(reg1)}`);
  assert(!("nik_enc" in reg1.data) && !("kk_enc" in reg1.data) && !("nik" in reg1.data) && !("kk" in reg1.data), "Data NIK/KK bocor di register");

  // Warga verifikasi OTP benar
  const otp1 = await req(PORT_DEV, "/auth/register/verify-otp", {
    method: "POST",
    body: { challenge: reg1.data.challenge, code: reg1.data.otp_dev },
  });
  assert(otp1.status === 200 && otp1.data?.status === "MENUNGGU" && otp1.data?.access, `Verify OTP skenario 1 gagal: ${JSON.stringify(otp1)}`);
  const warga1Token = otp1.data.access;
  const warga1Id = otp1.data.user.id;
  assert(otp1.data.user.status === "MENUNGGU", `Status warga harus MENUNGGU, dapat: ${otp1.data.user.status}`);
  assert(otp1.data.user.nik_mask === undefined && otp1.data.user.nik_enc === undefined, "NIK tidak boleh dikembalikan ke user warga");

  // RT melihat antrean & menemukan status pencocokan COCOK
  const pend1 = await req(PORT_DEV, "/residents/pending", { token: ketuaToken });
  const item1 = pend1.data.pending.find((p) => p.id === warga1Id);
  assert(item1 && item1.match_status === "COCOK" && item1.matched_family_id === 1, `RT harus melihat COCOK (family 1): ${JSON.stringify(item1)}`);

  // RT Setujui
  const app1 = await req(PORT_DEV, `/residents/${warga1Id}/approve`, {
    method: "PATCH",
    token: ketuaToken,
    pin: "135790",
    body: {},
  });
  assert(app1.status === 200 && app1.data?.status === "ACTIVE" && app1.data?.family_id === 1, `Approve gagal: ${JSON.stringify(app1)}`);

  // Warga cek profil & daftar anggota keluarga + privasi (tidak ada NIK/KK)
  const me1 = await req(PORT_DEV, "/auth/me", { token: warga1Token });
  assert(me1.status === 200 && me1.data.user.status === "ACTIVE" && me1.data.user.family_id === 1, `User tidak terhubung family_id: ${JSON.stringify(me1)}`);
  assert(!("nik_mask" in me1.data.user) && !("nik_enc" in me1.data.user) && !("nik_plain" in me1.data.user), "NIK bocor di /auth/me warga");

  const fam1 = await req(PORT_DEV, "/me/family", { token: warga1Token });
  assert(fam1.status === 200 && Array.isArray(fam1.data.members) && fam1.data.members.length >= 2, `Anggota keluarga tidak tampil: ${JSON.stringify(fam1)}`);
  assert(!("kk_mask" in (fam1.data.family ?? {})) && !("kk_enc" in (fam1.data.family ?? {})) && !("kk_plain" in (fam1.data.family ?? {})), "KK bocor di /me/family");
  for (const m of fam1.data.members) {
    assert(!("nik_mask" in m) && !("nik_enc" in m) && !("nik_plain" in m), `NIK bocor pada member: ${JSON.stringify(m)}`);
  }
  const revBlocked = await req(PORT_DEV, `/residents/${warga1Id}/reveal-nik`, {
    method: "POST",
    token: warga1Token,
    body: { password: "any" },
  });
  assert(revBlocked.status === 403, `Warga harus dilarang akses reveal-nik, dapat: ${revBlocked.status}`);
  console.log("PASS [1/5] Skenario Berhasil (kode hash + cocok + OTP + MENUNGGU + approve + anggota KK + privasi)");

  // =========================================================================
  // SKENARIO 2: Kode undangan kedaluwarsa -> ditolak dengan pesan jelas
  // =========================================================================
  const expTok = await req(PORT_DEV, "/residents/tokens", {
    method: "POST",
    token: ketuaToken,
    pin: "135790",
    body: { quota: 5, days: 1, expires_at: Date.now() - 60_000 },
  });
  assert(expTok.status === 201 && expTok.data?.code, "Buat token kedaluwarsa gagal");

  const regExp = await req(PORT_DEV, "/auth/register", {
    method: "POST",
    body: {
      invite_code: expTok.data.code,
      full_name: "Rina Permana",
      birth_date: "1990-05-12",
      family_member_name: "Andi Nugraha",
    },
  });
  assert(regExp.status === 400 && /kedaluwarsa/i.test(regExp.data?.error ?? ""), `Harus ditolak kedaluwarsa, dapat: ${JSON.stringify(regExp)}`);
  console.log("PASS [2/5] Skenario Kode Kedaluwarsa:", regExp.data.error);

  // =========================================================================
  // SKENARIO 3: OTP salah 5x -> percobaan ke-5 mengunci, ke-6 (kode benar) ditolak
  // =========================================================================
  const regOtpTest = await req(PORT_DEV, "/auth/register", {
    method: "POST",
    body: {
      invite_code: inviteCode,
      full_name: "Andi Nugraha",
      birth_date: "1992-08-17",
      family_member_name: "Rina Permana",
    },
  });
  assert(regOtpTest.status === 201 && regOtpTest.data?.otp_dev, "Register skenario 3 gagal");
  const realOtp = regOtpTest.data.otp_dev;
  const wrongOtp = realOtp === "000000" ? "111111" : "000000";

  for (let i = 1; i <= 4; i++) {
    const r = await req(PORT_DEV, "/auth/register/verify-otp", {
      method: "POST",
      body: { challenge: regOtpTest.data.challenge, code: wrongOtp },
    });
    assert(r.status === 401 && r.data?.attempts === i && r.data?.locked === false, `Percobaan salah #${i} tidak sesuai: ${JSON.stringify(r)}`);
  }
  const fail5 = await req(PORT_DEV, "/auth/register/verify-otp", {
    method: "POST",
    body: { challenge: regOtpTest.data.challenge, code: wrongOtp },
  });
  assert(fail5.status === 423 && fail5.data?.attempts === 5 && fail5.data?.locked === true, `Percobaan ke-5 harus mengunci OTP: ${JSON.stringify(fail5)}`);

  // Percobaan ke-6 dengan kode BENAR tetap harus ditolak!
  const try6 = await req(PORT_DEV, "/auth/register/verify-otp", {
    method: "POST",
    body: { challenge: regOtpTest.data.challenge, code: realOtp },
  });
  assert(try6.status === 423 && try6.data?.locked === true, `Percobaan ke-6 (kode benar) harus tetap ditolak: ${JSON.stringify(try6)}`);
  console.log("PASS [3/5] Skenario OTP Salah 5x:", try6.data.error);

  // =========================================================================
  // SKENARIO 4: Nama tidak cocok -> masuk antrean dengan status TIDAK_DITEMUKAN
  // =========================================================================
  const regNoMatch = await req(PORT_DEV, "/auth/register", {
    method: "POST",
    body: {
      invite_code: inviteCode,
      full_name: "Warga Baru Tidak Terdaftar",
      birth_date: "1995-01-20",
      family_member_name: "Keluarga Tidak Ada",
    },
  });
  assert(regNoMatch.status === 201 && regNoMatch.data?.otp_dev, "Register skenario 4 gagal");
  const otpNoMatch = await req(PORT_DEV, "/auth/register/verify-otp", {
    method: "POST",
    body: { challenge: regNoMatch.data.challenge, code: regNoMatch.data.otp_dev },
  });
  assert(otpNoMatch.status === 200 && otpNoMatch.data?.status === "MENUNGGU", "OTP skenario 4 gagal");
  const warga4Id = otpNoMatch.data.user.id;
  const warga4Token = otpNoMatch.data.access;

  const pend4 = await req(PORT_DEV, "/residents/pending", { token: ketuaToken });
  const item4 = pend4.data.pending.find((p) => p.id === warga4Id);
  assert(item4 && item4.match_status === "TIDAK_DITEMUKAN" && item4.matched_family_id === null, `RT harus melihat TIDAK_DITEMUKAN: ${JSON.stringify(item4)}`);
  console.log("PASS [4/5] Skenario Nama Tidak Cocok: match_status =", item4.match_status);

  // =========================================================================
  // SKENARIO 5: Ditolak RT (wajib alasan -> status REJECTED & alasan tampil)
  // =========================================================================
  const rejEmpty = await req(PORT_DEV, `/residents/${warga4Id}/reject`, {
    method: "PATCH",
    token: ketuaToken,
    pin: "135790",
    body: { reason: "   " },
  });
  assert(rejEmpty.status === 400 && /wajib diisi/i.test(rejEmpty.data?.error ?? ""), `Tolak alasan kosong harus ditolak 400: ${JSON.stringify(rejEmpty)}`);

  const rejectReason = "Data pemohon tidak ditemukan di daftar KK RT 14, mohon hubungi sekretaris RT.";
  const rejOk = await req(PORT_DEV, `/residents/${warga4Id}/reject`, {
    method: "PATCH",
    token: ketuaToken,
    pin: "135790",
    body: { reason: rejectReason },
  });
  assert(rejOk.status === 200 && rejOk.data?.status === "REJECTED", `Tolak dengan alasan gagal: ${JSON.stringify(rejOk)}`);

  const chk4 = await req(PORT_DEV, "/auth/check-status", { token: warga4Token });
  assert(chk4.status === 200 && chk4.data?.status === "REJECTED" && chk4.data?.reject_reason === rejectReason, `Alasan penolakan harus tampil di warga: ${JSON.stringify(chk4)}`);
  assert(!("nik_mask" in chk4.data), "nik_mask tidak boleh ada di check-status warga");
  console.log("PASS [5/5] Skenario Ditolak RT: status = REJECTED, alasan tampil ke warga");

  // Verifikasi integritas audit hash-chain tetap valid
  const auditRes = await req(PORT_DEV, "/admin/audit-logs/verify-chain", { token: ketuaToken });
  assert(auditRes.status === 200 && auditRes.data?.status === "CHAIN_OK", `Audit hash-chain rusak: ${JSON.stringify(auditRes.data)}`);
  console.log("PASS [AUDIT] Integritas hash-chain audit_logs valid (CHAIN_OK, total:", auditRes.data.total, ")");

  await stopServer(srv);
  srv = null;

  // =========================================================================
  // BONUS: Verifikasi mode production TIDAK membocorkan otp_dev
  // =========================================================================
  srv = await startServer(PORT_PROD, {
    NODE_ENV: "production",
    JWT_SECRET: "test-prod-jwt-secret-strong-value-0001",
    REFRESH_SECRET: "test-prod-refresh-secret-strong-value-0002",
    NIK_ENCRYPTION_KEY: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
    BLIND_INDEX_HMAC_KEY: "test-prod-blind-index-hmac-strong-0003",
    QR_SIGNING_SECRET: "test-prod-qr-signing-secret-strong-0004",
  });
  const regProd = await req(PORT_PROD, "/auth/register", {
    method: "POST",
    body: {
      invite_code: inviteCode,
      full_name: "Rina Permana",
      birth_date: "1990-05-12",
      family_member_name: "Andi Nugraha",
    },
  });
  assert(regProd.status === 201 && regProd.data?.otp_dev === undefined, `OTP bocor di mode production: ${JSON.stringify(regProd)}`);
  console.log("PASS [PROD] Mode production tidak membocorkan otp_dev di response API");

  console.log("\nSEMUA 5 SKENARIO WAJIB + AUDIT + PROD CHECK LULUS 100%!");
} finally {
  if (srv) await stopServer(srv);
  try { fs.rmSync(tmpDb, { force: true }); } catch {}
}
process.exit(0);
