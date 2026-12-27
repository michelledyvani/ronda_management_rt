# FILE 09 — MODUL KETUA RT: KEGIATAN, KALENDER, RIWAYAT AKTIVITAS & PENGATURAN (PROMPT SIAP TEMPEL)

> **Prasyarat:** Jalankan **File `00-design-system.md`** terlebih dahulu. Seluruh komponen WAJIB memakai **Instance** dari halaman `00 · Design System`.

--- MULAI PROMPT ---

## 1. PERAN & TUJUAN
- **Peran:** **Ketua RT** (`Pak Slamet / Bapak Slamet Raharjo`).
- **Tujuan:** Membangun 4 halaman operasional & keamanan Ketua RT — **Kegiatan (`/rt/kegiatan`)**, **Kalender Terpadu (`/rt/kalender`)**, **Riwayat Aktivitas (`/rt/audit`)**, dan **Pengaturan Pengurus (`/rt/profil`)** pada dua halaman Figma terpisah:
  - `09 · Laptop · Ketua Kegiatan & Pengaturan` (`1440 × 900 px`)
  - `09 · Mobile · Ketua Kegiatan & Pengaturan` (`390 × 844 px`)

---

## 2. DAFTAR FRAME, MODAL, URUTAN ELEMEN & PERBEDAAN LAPTOP VS MOBILE

### 2.1 Kegiatan & Pengumuman (`/rt/kegiatan`)
- **Tab Atas (`Komponen/Tabs`, 3 tab):** **`Kegiatan`** | **`Rekap Kehadiran`** | **`Pengumuman`**
- **Tab 1 — `Kegiatan`:**
  - **Frame:** `KegiatanAkanDatang`, `KegiatanRiwayat`, `ModalBuatKegiatan`, `ModalBuatOpsiTambahan`, `ModalLiveQR`, `ModalLengkapiNotulen`, `ModalLihatRekap`, `Kosong` (Laptop & Mobile).
  - Sub-tab di dalam Tab Kegiatan: **`Akan Datang`** (tampilan awal) | **`Riwayat`** (kegiatan selesai, dipisah agar tidak perlu scroll panjang).
  - Tombol **`Buat Kegiatan`** → **Modal 1 Halaman (`ModalBuatKegiatan`)**: Nama Kegiatan, Tanggal, Jam, Tempat, Klasifikasi (termasuk opsi **`Lainnya`** dengan input manual), akordeon **`Opsi Tambahan`** (tertutup default; saat dibuka menampilkan Aspirasi terkait, PJ, dan draf Notulen — tanpa istilah Inggris "RSVP", gunakan "Konfirmasi Kehadiran"), dan tombol **`Terbitkan`**.
  - **Aturan 1 Aksi Kontekstual per Kartu:**
    - Belum mulai / sedang berlangsung → 1 tombol **`Tampilkan QR Presensi`** → **Modal `LiveQr`** (kode QR besar, kode 6 karakter `RND-742`, daftar hadir real-time).
    - Selesai, notulen belum ada → 1 tombol **`Lengkapi Notulen`** → **Modal `CompleteEventModal`** (isi notulen/evaluasi + `PhotoInput` dokumentasi + tombol `Simpan & Kunci`).
    - Sudah lengkap → 1 tombol **`Lihat Rekap`** → **Modal `EventRecapModal`** (kehadiran, konfirmasi kehadiran, foto dokumentasi, notulen final).
- **Tab 2 — `Rekap Kehadiran`:**
  - **Frame:** `RekapDefault` (Laptop: tabel per kegiatan & persentase KK hadir; Mobile: kartu per kegiatan — tujuan drilldown KPI Kehadiran Warga).
- **Tab 3 — `Pengumuman`:**
  - **Frame:** `PengumumanDefault`, `PengumumanRiwayat` (Laptop & Mobile).
  - Form buat pengumuman (Judul, Isi, Tanggal Berlaku, Sematkan di Beranda).
  - Daftar Pengumuman Aktif menampilkan **tanggal terbit** & **jumlah warga yang sudah membaca** (`24 dari 38 KK sudah membaca`).
  - Bagian terpisah **`Riwayat Pengumuman Kedaluwarsa`** di bawah / collapsible.
- Jejak Audit khusus masing-masing tab di bawah (`ActivityStrip`).

### 2.2 Kalender Terpadu (`/rt/kalender`)
- **Frame:** `KalenderBulan`, `KalenderDaftar`, `ModalDetailAgenda` (Laptop & Mobile).
- Judul **`Kalender Terpadu`** (bukan "Kalender Lingkungan"), komponen `CalendarView`, dan `ActivityStrip` (`Jejak audit Kalender & Kegiatan`).

### 2.3 Riwayat Aktivitas (`/rt/audit` — menu samping `Riwayat Aktivitas`, bukan halaman utama)
- **Frame:** `AuditDefault`, `AuditCekAman`, `AuditCekBerubah`, `AuditDetailEkspansi`, `Loading` (Laptop & Mobile).
- **Urutan Elemen:**
  1. Judul **`Riwayat Aktivitas`** (bukan "Log Audit & Keamanan" dan **TIDAK ADA** banner raksasa Mode Lockdown di halaman ini!).
  2. Kartu Integritas Rantai: tombol **`Cek keaslian riwayat`** (bukan "Verifikasi Rantai") → hasil jelas **`Aman`** (`Badge/Aman` hijau) atau **`Ada catatan yang berubah`** (`Badge/Bahaya` merah).
  3. Daftar Log Aktivitas yang Disederhanakan:
     - Log login (login + OTP + masuk) **digabung menjadi 1 baris `Berhasil masuk`** (klik baris membuka rincian langkah login).
     - Label sederhana Bahasa Indonesia: **`Menunggu PIN`** (bukan `NEED_PIN`), **`OTP dikirim`** (bukan `OTP_SENT`), **`Bukti cocok otomatis`** (bukan `AUTO_MATCH`).
     - Log laporan anonim tetap menampilkan **`Warga (Anonim)`** tanpa membocorkan identitas pelapor di detail log.

### 2.4 Pengaturan Pengurus (`/rt/profil`)
- **Frame:** `PengaturanDefault`, `ModalKunciDarurat`, `LabKriptografiHasil`, `PengaturanTersimpan` (Laptop & Mobile).
- **Urutan Elemen (*Laptop:* 2 kolom terstruktur; *Mobile:* 1 kolom bertumpuk):**
  1. **Profil & Ubah Kata Sandi:** Info Ketua RT + ubah sandi (minimal 15 karakter + ikon mata + placeholder kosong).
  2. **Pengaturan RT Dinamis:** Nominal iuran bulanan (`Rp 50.000`), tanggal jatuh tempo (`10`), target KPI (`85%`, `60%`, `90%`), daftar jenis surat, tombol `Simpan Pengaturan`.
  3. **Keamanan, Cadangan Data & Mode Kunci Darurat:**
     - Tombol `Unduh Backup Database` + info waktu cadangan terakhir.
     - **`Mode Kunci Darurat (Lockdown)`** (ditempatkan aman di sini dengan gaya terkendali, tidak mudah terpencet) → **Modal `Mode Kunci Darurat`** wajib **PIN 6 digit + Alasan + Konfirmasi** (`ConfirmPinModal` + textarea alasan).
  4. **Aksesibilitas:** Ukuran teks Normal / Besar.
  5. **Sesi Perangkat Aktif:** Daftar sesi + putus sesi.
  6. **Lab Kriptografi (Demo Perbandingan Keamanan SI):**
     - Peringatan jelas: `"Kriptografi klasik hanya untuk demo perbandingan edukasi — bukan untuk melindungi data warga asli."`
     - 3 tab/opsi mode: `Klasik (Caesar / Vigenere)`, `Modern (AES-256-GCM)`, `Kombinasi (Hybrid)`.
     - Input teks uji dummy (`CONTOH DATA UJI`), tombol `Enkripsi & Dekripsi`, kartu output Ciphertext, IV, AuthTag, dan hasil dekripsi.
  7. **Masukan Aplikasi dari Warga:** Daftar rating bintang & ulasan UX dari warga (mis. masukan dari Bu Rina).

---

## 3. TEKS PERSIS WEBSITE & DATA DUMMY KONSISTEN

- **Kegiatan Akan Datang:** `Rapat Koordinasi Keamanan Akhir Tahun` (`27 Des 2026 · 19.30 WIB`) → 1 tombol `Tampilkan QR Presensi`; `Kerja Bakti Bersih Saluran Blok A–D` (`10 Jan 2027 · 07.00 WIB`) → 1 tombol `Tampilkan QR Presensi`.
- **Kegiatan Riwayat:**
  - `Senam Sehat Akhir Bulan` (`20 Des 2026`) — notulen/evaluasi belum lengkap → 1 tombol **`Lengkapi Notulen`**.
  - `Rapat Bulanan RT 14 — Evaluasi Kas` (`13 Des 2026`) — sudah lengkap → 1 tombol **`Lihat Rekap`**.
- **Pengumuman Aktif:** `Jadwal Kerja Bakti Awal Tahun` · Terbit `24 Des 2026` · Berlaku s.d. `10 Jan 2027` · **`24 dari 38 KK sudah membaca`**.
- **Riwayat Aktivitas (Contoh baris bersih):**
  - `Berhasil masuk` · `Pak Slamet` · `27 Des 2026, 08:12 WIB` *(klik untuk rincian: Kata sandi terverifikasi · OTP dikirim · Menunggu PIN · Masuk berhasil)*
  - `Bukti cocok otomatis disetujui (2 warga)` · `Pak Slamet` · `26 Des 2026, 20:05 WIB`
  - `Aduan baru diterima dari Warga (Anonim)` · `ADU-2026-041` · `25 Des 2026, 19:40 WIB`
- **Catatan Copywriting Website (jangan diubah diam-diam):** Istilah `"Backup"`, `"AES-256-GCM"`, `"IV"`, `"AuthTag"`, `"Caesar"`, `"Vigenere"`, `"Hybrid"` tetap ditampilkan sesuai website di Lab Kriptografi & Keamanan, dan dicatat di File 10.

---

## 4. MATRIKS CASE & KELENGKAPAN STATE

| Kategori | State | Status di Modul 09 |
|---|---|---|
| **Form** | Kosong / Fokus / Terisi / Tidak valid / Mengirim / Sukses / Gagal | Semua Ada (Buat Kegiatan 1 halaman, Lengkapi Notulen, Buat Pengumuman, Pengaturan RT, Mode Kunci Darurat wajib PIN+alasan, Lab Kriptografi) |
| **Tombol** | Normal / Hover (Laptop) / Ditekan (Mobile) / Nonaktif / Aktif / Loading | Semua Ada |
| **Pilihan** | Tab aktif, Sub-tab aktif, Akordeon terbuka/tertutup, Dropdown klasifikasi | Semua Ada |
| **Daftar/Kartu** | Ada data / Kosong / Loading / Error | Semua Ada; `Pencarian tidak ditemukan` **tidak ada** |
| **Alur** | Berhasil / Batal / Kembali | Semua Ada (`Ditolak` tidak ada) |

---

## 5. PERINTAH MEMBUAT PROTOTYPE (TERPISAH LAPTOP & MOBILE)

1. `Kegiatan/KegiatanAkanDatang` → klik `Buat Kegiatan` → Open Overlay `ModalBuatKegiatan` → klik akordeon `Opsi Tambahan` → `ModalBuatOpsiTambahan` (`Smart Animate 200ms`) → klik `Terbitkan` → Close Overlay + Toast sukses.
2. `Kegiatan/KegiatanAkanDatang` → klik `Tampilkan QR Presensi` → Open Overlay `ModalLiveQR` → `Tutup`.
3. `Kegiatan/KegiatanAkanDatang` → klik sub-tab `Riwayat` → `KegiatanRiwayat` (`Smart Animate 200ms`) → klik `Lengkapi Notulen` → Open Overlay `ModalLengkapiNotulen`; klik `Lihat Rekap` → Open Overlay `ModalLihatRekap`.
4. Klik tab `Rekap Kehadiran` → `RekapDefault`; klik tab `Pengumuman` → `PengumumanDefault`.
5. `Audit/AuditDefault` → klik **`Cek keaslian riwayat`** → `AuditCekAman` (`Smart Animate 200ms`); klik baris `Berhasil masuk` → `AuditDetailEkspansi` (`Smart Animate 200ms`).
6. `Pengaturan/PengaturanDefault` → klik `Mode Kunci Darurat` → Open Overlay `ModalKunciDarurat` → `Batal` / konfirmasi PIN+alasan. Klik `Enkripsi & Dekripsi` di Lab Kriptografi → `LabKriptografiHasil`.

---

## 6. TITIK AWAL FLOW & TUGAS MAZE (TERPISAH LAPTOP & MOBILE)

- **Flow 18A (Laptop) & Flow 18B (Mobile) — Membuat Kegiatan 1 Halaman & Melengkapi Notulen:**
  - *Titik awal:* `Ketua/Kegiatan/KegiatanAkanDatang`
  - *Tugas Maze:* "Buat kegiatan baru lewat formulir 1 halaman (buka juga Opsi Tambahan), lalu pindah ke tab Riwayat dan buka formulir Lengkapi Notulen untuk kegiatan yang belum bernotulen."
  - *Frame sukses:* `Ketua/Kegiatan/ModalLengkapiNotulen`.
- **Flow 19A (Laptop) & Flow 19B (Mobile) — Mengecek Keaslian Riwayat Aktivitas:**
  - *Titik awal:* `Ketua/Audit/AuditDefault`
  - *Tugas Maze:* "Jalankan pemeriksaan keaslian riwayat aktivitas hingga status Aman muncul, lalu buka rincian baris Berhasil masuk."
  - *Frame sukses:* `Ketua/Audit/AuditDetailEkspansi`.

---

## 7. SCREENSHOT ACUAN YANG HARUS DILAMPIRKAN
Dari `figma-prompts/screenshots/laptop/` dan `figma-prompts/screenshots/mobile/`:
- `09-ketua-kegiatan-aktif.png`
- `09-ketua-kegiatan-riwayat.png`
- `09-ketua-kegiatan-buat-modal.png`
- `09-ketua-kegiatan-rekap.png`
- `09-ketua-kegiatan-pengumuman.png`
- `09-ketua-kalender.png`
- `09-ketua-audit.png`
- `09-ketua-profil.png`

---

## 8. CHECKLIST KECOCOKAN MODUL 09
- [ ] Tab Kegiatan memisahkan `Akan Datang` (awal) dan `Riwayat`; form Buat Kegiatan 1 halaman dengan akordeon `Opsi Tambahan`; setiap kartu menampilkan tepat 1 aksi sesuai kondisi (`Tampilkan QR Presensi` / `Lengkapi Notulen` / `Lihat Rekap`).
- [ ] Pengumuman menampilkan tanggal terbit, jumlah warga yang sudah membaca, dan riwayat pengumuman kedaluwarsa terpisah.
- [ ] Riwayat Aktivitas berada di menu samping, menyederhanakan istilah (`Menunggu PIN`, `OTP dikirim`, `Bukti cocok otomatis`), menggabungkan log login jadi 1 baris `Berhasil masuk`, memakai tombol `Cek keaslian riwayat` → `Aman`, dan tidak menampilkan banner Lockdown besar.
- [ ] Mode Kunci Darurat berada di Pengaturan Pengurus dengan syarat PIN + alasan + konfirmasi.

--- SELESAI PROMPT ---
