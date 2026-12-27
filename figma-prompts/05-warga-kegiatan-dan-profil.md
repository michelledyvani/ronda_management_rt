# FILE 05 — MODUL WARGA: KEGIATAN & PROFIL KELUARGA (PROMPT SIAP TEMPEL)

> **Prasyarat:** Jalankan **File `00-design-system.md`** terlebih dahulu. Seluruh komponen WAJIB memakai **Instance** dari halaman `00 · Design System`.

--- MULAI PROMPT ---

## 1. PERAN & TUJUAN
- **Peran:** **Warga Aktif** (`Bu Rina / Rina Kartika`, Blok C No. 14).
- **Tujuan:** Membangun halaman **Kegiatan (`/app/kegiatan`)** (tanpa kata "Lingkungan" dan tanpa bagian Dokumentasi bawah terpisah) serta halaman **Profil & Keluarga (`/app/profil`)** (tanpa tampilan NIK/No. KK dan tanpa menu Data Keluarga terpisah) pada dua halaman Figma terpisah:
  - `05 · Laptop · Warga Kegiatan & Profil` (`1440 × 900 px`)
  - `05 · Mobile · Warga Kegiatan & Profil` (`390 × 844 px`)

---

## 2. DAFTAR FRAME, MODAL, URUTAN ELEMEN & PERBEDAAN LAPTOP VS MOBILE

### 2.1 Halaman Kegiatan Warga (`/app/kegiatan`)
- **Frame:** `KegiatanAktif`, `ModalKonfirmasiHadir`, `ModalKonfirmasiAlasan`, `ModalPresensiQR`, `ModalPresensiKode`, `PresensiSukses`, `RekapKehadiran`, `ModalDetailSelesai`, `Loading`, `Kosong` (Laptop & Mobile).
- **Urutan Elemen:**
  1. **Header & Navigasi Cepat Atas (agar tidak perlu scroll panjang untuk membuka Rekap):**
     - Judul **`Kegiatan`** (BUKAN "Kegiatan Lingkungan").
     - Tab Bar (`Komponen/Tabs`, 2 tab): **`Kegiatan Aktif`** (belum mulai & sedang berlangsung) | **`Rekap Kehadiran Saya`** (tujuan klik KPI Kehadiran di Beranda; menggantikan bagian Dokumentasi bawah yang dihapus).
  2. **Tab 1 — `Kegiatan Aktif`:**
     - Filter kategori (`Semua`, `Kerja Bakti`, `Rapat`, `Sosial`, `Lainnya`).
     - Grid kartu (`md:grid-cols-2` di Laptop, 1 kolom rapi di Mobile; posisi tombol konsisten di footer kartu walau panjang teks berbeda):
       - **Kartu Status `Berlangsung` (Live):** Badge merah/emerald menyala, waktu & tempat, tombol **`Presensi QR / Kode`** (`Button/Primary`).
       - **Kartu Status `Akan Datang`:** Badge `Akan Datang`, tanggal, jam, lokasi, status konfirmasi warga saat ini, tombol **`Konfirmasi Kehadiran`** (`Button/Outline` / `Primary`).
  3. **Modal `Konfirmasi Kehadiran` (saat klik kegiatan Akan Datang):**
     - 4 pilihan `RadioCard`: **`Hadir`**, **`Telat`**, **`Tidak Hadir`**, **`Belum Bisa Ditentukan`**.
     - Jika memilih `Tidak Hadir` atau `Belum Bisa Ditentukan` (`ModalKonfirmasiAlasan`): muncul input wajib **`Alasan`**.
     - Jika memilih selain `Tidak Hadir`: muncul toggle/checkbox **`Ingatkan Saya`** (pengingat sebelum acara dimulai).
     - Tombol `Batal` & `Simpan Konfirmasi`.
  4. **Modal `Presensi` (saat klik kegiatan Sedang Berlangsung):**
     - 2 sub-tab: **`Pindai QR`** (bingkai kamera QR simulasi) | **`Masukkan Kode`** (input kode 6 karakter `RND-742` + tombol `Kirim Presensi`).
     - State `PresensiSukses`: ikon centang hijau, stempel waktu bukti presensi (`Hadir · Tercatat 19.38 WIB · Bukti #PRS-2026-88`).
  5. **Tab 2 — `Rekap Kehadiran Saya`:**
     - Kartu Ringkasan Kehadiran: angka **`75%`** (`3 dari 4 kegiatan selesai dihadiri`, target `60%`) — cocok 100% dengan KPI Beranda.
     - Daftar **semua kegiatan yang sudah selesai** (baik yang dihadiri maupun tidak dihadiri):
       - Setiap kartu menampilkan nama kegiatan, tanggal, badge **`Hadir`** (hijau + bukti stempel waktu presensi, mis. `Tercatat via QR · 19.38 WIB`) atau **`Tidak Hadir`** (netral/merah lembut), serta tombol rapi sejajar **`Dokumentasi & Notulen`** (untuk rapat) / **`Dokumentasi & Evaluasi`** (untuk non-rapat).
  6. **Modal Detail Kegiatan Selesai (`ModalDetailSelesai`):**
     - Foto dokumentasi kegiatan, ringkasan statistik (`28 KK hadir · 31 konfirmasi`), isi **Notulen** (jika rapat) atau **Evaluasi Kegiatan** (jika non-rapat), status & bukti presensi pribadi warga, tombol `Tutup`.
  7. **Jejak Audit khusus Kegiatan (`ActivityStrip`).**

### 2.2 Halaman Profil & Keluarga Warga (`/app/profil`)
> **Larangan Mutlak:** TIDAK ADA tombol/kolom lihat NIK atau No. KK, TIDAK ADA edit data diri bebas, TIDAK ADA fitur Pusat Keamanan/Token NIK, dan TIDAK ADA kolom No. WA.
- **Frame:** `ProfilDefault`, `UbahSandiOTP`, `UbahSandiErrorPendek`, `UbahSandiSukses`, `ModalPutusSesi`, `MasukanTerkirim`, `Loading` (Laptop & Mobile).
- **Urutan Elemen (*Laptop:* grid 2 kolom seimbang `lg:grid-cols-2`; *Mobile:* 1 kolom bertumpuk):**
  1. **Kartu 1 — Data Diri (Read-only):** Avatar inisial `RI`, Nama `Rina Kartika`, Email `rina.kartika@contoh.id`, Alamat `Jl. Kenjeran Indah Blok C No. 14`, `Badge/Aman` (`Aktif`).
  2. **Kartu 2 — Data Keluarga (digabung di Profil):**
     - Alamat rumah: `Jl. Kenjeran Indah Blok C No. 14, RT 14/RW 13` (**tanpa No. KK & tanpa NIK**).
     - Daftar anggota keluarga (hanya **Nama** & **Usia** + kategori usia):
       - `Rina Kartika` · `42 tahun` (`Dewasa`)
       - `Hendra Kusuma` · `45 tahun` (`Dewasa`)
       - `Nadia Kusuma` · `16 tahun` (`Remaja`)
       - `Bima Kusuma` · `9 tahun` (`Anak-anak`)
  3. **Kartu 3 — Ubah Kata Sandi (Keamanan Ekstra OTP):**
     - Tahap awal: tombol `Kirim Kode OTP ke Nomor Terdaftar`.
     - Tahap input (`UbahSandiOTP`): input `Kode OTP (6 digit)` (placeholder kosong), `Kata Sandi Baru` (syarat **minimal 15 karakter** + ikon mata `Eye`/`EyeOff`, placeholder kosong), `Konfirmasi Kata Sandi Baru` (ikon mata, placeholder kosong), tombol `Simpan Kata Sandi Baru`.
  4. **Kartu 4 — Aksesibilitas:** 2 kartu pilihan `Ukuran Teks Normal` vs `Teks Besar (Ramah Lansia)`.
  5. **Kartu 5 — Sesi Perangkat Aktif:**
     - Daftar perangkat login (melacak lokasi/perangkat):
       - `Chrome · Windows (Laptop)` — `Badge/Aman` (`Perangkat ini`) · Aktif baru saja
       - `Chrome · Android (Ponsel)` — Login `26 Des 2026, 20:14 WIB` · tombol **`Putus Sesi`**
     - Tombol `Keluar dari Semua Perangkat Lain` → `ConfirmModal`.
  6. **Kartu 6 — Beri Masukan Aplikasi:** Pilih kategori (`Tampilan`, `Kemudahan`, `Saran Fitur`, `Kendala`), 5 bintang rating interaktif, textarea catatan, tombol `Kirim Masukan`.

---

## 3. TEKS PERSIS WEBSITE & DATA DUMMY KONSISTEN

- **Kegiatan Aktif:**
  1. `Rapat Koordinasi Keamanan Akhir Tahun` · `Minggu, 27 Des 2026 · 19.30 WIB` · `Balai Warga RT 14` · Status: `Sedang Berlangsung` · Kode Presensi dummy: `RND-742`
  2. `Kerja Bakti Bersih Saluran Blok A–D` · `Minggu, 10 Jan 2027 · 07.00 WIB` · `Sepanjang Gang A–D` · Status: `Akan Datang`
- **Rekap Kehadiran (4 kegiatan selesai — cocok 75% KPI Beranda):**
  1. `Rapat Bulanan RT 14 — Evaluasi Kas` (`13 Des 2026`) — **`Hadir`** (`Bukti QR · 19.38 WIB`) · Akses `Dokumentasi & Notulen`
  2. `Kerja Bakti Pra-Musim Hujan` (`22 Nov 2026`) — **`Hadir`** (`Bukti Kode · 07.12 WIB`) · Akses `Dokumentasi & Evaluasi`
  3. `Rapat Persiapan Posyandu Lansia` (`08 Nov 2026`) — **`Tidak Hadir`** (`Alasan: Urusan keluarga`) · Akses `Dokumentasi & Notulen`
  4. `Senam Sehat Warga RT 14` (`18 Okt 2026`) — **`Hadir`** (`Bukti QR · 06.40 WIB`) · Akses `Dokumentasi & Evaluasi`

---

## 4. MATRIKS CASE & KELENGKAPAN STATE

| Kategori | State | Status di Modul 05 |
|---|---|---|
| **Form** | Kosong / Fokus / Terisi / Tidak valid / Mengirim / Sukses / Gagal | Semua Ada (Konfirmasi Kehadiran + alasan wajib, Kode Presensi, Ubah Sandi OTP ≥ 15 karakter, Beri Masukan Aplikasi) |
| **Tombol** | Normal / Hover (Laptop) / Ditekan (Mobile) / Nonaktif / Aktif / Loading | Semua Ada |
| **Pilihan** | Tab aktif, RadioCard, Checkbox, Rating bintang | Semua Ada |
| **Daftar/Kartu** | Ada data / Kosong / Loading | Semua Ada; `Pencarian tidak ditemukan` **tidak ada** |
| **Alur** | Berhasil / Batal / Kembali | Semua Ada; `Ditolak` tidak ada |

---

## 5. PERINTAH MEMBUAT PROTOTYPE (TERPISAH LAPTOP & MOBILE)

1. `Kegiatan/KegiatanAktif` → klik `Konfirmasi Kehadiran` → Open Overlay `ModalKonfirmasiHadir` → klik `Tidak Hadir` → `ModalKonfirmasiAlasan` (`Smart Animate 200ms`) → klik `Simpan Konfirmasi` → Close Overlay + Toast sukses.
2. `Kegiatan/KegiatanAktif` → klik `Presensi QR / Kode` → Open Overlay `ModalPresensiQR` → klik tab `Masukkan Kode` → `ModalPresensiKode` (`Smart Animate 200ms`) → klik input → terisi `RND-742` → klik `Kirim Presensi` → `PresensiSukses`.
3. `Kegiatan/KegiatanAktif` → klik tab `Rekap Kehadiran Saya` → `Kegiatan/RekapKehadiran` (`Smart Animate 200ms`).
4. `Kegiatan/RekapKehadiran` → klik `Dokumentasi & Notulen` pada salah satu kartu → Open Overlay `ModalDetailSelesai` → klik `Tutup`.
5. `Profil/ProfilDefault` → klik `Kirim Kode OTP` → `Profil/UbahSandiOTP` (`Smart Animate 200ms`) → isi OTP & sandi ≥ 15 karakter → `UbahSandiSukses`.
6. `Profil/ProfilDefault` → klik `Putus Sesi` → Open Overlay `ModalPutusSesi` → `Batal` / `Ya, Putus Sesi`.
7. `Profil/ProfilDefault` → klik bintang 5 & `Kirim Masukan` → `Profil/MasukanTerkirim`.

---

## 6. TITIK AWAL FLOW & TUGAS MAZE (TERPISAH LAPTOP & MOBILE)

- **Flow 10A (Laptop) & Flow 10B (Mobile) — Presensi Kegiatan & Cek Rekap Notulen:**
  - *Titik awal:* `Warga/Kegiatan/KegiatanAktif`
  - *Tugas Maze:* "Lakukan presensi kegiatan yang sedang berlangsung menggunakan kode presensi, lalu buka Rekap Kehadiran Saya dan baca notulen Rapat Bulanan RT 14."
  - *Frame sukses:* `Warga/Kegiatan/ModalDetailSelesai`.
- **Flow 11A (Laptop) & Flow 11B (Mobile) — Memutus Sesi Perangkat Lain di Profil:**
  - *Titik awal:* `Warga/Profil/ProfilDefault`
  - *Tugas Maze:* "Periksa daftar anggota keluarga Anda, lalu putuskan sesi login dari perangkat ponsel Android yang tidak sedang dipakai."
  - *Frame sukses:* `Warga/Profil/ModalPutusSesi` (konfirmasi putus sesi).

---

## 7. SCREENSHOT ACUAN YANG HARUS DILAMPIRKAN
Dari `figma-prompts/screenshots/laptop/` dan `figma-prompts/screenshots/mobile/`:
- `05-warga-kegiatan-aktif.png`
- `05-warga-kegiatan-rekap.png`
- `05-warga-profil.png`

---

## 8. CHECKLIST KECOCOKAN MODUL 05
- [ ] Tidak ada label "Lingkungan" pada judul Kegiatan dan tidak ada seksi Dokumentasi terpisah di bagian bawah halaman.
- [ ] Rekap Kehadiran Saya dapat langsung diakses lewat tab atas tanpa scroll panjang, menampilkan bukti presensi, serta notulen (rapat) / evaluasi (non-rapat) pada tiap kartu selesai.
- [ ] Profil & Data Keluarga digabung dalam 1 menu `Profil` (posisi paling akhir di navigasi); hanya menampilkan Nama & Usia anggota keluarga + alamat rumah (TANPA No. KK, TANPA NIK, TANPA Pusat Keamanan/Token NIK, TANPA No. WA).
- [ ] Ubah Kata Sandi mewajibkan OTP dan sandi minimal 15 karakter dengan ikon mata & placeholder kosong.

--- SELESAI PROMPT ---
