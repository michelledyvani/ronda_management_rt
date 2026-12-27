/**
 * Uji Non-Fungsional Performa (Latensi p50 / p95 / Max & Throughput).
 * Jalankan: npm run test:perf
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { spawn } from "node:child_process";

const PORT = 4149;
const BASE = `http://127.0.0.1:${PORT}/api`;
const TMP_DB = path.join(os.tmpdir(), `rt-perf-test-${Date.now()}.db`);
fs.copyFileSync(path.resolve("data/rt.db"), TMP_DB);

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

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return Number(sorted[idx].toFixed(2));
}

async function bench(label, url, token, iterations = 25) {
  const times = [];
  let errors = 0;
  const tStart = performance.now();
  for (let i = 0; i < iterations; i++) {
    const t0 = performance.now();
    const res = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
    await res.text();
    const dt = performance.now() - t0;
    times.push(dt);
    if (!res.ok) errors++;
  }
  const totalSec = (performance.now() - tStart) / 1000;
  times.sort((a, b) => a - b);
  const p50 = percentile(times, 50);
  const p95 = percentile(times, 95);
  const max = Number(times[times.length - 1].toFixed(2));
  const rps = Number((iterations / totalSec).toFixed(1));
  console.log(`PERF [${label}] n=${iterations} | err=${errors} | p50=${p50}ms | p95=${p95}ms | max=${max}ms | ${rps} req/s`);
  if (errors > 0 || p95 > 500) {
    throw new Error(`Target performa gagal pada ${label}: err=${errors}, p95=${p95}ms`);
  }
}

async function main() {
  const srv = spawn(process.execPath, ["node_modules/tsx/dist/cli.mjs", "server/index.ts"], {
    env: { ...process.env, PORT: String(PORT), DATABASE_FILE: TMP_DB, NODE_ENV: "development" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  try {
    await waitHealth();
    const loginRes = await fetch(`${BASE}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "warga@rt.local", password: "WargaAktif#2026!" }),
    }).then((r) => r.json());

    const k1 = await fetch(`${BASE}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "ketua@rt.local", password: "KetuaRT#2026!Aman" }),
    }).then((r) => r.json());
    const k2 = await fetch(`${BASE}/auth/verify-second-factor`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ challengeToken: k1.challengeToken, pin: "135790", otp: k1.otp_dev }),
    }).then((r) => r.json());

    await bench("GET /api/health", `${BASE}/health`, null, 30);
    await bench("GET /api/public/stats", `${BASE}/public/stats`, null, 25);
    await bench("GET /api/me/home (Warga)", `${BASE}/me/home`, loginRes.access, 20);
    await bench("GET /api/sie/kpis (Ketua RT)", `${BASE}/sie/kpis`, k2.access, 20);
    console.log("\nUJI PERFORMA LULUS (0% error, seluruh endpoint p95 < 500ms)!");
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
