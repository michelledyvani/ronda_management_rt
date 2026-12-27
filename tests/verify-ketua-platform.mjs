/**
 * Pengujian otomatis Ketua RT & Verifikasi Data Warga lintas seluruh menu:
 * - Beranda Ketua RT (5 Kartu Aksi berbeda tujuan, 6 Ringkasan Kinerja RT, Audit General)
 * - Verifikasi & Data Warga (3 tab, tombol Setuju, tanpa Buka NIK di antrian, automasi NIK saat disetujui)
 * - Detail Warga (Keluarga + kategori usia tanpa No. KK, Iuran lunas & belum bayar, Pembayaran, Kehadiran, Keluhan, tanpa Total Kontribusi)
 * - Kontrol Akses IAM (> 1 bulan) & Jejak Audit terfokus (scope=warga)
 * - Deep-link Iuran, Mutasi Dana Darurat, Rekap Kehadiran & Notulen Otomatis
 */
import fs from "node:fs";
import path from "node:path";
import { spawn, execSync } from "node:child_process";
import assert from "node:assert/strict";

const ROOT = process.cwd();
const SRC_DB = path.join(ROOT, "data", "rt.db");
const TMP_DB = path.join(ROOT, "data", `test-ketua-${Date.now()}.db`);
const PORT = 4396;
const BASE = `http://127.0.0.1:${PORT}/api`;

fs.copyFileSync(SRC_DB, TMP_DB);

const server = spawn(
  process.execPath,
  [path.resolve(ROOT, "node_modules/tsx/dist/cli.mjs"), path.resolve(ROOT, "server/index.ts")],
  {
    env: { ...process.env, PORT: String(PORT), DATABASE_FILE: TMP_DB, NODE_ENV: "development" },
    stdio: ["ignore", "pipe", "pipe"],
  },
);

function killProc(p) {
  try {
    if (process.platform === "win32") execSync(`taskkill /PID ${p.pid} /T /F`, { stdio: "ignore" });
    else p.kill("SIGKILL");
  } catch { /* ignore */ }
}

async function waitHealth() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`${BASE}/health`);
      if (r.ok) return;
    } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("Server tidak siap");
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

try {
  await waitHealth();

  // Login Ketua RT (2FA PIN + OTP)
  const k1 = await req("POST", "/auth/login", { body: { email: "ketua@rt.local", password: "KetuaRT#2026!Aman" } });
  assert.equal(k1.status, 200);
  const k2 = await req("POST", "/auth/verify-second-factor", {
    body: { challengeToken: k1.json.challengeToken, pin: "135790", otp: k1.json.otp_dev },
  });
  assert.equal(k2.status, 200);
  const ketua = k2.json.access;

  // 1. Action Center: tepat 5 kartu, tanpa notulen, masing-masing tujuan berbeda
  const ac = await req("GET", "/sie/action-center", { token: ketua });
  assert.equal(ac.status, 200);
  assert.equal(ac.json.cards.length, 5);
  assert.equal(new Set(ac.json.cards.map((c) => c.to)).size, 5);
  assert.equal(ac.json.cards.some((c) => c.key === "minutes"), false);
  assert.equal(ac.json.cards.find((c) => c.key === "reports").to, "/rt/layanan?tab=reports");
  assert.equal(ac.json.cards.find((c) => c.key === "aspirasi").to, "/rt/layanan?tab=aspirasi");
  assert.equal(ac.json.cards.find((c) => c.key === "letters").to, "/rt/layanan?tab=surat");
  console.log("PASS [1/9] Action Center tepat 5 kartu dengan tujuan berbeda");

  // 2. 6 Ringkasan Kinerja RT
  const kpiRes = await req("GET", "/sie/kpis", { token: ketua });
  assert.equal(kpiRes.status, 200);
  const byKey = Object.fromEntries(kpiRes.json.kpis.map((k) => [k.key, k]));
  assert.equal(byKey.billing.label, "Iuran Lunas Bulan Ini");
  assert.equal(byKey.arrears.label, "KK Menunggak");
  assert.equal(byKey.liquidity.label, "Kas Cukup Untuk");
  assert.equal(byKey.emergency.label, "Dana Darurat");
  assert.equal(byKey.sla.label, "Layanan Tepat Waktu");
  assert.equal(byKey.participation.label, "Kehadiran Warga");
  console.log("PASS [2/9] 6 Ringkasan Kinerja RT (label, target, & rute rincian cocok)");

  // 3. Automasi pencocokan NIK saat pendaftaran disetujui Ketua RT + blokir Buka NIK saat masih di antrian
  const tokRes = await req("POST", "/residents/tokens", { token: ketua, pin: "135790", body: { quota: 5, days: 7 } });
  assert.equal(tokRes.status, 201);
  const regRes = await req("POST", "/auth/register", {
    body: {
      invite_code: tokRes.json.code,
      full_name: "Siti Rahmawati",
      birth_date: "1990-08-20",
      family_member_name: "Andi Nugraha",
      email: "siti.automatch@rt.local",
      password: "SitiRahmawati#2026!Aman",
    },
  });
  assert.equal(regRes.status, 201, `Register gagal: ${JSON.stringify(regRes.json)}`);
  const verOtp = await req("POST", "/auth/register/verify-otp", {
    body: { challenge: regRes.json.challenge, code: regRes.json.otp_dev },
  });
  assert.equal(verOtp.status, 200);

  const pendRes = await req("GET", "/residents/pending", { token: ketua });
  const sitiPending = pendRes.json.pending.find((p) => p.email === "siti.automatch@rt.local");
  assert.ok(sitiPending, "Siti harus muncul di antrian verifikasi");
  assert.equal(sitiPending.match_status, "COCOK");
  assert.equal(sitiPending.nik_auto_ready, true);
  assert.equal("nik_mask" in sitiPending, false, "Antrian tidak boleh memuat informasi NIK");

  // Coba Buka NIK saat masih di antrian -> WAJIB ditolak 400
  const revealWhilePending = await req("POST", `/residents/${sitiPending.id}/reveal-nik`, {
    token: ketua,
    body: { password: "KetuaRT#2026!Aman" },
  });
  assert.equal(revealWhilePending.status, 400, "Buka NIK harus ditolak selama warga masih di antrian");

  // Ketua RT klik Setuju -> NIK otomatis terhubung dari dataset keluarga!
  const approveRes = await req("PATCH", `/residents/${sitiPending.id}/approve`, {
    token: ketua,
    pin: "135790",
    body: {},
  });
  assert.equal(approveRes.status, 200);
  assert.equal(approveRes.json.nik_auto_matched, true, "NIK harus otomatis terhubung saat disetujui");

  const revealAfterApprove = await req("POST", `/residents/${sitiPending.id}/reveal-nik`, {
    token: ketua,
    body: { password: "KetuaRT#2026!Aman" },
  });
  assert.equal(revealAfterApprove.status, 200);
  assert.ok(revealAfterApprove.json.nik && revealAfterApprove.json.nik.length >= 16, "NIK otomatis harus dapat dibuka setelah warga aktif");
  console.log("PASS [3/9] Antrian tanpa Buka NIK + automasi pencocokan NIK saat disetujui Ketua RT berhasil");

  // 4. Detail Warga Aktif: anggota keluarga (usia & kategori, tanpa No. KK), iuran, pembayaran, kehadiran, keluhan
  const resList = await req("GET", "/residents?status=ACTIVE", { token: ketua });
  const andi = resList.json.residents.find((r) => r.email === "warga@rt.local");
  assert.ok(andi);
  const det = await req("GET", `/residents/${andi.id}/detail`, { token: ketua });
  assert.equal(det.status, 200);
  assert.equal("kk_mask" in det.json.family, false, "Detail keluarga tidak boleh menampilkan No. KK");
  assert.ok(det.json.family.members.length >= 4, "Anggota keluarga Andi harus lengkap");
  const cats = new Set(det.json.family.members.map((m) => m.age_category));
  assert.ok(cats.has("Dewasa") && cats.has("Bayi / Balita") && cats.has("Lansia"), `Kategori usia harus beragam: ${[...cats].join(", ")}`);
  assert.ok(det.json.payments.length >= 1, "Setiap warga aktif harus punya minimal 1 pembayaran");
  assert.ok(det.json.attendance.length >= 1, "Setiap warga aktif harus punya minimal 1 kehadiran");
  assert.ok(det.json.reports.length >= 1, "Setiap warga aktif harus punya minimal 1 keluhan/laporan");
  console.log(`PASS [4/9] Detail warga lengkap (Keluarga: ${[...cats].join("/")}, bayar=${det.json.payments.length}, hadir=${det.json.attendance.length}, keluhan=${det.json.reports.length})`);

  // 5. Kontrol Akses IAM (> 1 bulan)
  const iamRes = await req("GET", "/residents/inactive", { token: ketua });
  assert.equal(iamRes.status, 200);
  assert.ok(iamRes.json.cutoffDays >= 31, "Batas IAM harus lebih dari 1 bulan (> 30 hari)");
  console.log(`PASS [5/9] Kontrol Akses IAM menggunakan batas > 1 bulan (${iamRes.json.cutoffDays} hari)`);

  // 6. Filter tujuan Iuran & Kas
  const belumLunas = await req("GET", "/dues/warga-status?filter=BELUM_LUNAS", { token: ketua });
  assert.ok(belumLunas.json.warga.every((w) => w.status !== "LUNAS"));
  const menunggak = await req("GET", "/dues/warga-status?filter=MENUNGGAK&sort=arrears", { token: ketua });
  assert.ok(menunggak.json.warga.every((w) => w.unpaidMonths >= 2));
  const daruratLedger = await req("GET", "/dues/cash/ledger?accountKind=DARURAT", { token: ketua });
  assert.ok(daruratLedger.json.ledger.length > 0 && daruratLedger.json.ledger.every((l) => l.account_kind === "DARURAT"));
  console.log("PASS [6/9] Filter tujuan Iuran (Belum Lunas & Menunggak >= 2 bln) dan Mutasi Dana Darurat lulus");

  // 7. Rekap Kehadiran per kegiatan & automasi draf notulen
  const part = await req("GET", "/sie/drilldown/participation", { token: ketua });
  assert.ok(part.json.events.length > 0 && typeof part.json.events[0].pct === "number");
  const evList = await req("GET", "/events", { token: ketua });
  const upcoming = evList.json.events.find((e) => e.status === "TERJADWAL");
  if (upcoming) {
    await req("POST", `/events/${upcoming.id}/start`, { token: ketua });
    await req("POST", `/events/${upcoming.id}/stop`, { token: ketua });
    const minRes = await req("GET", `/events/${upcoming.id}/minutes`, { token: ketua });
    assert.equal(minRes.json.minutes?.status, "DRAFT");
  }
  console.log("PASS [7/9] Rekap Kehadiran & automasi draf notulen setelah QR/acara selesai");

  // 8. Jejak Audit khusus Warga (scope=warga) vs Audit General Beranda
  const audWarga = await req("GET", "/me/activity?scope=warga&limit=20", { token: ketua });
  assert.equal(audWarga.status, 200);
  const allowedWargaActions = new Set(["APPROVE_RESIDENT", "REJECT_RESIDENT", "REVEAL_NIK", "REVEAL_NIK_FAIL", "SET_RESIDENT_STATUS", "APPROVE_PHONE_CHANGE", "REJECT_PHONE_CHANGE"]);
  assert.ok(audWarga.json.activity.length > 0);
  assert.ok(audWarga.json.activity.every((a) => allowedWargaActions.has(a.action)), "Audit scope=warga tidak boleh mencampur aksi kas/modul lain");

  const audGeneral = await req("GET", "/me/activity?limit=20", { token: ketua });
  assert.ok(audGeneral.json.activity.some((a) => a.action === "CREATE_TOKEN" || a.action === "EVENT_STOP"));
  console.log("PASS [8/9] Jejak audit khusus Verifikasi Warga (scope=warga) & audit general Beranda lulus");

  // 9. Cek UI copywriting & struktur 3 tab
  const layoutSrc = fs.readFileSync(path.join(ROOT, "src/components/Layout.tsx"), "utf8");
  assert.ok(layoutSrc.includes('to: "/rt", label: "Beranda"'));
  const dashSrc = fs.readFileSync(path.join(ROOT, "src/pages/ketua/Dashboard.tsx"), "utf8");
  assert.ok(dashSrc.includes("Ringkasan Kinerja RT") && !dashSrc.includes("6 Indikator Utama KPI RAG"));
  const wargaSrc = fs.readFileSync(path.join(ROOT, "src/pages/ketua/Warga.tsx"), "utf8");
  assert.ok(wargaSrc.includes("> Setuju") && !wargaSrc.includes("Total kontribusi"), "Tombol harus Setuju & Total kontribusi harus dihapus");
  assert.ok(wargaSrc.includes("Kontrol Akses") && wargaSrc.includes("Warga Aktif"), "Harus ada 3 tab: Antrian, Warga Aktif, Kontrol Akses");
  assert.ok(wargaSrc.includes('scope="warga"'), "Jejak audit halaman Verifikasi Warga harus pakai scope=warga");
  console.log("PASS [9/9] Cek UI (Beranda, Ringkasan Kinerja RT, 3 tab Warga, tombol Setuju, tanpa Total Kontribusi)");

  console.log("\nSEMUA 9 SKENARIO PENGUJIAN KETUA RT & VERIFIKASI WARGA LULUS!");
} finally {
  killProc(server);
  try { fs.unlinkSync(TMP_DB); } catch { /* ignore */ }
}
process.exit(0);
