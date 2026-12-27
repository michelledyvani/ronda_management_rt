# Daftar Kekurangan & Kelengkapan Data — BAB III Laporan Magang

Dokumen ini mencatat seluruh bagian yang sengaja ditandai `[ISI]` atau `[BELUM ADA]` pada [BAB_III_Hasil.docx](BAB_III_Hasil.docx) karena datanya tidak tersedia di repositori kode maupun hasil tes lokal, agar laporan tetap jujur dan akurat.

---

## 1. Bagian Bertanda `[ISI]` (Perlu Diisi Data Administrasi / Logbook Magang Anda)

| No | Lokasi pada `BAB_III_Hasil.docx` | Placeholder | Cara Melengkapi |
|---|---|---|---|
| 1 | Subbab III.1 Paragraf 1 | `[ISI: nama instansi/mitra magang]` | Isi nama resmi instansi/mitra PLK atau lingkungan RT mitra sesuai surat tugas magang. |
| 2 | Subbab III.1 Paragraf 1 | `[ISI: tanggal mulai sampai tanggal selesai magang]` | Isi rentang tanggal pelaksanaan PLK resmi sesuai surat penugasan dan logbook. |
| 3 | Tabel 2 (Kolom Minggu ke-) | `[ISI: tanggal]` (Minggu 1–12) | Isi tanggal riil setiap rentang 2 minggu sesuai catatan logbook resmi Anda. |
| 4 | Tabel 2 (Kolom Jumlah Jam & Total) | `[ISI]` | Isi jumlah jam riil per 2 minggu dan total jam PLK sesuai logbook yang ditandatangani pembimbing. |
| 5 | Tabel 2 (Minggu 11–12, Kolom Bukti Luaran) | `[ISI: masukan pembimbing]` | Isi ringkasan masukan/catatan resmi dari pembimbing lapangan atau dosen pembimbing. |
| 6 | Tabel 2 (Baris Total, Kolom Bukti Luaran) | `[ISI: tautan repositori]` | Tempelkan tautan repositori GitHub resmi proyek RONDA Anda. |
| 7 | Tabel 3 s.d. Tabel 7 (Kolom Jam Kegiatan & Total Jam) | `[ISI]` | Isi pembagian jam kegiatan yang ekuivalen untuk kelima mata kuliah (UI/UX Product, SIE, Keamanan SI, Testing & Implementasi, Pemrograman Frontend & Backend) beserta total jam masing-masing sesuai aturan konversi prodi. |

---

## 2. Bagian Bertanda `[BELUM ADA]` (Bukti/Uji Eksternal yang Belum Dieksekusi)

| No | Mata Kuliah & CPMK | Item yang Masih `[BELUM ADA]` | Tindakan yang Disarankan untuk Melengkapi |
|---|---|---|---|
| 1 | UI/UX Product (`UIUX-04`) | Wawancara lapangan langsung dengan warga & pengurus RT | Lakukan wawancara menggunakan panduan pada `luaran/Sprint-01/T-04_*.docx`, lalu rangkum hasil anonimnya (tanpa NIK/foto KTP). |
| 2 | UI/UX Product (`UIUX-04`) & Testing (`TI-02`) | Eksekusi *prototype* Figma & laporan *usability testing* **Maze** + skor SUS | Jalankan prompt `figma-prompts/00..10`, tautkan ke proyek Maze (Laptop & Mobile terpisah), uji minimal 5 responden, lalu simpan laporan Direct Success Rate & Heatmap. |
| 3 | UI/UX Product (`UIUX-02`) & Testing (`TI-02`) | Audit aksesibilitas otomatis menggunakan **WAVE**, **axe-core**, dan **Chrome Lighthouse** (Desktop & Mobile) | Jalankan ekstensi WAVE & Lighthouse Incognito pada `/`, `/masuk`, `/app`, `/rt`, serta jalankan `@axe-core/playwright`. |
| 4 | SIE (`SIE-02`, `SIE-03`) | Koneksi *live* Streamlit Cloud ke `data/rt.db` & tangkapan layar grafik Streamlit daring penuh | Jalankan Streamlit lokal atau pastikan kedua app di Streamlit Cloud aktif, lalu ambil screenshot grafik proyeksi What-If dan 4 tab Dasbor Analitik yang terisi penuh. |
| 5 | SIE (`SIE-04`) | Sampel berkas hasil unduh CSV & pratinjau cetak PDF | Klik tombol `Ekspor CSV` dan `Cetak / PDF` pada `/rt/kas` & `/rt/iuran?tab=status`, lalu lampirkan screenshot file hasilnya. |
| 6 | Keamanan SI (`KSI-01`) | Pengujian pengiriman OTP produksi menggunakan `RESEND_API_KEY` | Konfigurasikan `RESEND_API_KEY` aktif pada lingkungan staging/produksi dan uji penerimaan email OTP. |
| 7 | Keamanan SI (`KSI-06`) | Uji pemulihan (*restore*) berkas backup `.db` fisik pada server terpisah | Unduh berkas `.db` dari `/rt/profil`, cocokkan checksum SHA-256, dan uji jalankan ulang server memakai berkas backup tersebut. |
| 8 | Keamanan SI (`KSI-07`, `KSI-08`) & Testing (`TI-02`) | Pemindaian **OWASP ZAP** (lokal `http://127.0.0.1:4000`) & hasil **`npm audit`** daring | Jalankan `npm audit --omit=dev` saat terhubung internet dan jalankan OWASP ZAP Baseline Scan hanya ke server lokal `http://127.0.0.1:4000`. |
| 9 | Testing (`TI-01`, `TI-02`) | Suite **Vitest** (*unit test*), **Supertest** (API), **Postman/Newman** report, **Playwright** E2E, dan uji beban **k6** | Gunakan skrip siap pakai yang sudah disiapkan pada `luaran/Sprint-06/T-72..T-80`, jalankan saat paket terpasang, lalu simpan laporan HTML/screenshot-nya. |
| 10 | Frontend-Backend (`FB-04`) | Pustaka **ORM** (Prisma / Drizzle / Sequelize) | Proyek secara sadar menggunakan `sql.js` + *parameterized SQL* (33 tabel relasional 3NF dengan `FOREIGN KEY`); cantumkan penjelasan arsitektur ini saat sidang bila ditanya dosen. |
| 11 | Frontend-Backend (`FB-06`) | Bukti tangkapan layar *workflow* **GitHub Actions** hijau daring & URL *deployment* HTTPS **Render** | Lakukan `git push` ke GitHub agar `.github/workflows/ci.yml` berjalan otomatis, lalu *deploy* via `render.yaml` dan cek `/api/health` pada URL HTTPS. |

---

## 3. Daftar Gambar Tambahan yang Belum Bisa Diambil (Opsional untuk Memperkaya BAB III)

Seluruh **19 gambar bernomor urut (`Gambar_1` s.d. `Gambar_19`)** yang dirujuk pada `BAB_III_Hasil.docx` sudah tersedia lengkap di folder `laporan-bab-3/screenshot/`. Gambar tambahan berikut belum bisa diambil secara lokal dan dapat ditambahkan setelah langkah pada Bagian 2 selesai:

1. **Screenshot Kanvas Figma & Laporan Maze** (Direct Success Rate, Misclick Rate, Heatmap, skor SUS).
2. **Screenshot Laporan WAVE & Chrome Lighthouse** (4 lingkaran skor Performance, Accessibility, Best Practices, SEO untuk Desktop & Mobile).
3. **Screenshot Grafik Streamlit Daring Terisi Penuh** (`Prediksi Kas RT` dengan slider What-If digeser & 4 tab `Dasbor Analitik RT`).
4. **Screenshot Sampel File CSV/PDF** hasil ekspor dari `/rt/kas` dan `/rt/iuran`.
5. **Screenshot Hasil Vitest, Supertest, Postman/Newman HTML Report, Playwright HTML Report, dan k6**.
6. **Screenshot Laporan Alerts OWASP ZAP (lokal) & Output `npm audit`**.
7. **Screenshot Tab GitHub Actions Hijau & Dashboard Render Live (HTTPS)** *(pastikan menyembunyikan tab Environment Variables / Secrets)*.
