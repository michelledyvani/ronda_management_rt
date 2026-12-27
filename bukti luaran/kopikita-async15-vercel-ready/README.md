# KopiKita — Tugas Kelompok Async 15 (Siap Deploy Vercel Async 17)

Kumpulan **3 halaman utama UI React responsif** bertema kedai kopi **KopiKita** yang disusun modular untuk tugas kelompok **Async 15** dan langsung siap diunggah ke **Vercel** pada **Async 17** (lengkap dengan `vercel.json`).

## 3 Halaman Utama & Komponen Modular
1. **Beranda (`/` — `HomePage.jsx`):** Hero profil KopiKita, 3 keunggulan, jam buka, lokasi, & CTA.
2. **Katalog Menu (`/katalog` — `CatalogPage.jsx`):** Filter kategori, pencarian, kartu menu `<MenuCard />`, serta simulasi `<LoadingState />` & `<ErrorState onRetry />`.
3. **Pesan & Kontak (`/pesan` — `OrderPage.jsx`):** Form pemesanan responsif + validasi error + estimasi diskon 10% (≥ Rp50.000) + kartu kontak kedai.

## Cara Menjalankan Lokal
```bash
cd kopikita-async15-vercel-ready
npm install
npm run dev
```

## Panduan Singkat Deploy ke Vercel (Untuk Async 17)
1. Unggah folder `kopikita-async15-vercel-ready` ke repositori GitHub kelompok (`git init` → `git add .` → `git commit` → `git push`).
2. Masuk ke [vercel.com](https://vercel.com), klik **Add New → Project**, lalu pilih repositori tersebut.
3. Pastikan pengaturan: **Framework Preset: Vite**, **Build Command: `npm run build`**, **Output Directory: `dist`**.
4. Klik **Deploy** — berkas `vercel.json` sudah disiapkan agar routing SPA tetap aman saat halaman di-refresh.
