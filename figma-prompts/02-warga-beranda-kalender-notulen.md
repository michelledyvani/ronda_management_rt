# FILE 02 — MODUL WARGA: BERANDA, KALENDER TERPADU, NOTULEN & KERANGKA NAVIGASI (PROMPT SIAP TEMPEL)

> **Prasyarat:** Jalankan **File `00-design-system.md`** terlebih dahulu. Seluruh komponen WAJIB memakai **Instance** dari halaman `00 · Design System`.

--- MULAI PROMPT ---

## 1. PERAN & TUJUAN
- **Peran:** **Warga Aktif** (contoh persona: **Bu Rina / Rina Kartika**, Blok C No. 14).
- **Tujuan:** Membangun kerangka navigasi Warga serta halaman **Beranda (`/app`)**, **Kalender Terpadu (`/app/kalender`)**, dan **Arsip Notulen (`/app/notulen`)** pada dua halaman Figma terpisah:
  - `02 · Laptop · Warga Beranda & Kalender` (`1440 × 900 px`)
  - `02 · Mobile · Warga Beranda & Kalender` (`390 × 844 px`)

---

## 2. DAFTAR FRAME, MODAL, URUTAN ELEMEN & PERBEDAAN LAPTOP VS MOBILE

### 2.1 Kerangka Navigasi Warga (Gunakan Instance dari `00 · Design System`)
- **Laptop (`1440 × 900 px`):**
  - Sidebar kiri tetap (`Nav/Sidebar/Warga`, `256 px`): `Beranda`, `Kas & Iuran`, `Layanan`, `Kegiatan`, pemisah hairline, `Kalender Terpadu`, `Profil`, lalu `UserChip` (`RI` terrakota, `Bu Rina`, `Warga`, tombol `LogOut`).
  - Header sticky (`h: 64 px`): judul `Portal Warga RT`, tombol `Type` (teks normal/besar), tombol `NotifBell` (lencana `2` merah).
  - Konten: `max-w: 1152 px`, padding `24 px`.
- **Mobile (`390 × 844 px`):**
  - Header sticky (`h: 64 px`, `Scroll = Fixed`): tombol `Menu` (`44×44 px`), `Portal Warga RT`, tombol `Type`, `NotifBell`.
  - Bottom Nav tetap (`Nav/BottomBar/Warga`, `Scroll = Fixed`): 5 tab rata tengah (`Beranda`, `Kas & Iuran`, `Layanan`, `Kegiatan`, `Profil`).
  - Overlay Drawer (`Nav/MobileDrawer/Warga`, `288 px` geser dari kiri) berisi seluruh 6 menu + `UserChip` + tombol `X`.
  - Overlay `NotifBell` (`Nav/NotifDropdown`): tab `Perlu Tindakan` & `Pembaruan Info` (state ada item & kosong).
  - Modal `Keluar dari Akun` (`ConfirmModal`): `"Apakah Anda yakin ingin keluar dari portal RT? Anda perlu masuk kembali untuk mengakses data."`, tombol `Batal` & `Ya, Keluar`.

### 2.2 Beranda Warga (`/app`)
- **Frame:** `Default`, `BannerLive`, `TanggalDipilih`, `PengumumanTerbaca`, `NotifTerbuka`, `ModalKeluar`, `TeksBesar`, `Loading`, `Kosong`, `Error` (+ `DrawerTerbuka` khusus Mobile).
- **Urutan Elemen (atas ke bawah):**
  1. **Banner Kegiatan Berlangsung (opsional pada state `BannerLive`):** Latar `brand/terracotta`, teks `"Rapat Koordinasi Keamanan Akhir Tahun sedang berlangsung"`, tombol `Presensi Sekarang`.
  2. **Sapaan & Kartu `Total Tagihan Iuran` (Card/HeroEmerald):**
     - Sapaan atas di luar kartu: `"Halo, Bu Rina 👋"` + subjudul `"Ringkasan tata kelola lingkungan Anda hari ini."`
     - Kartu emerald `Total Tagihan Iuran`: nominal `Rp 50.000` (`Num/HeroKPI` putih), keterangan **`1 tagihan terlambat`** (BUKAN "Tertunggak"), dan tombol `Button/Secondary` (waspada amber) ringkas di kanan **`Bayar Semua →`**.
  3. **Ringkasan Saya (3 Kartu KPI yang dapat diklik — TANPA label "KPI RAG" & TANPA kartu Target Dana):**
     - Judul seksi **`Ringkasan Saya`**, subjudul `"Catatan iuran, kehadiran kegiatan, dan aduan Anda"`.
     - *Laptop:* 3 kolom sejajar (`grid-cols-3`). *Mobile:* 1 kolom bertumpuk (`gap: 12 px`).
     - Setiap kartu menampilkan judul, `Badge` kanan atas (`Aman` / `Waspada` / `Bahaya`), angka besar (`Num/HeroKPI`), keterangan rumus, dan tautan bawah **`Lihat rincian >`**:
       - **Kartu 1 — `Iuran Tepat Waktu`:** Nilai `83%`, keterangan `5/6 bulan tepat waktu (≤ tgl 10)`, `Badge/Waspada` atau `Badge/Aman`.
       - **Kartu 2 — `Kehadiran Kegiatan`:** Nilai `75%`, keterangan `3 dari 4 kegiatan selesai (target 60%)`, `Badge/Aman`.
       - **Kartu 3 — `Aduan Selesai Tepat Waktu`:** Nilai `100%`, keterangan `"Kinerja pengurus atas aduan Anda · 2 dari 2 aduan ≤ 7 hari (target ≥ 90%)"`, `Badge/Aman`.
     - State pembagi 0 (pada frame `Kosong`): nilai menampilkan `"Belum ada data"`.
  4. **Aksi Cepat (4 Tombol Kartu):**
     - *Laptop:* 4 kolom sejajar (`grid-cols-4`). *Mobile:* 2×2 grid (`grid-cols-2`).
     - Item: (1) `Bayar Iuran`, (2) `Lapor Aduan`, (3) `Ajukan Surat`, (4) `Transparansi Kas`.
  5. **Kartu `Kalender` (bukan "Kalender Lingkungan"):**
     - Header rapi tidak sumpek di Mobile: Baris 1 judul `Kalender` + tautan `Buka Lengkap →`; Baris 2 (atau kanan di Laptop) toggle pil `Kalender` | `Daftar` dan navigasi bulan `< Des 2026 >`.
     - Grid kalender ringkas (cakupan secukupnya di Beranda) dengan titik penanda warna (emerald = kegiatan, waspada = iuran, terracotta = pengumuman).
     - **Panel Detail di Bawah Kalender** saat tanggal diklik (`TanggalDipilih`): menampilkan kartu agenda tanggal tsb yang dapat diklik untuk membuka **Modal Detail Kontekstual**:
       - Konteks Iuran → tombol `Bayar Iuran`
       - Konteks Pengumuman → tombol `Tandai Sudah Dibaca`
       - Konteks Kegiatan mendatang → tombol `Konfirmasi Kehadiran`
       - Konteks Kegiatan selesai → info bukti presensi (`Hadir · Tercatat 19.38 WIB`) + akses `Dokumentasi & Notulen`.
  6. **Pengumuman RT (terletak di Beranda karena tidak ada menu khusus Pengumuman):**
     - Kartu rapi di Mobile (judul, tanggal terbit, isi ringkas, `Badge` `Belum dibaca` / `Sudah dibaca`).
     - Baris aksi bawah rapi: tombol `Tandai Sudah Dibaca` (berubah hijau `Sudah Dibaca ✓` saat diklik) + tombol `Bagikan WA` (ikon `Share2`, membuka `wa.me`).
  7. **Jejak Audit Umum (`ActivityStrip`):** Judul `Aktivitas Terkini Anda`, menampilkan 5 log aktivitas lintas fitur milik warga sendiri.

### 2.3 Kalender Terpadu (`/app/kalender`)
- **Frame:** `Laptop/Warga/Kalender/Bulan`, `Daftar`, `ModalDetailAgenda`, `Kosong` (dan versi `Mobile/...`).
- **Urutan Elemen:** Judul `Kalender Terpadu`, filter kategori (`Semua`, `Kegiatan`, `Iuran`, `Pengumuman`), toggle `Kalender` | `Daftar`, tampilan penuh grid bulan (Laptop: sel besar dengan label teks; Mobile: sel padat dengan titik warna + daftar item di bawah), **Modal Detail Agenda**, dan `ActivityStrip`.

### 2.4 Arsip Notulen (`/app/notulen`)
- **Frame:** `Laptop/Warga/Notulen/Default`, `ModalDetail`, `PencarianTidakDitemukan`, `Kosong` (dan versi `Mobile/...`).
- **Urutan Elemen:** Judul `Arsip Notulen`, kotak `Input/Search` (`Cari topik rapat atau keputusan...`), daftar kartu notulen terkunci (judul rapat, tanggal, jumlah hadir, kode verifikasi `NOT-2026-12-A8F1`, ringkasan keputusan, tombol `Baca Lengkap`), dan **Modal Detail Notulen** (isi lengkap, daftar keputusan, stempel final terkunci, tombol `Tutup`).

---

## 3. TEKS PERSIS WEBSITE & DATA DUMMY KONSISTEN

- **Persona Warga:** `Bu Rina` (`Rina Kartika`), `Blok C No. 14`, RT 14 / RW 13.
- **Ringkasan Tagihan:** `Rp 50.000` (`1 bulan terlambat — Desember 2026`).
- **Angka KPI (sama persis dengan modul Kas, Kegiatan, Layanan):**
  - `Iuran Tepat Waktu`: `83%` (`5/6 bulan`)
  - `Kehadiran Kegiatan`: `75%` (`3/4 kegiatan`)
  - `Aduan Selesai Tepat Waktu`: `100%` (`2/2 aduan`)
- **Pengumuman RT (2 kartu):**
  1. `Jadwal Kerja Bakti Awal Tahun` — Terbit `24 Des 2026` — `"Mohon warga Blok A–D membawa peralatan kebersihan saluran pada Minggu, 10 Jan 2027 pukul 07.00 WIB."` — Status: `Belum dibaca`
  2. `Batas Pembayaran Iuran Desember` — Terbit `05 Des 2026` — `"Pembayaran iuran bulanan paling lambat tanggal 10 setiap bulan agar tercatat tepat waktu."` — Status: `Sudah dibaca`
- **Notifikasi Dropdown:**
  - Tab `Perlu Tindakan`: `Tagihan Iuran Desember belum dibayar` · `Konfirmasi kehadiran Kerja Bakti 10 Jan 2027`
  - Tab `Pembaruan Info`: `Surat Keterangan Domisili telah terbit` · `Aduan ADU-2026-041 sedang diproses Pak Hendro`

---

## 4. MATRIKS CASE & KELENGKAPAN STATE

| Kategori | State | Status di Modul 02 |
|---|---|---|
| **Form** | Kosong / Fokus / Terisi / Pencarian | Ada pada input pencarian di `/app/notulen` |
| | Tidak valid / Mengirim / Sukses / Gagal | Tidak ada (modul baca & navigasi) |
| **Tombol** | Normal / Hover (Laptop) / Ditekan (Mobile) / Nonaktif / Aktif / Loading | Ada (termasuk toggle `Teks Besar`, `Tandai Sudah Dibaca`, `Kalender`/`Daftar`) |
| **Pilihan** | Tab aktif / Filter kategori | Ada (Tab NotifBell, Toggle Kalender/Daftar, Filter kategori Kalender) |
| **Daftar/Kartu** | Ada data / Kosong / Loading / Error / Pencarian tidak ditemukan | Semua Ada (termasuk KPI `"Belum ada data"` saat pembagi 0) |
| **Alur** | Berhasil / Batal / Kembali | Ada (Keluar/Batal di ConfirmModal, Tutup Drawer/Modal); `Ditolak` tidak ada |

---

## 5. PERINTAH MEMBUAT PROTOTYPE (TERPISAH LAPTOP & MOBILE)

1. `Beranda/Default` → klik `NotifBell` → Open Overlay `NotifDropdown/PerluTindakan` (`Dissolve 150ms`) → klik tab `Pembaruan Info` → `Smart Animate 200ms`.
2. *(Mobile)* `Beranda/Default` → klik `Menu` → Open Overlay `MobileDrawer/Warga` (`Move In Left 220ms`) → klik `X` / backdrop → Close Overlay.
3. `UserChip > LogOut` → Open Overlay `ModalKeluar` → `Batal` (Close Overlay) / `Ya, Keluar` (sambung ke `Auth/Masuk/Kosong` di File 10).
4. `Beranda/Default` → klik tombol `Type` → `Beranda/TeksBesar` (`Smart Animate 200ms`).
5. `Beranda/Default` → klik `Tandai Sudah Dibaca` pada Pengumuman → `Beranda/PengumumanTerbaca` (`Smart Animate 200ms`).
6. `Beranda/Default` → klik tanggal bertanda di Kalender → `Beranda/TanggalDipilih` (`Smart Animate 200ms`) → klik kartu agenda di bawah kalender → Open Overlay `ModalDetailAgenda`.
7. `Beranda/Default` → klik `Buka Lengkap` → `Warga/Kalender/Bulan` (`Dissolve 150ms`) → klik tab `Daftar` → `Warga/Kalender/Daftar` (`Smart Animate 200ms`).
8. **Tautan lintas modul (sambungkan di File 10):**
   - `Bayar Semua` / `Aksi Cepat: Bayar Iuran` / KPI `Iuran Tepat Waktu` → `Warga/Kas/TagihanSaya`
   - `Aksi Cepat: Transparansi Kas` → `Warga/Kas/Transparansi`
   - `Aksi Cepat: Lapor Aduan` / KPI `Aduan Selesai Tepat Waktu` → `Warga/Layanan/Laporan`
   - `Aksi Cepat: Ajukan Surat` → `Warga/Layanan/Surat`
   - KPI `Kehadiran Kegiatan` → `Warga/Kegiatan/RekapKehadiran`
   - Bottom Nav / Sidebar items → masing-masing modul Warga.

---

## 6. TITIK AWAL FLOW & TUGAS MAZE (TERPISAH LAPTOP & MOBILE)

- **Flow 4A (Laptop) & Flow 4B (Mobile) — Memahami KPI & Cek Pengumuman di Beranda:**
  - *Titik awal:* `Warga/Beranda/Default`
  - *Tugas Maze:* "Anda baru saja masuk sebagai Bu Rina. Tandai pengumuman terbaru sebagai sudah dibaca, lalu buka rincian KPI Kehadiran Kegiatan Anda."
  - *Frame sukses:* `Warga/Kegiatan/RekapKehadiran` (setelah melewati `Beranda/PengumumanTerbaca`).
- **Flow 5A (Laptop) & Flow 5B (Mobile) — Melihat Agenda Kalender Lengkap:**
  - *Titik awal:* `Warga/Beranda/Default`
  - *Tugas Maze:* "Cek agenda bulan ini di kalender lengkap, lalu ubah tampilannya ke mode Daftar."
  - *Frame sukses:* `Warga/Kalender/Daftar`.

---

## 7. SCREENSHOT ACUAN YANG HARUS DILAMPIRKAN
Dari `figma-prompts/screenshots/laptop/` dan `figma-prompts/screenshots/mobile/`:
- `02-warga-beranda.png`
- `02-warga-notif.png`
- `02-warga-drawer.png` *(Mobile)* & `02-warga-logout-modal.png` *(Laptop)*
- `02-warga-kalender.png`
- `02-warga-notulen.png`

---

## 8. CHECKLIST KECOCOKAN MODUL 02
- [ ] Tidak ada istilah teknis `"KPI RAG"`, tidak ada kartu `"Target Dana"`, tidak ada kata `"Tertunggak"` (ganti `"Terlambat"`), dan judul kalender adalah `"Kalender"` (bukan `"Kalender Lingkungan"`).
- [ ] Ketiga kartu KPI (`Iuran Tepat Waktu 83%`, `Kehadiran Kegiatan 75%`, `Aduan Selesai Tepat Waktu 100%`) dapat diklik dan angkanya cocok dengan data modul tujuan.
- [ ] `Ajukan Surat` mengarah ke tab Surat dan `Transparansi Kas` mengarah ke tab Transparansi Kas.
- [ ] Pengumuman RT tampil rapi di Mobile dengan aksi `Tandai Sudah Dibaca` & `Bagikan WA`.
- [ ] Header dan Bottom Nav Mobile terkunci (`Fixed`) saat scroll.

--- SELESAI PROMPT ---
