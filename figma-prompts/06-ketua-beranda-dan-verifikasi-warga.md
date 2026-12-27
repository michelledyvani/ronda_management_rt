# FILE 06 — MODUL KETUA RT: BERANDA, VERIFIKASI DATA WARGA & KODE UNDANGAN (PROMPT SIAP TEMPEL)

> **Prasyarat:** Jalankan **File `00-design-system.md`** terlebih dahulu. Seluruh komponen WAJIB memakai **Instance** dari halaman `00 · Design System`.

--- MULAI PROMPT ---

## 1. PERAN & TUJUAN
- **Peran:** **Ketua RT** (`Pak Slamet / Bapak Slamet Raharjo`, Ketua RT 14 / RW 13).
- **Tujuan:** Membangun kerangka navigasi Ketua RT, **Beranda (`/rt`)**, **Verifikasi & Data Warga (`/rt/warga`)**, dan **Token Pendaftaran / Kode Undangan (`/rt/token`)** pada dua halaman Figma terpisah:
  - `06 · Laptop · Ketua Beranda & Warga` (`1440 × 900 px`)
  - `06 · Mobile · Ketua Beranda & Warga` (`390 × 844 px`)

---

## 2. DAFTAR FRAME, MODAL, URUTAN ELEMEN & PERBEDAAN LAPTOP VS MOBILE

### 2.0 Kerangka Navigasi Ketua RT (Instance dari `00 · Design System`)
- **Laptop (`1440 × 900 px`):**
  - Sidebar kiri tetap (`Nav/Sidebar/Ketua`, `256 px`): Utama (`Beranda`, `Verifikasi Warga`, `Kas & Iuran`, `Tindak Lanjut`, `Kegiatan`), pemisah hairline, Tambahan (`Kalender`, `Token Pendaftaran`, `Buku Kas & Audit`, `Riwayat Aktivitas`, `Pengaturan`), `UserChip` (`SL`, `Pak Slamet`, `Ketua RT`, `LogOut`).
  - Header sticky (`64 px`): Tombol `GlobalSearch` (`Cari warga, aduan, surat, kegiatan...` + `<kbd>Ctrl K</kbd>`), tombol `Type`, `NotifBell`.
- **Mobile (`390 × 844 px`):**
  - Header sticky (`64 px`, `Fixed`): tombol `Menu`, tombol `GlobalSearch` (tanpa `<kbd>Ctrl K</kbd>`), tombol `Type`, `NotifBell`.
  - Bottom Nav tetap (`Nav/BottomBar/Ketua`, `Fixed`): 5 tab rata tengah (center-aligned 1–2 baris): `Beranda`, `Verifikasi Warga`, `Kas & Iuran`, `Tindak Lanjut`, `Kegiatan`.
  - Drawer Mobile (`288 px` geser kiri): seluruh 10 menu + `UserChip`.
- **Modal `GlobalSearch`:** Input pencarian lintas modul + daftar hasil ber-badge (`Warga`, `Aduan`, `Surat`, `Kegiatan`) + state kosong / tidak ditemukan.

### 2.1 Beranda Ketua RT (`/rt`)
- **Frame:** `BerandaDefault`, `ModalGlobalSearch`, `Loading`, `Error` (Laptop & Mobile).
- **Urutan Elemen:**
  1. **Kartu Sapaan Hijau (`Card/HeroEmerald`):** Copywriting ringkas & lega (margin nyaman Laptop & Mobile), `"Halo, Pak Slamet 👋"`, subjudul `"Ada 9 tugas menunggu tindak lanjut Anda hari ini."`, serta pil tombol kanan (di bawah teks pada Mobile) `"2 laporan mendesak >"`.
  2. **Seksi `Perlu Ditindaklanjuti` (5 Kartu terpisah & terarah — BUKAN semuanya menuju Aduan):**
     - Subjudul: `"Ketuk kartu untuk langsung menuju halaman terkait"`.
     - *Laptop:* 5 kolom sejajar (`grid-cols-5`). *Mobile:* Grid 2×2 untuk 4 kartu pertama + 1 kartu lebar penuh untuk kartu ke-5 (persis screenshot).
     - (1) `Warga menunggu disetujui >` (`2`) → `/rt/warga?tab=antrian`
     - (2) `Bukti bayar perlu verifikasi >` (`3`) → `/rt/iuran?tab=verif`
     - (3) `Laporan perlu ditindak >` (`2`) → `/rt/layanan?tab=reports`
     - (4) `Aspirasi baru perlu ditanggapi >` (`1`) → `/rt/layanan?tab=aspirasi`
     - (5) `Permohonan surat menunggu >` (`1`) → `/rt/layanan?tab=surat`
  3. **Seksi `Ringkasan Kinerja RT` (6 Kartu Indikator — klik langsung drilldown):**
     - Subjudul: `"Hijau: sesuai target · Kuning: meleset · Merah: jauh dari target — ketuk kartu untuk melihat rincian"`.
     - Badge status di pojok kanan atas kartu: **`Sesuai Target`** (Aman), **`Perlu Perhatian`** (Waspada), **`Jauh dari Target`** (Bahaya), dan tautan bawah **`Lihat rincian >`**.
     - *Laptop:* Grid 3 kolom × 2 baris (`md:grid-cols-3`). *Mobile:* 1 kolom bertumpuk rapi.
     - (1) **`Iuran Lunas Bulan Ini`**: `89%` (`34/38 KK`, target `≥ 85%`, Hijau) → klik ke `/rt/iuran?tab=status&filter=unpaid`
     - (2) **`KK Menunggak`**: `5,3%` (`2/38 KK ≥ 2 bln`, target `≤ 5%`, Kuning) → klik ke `/rt/iuran?tab=status&filter=overdue`
     - (3) **`Kas Cukup Untuk`**: `7,8 bulan` (`Saldo operasional / rata-rata keluar 6 bln`, target `> 6 bln`, Hijau) → klik ke `/rt/kas`
     - (4) **`Dana Darurat`**: `82%` (`Rp 8,2 jt / Rp 10 jt`, target `≥ 80%`, Hijau) → klik ke `/rt/kas?pocket=darurat`
     - (5) **`Layanan Tepat Waktu`**: `94%` (`Aduan 7 hr · Surat 3 hr kerja · Aspirasi 7 hr`, target `≥ 90%`, Hijau) → klik ke `/rt/layanan`
     - (6) **`Kehadiran Warga`**: `76%` (`KK hadir / KK diundang`, target `≥ 60%`, Hijau) → klik ke `/rt/kegiatan?tab=rekap`
  4. **Kartu `Prediksi Kas RT` (Simulasi What-If tertanam):** Frame kontainer putih dengan header judul, 2 slider simulasi (`Tarif Iuran Bulanan`, `Asumsi Tingkat Bayar %`), 3 metrik proyeksi saldo 6 bulan, dan grafik garis proyeksi *(menyerupai tampilan Streamlit aktual)*.
  5. **Jejak Audit Umum (`ActivityStrip`):** Seluruh aktivitas lintas modul RT.

### 2.2 Verifikasi & Data Warga (`/rt/warga`)
- **Tab Atas (`Komponen/Tabs`, 3 tab):** **`Antrian`** | **`Warga Aktif`** | **`Kontrol Akses`**
- **Tab 1 — `Antrian`:**
  - **Frame:** `AntrianDefault`, `ModalTolakAlasanKosong`, `ModalTolakTerisi`, `AntrianKosong` (Laptop & Mobile).
  - **Sub-bagian 1 — Antrian Verifikasi Pendaftaran Warga:**
    - Kartu menampilkan data pendaftaran warga (Nama, Tanggal Lahir, Anggota Keluarga input), **`Badge` hasil pencocokan otomatis** (`COCOK` hijau / `TIDAK_DITEMUKAN` waspada), perbandingan ringkas KK (**TANPA fitur Buka NIK di antrian!**), tombol mobile-friendly **`Setuju`** (BUKAN "ACC") & **`Tolak`**.
    - **Modal `Tolak Pendaftaran`:** Input **wajib** `Alasan Penolakan` (validasi tidak boleh kosong), tombol `Batal` & `Konfirmasi Tolak`.
  - **Sub-bagian 2 — Permintaan Ganti Nomor HP (`MENUNGGU_TATAP_MUKA`):**
    - Nama warga, nomor lama → nomor baru, alasan, badge `Menunggu Tatap Muka`, tombol **`Setuju (Sudah Verifikasi Tatap Muka)`** & **`Tolak`** (wajib alasan).
- **Tab 2 — `Warga Aktif`:**
  - **Frame:** `WargaAktifList`, `ModalDetailKeluarga`, `ModalDetailIuran`, `ModalDetailBukaNIKPin`, `ModalDetailNIKTerbuka60d`, `ModalDetailNIKError`, `ModalHapusUUPDP` (Laptop & Mobile).
  - Kotak pencarian + daftar warga (Nama, Blok, Status, panah kanan `ChevronRight`).
  - **Modal `Detail Warga` (5 Sub-tab — TANPA "Total Kontribusi"):**
    - Header: Nama `Rina Kartika`, `Blok C No. 14`, status `Aktif`, tombol **`Lihat NIK`** → buka `ConfirmPinModal` → jika berhasil tampil NIK tersamar terbuka selama **60 detik** dengan hitung mundur (`Sembunyikan otomatis dalam 58 dtk`), jika gagal tampil pesan error informatif (bukan field kosong!).
    - Sub-tab **`Keluarga`**: daftar anggota keluarga + **usia & kategori usia** (`Bayi/Balita`, `Anak-anak`, `Remaja`, `Pemuda`, `Dewasa`, `Lansia`), **tanpa No. KK** di tiap anggota.
    - Sub-tab **`Iuran`**: daftar lunas (centang hijau) & belum bayar.
    - Sub-tab **`Pembayaran`**: minimal 1 riwayat pembayaran per warga.
    - Sub-tab **`Kehadiran`**: daftar kegiatan yang dihadiri.
    - Sub-tab **`Keluhan`**: riwayat aduan warga tsb.
    - Aksi bawah: `Aktifkan Kembali` (bila nonaktif) / `Hapus Data Warga (UU PDP)` (wajib PIN + alasan).
- **Tab 3 — `Kontrol Akses` (IAM):**
  - **Frame:** `KontrolAksesDefault` (Laptop & Mobile).
  - Daftar akun, peran, indikator **login terakhir > 1 bulan** (`Badge/Waspada`), tombol `Nonaktifkan` / `Aktifkan`.
- **Jejak Audit Khusus Warga (`ActivityStrip`):** Hanya perubahan dari 3 tab di menu ini.

### 2.3 Token Pendaftaran / Kode Undangan (`/rt/token`)
- **Frame:** `TokenDefault`, `ModalBuatKode`, `ModalKodeTampilSekali`, `ModalCabutPIN`, `TokenKosong` (Laptop & Mobile).
- Daftar kode tersandi (`code_hash` tidak ditampilkan plaintext), info kuota (`3 / 5 KK`), masa berlaku (`Berlaku s.d. 03 Jan 2027`), status (`Aktif`, `Habis`, `Kedaluwarsa`, `Dicabut`), tombol **`Cabut`** → `ConfirmPinModal`.
- Tombol **`Buat Kode Undangan`** → **Modal Buat Kode** (Catatan, Kuota KK, Masa berlaku hari) → **Modal Tampil Sekali** (kode `RND-DEMO-8821` + tombol `Salin Kode` + peringatan `"Kode ini hanya ditampilkan sekali dan disimpan dalam bentuk hash."`).

---

## 3. TEKS PERSIS WEBSITE & DATA DUMMY KONSISTEN

- **Antrian Pendaftaran (2 kartu):**
  1. `Dimas Pratama` · Lahir `18 Mei 1994` · Anggota: `Dimas Pratama, Sinta Dewi` · Badge: **`COCOK`** (Cocok dengan data KK Blok B No. 11)
  2. `Budi Santosa` · Lahir `04 Agu 1988` · Anggota: `Budi Santosa, Ani` · Badge: **`TIDAK_DITEMUKAN`** (Tidak ditemukan di database KK RT)
- **Permintaan Ganti Nomor HP (1 kartu):**
  - `Rina Kartika` (`Blok C No. 14`) · `0812-0000-4114 → 0813-0000-9914` · Alasan: `Nomor HP lama hilang saat ganti perangkat.` · Status: `MENUNGGU_TATAP_MUKA`
- **Detail Warga (`Rina Kartika`):** NIK dummy simulasi setelah buka 60 dtk: `3578000000000014` *(format 16 digit fiktif dengan deret nol — BUKAN NIK asli)*.

---

## 4. MATRIKS CASE & KELENGKAPAN STATE

| Kategori | State | Status di Modul 06 |
|---|---|---|
| **Form** | Kosong / Fokus / Terisi / Tidak valid / Mengirim / Sukses / Gagal | Semua Ada (Tolak wajib alasan, Buat Kode Undangan, PIN Buka NIK, PIN Cabut Kode, Hapus UU PDP) |
| **Tombol** | Normal / Hover (Laptop) / Ditekan (Mobile) / Nonaktif / Aktif / Loading | Semua Ada |
| **Pilihan** | Tab aktif, Sub-tab aktif | Semua Ada (3 Tab Warga, 5 Sub-tab Detail Warga) |
| **Daftar/Kartu** | Ada data / Kosong / Loading / Error / Pencarian tidak ditemukan | Semua Ada (GlobalSearch & Pencarian Warga Aktif) |
| **Alur** | Berhasil / Ditolak / Batal / Kembali | Semua Ada |

---

## 5. PERINTAH MEMBUAT PROTOTYPE (TERPISAH LAPTOP & MOBILE)

1. `BerandaDefault` → klik `GlobalSearch` → Open Overlay `ModalGlobalSearch` → klik hasil warga → `Warga/WargaAktifList`.
2. `BerandaDefault` → klik 5 kartu Pusat Aksi & 6 kartu Ringkasan Kinerja RT → sambung ke modul tujuan masing-masing (di File 10).
3. `Warga/AntrianDefault` → klik `Setuju` pada `Dimas Pratama` → Toast sukses + masuk Warga Aktif; klik `Tolak` pada `Budi Santosa` → Open Overlay `ModalTolakTerisi` → `Konfirmasi Tolak`.
4. `Warga/AntrianDefault` → klik tab `Warga Aktif` → `WargaAktifList` (`Smart Animate 200ms`) → klik baris `Rina Kartika >` → Open Overlay `ModalDetailKeluarga`.
5. Di dalam `ModalDetailKeluarga`: klik sub-tab `Iuran` / `Pembayaran` / `Kehadiran` / `Keluhan` (`Smart Animate 200ms`); klik **`Lihat NIK`** → Open Overlay `ModalDetailBukaNIKPin` → isi PIN simulasi → `ModalDetailNIKTerbuka60d`.
6. `Token/TokenDefault` → klik `Buat Kode Undangan` → Open Overlay `ModalBuatKode` → klik `Buat` → `ModalKodeTampilSekali` → klik `Salin Kode` & `Tutup`.

---

## 6. TITIK AWAL FLOW & TUGAS MAZE (TERPISAH LAPTOP & MOBILE)

- **Flow 12A (Laptop) & Flow 12B (Mobile) — Menyetujui Pendaftaran Warga & Membuka NIK Warga Aktif:**
  - *Titik awal:* `Ketua/Beranda/BerandaDefault`
  - *Tugas Maze:* "Buka antrian verifikasi warga, setujui pendaftar yang datanya COCOK, lalu buka detail warga Rina Kartika di tab Warga Aktif dan tampilkan NIK-nya."
  - *Frame sukses:* `Ketua/Warga/ModalDetailNIKTerbuka60d`.
- **Flow 13A (Laptop) & Flow 13B (Mobile) — Membuat Kode Undangan Baru:**
  - *Titik awal:* `Ketua/Token/TokenDefault`
  - *Tugas Maze:* "Buat kode undangan baru untuk 5 KK dengan masa berlaku 7 hari hingga kode sekali tampil muncul."
  - *Frame sukses:* `Ketua/Token/ModalKodeTampilSekali`.

---

## 7. SCREENSHOT ACUAN YANG HARUS DILAMPIRKAN
Dari `figma-prompts/screenshots/laptop/` dan `figma-prompts/screenshots/mobile/`:
- `06-ketua-beranda.png`
- `06-ketua-search-modal.png`
- `06-ketua-warga-antrian.png`
- `06-ketua-warga-aktif.png`
- `06-ketua-warga-detail.png`
- `06-ketua-warga-iam.png`
- `06-ketua-token.png`

---

## 8. CHECKLIST KECOCOKAN MODUL 06
- [ ] Bottom Nav Mobile Ketua RT memiliki 5 item rata tengah (center alignment, bukan align left) dengan label rapi.
- [ ] Beranda memiliki tepat 5 kartu Pusat Aksi yang masing-masing mengarah ke tujuan benar, dan 6 kartu Ringkasan Kinerja RT dengan formula & warna target sesuai website.
- [ ] Tidak ada tombol Buka NIK di tab `Antrian` (hanya di `Warga Aktif`), tombol memakai kata `Setuju` (bukan `ACC`), dan `Total Kontribusi` tidak tampil di Detail Warga.
- [ ] Detail Warga memuat 5 sub-tab termasuk `Keluarga` (usia + kategori usia, tanpa No. KK).
- [ ] Kode undangan hanya tampil sekali saat dibuat dan daftar hanya menampilkan metadata (tanpa plaintext).

--- SELESAI PROMPT ---
