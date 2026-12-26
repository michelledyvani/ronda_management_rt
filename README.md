# 🏘️ Sistem Manajemen RT Digital

Portal administrasi lingkungan RT terpadu — **full-stack web app** untuk transparansi kas & iuran, layanan surat resmi, aspirasi warga, dan presensi kegiatan ber-QR. Dibangun dari blueprint _"Website Manajemen RT"_ dengan estetika **Civic Clarity** (Light Mode), keamanan berstandar UU PDP, dan dashboard SIE (KPI RAG + Simulator What-If).

Dibangun sebagai **satu service** (Express + React) dengan database **SQLite via sql.js (WebAssembly)** — **tanpa native build / Visual Studio**, jalan di Node versi berapa pun (termasuk Node 24) langsung tanpa compiler. Siap di-host di Render/Railway/VPS mana pun.

---

## ✨ Fitur Utama

**Pengunjung Umum**
- Landing page showcase: 5 fitur, profil lingkungan, benefit 2 peran, katalog surat, galeri kegiatan berwaktu, footer resmi.

**Warga**
- Registrasi 3 tahap: Consent Gate UU PDP → Identitas + Token RT → pencocokan NIK→KK (blind index) tersamar.
- Zero-Clutter Pending Gate (akun terkunci hingga ACC Ketua RT).
- Beranda KPI RAG pribadi, modul Kas (Kalkulator What-If "Bayar Semua" + unggah bukti hash SHA-256 anti-duplikat).
- Transparansi Kas read-only (drill-down 4 pos, tanpa nama warga).
- 3 form multi-step: Keluhan/Laporan (kode tiket unik + pelacakan SLA), Aspirasi (papan dukungan), Surat (6 jenis).
- Kalender terpadu, Kegiatan + RSVP + presensi QR, arsip notulen final, Pusat Keamanan (buka NIK 60 detik + sesi perangkat).

**Ketua RT / Pengurus**
- Login 3 lapis (Password ≥15 + OTP Email + PIN 6 digit), Single Active Session.
- Dashboard SIE: 6 KPI RAG, Today's Focus, tren penagihan, 3 drill-down (finansial/partisipasi/SLA), Simulator What-If agregat, Global Search (Ctrl+K).
- Verifikasi warga (ACC/tolak + buka masking NIK dengan re-auth), manajemen Token Pendaftaran.
- Wizard Buat Iuran 4 tahap, verifikasi bukti bayar (Smart OCR), **Buku Kas Append-Only + Four-Eyes** (> Rp 1.000.000).
- Tindak lanjut 3 jalur (aduan ber-SLA, aspirasi, surat bernomor otomatis ber-QR), kegiatan + QR live, notulen final ber-checksum.
- **Log Audit Berantai SHA-256** (deteksi `INTEGRITY_BREACH`) & saklar **Read-Only Lockdown**.

---

## 🚀 Menjalankan Lokal

Prasyarat: **Node.js ≥ 20** saja. Tidak perlu Visual Studio / build tools / Python — database memakai WebAssembly (sql.js), bukan modul native.

```bash
# 1. Install dependency
npm install

# 2. Siapkan environment (default demo sudah aman)
cp .env.example .env

# 3. Isi database dengan data sintetis (120 KK, 12 bulan 2026)
npm run seed

# 4a. Mode pengembangan (API :4000 + Vite :5173 dengan hot-reload)
npm run dev
#     Buka http://localhost:5173

# 4b. Atau mode produksi (satu server menyajikan API + frontend)
npm run build
npm start
#     Buka http://localhost:4000
```

### 🔑 Akun Demo (dari seeder)

| Peran | Email | Kata Sandi | PIN |
| :-- | :-- | :-- | :-- |
| **Ketua RT** | `ketua@rt.local` | `KetuaRT#2026!Aman` | `135790` |
| **Warga** | `warga@rt.local` | `WargaAktif#2026!` | — |

> Semua login memakai OTP. Karena belum ada email transaksional, **kode OTP tampil otomatis** di layar login (mode demo) dan di konsol server.
> Token pendaftaran untuk menguji alur registrasi: **`RT-DEMO2026`**.

Alur demo yang disarankan: daftar warga baru dengan token → masuk (lihat Pending Gate) → masuk sebagai Ketua RT → ACC warga → kembali, Cek Status → akses penuh.

---

## 🧱 Arsitektur & Tech Stack

```
┌──────────────── Satu Node service ────────────────┐
│  React 19 + Vite + Tailwind v4   →  dist/ (static) │
│  Express 5 (API /api/*)          →  server/        │
│  SQLite (better-sqlite3)         →  data/rt.db     │
└────────────────────────────────────────────────────┘
```

| Lapisan | Teknologi |
| :-- | :-- |
| Front-End | React 19, TypeScript, Vite, Tailwind CSS v4, Zustand, React Router, Recharts, Lucide |
| Back-End | Node.js, Express, Zod (validasi), Helmet, express-rate-limit |
| Keamanan | bcrypt (sandi), JWT akses 15m + Refresh HttpOnly, AES-256-GCM (NIK/KK), HMAC blind index, SHA-256 audit chain, QR dinamis HMAC |
| Database | SQLite via **sql.js** (WASM, murni JS, tanpa native build) — disimpan ke file, 3NF, mudah dimigrasi ke PostgreSQL |

Struktur folder:
```
server/            # Backend
  index.ts         # Entry + wiring + static serve
  db.ts            # Skema SQLite
  crypto.ts        # AES-256-GCM, HMAC, SHA-256, QR token
  chain.ts         # Audit chain + kas append-only
  auth.ts          # JWT / bcrypt
  kpi.ts           # Perhitungan 6 KPI RAG + What-If
  seed.ts          # Data sintetis deterministik
  routes/          # auth, residents, dues, services, events, sie, admin, common
src/               # Frontend (pages/, components/, store/, api/)
```

---

## ☁️ Deploy ke Hosting Gratis

### Opsi A — Satu Service di Render (paling cepat)
1. Push repo ini ke GitHub.
2. Render → **New → Blueprint** → pilih repo (membaca `render.yaml`), atau **New → Web Service** manual:
   - Build: `npm install && npm run build && npm run seed`
   - Start: `npm start`
3. Set Environment Variables (lihat `.env.example`). Hasilkan `NIK_ENCRYPTION_KEY`:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
4. Deploy. Satu URL menyajikan frontend + API.

> ⚠️ **Catatan SQLite di free tier**: disk Render free bersifat ephemeral — data ter-reset saat redeploy/restart (set `DATABASE_FILE=/tmp/rt.db`). Cocok untuk demo/capstone. Untuk data permanen, gunakan PostgreSQL (opsi B) atau Render Persistent Disk (berbayar).

### Opsi B — Frontend (Vercel) + Backend (Render) + PostgreSQL (Neon/Supabase)
Sesuai blueprint Bab 11. Langkahnya:
- Pecah backend sebagai service tersendiri; set `CORS` ke domain Vercel.
- Ganti layer `server/db.ts` ke PostgreSQL (mis. `pg` + Neon) — skema di `db.ts` sudah 3NF dan mudah dipetakan.
- Frontend: deploy folder ini ke Vercel, set proxy/`VITE_API_URL` ke domain backend.
- Email OTP: isi `RESEND_API_KEY` agar OTP dikirim via email (bukan ditampilkan di layar).

---

## 🔐 Catatan Keamanan (produksi)
- **Ganti semua secret** di `.env` dengan nilai acak panjang. Jangan commit `.env`.
- `NIK_ENCRYPTION_KEY` wajib 32 byte (64 hex). Kehilangan kunci = NIK/KK tidak bisa didekripsi.
- Aktifkan HTTPS (wajib untuk kamera QR, cookie Secure, Web Crypto).
- Default demo memakai bcrypt & kunci dev; untuk produksi pertimbangkan Argon2id dan manajemen kunci (KMS/secret manager).
- OTP mode demo dikembalikan di respons API — hilangkan dengan mengisi kredensial email (`RESEND_API_KEY`).

---

## 📜 Skrip npm
| Perintah | Fungsi |
| :-- | :-- |
| `npm run dev` | Dev server (API + Vite, hot-reload) |
| `npm run seed` | Isi/atur ulang database dengan data sintetis |
| `npm run build` | Build frontend ke `dist/` |
| `npm start` | Jalankan server produksi (API + static) |
| `npm run typecheck` | Pemeriksaan tipe TypeScript |

---

## 🛠️ Troubleshooting

**`npm install` gagal dengan `better-sqlite3` / `node-gyp` / "Could not find Visual Studio" / EPERM (Windows):**
Versi ini sudah TIDAK memakai `better-sqlite3` (modul native). Jika kamu pernah install versi lama dan error, bersihkan dulu lalu install ulang:
```powershell
# dari folder proyek
rmdir /s /q node_modules      # PowerShell: Remove-Item -Recurse -Force node_modules
del package-lock.json         # PowerShell: Remove-Item package-lock.json
npm install
```
Tidak diperlukan Visual Studio, Python, maupun build tools apa pun.

**Port 4000/5173 sudah dipakai:** ubah `PORT` di `.env` (backend) atau jalankan satu per satu.

---

Dibangun mengikuti blueprint _Sistem Manajemen RT Digital_ — UI/UX Civic Clarity, Keamanan Sistem Informasi (UU PDP), dan Sistem Informasi Eksekutif (SIE).
