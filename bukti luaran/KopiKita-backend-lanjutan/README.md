# KopiKita-backend v2.0 — Keamanan & Fitur Lanjutan Express.js

Kelanjutan dari `KopiKita-backend` (Minggu 6) dengan tambahan lapisan keamanan dan fitur siap produksi.

## Fitur Utama
1. **Keamanan Dasar:** `helmet` (header HTTP aman), `cors` whitelist origin lokal, sanitasi XSS sederhana (`middleware/security.js`), dan konfigurasi `ESLint` (`.eslintrc.json`).
2. **Autentikasi JWT:** `POST /api/auth/login` menerbitkan token JWT (`1h`) dan middleware `verifyToken` mengembalikan HTTP `401` jika token kosong/salah.
3. **Fitur Lanjutan:** Pagination (`GET /api/products?page=1&limit=5`), in-memory caching (`X-Cache: MISS/HIT`, TTL 30 detik + auto-invalidate), konsep validasi unggah file aman (`POST /api/products/:id/photo`), dan dokumentasi **Swagger / OpenAPI 3.0** (`docs/openapi.yaml`).

## Catatan Setup ESLint
```bash
npm install --save-dev eslint
npx eslint --init   # atau gunakan file .eslintrc.json yang sudah tersedia
npm run lint
```

## Panduan Uji Cepat di Postman (Tanpa Token vs Pakai Token)
1. **Tanpa Token (`401 Unauthorized`):**
   - `POST http://localhost:5000/api/products` tanpa header `Authorization` → ditolak dengan HTTP `401`.
2. **Login untuk Mendapatkan Token JWT (`200 OK`):**
   - `POST http://localhost:5000/api/auth/login`
   - Body JSON: `{ "email": "admin@kopikita.id", "password": "kopikita2026" }`
   - Salin nilai `token` dari response.
3. **Pakai Token (`201 Created`):**
   - Buka kembali `POST http://localhost:5000/api/products` → tab **Authorization** → pilih **Bearer Token** → tempel token JWT → kirim body produk → berhasil `201 Created`!
4. **Uji Pagination & Cache:**
   - Panggil `GET http://localhost:5000/api/products?page=1&limit=5` dua kali berturut-turut: panggilan pertama menghasilkan header `X-Cache: MISS`, panggilan kedua `X-Cache: HIT`.
