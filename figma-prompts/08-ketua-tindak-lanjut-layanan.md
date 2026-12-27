# FILE 08 — MODUL KETUA RT: TINDAK LANJUT LAYANAN (ADUAN, ASPIRASI & SURAT RESMI) (PROMPT SIAP TEMPEL)

> **Prasyarat:** Jalankan **File `00-design-system.md`** terlebih dahulu. Seluruh komponen WAJIB memakai **Instance** dari halaman `00 · Design System`.

--- MULAI PROMPT ---

## 1. PERAN & TUJUAN
- **Peran:** **Ketua RT** (`Pak Slamet / Bapak Slamet Raharjo`).
- **Tujuan:** Membangun halaman **Tindak Lanjut Layanan (`/rt/layanan`)** dengan 3 tab (**`Aduan`**, **`Aspirasi`**, **`Surat Resmi`**) yang selaras 100% dengan status & aturan di sisi Warga (File 04) pada dua halaman Figma terpisah:
  - `08 · Laptop · Ketua Tindak Lanjut` (`1440 × 900 px`)
  - `08 · Mobile · Ketua Tindak Lanjut` (`390 × 844 px`)

---

## 2. DAFTAR FRAME, MODAL, URUTAN ELEMEN & PERBEDAAN LAPTOP VS MOBILE

### 2.0 Tab Bar Atas (`Komponen/Tabs`, 3 Tab)
- **`Aduan`** (BUKAN "Aduan & SLA") | **`Aspirasi`** | **`Surat Resmi`**.

### 2.1 Tab 1 — `Aduan`
- **Frame:** `AduanDefault`, `FilterTerbuka`, `ModalDetailDibaca`, `ModalDetailDiproses`, `ModalDetailSelesai`, `AduanKosong` (Laptop & Mobile).
- **Urutan Elemen:**
  1. Bar Filter visual jelas (`FilterDropdown`: Status & Kategori).
  2. Seksi **`Perlu Ditangani (2)`** (TANPA label "Prioritas SLA"): kartu tiket menampilkan kode, judul, kategori, pelapor (**jika anonim WAJIB tampil `Warga (Anonim)` tanpa membocorkan identitas atau nomor WA!**), badge detail status jelas, tombol **`Tindak Lanjuti`**.
  3. Seksi **`Riwayat Penanganan`** di bawahnya (setiap kartu wajib memiliki badge detail status, PJ, & lama penyelesaian).
  4. **Modal `Detail & Penanganan Aduan`:**
     - Informasi tiket + foto bukti warga + timeline 4 tahap (`Terkirim` → `Dibaca` → `Diproses` → `Selesai`).
     - Aksi Ketua RT sesuai tahap:
       - Tombol `Tandai Sudah Dibaca`
       - Form `Proses Aduan`: input **`Penanggung Jawab (PJ)`** & **`Estimasi Selesai`** + tombol `Simpan Proses`
       - Form `Selesaikan Aduan`: `PhotoInput` (**foto bukti penyelesaian akhir**) + catatan + tombol `Tandai Selesai`
     - Jejak Audit per tiket di bagian bawah modal.
  5. Jejak Audit khusus Aduan di bawah tab (`ActivityStrip`).

### 2.2 Tab 2 — `Aspirasi`
- **Frame:** `AspirasiDefault`, `ModalTindakLanjut`, `ModalKonfirmasiTanggapan`, `AspirasiKosong` (Laptop & Mobile).
- **Urutan Elemen:**
  1. Seksi **`Perlu Ditanggapi (1)`** di atas: kartu aspirasi anonim, jumlah dukungan, target tanggapan 7 hari, tombol **`Tanggapi`**.
  2. Seksi **`Riwayat Tanggapan`** di bawahnya (selalu terpisah rapi di bawah yang belum ditanggapi).
  3. **Modal `Tindak Lanjut Aspirasi`:** Pilih status baru (`Diterima`, `Dijadwalkan`, `Selesai`, `Ditolak`), input `Tanggapan Resmi RT`, tombol `Simpan` → `ConfirmModal`.
  4. Jejak Audit khusus Aspirasi (`ActivityStrip`).

### 2.3 Tab 3 — `Surat Resmi`
- **Frame:** `SuratDefault`, `ModalProsesSurat`, `ModalRevisiSurat`, `ModalTolakSurat`, `ModalTerbitPIN`, `ModalLetterView`, `ModalCabutSurat`, `SuratKosong` (Laptop & Mobile).
- **Urutan Elemen:**
  1. Filter status (`Semua`, `Diajukan`, `Diperiksa`, `Perlu Diperbaiki`, `Terbit`, `Ditolak`, `Dicabut`).
  2. Kartu permohonan rapi Laptop & Mobile: jenis surat, nama pemohon (hanya warga RT 14 sendiri), keperluan, tanggal dibutuhkan, indikator **lama proses vs target maks 3 hari kerja**, tombol **`Periksa / Proses`** (atau **`Lihat`** & **`Cabut`** untuk surat terbit).
  3. **Modal `Proses Permohonan Surat`:**
     - Detail pemohon + tombol lihat lampiran privat (bila ada) + pratinjau draf isi surat.
     - Tombol aksi jelas:
       - `Tandai Diperiksa`
       - `Minta Perbaikan` → input alasan wajib (`ModalRevisiSurat`)
       - `Tolak` → input alasan wajib (`ModalTolakSurat`)
       - **`Setujui & Terbitkan`** → `ConfirmPinModal` (PIN 6 digit) → menerbitkan nomor surat romawi otomatis + QR asli + mengunci surat.
  4. **Modal `LetterView`:** Pratinjau surat terbit terkunci (nama Ketua RT tanpa tempel gambar tanda tangan, QR asli, tombol `Cetak / Simpan PDF` & `Cabut Surat` [PIN + alasan]).
  5. Jejak Audit khusus Surat (`ActivityStrip`).

---

## 3. TEKS PERSIS WEBSITE & DATA DUMMY KONSISTEN

- **Aduan:**
  - `ADU-2026-041` · `Lampu PJU Gang C mati sejak 2 hari lalu` · Pelapor: `Warga (Anonim)` · Status: `Diproses` · PJ: `Pak Hendro (Seksi Sarpras)` · Est. `29 Des 2026`
  - `ADU-2026-042` · `Tutup got dekat pos ronda bergeser` · Pelapor: `Rina Kartika (Blok C No. 14 · 0812-0000-4114)` · Status: `Terkirim`
  - Riwayat: `ADU-2026-035` · `Saluran air depan Blok C mampet saat hujan` · Status: `Selesai` (`3 hari` · Foto akhir terlampir)
- **Aspirasi:**
  - Perlu Ditanggapi: `ASP-2026-014` · `Jadwal kerja bakti dipindah ke Minggu pagi pukul 06.30` · `10 dukungan` · `Warga (Anonim)`
  - Riwayat: `ASP-2026-019` · `Penambahan cermin cembung di tikungan Blok B` · `14 dukungan` · Status: `Diterima`
- **Surat Resmi:**
  - `SRT-2026-022` · `Pengantar SKCK` · Pemohon: `Hendra Kusuma` (`Blok C No. 14`) · Keperluan: `Persyaratan melamar kerja` · Status: `Diperiksa` · `Hari ke-1 (target maks 3 hari kerja)`
  - `018/RT14-RW13/XII/2026` · `Surat Keterangan Domisili` · Pemohon: `Rina Kartika` · Status: `Terbit` · `Selesai 1 hari kerja`

---

## 4. MATRIKS CASE & KELENGKAPAN STATE

| Kategori | State | Status di Modul 08 |
|---|---|---|
| **Form** | Kosong / Fokus / Terisi / Tidak valid / Mengirim / Sukses / Gagal | Semua Ada (PJ & Estimasi Aduan, Foto Selesai Aduan, Tanggapan Aspirasi, Revisi/Tolak Surat wajib alasan, PIN Terbit/Cabut Surat) |
| **Tombol** | Normal / Hover (Laptop) / Ditekan (Mobile) / Nonaktif / Aktif / Loading | Semua Ada |
| **Pilihan** | Dropdown terbuka/terpilih, Tab aktif | Semua Ada (3 Tab + Filter Aduan & Surat) |
| **Daftar/Kartu** | Ada data / Kosong / Loading / Error | Semua Ada; `Pencarian tidak ditemukan` **tidak ada** |
| **Alur** | Berhasil / Ditolak / Batal / Kembali | Semua Ada |

---

## 5. PERINTAH MEMBUAT PROTOTYPE (TERPISAH LAPTOP & MOBILE)

1. Tab Bar: `Aduan` ↔ `Aspirasi` ↔ `Surat Resmi` (`Smart Animate 200ms`).
2. `Aduan/AduanDefault` → klik `Tindak Lanjuti` pada `ADU-2026-042` → Open Overlay `ModalDetailDibaca` → klik `Tandai Sudah Dibaca` → `ModalDetailDiproses` → isi PJ & Estimasi → `ModalDetailSelesai` (unggah foto bukti akhir) → Toast sukses.
3. `Aspirasi/AspirasiDefault` → klik `Tanggapi` → Open Overlay `ModalTindakLanjut` → klik `Simpan` → `ModalKonfirmasiTanggapan` → `Ya, Simpan`.
4. `Surat/SuratDefault` → klik `Periksa / Proses` pada `SRT-2026-022` → Open Overlay `ModalProsesSurat` → klik `Setujui & Terbitkan` → `ModalTerbitPIN` → isi PIN simulasi → `ModalLetterView` (surat terbit terkunci).
5. Di `ModalProsesSurat`: klik `Minta Perbaikan` → `ModalRevisiSurat`; klik `Tolak` → `ModalTolakSurat`.

---

## 6. TITIK AWAL FLOW & TUGAS MAZE (TERPISAH LAPTOP & MOBILE)

- **Flow 16A (Laptop) & Flow 16B (Mobile) — Menangani Aduan Warga hingga Diproses:**
  - *Titik awal:* `Ketua/Layanan/AduanDefault`
  - *Tugas Maze:* "Buka aduan baru tentang tutup got dekat pos ronda, tandai sudah dibaca, lalu tetapkan PJ dan estimasi penyelesaiannya."
  - *Frame sukses:* `Ketua/Layanan/ModalDetailDiproses` (tersimpan).
- **Flow 17A (Laptop) & Flow 17B (Mobile) — Menyetujui & Menerbitkan Surat Pengantar SKCK dengan PIN:**
  - *Titik awal:* `Ketua/Layanan/SuratDefault`
  - *Tugas Maze:* "Periksa permohonan Surat Pengantar SKCK atas nama Hendra Kusuma, lalu setujui dan terbitkan surat menggunakan PIN pengurus."
  - *Frame sukses:* `Ketua/Layanan/ModalLetterView`.

---

## 7. SCREENSHOT ACUAN YANG HARUS DILAMPIRKAN
Dari `figma-prompts/screenshots/laptop/` dan `figma-prompts/screenshots/mobile/`:
- `08-ketua-layanan-aduan.png`
- `08-ketua-layanan-aspirasi.png`
- `08-ketua-layanan-surat.png`

---

## 8. CHECKLIST KECOCOKAN MODUL 08
- [ ] Tab pertama berlabel `Aduan` (bukan "Aduan & SLA"), dan seksi atas berlabel `Perlu Ditangani (N)` tanpa "Prioritas SLA".
- [ ] Laporan anonim benar-benar menyembunyikan nama, blok, dan nomor WA pelapor di kartu, detail, maupun log audit.
- [ ] Semua kartu di Riwayat Penanganan menampilkan detail status yang jelas.
- [ ] Aspirasi memisahkan `Perlu Ditanggapi` di atas dan `Riwayat Tanggapan` di bawah.
- [ ] Surat Resmi mendukung seluruh status (Diajukan, Diperiksa, Perlu Diperbaiki, Ditolak, Terbit terkunci, Dicabut) serta penerbitan dengan PIN 6 digit.

--- SELESAI PROMPT ---
