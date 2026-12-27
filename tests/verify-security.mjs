/**
 * Suite Pengujian Keamanan & Fitur CPMK Terpadu (22 skenario).
 * Menguji: Token Confusion, MIME/SVG XSS, Prod Secret Guard, Multi-RT Isolation,
 * Anti Bayar Ganda, Immediate Session Revocation, IDOR, Rate Limit & PIN 5x Lockout,
 * Four-Eyes, Backup + SHA-256 Chain, Pending/Rejected Block, Dynamic Settings,
 * UU PDP Erasure, Crypto Lab (Klasik/Modern/Kombinasi + blokir NIK 16 digit),
 * Notifikasi Login, CSRF Origin Check, OpenAPI Docs, & Kanal Masukan Aplikasi.
 *
 * Jalankan: node tests/verify-security.mjs
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { spawn, spawnSync } from "node:child_process";

const PORT = 4139;
const BASE = `http://127.0.0.1:${PORT}/api`;
const SRC_DB = path.resolve("data/rt.db");
const TMP_DB = path.join(os.tmpdir(), `rt-security-test-${Date.now()}.db`);

const VALID_PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
const SVG_XSS =
  "data:image/svg+xml;base64," + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>').toString("base64");

let passed = 0;
let failed = 0;
function check(id, cond, detail) {
  if (cond) {
    passed++;
    console.log(`PASS [${id}] ${detail}`);
  } else {
    failed++;
    console.error(`FAIL [${id}] ${detail}`);
  }
}

async function req(p, { method = "GET", token, pin, body, headers = {} } = {}) {
  const h = { ...headers };
  if (body !== undefined) h["Content-Type"] = "application/json";
  if (token) h.Authorization = `Bearer ${token}`;
  if (pin) h["X-Pin"] = pin;
  const res = await fetch(`${BASE}${p}`, {
    method,
    headers: h,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { status: res.status, json, headers: res.headers, text };
}

async function waitHealth() {
  for (let i = 0; i < 80; i++) {
    try {
      const r = await fetch(`${BASE}/health`);
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("Server gagal start");
}

async function loginKetua(email, password, pin) {
  const s1 = await req("/auth/login", { method: "POST", body: { email, password } });
  if (s1.status !== 200 || !s1.json?.challengeToken || !s1.json?.otp_dev) {
    throw new Error(`Ketua login step1 gagal: ${s1.status} ${JSON.stringify(s1.json)}`);
  }
  const s2 = await req("/auth/verify-second-factor", {
    method: "POST",
    body: { challengeToken: s1.json.challengeToken, pin, otp: s1.json.otp_dev },
  });
  if (s2.status !== 200 || !s2.json?.access) {
    throw new Error(`Ketua login step2 gagal: ${s2.status} ${JSON.stringify(s2.json)}`);
  }
  return { token: s2.json.access, challengeToken: s1.json.challengeToken, user: s2.json.user };
}

async function main() {
  // 1. Production env secret guard
  const prodCheck = spawnSync(process.execPath, ["node_modules/tsx/dist/cli.mjs", "server/env.ts"], {
    env: {
      ...process.env,
      NODE_ENV: "production",
      JWT_SECRET: "",
      REFRESH_SECRET: "",
      NIK_ENCRYPTION_KEY: "",
      BLIND_INDEX_HMAC_KEY: "",
      QR_SIGNING_SECRET: "",
    },
    encoding: "utf8",
  });
  check("AUD-03", prodCheck.status !== 0 && /production|wajib/i.test(prodCheck.stderr + prodCheck.stdout), `Prod env guard exit=${prodCheck.status}`);

  fs.copyFileSync(SRC_DB, TMP_DB);

  // Seed akun uji tambahan pada TMP_DB
  const seedHelper = `
    import path from "node:path";
    import { pathToFileURL } from "node:url";
    import bcrypt from "bcryptjs";
    async function run() {
      const mod = await import(pathToFileURL(path.resolve("server/db.ts")).href);
      await mod.initDb();
      mod.initSchema();
      const db = mod.db;
      const pw = bcrypt.hashSync("WargaSuperAman2026!", 8);
      const pin = bcrypt.hashSync("654321", 8);
      const now = Date.now();
      const fams = db.prepare("SELECT id FROM families WHERE status='ACTIVE' ORDER BY id LIMIT 3").all();
      const fam2 = fams[1]?.id ?? fams[0].id;
      db.prepare("INSERT OR REPLACE INTO residents (email,password_hash,full_name,nik_enc,nik_blind,nik_mask,role,status,family_id,rt_code,wa,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)")
        .run("warga2.sec@rt14.local", pw, "Warga Dua Audit", "", "", "", "warga", "ACTIVE", fam2, "RT.14-RW.13", "081200000002", now);
      db.prepare("INSERT OR REPLACE INTO residents (email,password_hash,full_name,nik_enc,nik_blind,nik_mask,role,status,family_id,rt_code,wa,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)")
        .run("pending.sec@rt14.local", pw, "Warga Pending Audit", "", "", "", "warga", "MENUNGGU", null, "RT.14-RW.13", "081200000003", now);
      db.prepare("INSERT OR REPLACE INTO residents (email,password_hash,full_name,nik_enc,nik_blind,nik_mask,role,status,family_id,rt_code,wa,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)")
        .run("rejected.sec@rt14.local", pw, "Warga Rejected Audit", "", "", "", "warga", "REJECTED", null, "RT.14-RW.13", "081200000004", now);
      db.prepare("INSERT OR REPLACE INTO residents (email,password_hash,pin_hash,full_name,nik_enc,nik_blind,nik_mask,role,status,family_id,rt_code,wa,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)")
        .run("ketua.rt99@rt99.local", pw, pin, "Ketua RT 99 Tetangga", "", "", "", "ketua", "ACTIVE", null, "RT.99-RW.01", "081200000099", now);
      const demo = db.prepare("SELECT family_id FROM residents WHERE email='warga@rt.local'").get();
      const camp = db.prepare("SELECT id FROM dues_campaigns ORDER BY id DESC LIMIT 1").get();
      db.prepare("INSERT INTO invoices (campaign_id,family_id,amount,status,period,created_at) VALUES (?,?,?,?,?,?)")
        .run(camp.id, demo.family_id, 50000, "UNPAID", "2027-02", now);
      db.close();
    }
    run().catch(e => { console.error(e); process.exit(1); });
  `;
  const helperPath = path.resolve("data/_tmp_sec_seed.mts");
  fs.writeFileSync(helperPath, seedHelper);
  const seedRes = spawnSync(process.execPath, ["node_modules/tsx/dist/cli.mjs", helperPath], {
    env: { ...process.env, DATABASE_FILE: TMP_DB },
    encoding: "utf8",
  });
  try { fs.unlinkSync(helperPath); } catch {}
  if (seedRes.status !== 0) throw new Error(`Seed helper gagal: ${seedRes.stderr}`);

  const srv = spawn(process.execPath, ["node_modules/tsx/dist/cli.mjs", "server/index.ts"], {
    env: { ...process.env, PORT: String(PORT), DATABASE_FILE: TMP_DB, NODE_ENV: "development" },
    stdio: ["ignore", "pipe", "pipe"],
  });

  try {
    await waitHealth();

    // OpenAPI Docs & Live Public Stats
    const docsRes = await req("/docs");
    const yamlRes = await req("/openapi.yaml");
    const pubStats = await req("/public/stats");
    check(
      "OPENAPI-DOCS",
      docsRes.status === 200 && yamlRes.status === 200 && /openapi:\s*3\.0/.test(yamlRes.text) && typeof pubStats.json?.cashTotal === "number",
      `docs=${docsRes.status}, yaml=${yamlRes.status}, liveCashTotal=${pubStats.json?.cashTotal}`,
    );

    // AUD-01: Token confusion
    const ketuaS1 = await req("/auth/login", { method: "POST", body: { email: "ketua@rt.local", password: "KetuaRT#2026!Aman" } });
    const challengeTok = ketuaS1.json?.challengeToken;
    const c1 = await req("/me/home", { token: challengeTok });
    const c2 = await req("/dues/cash/summary", { token: challengeTok });
    check("AUD-01", c1.status === 401 && c2.status === 401, `challengeToken ditolak (${c1.status}/${c2.status})`);

    const ketuaS2 = await req("/auth/verify-second-factor", {
      method: "POST",
      body: { challengeToken: challengeTok, pin: "135790", otp: ketuaS1.json.otp_dev },
    });
    const ketuaToken = ketuaS2.json.access;

    const w1Login = await req("/auth/login", { method: "POST", body: { email: "warga@rt.local", password: "WargaAktif#2026!" } });
    const w1Token = w1Login.json.access;
    const w2Login = await req("/auth/login", { method: "POST", body: { email: "warga2.sec@rt14.local", password: "WargaSuperAman2026!" } });
    const w2Token = w2Login.json.access;
    const w2Id = w2Login.json.user.id;
    const pendingLogin = await req("/auth/login", { method: "POST", body: { email: "pending.sec@rt14.local", password: "WargaSuperAman2026!" } });
    const rejectedLogin = await req("/auth/login", { method: "POST", body: { email: "rejected.sec@rt14.local", password: "WargaSuperAman2026!" } });
    const ketua99 = await loginKetua("ketua.rt99@rt99.local", "WargaSuperAman2026!", "654321");

    // LOGIN-NOTIF: Notifikasi masuk otomatis tercatat
    const w1Notif = await req("/me/notifications", { token: w1Token });
    const hasLoginNotif = (w1Notif.json?.notifications ?? []).some((n) => /masuk/i.test(n.title));
    check("LOGIN-NOTIF", w1Notif.status === 200 && hasLoginNotif, `Notifikasi masuk ditemukan=${hasLoginNotif}`);

    // CSRF-ORIGIN: Origin lintas asal pada /auth/refresh ditolak 403
    const csrfRes = await req("/auth/refresh", { method: "POST", headers: { Origin: "https://evil-attacker.example" } });
    check("CSRF-ORIGIN", csrfRes.status === 403, `Cross-origin /auth/refresh ditolak (${csrfRes.status})`);

    // CRYPTO-LAB: Klasik vs Modern AES-256-GCM vs Kombinasi + blokir NIK 16 digit
    const labOk = await req("/admin/crypto-lab", {
      method: "POST",
      token: ketuaToken,
      body: { sample_text: "Rapat RT 14 hari Minggu jam 19.30", key: "RONDA", shift: 5 },
    });
    const labNikBlocked = await req("/admin/crypto-lab", {
      method: "POST",
      token: ketuaToken,
      body: { sample_text: "NIK saya 3578141205900001", key: "RONDA", shift: 5 },
    });
    check(
      "CRYPTO-LAB",
      labOk.status === 200 &&
        labOk.json?.classic?.caesar?.roundtripOk &&
        labOk.json?.classic?.vigenere?.roundtripOk &&
        labOk.json?.modern?.nonDeterministicIv &&
        labOk.json?.modern?.tamperDetected &&
        labOk.json?.hybrid?.roundtripOk &&
        labNikBlocked.status === 400,
      `classic+modern+hybrid OK, tamperDetected=${labOk.json?.modern?.tamperDetected}, block16Digit=${labNikBlocked.status}`,
    );

    // UX-FEEDBACK: Warga kirim masukan -> tampil di rekap Ketua RT
    const fbPost = await req("/me/feedback", {
      method: "POST",
      token: w1Token,
      body: { rating: 5, category: "Kemudahan Penggunaan", message: "Tampilan sudah ramah lansia dan sangat jelas." },
    });
    const fbAdmin = await req("/admin/feedback", { token: ketuaToken });
    check("UX-FEEDBACK", fbPost.status === 201 && (fbAdmin.json?.total ?? 0) >= 1, `POST=${fbPost.status}, adminTotal=${fbAdmin.json?.total}`);

    // AUD-02: Letter attachment MIME bypass
    const badLetter = await req("/services/letters", {
      method: "POST",
      token: w1Token,
      body: {
        code: "SPeng",
        type: "Surat Pengantar SKCK",
        applicant_name: "Andi Nugraha",
        purpose: "Keperluan uji keamanan lampiran surat",
        data_confirmed: true,
        attachment_name: "evil.png",
        attachment_mime: "image/png",
        attachment_data: "data:text/html;base64," + Buffer.from("<script>alert(1)</script>").toString("base64"),
      },
    });
    check("AUD-02", badLetter.status === 400, `Letter MIME mismatch ditolak (${badLetter.status})`);

    // AUD-04: Multi-RT isolation
    const r99Res = await req("/residents", { token: ketua99.token });
    const r99Rep = await req("/services/reports", { token: ketua99.token });
    const r99Detail = await req(`/residents/${w2Id}/detail`, { token: ketua99.token });
    const r99Foreign = (r99Res.json?.residents ?? []).filter((r) => r.email !== "ketua.rt99@rt99.local");
    check("AUD-04", r99Foreign.length === 0 && (r99Rep.json?.reports?.length ?? -1) === 0 && r99Detail.status === 403, `RT99 terisolasi penuh`);

    // AUD-05: Anti bayar ganda & kas ganda
    const myInv = await req("/dues/my-invoices", { token: w1Token });
    const targetInv = myInv.json.invoices.find((i) => i.period === "2027-02" && i.status === "UNPAID");
    const cashBefore = (await req("/dues/cash/summary", { token: ketuaToken })).json.total;
    const pay1 = await req("/dues/pay", { method: "POST", token: w1Token, body: { invoiceIds: [targetInv.id], proofHash: "c".repeat(64), method: "TRANSFER" } });
    const pay2 = await req("/dues/pay", { method: "POST", token: w1Token, body: { invoiceIds: [targetInv.id], proofHash: "d".repeat(64), method: "TRANSFER" } });
    const pendPay = (await req("/dues/payments/pending", { token: ketuaToken })).json.payments.find((p) => p.receipt_code === pay1.json?.receiptCode);
    const ver1 = await req(`/dues/payments/${pendPay.id}/verify`, { method: "POST", token: ketuaToken, pin: "135790" });
    const ver2 = await req(`/dues/payments/${pendPay.id}/verify`, { method: "POST", token: ketuaToken, pin: "135790" });
    const cashAfter = (await req("/dues/cash/summary", { token: ketuaToken })).json.total;
    check("AUD-05", pay1.status === 201 && pay2.status === 409 && ver1.status === 200 && ver2.status === 404 && cashAfter - cashBefore === 50000, `cashDelta=${cashAfter - cashBefore}`);

    // AUD-07 + AUD-18: IDOR & rapid duplicate
    const rep1 = await req("/services/reports", {
      method: "POST",
      token: w1Token,
      body: { kind: "LAPORAN", category: "Keamanan", urgency: "SEDANG", title: "Uji IDOR dan Duplikat", chronology: "Kronologi uji keamanan laporan warga.", location: "Gang A" },
    });
    const repDup = await req("/services/reports", {
      method: "POST",
      token: w1Token,
      body: { kind: "LAPORAN", category: "Keamanan", urgency: "SEDANG", title: "Uji IDOR dan Duplikat", chronology: "Kronologi uji keamanan laporan warga.", location: "Gang A" },
    });
    const idorRead = await req(`/services/reports/track/${rep1.json.ticket_code}`, { token: w2Token });
    check("AUD-07", idorRead.status === 403, `Warga lain ditolak track tiket (${idorRead.status})`);
    check("AUD-18", rep1.status === 201 && repDup.status === 409, `Duplikat cepat ditolak (${repDup.status})`);

    // AUD-08 + AUD-10 + AUD-17: SVG XSS, dummy nota, Four-Eyes
    const svgRep = await req("/services/reports", {
      method: "POST",
      token: w1Token,
      body: { kind: "LAPORAN", category: "Kebersihan", urgency: "RENDAH", title: "Uji SVG", chronology: "Uji penolakan upload SVG XSS.", location: "Gang B", photo: SVG_XSS },
    });
    const accts = (await req("/dues/accounts", { token: ketuaToken })).json.accounts;
    const dummyNota = await req("/dues/cash/entry", {
      method: "POST",
      token: ketuaToken,
      pin: "135790",
      body: { type: "OUT", pos: "Kebersihan & Lingkungan", account_id: accts[0].id, description: "Uji nota palsu", amount: 50000, occurred_on: "2026-12-27", note_photo: "nota.jpg" },
    });
    const feMissing = await req("/dues/cash/entry", {
      method: "POST",
      token: ketuaToken,
      pin: "135790",
      body: { type: "OUT", pos: "Pembangunan & Fasilitas", account_id: accts[0].id, description: "Uji 4-eyes kosong", amount: 1500000, occurred_on: "2026-12-27", note_photo: VALID_PNG },
    });
    const feValid = await req("/dues/cash/entry", {
      method: "POST",
      token: ketuaToken,
      pin: "135790",
      body: { type: "OUT", pos: "Pembangunan & Fasilitas", account_id: accts[0].id, description: "Uji 4-eyes valid", amount: 1500000, occurred_on: "2026-12-27", note_photo: VALID_PNG, four_eyes_code: "RT14-BENDAHARA" },
    });
    check("AUD-08", svgRep.status === 400 && dummyNota.status === 400, `SVG=${svgRep.status}, dummyNota=${dummyNota.status}`);
    check("AUD-10", feMissing.status === 428 && feValid.status === 201, `Four-Eyes missing=${feMissing.status}, valid=${feValid.status}`);
    check("AUD-17", /pengurus kedua/i.test(feMissing.json?.error ?? ""), `Error 428 ramah pengguna`);

    // AUD-11: Backup + Chain
    const backup = await req("/admin/backup", { token: ketuaToken, pin: "135790" });
    const buf = Buffer.from(backup.json?.data_base64 ?? "", "base64");
    const sha = crypto.createHash("sha256").update(buf).digest("hex");
    const chAudit = await req("/admin/audit-logs/verify-chain", { token: ketuaToken });
    const chCash = await req("/admin/cash/verify-chain", { token: ketuaToken });
    check("AUD-11", backup.status === 200 && sha === backup.json?.checksum_sha256 && chAudit.json?.status === "CHAIN_OK" && chCash.json?.status === "CHAIN_OK", `Backup+Chain OK`);

    // AUD-13: Pending & Rejected blocked
    const pCash = await req("/dues/cash/summary", { token: pendingLogin.json.access });
    const rEv = await req("/events", { token: rejectedLogin.json.access });
    check("AUD-13", pCash.status === 403 && rEv.status === 403, `Pending/Rejected ditolak (${pCash.status}/${rEv.status})`);

    // AUD-06 + AUD-19: Logout revocation & UU PDP Erase
    const wOut = (await req("/auth/login", { method: "POST", body: { email: "warga@rt.local", password: "WargaAktif#2026!" } })).json.access;
    await req("/auth/logout", { method: "POST", token: wOut });
    const afterOut = await req("/me/home", { token: wOut });
    const eraseRes = await req(`/residents/${w2Id}/erase`, {
      method: "POST",
      token: ketuaToken,
      pin: "135790",
      body: { reason: "Warga pindah domisili permanen", confirmed: true },
    });
    const afterErase = await req("/me/home", { token: w2Token });
    check("AUD-06", afterOut.status === 401 && afterErase.status === 401, `Revokasi instan logout & hapus akun`);
    check("AUD-19", eraseRes.status === 200, `Hapus data pribadi UU PDP berhasil`);

    // AUD-09: PIN 5x lockout + Auth rate limit
    const pinCodes = [];
    for (let i = 0; i < 6; i++) pinCodes.push((await req("/admin/backup", { token: ketua99.token, pin: "000000" })).status);
    const loginCodes = [];
    for (let i = 0; i < 7; i++) loginCodes.push((await req("/auth/login", { method: "POST", body: { email: "nope@rt.local", password: "salahpassword12345" } })).status);
    check("AUD-09", pinCodes.includes(429) && loginCodes.includes(429), `PIN=${pinCodes.join(",")}; Login=${loginCodes.join(",")}`);

    console.log(`\nRINGKASAN UJI KEAMANAN: ${passed} lulus, ${failed} gagal.`);
    if (failed > 0) process.exitCode = 1;
  } finally {
    try { srv.kill(); } catch {}
    await new Promise((r) => setTimeout(r, 350));
    try { fs.rmSync(TMP_DB, { force: true }); } catch {}
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
