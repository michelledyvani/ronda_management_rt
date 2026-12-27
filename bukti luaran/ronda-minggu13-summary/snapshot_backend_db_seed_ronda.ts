/**
 * Snapshot Referensi Kode Backend RONDA — Minggu 13
 * Sumber Asli:
 *   - server/db.ts   : Adapter SQLite WebAssembly (sql.js) + 33 tabel inti (+1 tambahan = 34)
 *   - server/seed.ts : Seeder deterministik PRNG mulberry32 (120 KK Gang A-D, 12 bulan 2026)
 *   - server/routes/ : 8 router modular Express + TypeScript + validasi Zod
 *   - docs/openapi.yaml & postman/collections/rt-digital.postman_collection.json
 */

// 1. PRNG Deterministik mulberry32 (dari server/seed.ts:23-32)
export function createMulberry32(seed = 20260101) {
  let state = seed;
  return function rnd(): number {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 2. Registri 8 Router Modular Express + Dokumentasi OpenAPI & Postman
export const BACKEND_MANIFEST = {
  database: {
    engine: "SQLite (sql.js WebAssembly murni JS)",
    coreTables: 33,
    totalCreateTable: 34,
    integrity: "PRAGMA foreign_keys = ON + persistensi atomik (.tmp -> rename)",
    seeder: "server/seed.ts (mulberry32 seed=20260101 · 120 KK Gang A-D · Jan-Des 2026)",
  },
  routers: [
    "server/routes/auth.ts",
    "server/routes/residents.ts",
    "server/routes/dues.ts",
    "server/routes/services.ts",
    "server/routes/events.ts",
    "server/routes/admin.ts",
    "server/routes/sie.ts",
    "server/routes/common.ts",
  ],
  apiDocs: {
    openApiFile: "docs/openapi.yaml",
    liveEndpoint: "/api/docs & /api/openapi.yaml",
    postmanCollection: "postman/collections/rt-digital.postman_collection.json",
  },
  designHandoff: {
    folder: "figma-prompts/",
    promptCount: 11, // 00-design-system.md s.d. 10-pengecekan-akhir.md (+ INVENTARIS.md)
    referenceScreenshots: 96, // Desktop 1440 px & Mobile 390 px
  },
} as const;
