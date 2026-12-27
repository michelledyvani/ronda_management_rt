# FILE 10 — PROMPT PENGECEKAN AKHIR, PENYAMBUNGAN LINTAS MODUL & KESIAPAN MAZE (SIAP TEMPEL)

> **Prasyarat:** Jalankan prompt ini **terakhir** setelah seluruh File `00` sampai `09` selesai dibangun di file Figma **`RONDA — Sistem Manajemen RT (Prototype Maze)`**.

--- MULAI PROMPT ---

## 1. TUJUAN PENGECEKAN AKHIR
Anda adalah Principal Design QA & Usability Prototype Engineer di Figma. Lakukan:
1. **Penyambungan seluruh alur lintas modul** secara terpisah 100% untuk **jalur Laptop (`1440 × 900 px`)** dan **jalur Mobile (`390 × 844 px`)**.
2. **Audit seluruh tautan, modal, tombol Kembali/Tutup, dan penghapusan jalan buntu (*dead ends*).**
3. **Audit kepatuhan 100% terhadap `00 · Design System`** (Variables, Text Styles, Auto Layout, Instance tanpa Detach, tanpa warna/ukuran liar).
4. **Audit kelengkapan terhadap `INVENTARIS.md`** untuk keempat peran (Publik, Warga Pending/Ditolak, Warga Aktif, Ketua RT).
5. **Validasi 19 pasang Flow Maze** (19 flow Laptop + 19 flow Mobile terpisah) serta dokumentasi catatan copywriting dan asumsi.

---

## 2. PENYAMBUNGAN PROTOTYPE LINTAS MODUL (DUA GRAFIK TERPISAH: LAPTOP & MOBILE)

> **ATURAN KERAS:** Lakukan seluruh sambungan di bawah ini **dua kali secara terpisah**: sekali untuk seluruh halaman `Laptop/*` (`01..09 · Laptop`) dan sekali untuk seluruh halaman `Mobile/*` (`01..09 · Mobile`). **PASTIKAN 0 (NOL) garis prototype melintas antara Laptop dan Mobile.**

### 2.1 Sambungan Masuk & Keluar (Semua Peran)
- `Auth/Masuk/Terisi` (klik `Masuk` jalur Warga Aktif) → `Warga/Beranda/Default` (`Dissolve 150ms`)
- `Auth/Masuk2FA/Terisi` (klik `Verifikasi & Masuk` jalur Ketua RT) → `Ketua/Beranda/BerandaDefault` (`Dissolve 150ms`)
- `Auth/DaftarStep2/Terisi` (klik `Verifikasi OTP`) → `Pending/Menunggu/Default` (`Dissolve 150ms`)
- Semua `ModalKeluar > Ya, Keluar` (baik Warga maupun Ketua RT) → `Auth/Masuk/Kosong` (`Dissolve 150ms`)
- `Pending/Menunggu/Default > Keluar` & `Pending/Ditolak/Default > Keluar` → `Auth/Masuk/Kosong`

### 2.2 Sambungan Navigasi Global Warga (Sidebar Laptop / Bottom Nav + Drawer Mobile)
Sambungkan pada **semua halaman Warga Aktif**:
- `Beranda` → `Warga/Beranda/Default`
- `Kas & Iuran` → `Warga/Kas/TagihanSaya/Default`
- `Layanan` → `Warga/Layanan/Step1Kosong`
- `Kegiatan` → `Warga/Kegiatan/KegiatanAktif`
- `Kalender Terpadu` *(Sidebar / Mobile Drawer)* → `Warga/Kalender/Bulan`
- `Profil` → `Warga/Profil/ProfilDefault`

### 2.3 Sambungan Drilldown Beranda Warga → Modul Tujuan
- `Bayar Semua →` & `Aksi Cepat: Bayar Iuran` & KPI `Iuran Tepat Waktu` → `Warga/Kas/TagihanSaya/Default`
- `Aksi Cepat: Transparansi Kas` → `Warga/Kas/Transparansi6Bulan`
- `Aksi Cepat: Lapor Aduan` & KPI `Aduan Selesai Tepat Waktu` → `Warga/Layanan/Step1Kosong`
- `Aksi Cepat: Ajukan Surat` → `Warga/Layanan/SuratDefault`
- KPI `Kehadiran Kegiatan` → `Warga/Kegiatan/RekapKehadiran`
- Kalender `Buka Lengkap →` → `Warga/Kalender/Bulan`
- Banner Kegiatan Live `Presensi Sekarang` → `Warga/Kegiatan/KegiatanAktif`

### 2.4 Sambungan Navigasi Global Ketua RT (Sidebar Laptop / Bottom Nav + Drawer Mobile)
Sambungkan pada **semua halaman Ketua RT**:
- `Beranda` → `Ketua/Beranda/BerandaDefault`
- `Verifikasi Warga` → `Ketua/Warga/AntrianDefault`
- `Kas & Iuran` → `Ketua/Iuran/VerifDefault`
- `Tindak Lanjut` → `Ketua/Layanan/AduanDefault`
- `Kegiatan` → `Ketua/Kegiatan/KegiatanAkanDatang`
- `Kalender` *(Sidebar / Mobile Drawer)* → `Ketua/Kalender/KalenderBulan`
- `Token Pendaftaran` *(Sidebar / Mobile Drawer)* → `Ketua/Token/TokenDefault`
- `Buku Kas & Audit` *(Sidebar / Mobile Drawer)* → `Ketua/Kas/KasKantongDefault`
- `Riwayat Aktivitas` *(Sidebar / Mobile Drawer)* → `Ketua/Audit/AuditDefault`
- `Pengaturan` *(Sidebar / Mobile Drawer)* → `Ketua/Pengaturan/PengaturanDefault`

### 2.5 Sambungan Drilldown Beranda Ketua RT → Modul Tujuan
- 5 Kartu `Perlu Ditindaklanjuti`:
  1. `Warga menunggu disetujui` → `Ketua/Warga/AntrianDefault`
  2. `Bukti bayar perlu verifikasi` → `Ketua/Iuran/VerifDefault`
  3. `Laporan perlu ditindak` & pil `laporan mendesak` → `Ketua/Layanan/AduanDefault`
  4. `Aspirasi baru perlu ditanggapi` → `Ketua/Layanan/AspirasiDefault`
  5. `Permohonan surat menunggu` → `Ketua/Layanan/SuratDefault`
- 6 Kartu `Ringkasan Kinerja RT`:
  1. `Iuran Lunas Bulan Ini` → `Ketua/Iuran/StatusBayarDefault`
  2. `KK Menunggak` → `Ketua/Iuran/FilterMenunggak`
  3. `Kas Cukup Untuk` → `Ketua/Kas/KasKantongDefault`
  4. `Dana Darurat` → `Ketua/Kas/KasBukuKantong` (varian Dana Darurat)
  5. `Layanan Tepat Waktu` → `Ketua/Layanan/AduanDefault`
  6. `Kehadiran Warga` → `Ketua/Kegiatan/RekapDefault`
- `ModalGlobalSearch` hasil: `Warga` → `Ketua/Warga/WargaAktifList`; `Aduan` → `Ketua/Layanan/AduanDefault`; `Surat` → `Ketua/Layanan/SuratDefault`; `Kegiatan` → `Ketua/Kegiatan/KegiatanAkanDatang`.

---

## 3. AUDIT KEPATUHAN DESIGN SYSTEM & PROTOTYPE

Jalankan pengecekan menyeluruh berikut dan perbaiki setiap pelanggaran sebelum menandai selesai:

1. **Variables & Styles Audit:**
   - [ ] 0 (nol) warna hex hardcoded di luar Collection `Color Tokens`.
   - [ ] 0 (nol) font di luar `Poppins` dan `Montserrat` (semua angka Rupiah, %, KPI, kode, dan tanggal angka memakai `Montserrat` dengan `Tabular Figures`).
   - [ ] 0 (nol) *Detached Instance* dari komponen `00 · Design System`.
2. **Layout & Responsive Audit:**
   - [ ] Semua frame Laptop tepat `1440 px` lebar dengan viewport scroll `1440 × 900 px`; semua frame Mobile tepat `390 px` lebar dengan viewport scroll `390 × 844 px`.
   - [ ] Tidak ada bingkai browser, status bar HP, notch, atau home indicator OS.
   - [ ] Header sticky dan Bottom Nav Mobile diset `Scroll behavior: Fixed (stay in place)` pada seluruh halaman login.
   - [ ] Area sentuh semua elemen interaktif di Mobile minimal **`44 × 44 px`**.
   - [ ] Semua tombol/kartu interaktif di Laptop memiliki interaksi **`While Hovering`** dan input memiliki state **`Focus`**.
3. **Motion & Anti-Dead-End Audit:**
   - [ ] Nama layer dan hierarki pada setiap pasang frame `Smart Animate` (tab, stepper, akordeon, filter, toggle) identik agar tidak terjadi lompatan layer.
   - [ ] Setiap modal memiliki tombol `X` / `Batal` / `Tutup` / `Kembali` yang benar-benar menutup overlay (`Close Overlay`) dan `Close when clicking outside` aktif.
   - [ ] Mobile Drawer bergeser dari kiri (`Move In Left 220ms`) dan tertutup saat klik `X` atau backdrop.
   - [ ] Tidak ada frame terisolasi (*orphan frame*) atau tombol aktif yang tidak punya aksi di jalur utama Maze.
4. **Keamanan & Privasi Dummy Data Audit:**
   - [ ] 0 (nol) kredensial asli, sandi asli, PIN asli, kotak akun demo, atau banner `Mode development — Simulasi OTP`.
   - [ ] Data dummy konsisten lintas seluruh 9 modul (`Bu Rina / Rina Kartika`, `Blok C No. 14`, `Pak Slamet`, `Rp 24.850.000`, KPI Warga `83% / 75% / 100%`, tiket `ADU-2026-041` & `ADU-2026-035`, surat `018/RT14-RW13/XII/2026`).
   - [ ] Sisi Warga sama sekali tidak memiliki tampilan/tombol lihat NIK atau No. KK.

---

## 4. DAFTAR LENGKAP 19 TUGAS MAZE (TERPISAH LAPTOP & MOBILE)

Buat **Flow Starting Point** bernama jelas di Figma untuk masing-masing platform (total 19 starting point Laptop + 19 starting point Mobile):

| No | Modul | Nama Flow Starting Point (Suffix `Laptop` / `Mobile`) | Titik Awal | Frame Sukses |
|---|---|---|---|---|
| 1 | 01 | `M01 · Daftar Warga pakai Kode Undangan` | `Landing/Default` | `Pending/Menunggu/Default` |
| 2 | 01 | `M02 · Lupa Kata Sandi (Reset OTP)` | `Auth/Masuk/Kosong` | `Auth/LupaSandiStep2/Sukses` |
| 3 | 01 | `M03 · Pengajuan Ganti Nomor HP Tatap Muka` | `Auth/Masuk/Kosong` | `Auth/GantiHP/Selesai` |
| 4 | 02 | `M04 · Baca Pengumuman & Cek KPI Kehadiran` | `Warga/Beranda/Default` | `Warga/Kegiatan/RekapKehadiran` |
| 5 | 02 | `M05 · Buka Kalender Lengkap Mode Daftar` | `Warga/Beranda/Default` | `Warga/Kalender/Daftar` |
| 6 | 03 | `M06 · Bayar Iuran Terlambat via QRIS` | `Warga/Kas/TagihanSaya/Default` | `Warga/Kas/TagihanSaya/BayarSukses` |
| 7 | 03 | `M07 · Cek Tren Kas 1 Tahun & Bukti Pengeluaran` | `Warga/Kas/TagihanSaya/Default` | `Warga/Kas/ModalBuktiPengeluaran` |
| 8 | 04 | `M08 · Kirim Laporan Anonim 4 Tahap & Cek Detail` | `Warga/Layanan/Step1Kosong` | `Warga/Layanan/ModalDetailLaporan` |
| 9 | 04 | `M09 · Setujui Aspirasi 1x & Lihat Surat Terbit` | `Warga/Layanan/AspirasiDefault` | `Warga/Layanan/ModalLetterView` |
| 10 | 05 | `M10 · Presensi Kode & Baca Notulen Rekap` | `Warga/Kegiatan/KegiatanAktif` | `Warga/Kegiatan/ModalDetailSelesai` |
| 11 | 05 | `M11 · Cek Keluarga & Putus Sesi Perangkat Lain` | `Warga/Profil/ProfilDefault` | `Warga/Profil/ModalPutusSesi` |
| 12 | 06 | `M12 · Setujui Warga COCOK & Buka NIK Warga Aktif` | `Ketua/Beranda/BerandaDefault` | `Ketua/Warga/ModalDetailNIKTerbuka60d` |
| 13 | 06 | `M13 · Buat Kode Undangan Sekali Tampil` | `Ketua/Token/TokenDefault` | `Ketua/Token/ModalKodeTampilSekali` |
| 14 | 07 | `M14 · Setujui Bukti Cocok Otomatis (1x PIN) & Cek Manual` | `Ketua/Iuran/VerifDefault` | `Ketua/Iuran/ModalCekManual` |
| 15 | 07 | `M15 · Buka Buku Transaksi Kantong & Catat Transaksi` | `Ketua/Kas/KasKantongDefault` | `Ketua/Kas/ModalCatatTransaksi` |
| 16 | 08 | `M16 · Tangani Aduan hingga Diproses (PJ & Estimasi)` | `Ketua/Layanan/AduanDefault` | `Ketua/Layanan/ModalDetailDiproses` |
| 17 | 08 | `M17 · Terbitkan Surat Pengantar SKCK dengan PIN` | `Ketua/Layanan/SuratDefault` | `Ketua/Layanan/ModalLetterView` |
| 18 | 09 | `M18 · Buat Kegiatan 1 Halaman & Lengkapi Notulen` | `Ketua/Kegiatan/KegiatanAkanDatang` | `Ketua/Kegiatan/ModalLengkapiNotulen` |
| 19 | 09 | `M19 · Cek Keaslian Riwayat Aktivitas & Ekspansi Login` | `Ketua/Audit/AuditDefault` | `Ketua/Audit/AuditDetailEkspansi` |

---

## 5. CATATAN COPYWRITING WEBSITE & ASUMSI (LAPORKAN DI HALAMAN `99 · Notes & QA` DI FIGMA)

Buat 1 frame dokumentasi ringkas di halaman `99 · Notes & QA` berisi catatan berikut:

### 5.1 Teks Inggris / Teknis / Inkonsistensi dari Website (Dipertahankan Verbatim + Usulan)
1. **`Ctrl K`** pada tombol pencarian Ketua RT (Laptop) — singkatan keyboard standar; usulan: tambahkan tooltip `"Pintasan papan ketik Ctrl+K"`.
2. **`Backup`** pada Pengaturan Keamanan Ketua RT — istilah Inggris; usulan: ganti ke `"Cadangan Data"`.
3. **`AES-256-GCM`, `IV`, `AuthTag`, `Caesar`, `Vigenere`, `Hybrid`** pada Lab Kriptografi Ketua RT — istilah teknis akademis Keamanan SI; usulan: beri keterangan pendamping Bahasa Indonesia (`Kunci Acak (IV)`, `Tanda Integritas (AuthTag)`).
4. **`Mode development — Simulasi OTP`** di `Login.tsx` & `Register.tsx` — khusus mode dev, sengaja **tidak** dimasukkan ke frame Maze produksi.
5. **`PreviewBanner`** (`Mode pratinjau...`) di `Layout.tsx` — kode tidak terjangkau karena router selalu mengarahkan warga non-aktif ke `/pending`; tidak dibuatkan frame terpisah.
6. **Ukuran tombol ikon header/drawer (`40–42 px` di kode CSS):** pada prototype Mobile dinaikkan area sentuhnya menjadi **`44 × 44 px`** sesuai standar aksesibilitas sentuh.

### 5.2 Asumsi Prototype Maze
- **Input teks/angka:** disimulasikan dengan klik kolom → transisi `Smart Animate` ke frame terisi data dummy + tombol utama aktif (karena Figma prototype tidak mendukung input teks bebas).
- **Iframe Streamlit (`Prediksi Kas RT` di `/rt` & `Dasbor Analitik RT` di `/rt/kas`):** dirender sebagai komponen Figma statis/interaktif yang menyerupai layout Streamlit aktual agar tidak blank saat uji Maze.
- **Kamera QR & Unggah File (`PhotoInput`):** klik `Ambil Kamera` / `Unggah Foto` langsung menukar ke state `PhotoInput/Filled` dengan foto dummy.

--- SELESAI PROMPT ---
