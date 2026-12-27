/**
 * Pengujian otomatis 8 skenario wajib:
 * Login satu portal + 2FA/PIN Ketua RT + Lupa Kata Sandi + Ganti Nomor HP (Tatap Muka) + Cek UI.
 *
 * Jalankan: node tests/verify-unified-login.mjs
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const srcDb = path.resolve("data/rt.db");
const tmpDb = path.join(os.tmpdir(), `rt-unified-login-test-${Date.now()}.db`);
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
  if (opts.cookie) headers.Cookie = opts.cookie;
  const res = await fetch(`http://127.0.0.1:${port}/api${p}`, {
    method: opts.method ?? "GET",
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => null);
  const setCookie = res.headers.get("set-cookie");
  return { status: res.status, data, setCookie };
}

function assert(cond, msg) {
  if (!cond) throw new Error(`FAIL: ${msg}`);
}

const PORT_DEV = 4121;
const PORT_PROD = 4122;
let srv = null;

try {
  srv = await startServer(PORT_DEV, { NODE_ENV: "development" });

  // =========================================================================
  // 1. Warga login benar: langsung masuk area warga tanpa PIN/2FA
  // =========================================================================
  const wLogin = await req(PORT_DEV, "/auth/login", {
    method: "POST",
    body: { email: "warga@rt.local", password: "WargaAktif#2026!" },
  });
  assert(
    wLogin.status === 200 &&
      wLogin.data?.requiresSecondFactor === false &&
      Boolean(wLogin.data?.access) &&
      wLogin.data?.user?.role === "warga",
    `Warga harus langsung masuk tanpa 2FA: ${JSON.stringify(wLogin)}`,
  );
  const wargaCookie = wLogin.setCookie?.split(";")[0] ?? "";
  const wHome = await req(PORT_DEV, "/me/home", { token: wLogin.data.access });
  assert(wHome.status === 200, `Warga gagal akses /me/home: ${wHome.status}`);
  console.log("PASS [1/8] Warga login benar: langsung masuk area warga tanpa PIN/2FA");

  // =========================================================================
  // 2. Ketua RT login benar: wajib PIN + OTP 2FA; belum bisa akses /rt sebelum lolos
  // =========================================================================
  const kStep1 = await req(PORT_DEV, "/auth/login", {
    method: "POST",
    body: { email: "ketua@rt.local", password: "KetuaRT#2026!Aman" },
  });
  assert(
    kStep1.status === 200 &&
      kStep1.data?.requiresSecondFactor === true &&
      Boolean(kStep1.data?.challengeToken) &&
      !kStep1.data?.access &&
      Boolean(kStep1.data?.otp_dev),
    `Ketua RT harus wajib 2FA & belum dapat access token: ${JSON.stringify(kStep1)}`,
  );
  // Coba akses endpoint RT memakai challengeToken -> harus ditolak 401/403
  const rtBlocked = await req(PORT_DEV, "/residents/summary", { token: kStep1.data.challengeToken });
  assert(rtBlocked.status === 401 || rtBlocked.status === 403, `Endpoint RT harus menolak challengeToken: ${rtBlocked.status}`);

  // Lolos dengan PIN + OTP valid
  const kStep2 = await req(PORT_DEV, "/auth/verify-second-factor", {
    method: "POST",
    body: { challengeToken: kStep1.data.challengeToken, pin: "135790", otp: kStep1.data.otp_dev },
  });
  assert(kStep2.status === 200 && Boolean(kStep2.data?.access) && kStep2.data?.user?.role === "ketua", `Ketua 2FA gagal: ${JSON.stringify(kStep2)}`);
  const ketuaToken = kStep2.data.access;
  const rtAllowed = await req(PORT_DEV, "/residents/summary", { token: ketuaToken });
  assert(rtAllowed.status === 200, `Ketua RT gagal akses endpoint RT setelah 2FA: ${rtAllowed.status}`);
  console.log("PASS [2/8] Ketua RT login benar: wajib PIN + OTP 2FA, akses RT terkunci sebelum lolos");

  // =========================================================================
  // 3. Salah email / salah sandi: pesan generik identik tanpa membocorkan peran
  // =========================================================================
  const badEmail = await req(PORT_DEV, "/auth/login", {
    method: "POST",
    body: { email: "tidakada@rt.local", password: "SembarangPassword!" },
  });
  const badWargaPw = await req(PORT_DEV, "/auth/login", {
    method: "POST",
    body: { email: "warga@rt.local", password: "PasswordSalah123" },
  });
  const badKetuaPw = await req(PORT_DEV, "/auth/login", {
    method: "POST",
    body: { email: "ketua@rt.local", password: "PasswordSalah123" },
  });
  assert(badEmail.status === 401 && badWargaPw.status === 401 && badKetuaPw.status === 401, "Semua kredensial salah harus 401");
  assert(
    badEmail.data?.error === "Email atau kata sandi salah" &&
      badWargaPw.data?.error === badEmail.data?.error &&
      badKetuaPw.data?.error === badEmail.data?.error,
    `Pesan error harus identik & generik: ${JSON.stringify([badEmail.data, badWargaPw.data, badKetuaPw.data])}`,
  );
  assert(!badKetuaPw.data?.requiresSecondFactor && !badKetuaPw.data?.role, "Tidak boleh membocorkan peran saat sandi salah");
  console.log("PASS [3/8] Salah email/sandi: pesan generik identik tanpa membocorkan peran");

  // =========================================================================
  // 4. Salah PIN/OTP 5x -> terkunci/hangus pada percobaan ke-5
  // =========================================================================
  const kLock1 = await req(PORT_DEV, "/auth/login", {
    method: "POST",
    body: { email: "ketua@rt.local", password: "KetuaRT#2026!Aman" },
  });
  assert(kLock1.status === 200 && kLock1.data?.otp_dev, "Ketua login untuk uji kunci gagal");
  const real2faOtp = kLock1.data.otp_dev;
  const wrong2faOtp = real2faOtp === "000000" ? "111111" : "000000";

  for (let i = 1; i <= 4; i++) {
    const r = await req(PORT_DEV, "/auth/verify-second-factor", {
      method: "POST",
      body: { challengeToken: kLock1.data.challengeToken, pin: "999999", otp: wrong2faOtp },
    });
    assert(r.status === 401 && r.data?.attempts === i && r.data?.locked === false, `2FA salah #${i} tidak sesuai: ${JSON.stringify(r)}`);
  }
  const fail5 = await req(PORT_DEV, "/auth/verify-second-factor", {
    method: "POST",
    body: { challengeToken: kLock1.data.challengeToken, pin: "135790", otp: wrong2faOtp },
  });
  assert(fail5.status === 423 && fail5.data?.attempts === 5 && fail5.data?.locked === true, `2FA salah #5 harus kunci: ${JSON.stringify(fail5)}`);

  const try6 = await req(PORT_DEV, "/auth/verify-second-factor", {
    method: "POST",
    body: { challengeToken: kLock1.data.challengeToken, pin: "135790", otp: real2faOtp },
  });
  assert(try6.status === 423 && try6.data?.locked === true, `2FA percobaan #6 (PIN+OTP benar) harus tetap ditolak: ${JSON.stringify(try6)}`);
  console.log("PASS [4/8] Salah PIN/OTP 5x: terkunci & hangus pada percobaan ke-5");

  // =========================================================================
  // 5. Lupa kata sandi berhasil: OTP valid -> sandi baru >=15 -> sesi lama dicabut
  // =========================================================================
  // Cek pesan generik anti-enumeration untuk email tidak terdaftar vs terdaftar
  const fgUnknown = await req(PORT_DEV, "/auth/forgot-password", {
    method: "POST",
    body: { email: "bukanwarga@rt.local" },
  });
  const fgKnown = await req(PORT_DEV, "/auth/forgot-password", {
    method: "POST",
    body: { email: "warga@rt.local" },
  });
  assert(fgUnknown.status === 200 && fgKnown.status === 200, "Forgot password harus 200");
  assert(fgUnknown.data?.message === fgKnown.data?.message, "Pesan forgot-password harus generik & identik");
  assert(Boolean(fgKnown.data?.otp_dev), "Mode dev harus menyediakan otp_dev untuk uji");

  const newPw = "SandiBaruWarga#2026!";
  const resetOk = await req(PORT_DEV, "/auth/reset-password", {
    method: "POST",
    body: { email: "warga@rt.local", code: fgKnown.data.otp_dev, newPassword: newPw, confirmPassword: newPw },
  });
  assert(resetOk.status === 200 && resetOk.data?.ok === true, `Reset password gagal: ${JSON.stringify(resetOk)}`);

  // Sesi refresh lama harus dicabut!
  const refreshOld = await req(PORT_DEV, "/auth/refresh", { method: "POST", cookie: wargaCookie });
  assert(refreshOld.status === 401, `Sesi lama harus sudah dicabut setelah reset password: ${JSON.stringify(refreshOld)}`);

  // Login sandi lama ditolak, sandi baru berhasil
  const loginOldPw = await req(PORT_DEV, "/auth/login", {
    method: "POST",
    body: { email: "warga@rt.local", password: "WargaAktif#2026!" },
  });
  assert(loginOldPw.status === 401, "Sandi lama harus ditolak setelah reset");
  const loginNewPw = await req(PORT_DEV, "/auth/login", {
    method: "POST",
    body: { email: "warga@rt.local", password: newPw },
  });
  assert(loginNewPw.status === 200 && Boolean(loginNewPw.data?.access), `Sandi baru harus berhasil login: ${JSON.stringify(loginNewPw)}`);
  console.log("PASS [5/8] Lupa kata sandi berhasil: sandi baru tersimpan, sesi lama dicabut, sandi lama ditolak");

  // =========================================================================
  // 6. Lupa kata sandi gagal (sandi <15 karakter & OTP salah 5x -> sandi tetap)
  // =========================================================================
  const fg2 = await req(PORT_DEV, "/auth/forgot-password", {
    method: "POST",
    body: { email: "warga@rt.local" },
  });
  assert(fg2.status === 200 && fg2.data?.otp_dev, "Forgot password #2 gagal");
  const realResetOtp = fg2.data.otp_dev;
  const wrongResetOtp = realResetOtp === "000000" ? "222222" : "000000";

  // Sandi baru < 15 karakter ditolak 400
  const shortPw = await req(PORT_DEV, "/auth/reset-password", {
    method: "POST",
    body: { email: "warga@rt.local", code: realResetOtp, newPassword: "Pendek123!", confirmPassword: "Pendek123!" },
  });
  assert(shortPw.status === 400 && /15 karakter/i.test(shortPw.data?.error ?? ""), `Sandi <15 karakter harus ditolak: ${JSON.stringify(shortPw)}`);

  // OTP reset salah 5x -> hangus; percobaan ke-6 (kode benar) ditolak
  for (let i = 1; i <= 4; i++) {
    const r = await req(PORT_DEV, "/auth/reset-password", {
      method: "POST",
      body: { email: "warga@rt.local", code: wrongResetOtp, newPassword: "SandiGagalReset#2026!", confirmPassword: "SandiGagalReset#2026!" },
    });
    assert(r.status === 401 && r.data?.attempts === i, `Reset OTP salah #${i} tidak sesuai: ${JSON.stringify(r)}`);
  }
  const rFail5 = await req(PORT_DEV, "/auth/reset-password", {
    method: "POST",
    body: { email: "warga@rt.local", code: wrongResetOtp, newPassword: "SandiGagalReset#2026!", confirmPassword: "SandiGagalReset#2026!" },
  });
  assert(rFail5.status === 423 && rFail5.data?.locked === true, `Reset OTP salah #5 harus kunci: ${JSON.stringify(rFail5)}`);

  const rTry6 = await req(PORT_DEV, "/auth/reset-password", {
    method: "POST",
    body: { email: "warga@rt.local", code: realResetOtp, newPassword: "SandiGagalReset#2026!", confirmPassword: "SandiGagalReset#2026!" },
  });
  assert(rTry6.status === 423 && rTry6.data?.locked === true, `Reset OTP percobaan #6 harus tetap ditolak: ${JSON.stringify(rTry6)}`);

  // Sandi sebelumnya (newPw) tetap berlaku
  const stillWorks = await req(PORT_DEV, "/auth/login", {
    method: "POST",
    body: { email: "warga@rt.local", password: newPw },
  });
  assert(stillWorks.status === 200, "Sandi sebelumnya harus tetap berlaku setelah reset gagal");
  console.log("PASS [6/8] Lupa kata sandi gagal (<15 karakter & OTP salah 5x): ditolak dan sandi lama tetap berlaku");

  // =========================================================================
  // 7. Ganti nomor HP (tatap muka): residents.wa belum berubah saat diajukan;
  //    berubah setelah Setujui + audit; tolak wajib alasan & nomor lama aman
  // =========================================================================
  const beforeMe = await req(PORT_DEV, "/auth/me", { token: stillWorks.data.access });
  const oldPhone = beforeMe.data.user.wa;

  // Pengajuan A (akan disetujui)
  const phReq1 = await req(PORT_DEV, "/auth/phone-change-request", {
    method: "POST",
    body: { identifier: "warga@rt.local", new_phone: "081999888777", reason: "Nomor lama hilang" },
  });
  assert(phReq1.status === 201 && phReq1.data?.status === "MENUNGGU_TATAP_MUKA", `Ajukan ganti HP gagal: ${JSON.stringify(phReq1)}`);

  // Pastikan residents.wa BELUM berubah sebelum disetujui RT!
  const midMe = await req(PORT_DEV, "/auth/me", { token: stillWorks.data.access });
  assert(midMe.data.user.wa === oldPhone, `Nomor HP tidak boleh berubah sebelum disetujui RT! (${midMe.data.user.wa} vs ${oldPhone})`);

  // Ketua RT menyetujui setelah tatap muka
  const phApprove = await req(PORT_DEV, `/residents/phone-change-requests/${phReq1.data.id}/approve`, {
    method: "PATCH",
    token: ketuaToken,
    pin: "135790",
    body: {},
  });
  assert(phApprove.status === 200 && phApprove.data?.status === "DISETUJUI", `Approve ganti HP gagal: ${JSON.stringify(phApprove)}`);

  const afterMe = await req(PORT_DEV, "/auth/me", { token: stillWorks.data.access });
  assert(afterMe.data.user.wa === "081999888777", `Nomor HP harus berubah setelah disetujui RT: ${afterMe.data.user.wa}`);

  // Pengajuan B (akan ditolak)
  const phReq2 = await req(PORT_DEV, "/auth/phone-change-request", {
    method: "POST",
    body: { identifier: "warga@rt.local", new_phone: "081000111222", reason: "Ganti kartu" },
  });
  assert(phReq2.status === 201, "Ajukan ganti HP #2 gagal");
  const phRejEmpty = await req(PORT_DEV, `/residents/phone-change-requests/${phReq2.data.id}/reject`, {
    method: "PATCH",
    token: ketuaToken,
    pin: "135790",
    body: { reason: "  " },
  });
  assert(phRejEmpty.status === 400, "Tolak ganti HP tanpa alasan harus ditolak 400");

  const phRejOk = await req(PORT_DEV, `/residents/phone-change-requests/${phReq2.data.id}/reject`, {
    method: "PATCH",
    token: ketuaToken,
    pin: "135790",
    body: { reason: "Pemohon tidak membawa KTP asli saat tatap muka" },
  });
  assert(phRejOk.status === 200 && phRejOk.data?.status === "DITOLAK", `Tolak ganti HP gagal: ${JSON.stringify(phRejOk)}`);

  const afterRejMe = await req(PORT_DEV, "/auth/me", { token: stillWorks.data.access });
  assert(afterRejMe.data.user.wa === "081999888777", "Nomor HP lama harus tetap aman saat pengajuan ditolak");

  // Audit hash-chain tetap utuh
  const auditChain = await req(PORT_DEV, "/admin/audit-logs/verify-chain", { token: ketuaToken });
  assert(auditChain.status === 200 && auditChain.data?.status === "CHAIN_OK", `Audit hash-chain rusak: ${JSON.stringify(auditChain.data)}`);
  console.log("PASS [7/8] Ganti nomor HP (tatap muka): tertahan hingga disetujui, tolak wajib alasan, audit CHAIN_OK");

  // =========================================================================
  // 8. Cek persyaratan UI secara statis pada source file
  // =========================================================================
  const landingSrc = fs.readFileSync(path.resolve("src/pages/Landing.tsx"), "utf8");
  const loginSrc = fs.readFileSync(path.resolve("src/pages/Login.tsx"), "utf8");
  const registerSrc = fs.readFileSync(path.resolve("src/pages/Register.tsx"), "utf8");
  const pinModalSrc = fs.readFileSync(path.resolve("src/components/PinModal.tsx"), "utf8");

  assert(!/Masuk Pengurus|Login Ketua/i.test(landingSrc), "Landing tidak boleh memuat 'Masuk Pengurus' / 'Login Ketua'");
  assert(!/Masuk Pengurus|Login Ketua|Passkey/i.test(loginSrc), "Login tidak boleh memuat 'Masuk Pengurus' / 'Login Ketua' / 'Passkey'");
  assert(!/Lupa Password/i.test(loginSrc) && loginSrc.includes("Lupa kata sandi?"), "Label harus 'Lupa kata sandi?'");
  assert(loginSrc.includes("Warga baru? Daftar pakai kode"), "Login harus memuat tautan 'Warga baru? Daftar pakai kode'");
  assert(loginSrc.includes("Ganti nomor HP? (Verifikasi tatap muka RT)"), "Login harus memuat tautan ganti nomor HP");
  assert(!/placeholder=["']•+["']/.test(loginSrc) && !/placeholder=["']•+["']/.test(registerSrc) && !/placeholder=["']•+["']/.test(pinModalSrc), "Tidak boleh ada placeholder titik-titik pada kolom password/PIN/OTP");
  const credJsx = loginSrc.split('stage === "cred"')[1].split('stage === "mfa"')[0];
  assert(!credJsx.includes("15 karakter"), "Form login utama tidak boleh menampilkan syarat 15 karakter");
  assert(registerSrc.includes("Minimal 15 karakter") && loginSrc.includes("Minimal 15 karakter"), "Syarat 15 karakter ada di halaman Daftar dan Reset Kata Sandi");
  assert(loginSrc.includes("PasswordInput") && registerSrc.includes("PasswordInput"), "PasswordInput dengan ikon mata terpasang di Login, Reset, dan Daftar");
  console.log("PASS [8/8] Verifikasi UI (satu portal, tanpa Passkey/titik-titik, tautan & ikon mata lengkap)");

  await stopServer(srv);
  srv = null;

  // Verifikasi tambahan mode production: tidak membocorkan otp_dev pada 2FA maupun forgot-password
  srv = await startServer(PORT_PROD, {
    NODE_ENV: "production",
    JWT_SECRET: "test-prod-jwt-secret-strong-value-0001",
    REFRESH_SECRET: "test-prod-refresh-secret-strong-value-0002",
    NIK_ENCRYPTION_KEY: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
    BLIND_INDEX_HMAC_KEY: "test-prod-blind-index-hmac-strong-0003",
    QR_SIGNING_SECRET: "test-prod-qr-signing-secret-strong-0004",
  });
  const kProd = await req(PORT_PROD, "/auth/login", {
    method: "POST",
    body: { email: "ketua@rt.local", password: "KetuaRT#2026!Aman" },
  });
  assert(kProd.status === 200 && kProd.data?.requiresSecondFactor === true && kProd.data?.otp_dev === undefined, `OTP 2FA bocor di production: ${JSON.stringify(kProd)}`);
  const fgProd = await req(PORT_PROD, "/auth/forgot-password", {
    method: "POST",
    body: { email: "ketua@rt.local" },
  });
  assert(fgProd.status === 200 && fgProd.data?.otp_dev === undefined, `OTP reset bocor di production: ${JSON.stringify(fgProd)}`);
  console.log("PASS [PROD] Mode production tidak membocorkan otp_dev pada 2FA maupun reset kata sandi");

  console.log("\nSEMUA 8 SKENARIO WAJIB + PROD CHECK LULUS 100%!");
} finally {
  if (srv) await stopServer(srv);
  try { fs.rmSync(tmpDb, { force: true }); } catch {}
}
process.exit(0);
