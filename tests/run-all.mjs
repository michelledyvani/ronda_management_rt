/**
 * Runner tunggal untuk seluruh rangkaian pengujian otomatis (`npm test`).
 */
import { spawnSync } from "node:child_process";

const suites = [
  "tests/verify-invite-flow.mjs",
  "tests/verify-unified-login.mjs",
  "tests/verify-warga-dashboard.mjs",
  "tests/verify-layanan-surat.mjs",
  "tests/verify-ketua-platform.mjs",
  "tests/verify-security.mjs",
];

let failed = 0;
for (const file of suites) {
  console.log(`\n==================== ${file} ====================`);
  const res = spawnSync(process.execPath, [file], { stdio: "inherit" });
  if (res.status !== 0) {
    failed++;
    console.error(`GAGAL: ${file} (exit ${res.status})`);
  }
}

console.log(`\n==================== RINGKASAN ====================`);
console.log(`Total suite: ${suites.length} | Lulus: ${suites.length - failed} | Gagal: ${failed}`);
process.exit(failed > 0 ? 1 : 0);
