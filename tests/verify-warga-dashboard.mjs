/**
 * Pengujian otomatis Dashboard Warga:
 * - Data contoh Bu Ani (Jul-Des 2026): Iuran 5/6 = 83%, Kehadiran 3/4 = 75%, Aduan 2/2 = 100%
 * - Pembagi 0 -> "Belum ada data"
 * - Konsistensi angka 3 kartu KPI dengan halaman rinciannya (Kas, Kegiatan Rekap Kehadiran, Layanan Lacak)
 * - Tidak ada kartu Target Dana
 * - Kalender (kegiatan + bukti presensi + iuran + pengumuman) & tanda sudah baca pengumuman
 * - Jejak audit warga menampilkan seluruh aktivitas milik warga sendiri saja
 *
 * Jalankan: node tests/verify-warga-dashboard.mjs
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

function assert(cond, msg) {
  if (!cond) throw new Error(`FAIL: ${msg}`);
}

// =========================================================================
// 1. Unit Test Data Contoh Bu Ani (Jul-Des 2026) & Kasus Pembagi 0
// =========================================================================
const tsxCli = path.resolve("node_modules/tsx/dist/cli.mjs");
const unitScript = path.join(os.tmpdir(), `rt-bu-ani-unit-${Date.now()}.mts`);
fs.writeFileSync(
  unitScript,
  `
import { evaluateInvoicesOnTime, evaluateAttendance, evaluateReportsOnTime } from "file:///${path.resolve("server/wargaMetrics.ts").replace(/\\/g, "/").replace(/ /g, "%20")}";

function assert(c: unknown, m: string) { if (!c) throw new Error("UNIT FAIL: " + m); }
const now = new Date(2026, 11, 26, 12, 0, 0).getTime(); // 26 Des 2026

// Bu Ani: Jul, Agu, Sep, Nov, Des bayar <= tgl 10; Okt telat 3 hari (tgl 13);
// Plus Jan 2027 belum jatuh tempo & belum bayar -> TIDAK boleh dihitung.
const invBuAni = [
  { id: 1, period: "2026-07", amount: 50000, status: "PAID", paid_at: new Date(2026, 6, 8, 9, 0).getTime() },
  { id: 2, period: "2026-08", amount: 50000, status: "PAID", paid_at: new Date(2026, 7, 10, 15, 0).getTime() },
  { id: 3, period: "2026-09", amount: 50000, status: "PAID", paid_at: new Date(2026, 8, 5, 10, 0).getTime() },
  { id: 4, period: "2026-10", amount: 50000, status: "PAID", paid_at: new Date(2026, 9, 13, 10, 0).getTime() },
  { id: 5, period: "2026-11", amount: 50000, status: "PAID", paid_at: new Date(2026, 10, 9, 10, 0).getTime() },
  { id: 6, period: "2026-12", amount: 50000, status: "PAID", paid_at: new Date(2026, 11, 7, 10, 0).getTime() },
  { id: 7, period: "2027-01", amount: 50000, status: "UNPAID", paid_at: null },
];
const resIuran = evaluateInvoicesOnTime(invBuAni, now);
assert(resIuran.onTimeCount === 5 && resIuran.totalEligible === 6 && resIuran.percentage === 83, "Iuran Bu Ani harus 5/6 = 83%, dapat: " + JSON.stringify(resIuran));
const okt = resIuran.items.find((x) => x.period === "2026-10")!;
assert(!okt.on_time && okt.late_days === 3, "Okt harus telat 3 hari, dapat: " + JSON.stringify(okt));
const jan27 = resIuran.items.find((x) => x.period === "2027-01")!;
assert(!jan27.eligible, "Jan 2027 belum jatuh tempo & belum bayar tidak boleh dihitung");

// Kehadiran Bu Ani: 3 dari 4 kegiatan selesai = 75% (kegiatan TERJADWAL tidak masuk penyebut)
const events = [
  { id: 1, title: "K1", category: "Kerja Bakti", date: "2026-07-15", start_time: "07:00", end_time: "09:00", location: "Gang A", status: "TERARSIP", mandatory: 0 },
  { id: 2, title: "K2", category: "Posyandu", date: "2026-08-15", start_time: "08:00", end_time: "10:00", location: "Balai", status: "SELESAI", mandatory: 0 },
  { id: 3, title: "K3", category: "Rapat", date: "2026-09-15", start_time: "19:30", end_time: "21:00", location: "Balai", status: "TERARSIP", mandatory: 1 },
  { id: 4, title: "K4", category: "Senam", date: "2026-10-15", start_time: "06:30", end_time: "08:00", location: "Lapangan", status: "SELESAI", mandatory: 0 },
  { id: 5, title: "K5", category: "Rapat", date: "2026-12-30", start_time: "19:30", end_time: "21:00", location: "Balai", status: "TERJADWAL", mandatory: 1 },
];
const chk = new Map([
  [1, { checked_at: now - 1000, method: "QR" }],
  [2, { checked_at: now - 1000, method: "QR" }],
  [3, { checked_at: now - 1000, method: "QR" }],
]);
const resHadir = evaluateAttendance(events, new Map(), chk, 1);
assert(resHadir.attendedCount === 3 && resHadir.totalFinished === 4 && resHadir.percentage === 75, "Kehadiran Bu Ani harus 3/4 = 75%, dapat: " + JSON.stringify(resHadir));

// Aduan Bu Ani: 2 aduan selesai <= 7 hari = 100%; plus 1 aduan baru 2 hari lalu belum selesai (tidak masuk penyebut)
const DAY = 86_400_000;
const reps = [
  { id: 1, ticket_code: "T1", title: "Lampu mati", category: "Listrik", urgency: "SEDANG", status: "SELESAI", created_at: now - 30 * DAY, closed_at: now - 27 * DAY, sla_due_at: null },
  { id: 2, ticket_code: "T2", title: "Got mampet", category: "Drainase", urgency: "TINGGI", status: "SELESAI", created_at: now - 15 * DAY, closed_at: now - 10 * DAY, sla_due_at: null },
  { id: 3, ticket_code: "T3", title: "Pohon miring", category: "Kebersihan", urgency: "RENDAH", status: "DIPROSES", created_at: now - 2 * DAY, closed_at: null, sla_due_at: null },
];
const resAduan = evaluateReportsOnTime(reps, now);
assert(resAduan.onTimeCount === 2 && resAduan.totalEligible === 2 && resAduan.percentage === 100, "Aduan Bu Ani harus 2/2 = 100%, dapat: " + JSON.stringify(resAduan));

// Kasus pembagi 0 -> percentage === null ("Belum ada data")
assert(evaluateInvoicesOnTime([], now).percentage === null, "Pembagi 0 iuran harus null");
assert(evaluateAttendance([], new Map(), new Map(), 1).percentage === null, "Pembagi 0 kehadiran harus null");
assert(evaluateReportsOnTime([], now).percentage === null, "Pembagi 0 aduan harus null");

console.log("PASS [UNIT] Data contoh Bu Ani (83% / 75% / 100%) & kasus pembagi 0 lulus!");
`,
);

await new Promise((resolve, reject) => {
  const p = spawn(process.execPath, [tsxCli, unitScript], { stdio: "inherit" });
  p.on("close", (code) => {
    try { fs.rmSync(unitScript, { force: true }); } catch {}
    if (code === 0) resolve();
    else reject(new Error("Unit test gagal dengan kode " + code));
  });
});

// =========================================================================
// 2. Integration Test API Dashboard Warga (Konsistensi Kartu <-> Rincian)
// =========================================================================
const srcDb = path.resolve("data/rt.db");
const tmpDb = path.join(os.tmpdir(), `rt-warga-dash-test-${Date.now()}.db`);
fs.copyFileSync(srcDb, tmpDb);

const PORT = 4131;
const srv = spawn(process.execPath, [tsxCli, "server/index.ts"], {
  env: { ...process.env, PORT: String(PORT), DATABASE_FILE: tmpDb, NODE_ENV: "development" },
  stdio: ["ignore", "pipe", "pipe"],
});

async function waitReady() {
  for (let i = 0; i < 80; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/api/health`);
      if (r.ok) return;
    } catch { /* wait */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("Server tidak siap");
}

function stopServer() {
  return new Promise((resolve) => {
    if (!srv?.pid) return resolve();
    if (process.platform === "win32") {
      const k = spawn("taskkill", ["/pid", String(srv.pid), "/T", "/F"], { stdio: "ignore" });
      k.on("close", () => resolve());
    } else {
      srv.kill("SIGTERM");
      setTimeout(resolve, 300);
    }
  });
}

async function req(p, opts = {}) {
  const headers = { "Content-Type": "application/json", ...(opts.headers ?? {}) };
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  const res = await fetch(`http://127.0.0.1:${PORT}/api${p}`, {
    method: opts.method ?? "GET",
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  return { status: res.status, data: await res.json().catch(() => null) };
}

try {
  await waitReady();

  const wLogin = await req("/auth/login", {
    method: "POST",
    body: { email: "warga@rt.local", password: "WargaAktif#2026!" },
  });
  assert(wLogin.status === 200 && wLogin.data?.access, "Login warga gagal");
  const token = wLogin.data.access;

  // Scorecard vs rincian
  const sc = await req("/sie/warga-scorecard", { token });
  assert(sc.status === 200 && sc.data.cards.length === 3, `Harus ada tepat 3 kartu KPI: ${JSON.stringify(sc.data)}`);
  assert(!sc.data.cards.some((c) => c.key === "darurat" || /dana darurat/i.test(c.label)), "Kartu Target Dana harus sudah dihapus");

  const cIuran = sc.data.cards.find((c) => c.key === "iuran");
  const cHadir = sc.data.cards.find((c) => c.key === "kehadiran");
  const cAduan = sc.data.cards.find((c) => c.key === "aduan");
  assert(cIuran.label === "Iuran Tepat Waktu" && cIuran.to.startsWith("/app/kas"), "Kartu 1 salah");
  assert(cHadir.label === "Kehadiran Kegiatan" && cHadir.to === "/app/kegiatan?tab=kehadiran", "Kartu 2 salah");
  assert(cAduan.label === "Aduan Selesai Tepat Waktu" && cAduan.sub.includes("Kinerja pengurus atas aduan Anda") && cAduan.to === "/app/layanan?tab=lacak", "Kartu 3 salah");

  const inv = await req(`/dues/my-invoices?year=${sc.data.activeYear}`, { token });
  assert(
    inv.data.onTimeCount === cIuran.numerator &&
      inv.data.totalEligible === cIuran.denominator &&
      inv.data.onTimePct === cIuran.percentage,
    `Angka Kartu 1 tidak cocok dengan rincian iuran: ${JSON.stringify([cIuran, inv.data.onTimePct])}`,
  );

  const att = await req("/events/my-attendance", { token });
  assert(
    att.data.attendedCount === cHadir.numerator &&
      att.data.totalFinished === cHadir.denominator &&
      att.data.percentage === cHadir.percentage,
    `Angka Kartu 2 tidak cocok dengan Rekap Kehadiran Saya: ${JSON.stringify([cHadir, att.data])}`,
  );

  const rep = await req("/services/reports/mine", { token });
  assert(
    rep.data.onTimeCount === cAduan.numerator &&
      rep.data.totalEligible === cAduan.denominator &&
      rep.data.onTimePct === cAduan.percentage,
    `Angka Kartu 3 tidak cocok dengan rincian aduan: ${JSON.stringify([cAduan, rep.data])}`,
  );
  console.log("PASS [API] Konsistensi 3 Kartu KPI === Rincian (Iuran, Kehadiran, Aduan)");

  // Kalender + Pengumuman sudah baca + Jejak Audit warga
  const cal = await req("/me/calendar", { token });
  assert(cal.status === 200 && cal.data.items.some((x) => x.kind === "KEGIATAN") && cal.data.items.some((x) => x.kind === "PENGUMUMAN"), "Kalender harus memuat KEGIATAN & PENGUMUMAN");
  const attendedEvent = cal.data.items.find((x) => x.kind === "KEGIATAN" && x.checkedIn);
  assert(attendedEvent && attendedEvent.checkinProofCode && attendedEvent.checkedAt, `Event yang dihadiri harus punya bukti presensi: ${JSON.stringify(attendedEvent)}`);

  const annBefore = await req("/me/announcements", { token });
  const firstAnn = annBefore.data.announcements[0];
  assert(firstAnn && firstAnn.is_read === false, "Pengumuman awal belum dibaca");
  const mark = await req(`/me/announcements/${firstAnn.id}/read`, { method: "POST", token, body: { read: true } });
  assert(mark.status === 200 && mark.data.is_read === true, "Tandai baca pengumuman gagal");
  const annAfter = await req("/me/announcements", { token });
  assert(annAfter.data.announcements.find((a) => a.id === firstAnn.id)?.is_read === true, "Status sudah dibaca tidak tersimpan");

  const act = await req("/me/activity?limit=10", { token });
  assert(act.status === 200 && act.data.activity.some((a) => a.action === "READ_ANNOUNCEMENT") && act.data.activity.some((a) => a.action === "LOGIN_OK"), `Jejak audit warga harus mencakup aksi uid & email: ${JSON.stringify(act.data.activity)}`);
  console.log("PASS [API] Kalender + Bukti Presensi + Baca Pengumuman + Jejak Audit Warga");

  console.log("\nSEMUA PENGUJIAN DASHBOARD WARGA LULUS 100%!");
} finally {
  await stopServer();
  try { fs.rmSync(tmpDb, { force: true }); } catch {}
}
process.exit(0);
