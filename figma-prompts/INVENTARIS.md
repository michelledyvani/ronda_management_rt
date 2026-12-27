# TAHAP 1 — INVENTARIS LENGKAP APLIKASI RONDA (MANAJEMEN RT)

> **Sumber kebenaran:** Kode aktual (`src/main.tsx`, `src/components/*`, `src/pages/*`) dan aplikasi berjalan pada dua viewport resmi: **Laptop `1440 × 900 px`** dan **Mobile `390 × 844 px`**.
> **Aturan data:** Seluruh dokumen ini dan prompt berikutnya menggunakan **data dummy fiktif** yang konsisten lintas modul. Tidak ada kredensial asli, sandi/PIN asli, secret `.env`, maupun kotak akun demo yang disalin.

---

## 0. Ringkasan Arsitektur & Perbedaan Platform (Laptop vs Mobile)

| Aspek | Laptop (`1440 × 900 px`) | Mobile (`390 × 844 px`) |
|---|---|---|
| **Navigasi Utama (Area Login)** | Sidebar tetap kiri (`w-64` / `256 px`, putih, border kanan `#E6E2DC`) berisi Brand, menu utama, garis pemisah, menu tambahan, dan `UserChip` + tombol Keluar. | Navigasi bawah tetap (`fixed bottom-0`, 5 kolom grid rata tengah, ikon di pil `#EBF4F0` saat aktif, teks 10 px 1–2 baris center-aligned) + Drawer geser dari kiri (`w-72` / `288 px`) via tombol hamburger `Menu` di header. |
| **Header (Sticky `h-16` / `64 px`)** | `lg:pl-64`, menampilkan tombol Pencarian Lintas Modul (`Ctrl K` — khusus Ketua RT) atau judul `Portal Warga RT` (Warga), tombol Ukuran Teks (`Type`), dan `NotifBell`. | Tombol hamburger `Menu` (`42×42 px`), input tombol pencarian (tanpa `<kbd>Ctrl K</kbd>` karena `hidden sm:inline`) atau `Portal Warga RT`, tombol `Type`, dan `NotifBell`. |
| **Area Konten Utama** | `max-w-6xl` (`1152 px`) di dalam area `1440 - 256 = 1184 px`, `px-6 pt-5 pb-10`. Grid 2–4 kolom (`sm:grid-cols-2`, `md:grid-cols-3`, `lg:grid-cols-4`). | Lebar penuh `390 px`, `px-4 pt-5 pb-24` (ruang ekstra untuk bottom nav). Umumnya 1 kolom atau 2 kolom ringkas untuk kartu mini. |
| **Tabel vs Kartu** | Tabel HTML lebar penuh dengan kolom lengkap (`overflow-x-auto`). | Tabel responsif dapat di-scroll horizontal atau diubah menjadi daftar kartu bertumpuk (contoh: Riwayat Tagihan, Daftar Warga, Transaksi). |
| **Modal & Overlay** | Terpusat (`items-center justify-center p-4`), sudut `rounded-2xl`, lebar `max-w-md` (`448 px`) / `max-w-lg` (`512 px`) / `max-w-xl` (`576 px`) / `max-w-2xl` (`672 px`). | Bottom sheet (`items-end p-0`) dengan sudut atas `rounded-t-2xl`, tinggi maks `max-h-[90vh]`, dapat di-scroll di dalam. |
| **Interaksi & Target Sentuh** | State **Hover** dan **Focus** (`focus:border-emerald focus:ring-2 focus:ring-emerald/20`) wajib tersedia. | State **Active/Pressed** (`scale(0.97)`), simulasi **Keyboard virtual** saat input aktif, area sentuh minimal **`44 × 44 px`** (beberapa tombol ikon kecil di kode saat ini `40–42 px` — dicatat di bagian catatan). |
| **Dropdown Notifikasi** | Popup `w-80` (`320 px`) menempel kanan di bawah tombol `NotifBell`. | Popup `w-[min(90vw,20rem)]` (`320 px` di dalam viewport `390 px`), menempel kanan. |

---

## 1. Peran: PUBLIK (Belum Masuk / Tamu)

### 1.1 Halaman Beranda Publik — `/` (`src/pages/Landing.tsx`)
- **Navigasi Atas (Sticky `h-16`):** Brand `RONDA` (logo `/app-icon.png` + teks `RONDA`), tautan jangkar (`Fitur`, `Cara Kerja`, `Tentang`, `Layanan`, `Galeri` — hanya tampil di Laptop `md:flex`, tersembunyi di Mobile), tombol `Masuk` (outline) & `Daftar` (primary).
- **Bagian-bagian Halaman:**
  1. **Hero Section:** Badge lingkungan (`RT 14 / RW 13 · Sidotopo Wetan, Surabaya`), Headline (`Transparan, Aman, Tertib — untuk Seluruh Warga RT.`), subjudul, CTA (`Daftar pakai kode undangan` + `Masuk Portal`), dan Kartu Pratinjau Aplikasi (Laptop: berdampingan 2 kolom `lg:grid-cols-2`; Mobile: bertumpuk 1 kolom) menampilkan ringkasan statistik publik dari API `/api/public/stats` (Jumlah KK, Total Kas RT, Kegiatan Terlaksana, Tingkat Kehadiran).
  2. **6 Kartu Fitur Utama (`#fitur`):** Termasuk kartu keamanan `Data Warga Terlindungi` ("Data penting dienkripsi, akses dibatasi sesuai peran, dan aktivitas penting tercatat. Dirancang mengacu pada UU PDP"). Grid `md:grid-cols-3` (Laptop) / 1 kolom (Mobile).
  3. **Cara Kerja (`#cara-kerja`, latar gelap `#1C211E`):** Judul `Tiga langkah menuju akses penuh` dengan 3 kartu: (1) `Daftar pakai kode`, (2) `Verifikasi`, (3) `Mulai gunakan`. Grid 3 kolom (Laptop) / 1 kolom (Mobile).
  4. **Profil Lingkungan (`#tentang`):** Latar `#EBF4F0/40`, `Tentang Lingkungan RT 14 / RW 13`, `Kel. Sidotopo Wetan · Kec. Kenjeran · Kota Surabaya`.
  5. **Manfaat untuk Semua Pihak:** 2 kartu (`Untuk Warga` badge emerald, `Untuk Pengurus RT` badge bahaya). Grid 2 kolom (Laptop) / 1 kolom (Mobile).
  6. **Katalog Layanan Administrasi (`#layanan`):** 6 item surat (Surat Keterangan Domisili, Pengantar KTP/KK, Pengantar SKCK, Keterangan Usaha, Pengantar Nikah, Keterangan Tidak Mampu / Lainnya). Grid 3 kolom (Laptop) / 1 kolom (Mobile).
  7. **Dokumentasi Kegiatan Terlaksana (`#galeri`):** 6 kartu foto/emoji dengan stempel waktu. Grid 3 kolom (Laptop) / 2 kolom (Mobile).
  8. **Banner Stop Gate CTA:** Kartu gradien emerald `Akses layanan penuh butuh akun terverifikasi` + tombol `Daftar Sekarang` & `Masuk`.
  9. **Footer:** 3 kolom (Laptop) / 1 kolom (Mobile): Brand RONDA, Jam Pelayanan Pengurus, Kepatuhan Data, baris hak cipta `© 2026 RONDA · Manajemen RT 14 RW 13 Sidotopo Wetan, Surabaya.`
- **State:** `Default (Data dimuat)`, `Loading` (nilai statistik `—`), `Hover` (Laptop), `Pressed` (Mobile).
- **Modal:** Tidak ada.

### 1.2 Halaman Masuk Portal Tunggal — `/masuk` (`src/pages/Login.tsx`)
> **Catatan PENTING:** Tidak ada tombol/tab "Masuk Pengurus RT", tidak ada opsi Passkey, tidak ada teks "minimal 15 karakter" pada form masuk, dan tidak ada placeholder titik-titik (`••••`) pada input sandi/PIN.
- **Stage 1 — `cred` (Form Masuk Tunggal):**
  - Brand `/app-icon.png` + `RONDA`, judul `Masuk Portal RT`, subjudul `Satu portal untuk warga dan pengurus RT.`
  - Input `Email`, Input `Kata Sandi` (dengan tombol ikon mata `Eye`/`EyeOff` ≥ 44 px, placeholder kosong).
  - Tombol `Masuk` (lebar penuh).
  - Tautan tepat di bawah tombol Masuk: `Warga baru? Daftar pakai kode` → `/daftar`.
  - Baris tautan pemulihan: `Lupa kata sandi?` (buka Stage 3) dan `Ganti nomor HP? (Verifikasi tatap muka RT)` (buka Stage 5).
  - Tautan bawah: `← Kembali ke Beranda` → `/`.
  - **State:** Kosong, Fokus/Terisi sebagian, Lengkap, Tidak valid / Error `401` ("Email atau kata sandi salah"), Loading (`Memverifikasi...`), Password Terlihat (`EyeOff`).
- **Stage 2 — `mfa` (Verifikasi 2FA Pengurus / Ketua RT):**
  - Muncul otomatis hanya jika login dengan akun peran `ketua` dan sandi benar.
  - Tombol `← Kembali` (kembali ke `cred`).
  - Judul `Verifikasi Pengurus RT`, instruksi memasukkan PIN 6 digit & OTP 2FA 6 digit (berlaku 5 menit, maks 5× salah).
  - Input `PIN Pengurus (6 digit)` (placeholder kosong, ikon mata/masked), Input `Kode OTP 2FA (6 digit)` (placeholder kosong).
  - Tombol `Verifikasi & Masuk`.
  - **State:** Kosong, Terisi, Salah (sisa percobaan), Terkunci 5× salah, Loading, *(Dev-only: banner "Mode development — Simulasi OTP" — dicatat, tidak ditampilkan di versi produksi/Maze)*.
- **Stage 3 — `forgot_email` (Lupa Kata Sandi — Langkah 1):**
  - Tombol `← Kembali`, judul `Lupa Kata Sandi`, input `Email Terdaftar`, tombol `Kirim Kode OTP`.
  - **State:** Kosong, Terisi, Mengirim, Sukses (lanjut ke Stage 4 dengan pesan generik anti-enumerasi).
- **Stage 4 — `forgot_reset` (Lupa Kata Sandi — Langkah 2):**
  - Tombol `← Kembali` (input dipertahankan), input `Kode OTP (6 digit)`, `Kata Sandi Baru` (ketentuan **minimal 15 karakter** + ikon mata, placeholder kosong), `Konfirmasi Kata Sandi Baru` (ikon mata, placeholder kosong), tombol `Simpan Kata Sandi Baru`.
  - **State:** Kosong, Validasi sandi < 15 karakter / konfirmasi tidak cocok, OTP salah / hangus 5×, Loading, Sukses (toast + kembali ke Stage 1).
- **Stage 5 — `phone_form` (Pengajuan Ganti Nomor HP — Verifikasi Tatap Muka):**
  - Tombol `← Kembali`, judul `Pengajuan Ganti Nomor HP`, kotak info bahwa nomor HP tidak berubah langsung sebelum verifikasi tatap muka dengan Ketua RT.
  - Input `Email atau Nama Lengkap`, `Nomor HP Baru`, `Alasan Singkat`, tombol `Kirim Pengajuan`.
  - **State:** Kosong, Terisi, Tidak valid, Loading, Sukses (lanjut ke Stage 6).
- **Stage 6 — `phone_done` (Konfirmasi Pengajuan Ganti Nomor HP):**
  - Ikon centang hijau, judul `Pengajuan Diterima`, instruksi membawa identitas asli (KTP/KK) menemui Ketua RT di Balai Warga, tombol `Kembali ke Halaman Masuk`.

### 1.3 Halaman Pendaftaran Warga — `/daftar` (`src/pages/Register.tsx`)
> **Catatan PENTING:** Tanpa kolom input NIK / No. KK. Hanya menggunakan Kode Undangan, Nama Lengkap, Tanggal Lahir, Nama Anggota Keluarga, Email, dan Kata Sandi (minimal 15 karakter).
- **Stepper 3 Tahap:** `1. Kode & Data Diri` → `2. Verifikasi OTP` → `3. Menunggu RT`.
- **Tahap 1 (`step = 0`) — Kode & Data Diri:**
  - Input `Kode Undangan dari Ketua RT`, `Nama Lengkap` (sesuai KK), `Tanggal Lahir` (date picker), `Nama Anggota Keluarga (pisahkan koma)`, `Email`, `Kata Sandi` (syarat **minimal 15 karakter** + tombol ikon mata, placeholder kosong), `Konfirmasi Kata Sandi` (ikon mata, placeholder kosong).
  - Tombol `Lanjut & Kirim OTP`.
  - Tautan `Sudah punya akun? Masuk` → `/masuk`.
  - **State:** Kosong, Fokus/Terisi sebagian, Lengkap, Error (kode undangan tidak valid / kedaluwarsa / kuota habis / sandi < 15 karakter / email sudah terdaftar), Mengirim.
- **Tahap 2 (`step = 1`) — Verifikasi OTP 6 Digit:**
  - Info pengiriman OTP ke nomor HP tersamar yang tercatat di data RT (berlaku 5 menit, maks 5× salah).
  - Input `Kode OTP (6 digit)` (placeholder kosong).
  - Tombol `← Kembali` & `Verifikasi OTP`.
  - **State:** Kosong, Terisi, Salah OTP (hitung percobaan 1–4), Terkunci 5× salah (OTP hangus), Kedaluwarsa, Mengirim, Sukses (redirect ke `/pending`).

### 1.4 Halaman Verifikasi Keaslian Surat Publik — `/verifikasi-surat/:token` (`src/pages/VerifyLetter.tsx`)
- **Konten:** Tanpa login, dapat diakses langsung lewat pindai QR surat resmi.
- **State:**
  1. `Loading` (`Memeriksa keaslian surat...`)
  2. `Sah / Valid` (badge hijau `SAH / VALID`, menampilkan Nomor Surat, Jenis Surat, Tanggal Terbit, Nama Pemohon **tersamar** mis. `R*** K******`, Penandatangan Ketua RT, tanpa NIK & tanpa alamat lengkap)
  3. `Dicabut` (badge merah `DICABUT`, keterangan surat sudah tidak berlaku & alasan pencabutan)
  4. `Tidak Ditemukan` (ikon error, pesan kode verifikasi tidak valid)

---

## 2. Peran: WARGA PENDING / DITOLAK

### 2.1 Halaman Gerbang Status Akun — `/pending` (`src/pages/PendingGate.tsx`)
- **State A — Status `MENUNGGU` / `PENDING`:**
  - Kartu terpusat (`max-w-lg`), ikon jam/perisai amber, badge `Menunggu Persetujuan RT`.
  - Judul `Akun Anda Sedang Diverifikasi`, keterangan nama pendaftar, ringkasan 3 langkah proses, tombol `Muat Ulang Status` & tombol `Keluar`.
- **State B — Status `REJECTED` (Ditolak):**
  - Ikon peringatan merah, badge `Pengajuan Ditolak`.
  - Kotak alasan penolakan (`reject_reason`) dari Ketua RT ditampilkan secara jelas.
  - Tombol `Daftar Ulang` (`/daftar`) & `Keluar`.
- **Catatan Teknis Kode (`PreviewBanner`):** Di `src/components/Layout.tsx:182` terdapat komponen `PreviewBanner` untuk warga non-`ACTIVE`, tetapi `Protected` di `src/main.tsx:72-74` selalu mengarahkan warga non-`ACTIVE` ke `/pending`, sehingga `PreviewBanner` saat ini tidak pernah muncul pada alur berjalan (dicatat sebagai kondisi tidak terjangkau di kode).

---

## 3. Peran: WARGA AKTIF (`/app/*`)

### 3.0 Kerangka Global Warga (`src/components/Layout.tsx`)
- **Sidebar Laptop (`256 px`):**
  - Utama: `Beranda` (`/app`), `Kas & Iuran` (`/app/kas`), `Layanan` (`/app/layanan`), `Kegiatan` (`/app/kegiatan`)
  - Pemisah + Tambahan: `Kalender Terpadu` (`/app/kalender`), `Profil` (`/app/profil`)
  - Footer sidebar: `UserChip` (avatar inisial terrakota, nama, peran `Warga`, tombol `LogOut`)
- **Bottom Nav Mobile (5 tab rata tengah):** `Beranda`, `Kas & Iuran`, `Layanan`, `Kegiatan`, `Profil`
- **Drawer Mobile (`288 px`, geser dari kiri):** Semua 6 menu + `UserChip` + tombol tutup `X`
- **Header Sticky (`64 px`):** Judul `Portal Warga RT`, tombol `Type` (toggle mode Teks Besar `18.5px` ramah lansia), tombol `NotifBell` (dengan lencana angka merah jika ada belum dibaca).
- **Overlay Global:**
  - Dropdown `NotifBell` (2 tab: `Perlu Tindakan`, `Pembaruan Info`; state ada item / kosong)
  - `ConfirmModal` Keluar dari Akun (`Ya, Keluar` / `Batal`)
  - `Tour` (kartu tur 7 langkah melayang; hanya muncul jika dipicu)
  - `Toaster` (notifikasi melayang pojok kanan atas: sukses hijau, error merah, info arang)
  - `ErrorBoundary` (halaman fallback jika error runtime)

### 3.1 Beranda Warga — `/app` (`src/pages/warga/Home.tsx`)
- **Banner Kegiatan Live (kondisional):** Tampil warna terrakota jika ada kegiatan `LIVE` saat ini + tombol `Presensi Sekarang` → `/app/kegiatan`.
- **Kartu Sapaan & Ringkasan Tagihan Iuran:** Sapaan personal (`Selamat pagi/siang/sore/malam, Bu Rina`), status tagihan bulan berjalan, angka total terlambat (`Terlambat`, bukan "Tertunggak"), tombol ringkas `Bayar Semua` → `/app/kas`.
- **Aksi Cepat (4 tombol grid 2×2 Mobile / 4 kolom Laptop):**
  1. `Bayar Iuran` → `/app/kas`
  2. `Lapor Aduan` → `/app/layanan?tab=laporan`
  3. `Ajukan Surat` → `/app/layanan?tab=surat`
  4. `Transparansi Kas` → `/app/kas?tab=transparansi`
- **Ringkasan Kinerja & Kepatuhan Pribadi (3 Kartu KPI yang bisa diklik — TANPA istilah "KPI RAG" & TANPA kartu Target Dana):**
  1. `Iuran Tepat Waktu` (`83%` · 5/6 bulan) → klik ke `/app/kas`
  2. `Kehadiran Kegiatan` (`75%` · 3/4 kegiatan, target 60%) → klik ke `/app/kegiatan?section=rekap`
  3. `Aduan Selesai Tepat Waktu` (`100%` · 2/2 aduan, target ≥ 90%, ket: "Kinerja pengurus atas aduan Anda") → klik ke `/app/layanan?tab=laporan`
  - State pembagi 0: tampil `"Belum ada data"`.
- **Kalender Mini (`Kalender`, bukan "Kalender Lingkungan"):** Header bersih (judul, toggle Tampilan Kalender/Daftar, tautan `Buka Lengkap` → `/app/kalender`), grid bulan compact, panel detail di bawah saat tanggal dipilih (aksi kontekstual: Bayar Iuran / Sudah Baca Pengumuman / Konfirmasi Kehadiran atau Dokumentasi & Notulen + bukti presensi).
- **Pengumuman RT:** Kartu rapi ramah mobile, badge `Belum dibaca` / `Sudah dibaca`, tombol aksi `Tandai Sudah Dibaca` & tombol `Bagikan WA` (`wa.me`).
- **Jejak Audit Umum (`ActivityStrip`):** 5 aktivitas terbaru pribadi warga.
- **State:** Data lengkap, Loading (Skeleton), Kosong (tidak ada tagihan/pengumuman), Error jaringan.

### 3.2 Kas & Iuran Warga — `/app/kas` (`src/pages/warga/Kas.tsx`)
- **Tab Atas (2 tab):** `Tagihan Saya` | `Transparansi Kas`
- **Tab 1 — `Tagihan Saya`:**
  - Kartu pengingat iuran ramah mobile & lansia.
  - 3 kartu ringkasan status yang dapat diklik sebagai filter: `Lunas`, `Menunggu Verifikasi`, `Belum / Terlambat`.
  - Bar filter visual jelas (ikon filter + chevron): Filter Status (`Semua`, `Lunas`, `Menunggu Verifikasi`, `Belum / Terlambat`) & Filter Tahun (`Semua Tahun`, `2026`, dst.).
  - Daftar rincian tagihan per bulan (item `PAID` menampilkan ikon centang hijau + teks `Lunas` dan non-selektabel; item `WAITING` badge amber; item `UNPAID` dapat dicentang).
  - Bilah aksi melayang/bawah saat tagihan dipilih: total nominal + tombol `Bayar` (bukan "Bayar Terpilih").
  - **Modal `Bayar Iuran`:** Pilihan metode (`Bayar sesuai nominal` [transfer], `QRIS` [kode QR simulasi tanpa teks "scan di aplikasi bank"], `Tunai ke Bendahara`), nominal total, `PhotoInput` unggah bukti bayar, tombol `Kirim Bukti Pembayaran` & `Batal`.
  - Jejak Audit khusus Kas & Iuran (`scope="kas"`).
- **Tab 2 — `Transparansi Kas`:**
  - 1 Kartu `Total Kas` (tanpa 3 sub-kartu Operasional/Darurat/Khusus di dalamnya).
  - Filter rentang `Tren Kas` (`6 Bulan` | `1 Tahun`), grafik batang pemasukan vs pengeluaran + tabel ringkas (Bulan, Masuk, Keluar, Selisih — rapi di mobile tanpa terpotong).
  - Daftar transaksi kas dengan filter kantong (setiap kantong menampilkan dana masuk & keluar) + tombol lihat bukti pengeluaran.
  - **Modal `Bukti Pengeluaran`:** Foto struk/kwitansi, keterangan, tanggal, nominal, kantong.
  - Jejak Audit khusus Kas & Iuran.

### 3.3 Layanan Warga — `/app/layanan` (`src/pages/warga/Layanan.tsx`)
- **Header & Pencarian Lintas Layanan:** Judul `Layanan Warga` + kotak pencarian tunggal di samping judul (mencari kode tiket laporan, aspirasi, dan surat sekaligus, hasil menyorot/memfilter tab masing-masing).
- **Tab Atas (3 tab — TANPA tab pencarian terpisah):** `Laporan & Aduan` | `Aspirasi` | `Ajukan Surat`
- **Tab 1 — `Laporan & Aduan`:**
  - `DraftRestore` (jika ada draf tersimpan) & indikator `DraftSaved` (hari, jam, menit).
  - Form 4 tahap (`Stepper`): (1) Kategori & Urgensi, (2) Lokasi & Kronologi (termasuk opsi `Kirim sebagai anonim` — tanpa kolom No. WA publik), (3) `PhotoInput` (Ambil Kamera & Unggah Foto), (4) Pratinjau & Kirim.
  - State sukses kirim: Kode tiket + tombol `Salin` (auto-copy), tombol `Lihat Status` (scroll ke Riwayat) & `Buat Laporan Lagi`.
  - Riwayat Laporan Saya di bawah form (klik kartu membuka **Modal Detail Laporan** dengan timeline 4 tahap: Terkirim → Dibaca Pak RT → Diproses [PJ & Estimasi] → Selesai [Foto bukti akhir] + tombol `Kembali`).
  - Jejak Audit khusus Laporan (`scope="laporan"`).
- **Tab 2 — `Aspirasi`:**
  - Tombol primer `Usulkan Aspirasi` + tombol sekunder lembut `Aspirasi Saya` (scroll/filter cepat).
  - Daftar papan aspirasi warga: badge status, jumlah dukungan, label `Usulan Anda` pada aspirasi sendiri (tombol jempol nonaktif), tombol jempol `Setuju` (hijau permanen setelah disetujui 1×).
  - **Modal `Usulkan Aspirasi`:** Judul, kategori, uraian, penanda jelas `Usulan ini bersifat anonim`, tombol `Terbitkan`.
  - **Modal Konfirmasi Setuju (1×):** Pertanyaan `"Apakah Anda yakin menyetujui aspirasi ini? Dukungan hanya dapat diberikan satu kali dan tidak dapat dibatalkan."`, tombol `Batal` & `Ya, Saya Setuju`.
  - Jejak Audit khusus Aspirasi (`scope="aspirasi"`).
- **Tab 3 — `Ajukan Surat`:**
  - Form pengajuan langsung / modal: Jenis Surat (`Domisili`, `Pengantar KTP/KK`, `Pengantar SKCK`, `Keterangan Usaha`, `Lainnya` + input manual jenis surat), Pemohon (`Untuk Siapa` dari anggota KK sendiri — nama & alamat terisi otomatis), Keperluan (wajib), Tanggal Dibutuhkan, Catatan, Lampiran opsional privat (validasi tipe & ukuran, muncul jika jenis surat memerlukan), Checkbox `"Data ini benar"`, tombol `Kirim Pengajuan`, serta catatan bawah: `"Pengajuan surat akan ditindaklanjuti oleh Ketua RT melalui WhatsApp apabila diperlukan kelengkapan atau konfirmasi tambahan."`
  - Daftar Riwayat Pengajuan Surat (status `Diajukan`, `Diperiksa`, `Perlu Diperbaiki` + tombol `Perbaiki & Kirim Ulang`, `Ditolak` + alasan, `Terbit` + tombol `Lihat` + lama proses target maks 3 hari kerja).
  - **Modal `LetterView` (Pratinjau & Cetak Surat Terbit):** Kop RT 14/RW 13, nomor surat romawi otomatis, isi surat, nama Ketua RT (tanpa tempel gambar tanda tangan), **QR asli** menuju `/verifikasi-surat/:token`, tombol `Cetak / Simpan PDF` & `Tutup`.
  - Jejak Audit khusus Surat (`scope="surat"`).

### 3.4 Kegiatan & Presensi Warga — `/app/kegiatan` (`src/pages/warga/Kegiatan.tsx`)
- **Tab / Lompat Cepat Atas:** `Kegiatan Aktif` | `Rekap Kehadiran Saya` (langsung dapat diakses tanpa scroll panjang; tujuan klik KPI Kehadiran di Beranda).
- **Daftar Kegiatan Aktif (Belum Mulai & Sedang Berlangsung):**
  - Filter kategori / status, kartu rapi mobile-friendly.
  - Kegiatan `UPCOMING`: klik kartu / tombol `Konfirmasi Kehadiran` → **Modal Konfirmasi Kehadiran** (4 pilihan: `Hadir`, `Telat`, `Tidak Hadir`, `Belum Bisa Ditentukan`; wajib isi alasan untuk Tidak Hadir & Belum Bisa Ditentukan; toggle `Ingatkan Saya` untuk selain Tidak Hadir).
  - Kegiatan `LIVE`: tombol `Presensi QR / Kode` → **Modal Presensi** (tab Pindai QR & input Kode Presensi manual → otomatis tercatat `Hadir` dengan stempel waktu bukti presensi).
- **Bagian / Tab `Rekap Kehadiran Saya` (menggantikan bagian Dokumentasi bawah yang dihapus):**
  - Ringkasan persentase kehadiran (cocok dengan angka KPI di Beranda: `3/4 · 75%`).
  - Semua kegiatan yang sudah selesai (`DONE`): lencana `Hadir` (disertai stempel waktu/kode bukti presensi) atau `Tidak Hadir`, klik kartu → **Modal Detail Kegiatan Selesai** (foto dokumentasi, Notulen untuk rapat / Evaluasi untuk non-rapat, jumlah hadir & konfirmasi).
- Jejak Audit khusus Kegiatan (`scope="kegiatan"`).

### 3.5 Kalender Terpadu Warga — `/app/kalender` (`src/pages/warga/Kalender.tsx`)
- Judul `Kalender Terpadu`, komponen `CalendarView` penuh (toggle Bulan / Daftar, filter kategori Kegiatan / Iuran / Pengumuman, klik tanggal → daftar agenda + klik item → modal detail kontekstual), dan `ActivityStrip`.

### 3.6 Arsip Notulen — `/app/notulen` (`src/pages/warga/Notulen.tsx`)
- Dapat diakses via tautan dari Kegiatan / Tour.
- Daftar notulen rapat final & terkunci, kotak pencarian, filter, kartu menampilkan tanggal, topik, ringkasan, kode verifikasi keaslian (SHA-256 pendek), dan modal/ekspansi isi lengkap.

### 3.7 Profil & Keluarga Warga — `/app/profil` (`src/pages/warga/Profil.tsx`)
> **Catatan PENTING:** Menu `Data Keluarga` sudah digabung di sini; TIDAK ada tampilan/tombol lihat NIK atau No. KK; TIDAK ada edit data diri bebas; TIDAK ada fitur Pusat Keamanan/Token NIK; TIDAK ada kolom No. WA publik.
- **Kartu 1 — Data Diri (Read-only):** Nama Lengkap, Email, Alamat Rumah, Status Akun (`Aktif`).
- **Kartu 2 — Data Keluarga:** Alamat KK + daftar anggota keluarga (Hanya **Nama Lengkap** dan **Usia** + kategori usia; TANPA No. KK dan TANPA NIK).
- **Kartu 3 — Ubah Kata Sandi (dengan OTP):** Tombol `Kirim Kode OTP`, input OTP 6 digit, `Kata Sandi Baru` (minimal 15 karakter + ikon mata), `Konfirmasi Kata Sandi Baru` (ikon mata), tombol `Simpan Kata Sandi`.
- **Kartu 4 — Aksesibilitas:** Pilihan Ukuran Teks (`Normal` vs `Besar — Ramah Lansia`).
- **Kartu 5 — Sesi Perangkat Aktif:** Daftar perangkat yang sedang login (nama browser/perangkat, status `Perangkat ini`, waktu login) + tombol `Putus Sesi` (dengan `ConfirmModal`) & `Keluar dari Semua Perangkat Lain`.
- **Kartu 6 — Beri Masukan Aplikasi:** Pilih kategori, rating bintang 1–5, catatan masukan, tombol `Kirim Masukan`.

---

## 4. Peran: KETUA RT (`/rt/*`)

### 4.0 Kerangka Global Ketua RT (`src/components/Layout.tsx`)
- **Sidebar Laptop (`256 px`):**
  - Utama (5): `Beranda` (`/rt`), `Verifikasi Warga` (`/rt/warga`), `Kas & Iuran` (`/rt/iuran`), `Tindak Lanjut` (`/rt/layanan`), `Kegiatan` (`/rt/kegiatan`)
  - Pemisah + Tambahan (5): `Kalender` (`/rt/kalender`), `Token Pendaftaran` (`/rt/token`), `Buku Kas & Audit` (`/rt/kas`), `Riwayat Aktivitas` (`/rt/audit`), `Pengaturan` (`/rt/profil`)
  - Footer sidebar: `UserChip` (inisial, nama Ketua RT, peran `Ketua RT`, tombol `LogOut`)
- **Bottom Nav Mobile (5 tab rata tengah):** `Beranda`, `Verifikasi Warga`, `Kas & Iuran`, `Tindak Lanjut`, `Kegiatan`
- **Drawer Mobile (`288 px`, geser dari kiri):** Seluruh 10 menu + `UserChip`
- **Header Sticky (`64 px`):** Tombol `GlobalSearch` (`Cari warga, aduan, surat, kegiatan...` + `<kbd>Ctrl K</kbd>` di Laptop), tombol `Type`, `NotifBell`.
- **Modal `GlobalSearch`:** Input pencarian lintas modul + daftar hasil ber-badge (`Warga`, `Aduan`, `Surat`, `Kegiatan`) + state kosong / tidak ditemukan.

### 4.1 Beranda Ketua RT — `/rt` (`src/pages/ketua/Dashboard.tsx`)
- **Kartu Sapaan Hijau (Emerald):** Copywriting ringkas & responsif (`Halo, Pak Slamet` + tanggal + ringkasan status RT).
- **Pusat Aksi (5 Kartu — grid responsif 2/3/5 kolom):**
  1. `Antrian Verifikasi Warga` → `/rt/warga?tab=antrian`
  2. `Bukti Iuran Menunggu` → `/rt/iuran?tab=verif`
  3. `Aduan Perlu Ditindak` → `/rt/layanan?tab=reports`
  4. `Aspirasi Perlu Ditanggapi` → `/rt/layanan?tab=aspirasi`
  5. `Permohonan Surat` → `/rt/layanan?tab=surat`
- **Ringkasan Kinerja RT (6 Kartu Indikator Berwarna Hijau/Kuning/Merah — klik langsung drilldown):**
  1. `Iuran Lunas Bulan Ini` (target ≥ 85%) → `/rt/iuran?tab=status&filter=unpaid`
  2. `KK Menunggak` (≥ 2 bulan, target ≤ 5%) → `/rt/iuran?tab=status&filter=overdue`
  3. `Kas Cukup Untuk` (target > 6 bulan) → `/rt/kas`
  4. `Dana Darurat` (target ≥ 80%) → `/rt/kas?pocket=darurat`
  5. `Layanan Tepat Waktu` (target ≥ 90%; aduan 7 hr, surat 3 hr kerja, aspirasi 7 hr) → `/rt/layanan`
  6. `Kehadiran Warga` (target ≥ 60%) → `/rt/kegiatan?tab=rekap`
- **Widget Prediksi Kas RT (Simulasi What-If):** Iframe Streamlit tertanam (`Prediksi Kas RT` — di Figma digambar sesuai tampilan aktual `streamlit/prediksi_app.py`: slider Tarif Iuran & Tingkat Bayar, metrik proyeksi saldo 6 bulan, grafik proyeksi).
- **Jejak Audit Umum (`ActivityStrip`):** 5 aktivitas terbaru seluruh RT.

### 4.2 Verifikasi & Data Warga — `/rt/warga` (`src/pages/ketua/Warga.tsx`)
- **Tab Atas (3 tab):** `Antrian` | `Warga Aktif` | `Kontrol Akses`
- **Tab 1 — `Antrian`:**
  - **Bagian Antrian Pendaftaran Warga:** Kartu menampilkan data input pendaftar (Nama, Tgl Lahir, Anggota Keluarga), badge hasil pencocokan otomatis (`COCOK` hijau / `TIDAK_DITEMUKAN` amber), perbandingan ringkas KK (TANPA tombol Buka NIK di antrian!), tombol **`Setuju`** (bukan "ACC") & **`Tolak`** (modal wajib isi alasan penolakan).
  - **Bagian Permintaan Ganti Nomor HP (`MENUNGGU_TATAP_MUKA`):** Nama, No. HP lama → baru, alasan, tombol **`Setuju (Sudah Verifikasi Tatap Muka)`** & **`Tolak`** (wajib alasan).
- **Tab 2 — `Warga Aktif`:**
  - Kotak pencarian warga + daftar kartu/baris warga (nama, blok, status aktif/nonaktif, ikon panah kanan `>`).
  - **Modal `Detail Warga` (5 Sub-tab):**
    - Header modal: Nama, Alamat, status, **Panel Lihat NIK** (tombol `Lihat NIK` → `ConfirmPinModal` / verifikasi → tampil NIK asli selama **60 detik** dengan hitung mundur, atau pesan error jelas jika gagal; TANPA "Total Kontribusi").
    - Sub-tab `Keluarga`: daftar anggota keluarga + usia + kategori usia (`Bayi/Balita`, `Anak-anak`, `Remaja`, `Pemuda`, `Dewasa`, `Lansia`), tanpa info No. KK per anggota.
    - Sub-tab `Iuran`: daftar tagihan lunas & belum bayar.
    - Sub-tab `Pembayaran`: riwayat pembayaran.
    - Sub-tab `Kehadiran`: daftar kegiatan yang dihadiri.
    - Sub-tab `Keluhan`: riwayat aduan warga tsb.
    - Aksi bawah: `Aktifkan Kembali` (jika nonaktif) / `Hapus Data Warga (UU PDP)` (modal konfirmasi PIN + alasan).
- **Tab 3 — `Kontrol Akses` (IAM):**
  - Daftar akun, peran, status sesi, filter/tanda login terakhir > 1 bulan, tombol nonaktifkan / pulihkan akses.
- Jejak Audit khusus Warga (`scope="warga"`).

### 4.3 Token Pendaftaran / Kode Undangan — `/rt/token` (`src/pages/ketua/Token.tsx`)
- Tombol `Buat Kode Undangan` → **Modal Buat Kode** (label/catatan, kuota KK, masa berlaku hari) → **Modal Tampil Sekali** (kode undangan plaintext ditampilkan **hanya sekali** + tombol `Salin Kode` + peringatan kode disimpan dalam bentuk hash).
- Daftar kode tersandi (`code_hash` tidak ditampilkan plaintext): status (`Aktif`, `Habis`, `Kedaluwarsa`, `Dicabut`), kuota terpakai/total, tanggal kedaluwarsa, tombol `Cabut` → `ConfirmPinModal`.

### 4.4 Manajemen Iuran — `/rt/iuran` (`src/pages/ketua/Iuran.tsx`)
- **Tab Atas (3 tab, mobile-friendly):** `Verifikasi Bukti` | `Status Bayar` | `Program Iuran`
- **Tab 1 — `Verifikasi Bukti`:**
  - Teks ringkas: `"Sistem mengecek kecocokan nominal dan tanggal transfer."`
  - **Bagian 1 — Cocok Otomatis:** Daftar bukti yang cocok otomatis, dapat dicentang massal + tombol **`Setuju Terpilih (1× PIN)`** → `ConfirmPinModal`.
  - **Bagian 2 — Perlu Cek Manual:** Kartu rapi mobile-friendly, tombol **`Cek`** (bukan "Cek & ACC") → **Modal Cek Bukti Transfer** (gambar bukti transfer, alasan sistem meminta cek manual, tombol `Setuju` [dengan PIN] & `Tolak` [wajib alasan]).
  - Jejak Audit khusus Verifikasi Bukti.
- **Tab 2 — `Status Bayar`:**
  - 2 Filter dropdown visual jelas (Status: Semua/Lunas/Menunggu/Belum/Menunggak ≥ 2 Bln & Bulan/Tahun) + tombol **`Ekspor CSV`**.
  - Tabel/kartu status bayar seluruh KK dengan indikator lunas (centang hijau) dan lama tunggakan.
  - Jejak Audit khusus Status Bayar.
- **Tab 3 — `Program Iuran`:**
  - Grid **7 Kantong Kas** (klik kantong → **Modal Detail Kantong** menampilkan transaksi masuk & keluar + tombol `Catat Kas Keluar`).
  - Daftar Program Iuran aktif & tombol **`Buat Iuran Baru`** → **Modal Wizard 4 Tahap** (copywriting ramah Ketua RT, tanpa input kantong tujuan manual karena otomatis masuk kategori kas).
  - **Modal `Catat Kas Keluar`** (dengan `ConfirmPinModal`).
  - Jejak Audit khusus Program Iuran.

### 4.5 Buku Kas & Audit — `/rt/kas` (`src/pages/ketua/Kas.tsx`)
- **Tab Atas (2 tab — TANPA tab Buku Transaksi terpisah):** `Kantong Kas` | `Analisis`
- **Tab 1 — `Kantong Kas`:**
  - Kartu **Total Saldo Kas** (emerald/elegan, tipografi presisi `.num`).
  - Catatan integritas: `"Transaksi yang sudah tercatat tidak dapat dihapus atau diubah. Pastikan data dicatat dengan teliti."` (tanpa istilah "append-only").
  - Grid Kantong Kas aktif (klik kantong membuka tampilan **`PocketLedgerView` / Buku Transaksi Kantong** di dalam halaman dengan tombol `← Kembali ke Kantong`, filter Tahun/Bulan, rekap Masuk/Keluar/Saldo balance, tombol `Catat Transaksi`, `Ekspor CSV`, `Cetak / PDF`, dan daftar mutasi lengkap).
  - **Modal `Catat Transaksi`** (Masuk / Keluar, nominal, tanggal, keterangan, `PhotoInput` bukti, PIN Otorisasi).
  - **Modal `Buat Kantong Baru`** & toggle nonaktifkan kantong.
- **Tab 2 — `Analisis`:**
  - Iframe Streamlit tertanam (`Dasbor Analitik RT` — 4 tab: Ringkasan, Kepatuhan Iuran, Arus Kas & Proyeksi, Laporan & Ekspor).

### 4.6 Tindak Lanjut Layanan — `/rt/layanan` (`src/pages/ketua/Layanan.tsx`)
- **Tab Atas (3 tab):** `Aduan` (bukan "Aduan & SLA") | `Aspirasi` | `Surat Resmi`
- **Tab 1 — `Aduan`:**
  - Filter visual jelas (Status, Kategori) + bagian `Perlu Ditangani (N)` (tanpa label "Prioritas SLA") & `Riwayat Penanganan` di bawahnya.
  - **Modal `Detail & Penanganan Aduan`:** Data tiket (jika anonim, identitas pelapor **benar-benar tersembunyi** sebagai `Warga (Anonim)`), alur 4 tahap (`Terkirim` → `Dibaca` → `Diproses` [isi PJ & Estimasi Selesai] → `Selesai` [unggah foto bukti akhir]), dan jejak audit tiket.
- **Tab 2 — `Aspirasi`:**
  - Daftar `Perlu Ditanggapi` di atas & `Riwayat Tanggapan` di bawah.
  - **Modal `Tindak Lanjut Aspirasi`:** Ubah status (`Diterima`, `Dijadwalkan`, `Selesai`, `Ditolak`), tanggapan resmi RT, konfirmasi (`ConfirmModal`).
- **Tab 3 — `Surat Resmi`:**
  - Daftar permohonan dengan indikator target maksimal 3 hari kerja & lama proses.
  - **Modal `Proses Permohonan Surat`:** Detail pemohon, lampiran privat (jika ada), pratinjau surat, tombol aksi: `Tandai Diperiksa`, `Minta Perbaikan` (alasan wajib), `Tolak` (alasan wajib), **`Setujui & Terbitkan`** (wajib PIN 6 digit → nomor romawi & QR terbit, surat terkunci), atau **`Cabut Surat`** (PIN + alasan untuk surat yang sudah terbit).
  - **Modal `LetterView`:** Pratinjau & cetak PDF surat terbit.
- Jejak Audit khusus masing-masing tab di bawah.

### 4.7 Kegiatan & Komunikasi — `/rt/kegiatan` (`src/pages/ketua/Kegiatan.tsx`)
- **Tab Atas (3 tab):** `Kegiatan` | `Rekap Kehadiran` | `Pengumuman`
- **Tab 1 — `Kegiatan`:**
  - Sub-tab: **`Akan Datang`** (tampilan awal) | **`Riwayat`** (kegiatan selesai).
  - Tombol **`Buat Kegiatan`** → **Modal 1 Halaman** (Nama, Tanggal, Jam, Tempat, Klasifikasi + opsi `Lainnya`, tombol `Terbitkan`; bagian akordeon **`Opsi Tambahan`** untuk Aspirasi terkait, PJ, dan draf Notulen).
  - Setiap kartu menampilkan **1 tombol aksi kontekstual**:
    - Belum mulai / Live → **`Tampilkan QR Presensi`** (**Modal `LiveQr`** dengan QR dinamis + kode 6 karakter + daftar hadir real-time)
    - Selesai, notulen belum ada → **`Lengkapi Notulen`** (**Modal `CompleteEventModal`** isi notulen/evaluasi + foto dokumentasi)
    - Sudah lengkap → **`Lihat Rekap`** (**Modal `EventRecapModal`** daftar hadir, konfirmasi kehadiran, dokumentasi, notulen)
- **Tab 2 — `Rekap Kehadiran`:** Tabel/kartu tingkat kehadiran per kegiatan & partisipasi KK (tujuan drilldown KPI Kehadiran Warga).
- **Tab 3 — `Pengumuman`:**
  - Form buat pengumuman baru (Judul, Isi, Tanggal Berlaku, Pin di Beranda).
  - Daftar Pengumuman Aktif (menampilkan **tanggal terbit** & **jumlah warga yang sudah membaca**) + bagian terpisah **`Riwayat Pengumuman Kedaluwarsa`**.
- Jejak Audit khusus Kegiatan & Komunikasi.

### 4.8 Kalender Terpadu Ketua RT — `/rt/kalender` (`src/pages/ketua/Kalender.tsx`)
- Judul `Kalender Terpadu` (bukan "Kalender Lingkungan"), komponen `CalendarView` penuh, dan `ActivityStrip` (`scope="kegiatan"`).

### 4.9 Riwayat Aktivitas (Audit & Keamanan) — `/rt/audit` (`src/pages/ketua/Audit.tsx`)
- Ditempatkan di menu samping `Riwayat Aktivitas`.
- Kartu integritas: tombol **`Cek keaslian riwayat`** → hasil jelas **`Aman`** (hijau) atau **`Ada catatan yang berubah`** (merah).
- Daftar log aktivitas terkelompok:
  - Log login (login + OTP + masuk) digabung jadi 1 baris **`Berhasil masuk`** (detail tersimpan di ekspansi).
  - Teks disederhanakan: `"Menunggu PIN"`, `"OTP dikirim"`, `"Bukti cocok otomatis"`.
  - Laporan anonim tidak membocorkan identitas pelapor pada detail log.

### 4.10 Pengaturan Pengurus — `/rt/profil` (`src/pages/ketua/Profil.tsx`)
- **Bagian 1 — Profil & Ubah Kata Sandi:** Info Ketua RT + ubah sandi (minimal 15 karakter + ikon mata).
- **Bagian 2 — Pengaturan RT Dinamis:** Tarif iuran bulanan, tanggal jatuh tempo, target KPI (Iuran, Kehadiran, Layanan), daftar jenis surat, simpan perubahan.
- **Bagian 3 — Keamanan, Backup & Mode Kunci Darurat:**
  - Tombol `Unduh Backup Database` & info waktu backup terakhir.
  - **`Mode Kunci Darurat (Lockdown)`** (ditempatkan aman di sini, bukan banner besar di audit; memerlukan **PIN + alasan + konfirmasi** via modal).
- **Bagian 4 — Aksesibilitas:** Ukuran teks Normal / Besar.
- **Bagian 5 — Sesi Perangkat Aktif:** Daftar sesi + putus sesi.
- **Bagian 6 — Lab Kriptografi (Demo Edukasi Keamanan SI):** 3 mode uji perbandingan interaktif (`Klasik — Caesar/Vigenere`, `Modern — AES-256-GCM`, `Kombinasi / Hybrid`), input teks uji, output ciphertext/IV/tag, peringatan tegas bahwa kriptografi klasik hanya untuk perbandingan, bukan melindungi data warga asli.
- **Bagian 7 — Masukan Aplikasi dari Warga:** Daftar rating & ulasan UX dari warga.

---

## 5. Catatan Copywriting (Teks Inggris / Teknis / Inkonsistensi di Website)

> **Aturan:** Dalam semua prompt modul (File `01`–`09`), teks di bawah ini **TIDAK diubah diam-diam** agar Figma tetap persis seperti website berjalan, namun dicatat di sini dan di File `10` beserta usulan perbaikannya.

| No | Lokasi File & Elemen | Teks Saat Ini di Website | Jenis Temuan | Usulan Perbaikan |
|---|---|---|---|---|
| 1 | `src/components/Layout.tsx:161` | `Ctrl K` (di tombol GlobalSearch) | Singkatan keyboard Inggris | Tetap `Ctrl+K` (standar pintasan) atau tambah tooltip `"Pintasan papan ketik Ctrl+K"` |
| 2 | `src/components/Layout.tsx:182,255` | `PreviewBanner` ("Mode pratinjau...") | Kode tidak terjangkau (`Protected` selalu redirect ke `/pending`) | Hapus dead code atau aktifkan hanya jika memang ada mode pratinjau |
| 3 | `src/pages/Login.tsx:331,437`, `Register.tsx:248` | `Mode development — Simulasi OTP` | Istilah Inggris & khusus dev | Pastikan hanya muncul di dev (`NODE_ENV !== 'production'`), jangan masuk ke prototype Maze |
| 4 | `src/pages/ketua/Profil.tsx` | `Backup`, `AES-256-GCM`, `IV`, `AuthTag`, `Caesar`, `Vigenere`, `Hybrid` | Istilah teknis / Inggris | Ganti `Backup` → `Cadangan Data`; untuk Lab Kriptografi beri teks pendamping Bahasa Indonesia (`Kunci Acak (IV)`, `Tanda Integritas (AuthTag)`) |
| 5 | `src/pages/warga/Kas.tsx`, `ketua/Iuran.tsx`, `ketua/Kas.tsx` | `QRIS`, `CSV`, `PDF`, `WIB` | Akronim standar nasional/teknis | Pertahankan (sudah baku di Indonesia) |
| 6 | `src/components/Layout.tsx:126,147,172,290` | Tombol ikon header/drawer `min-h-[40px]`–`42px` | Sedikit di bawah target sentuh Mobile `44 px` | Naikkan ke `44 × 44 px` di implementasi produksi & jadikan standar `44 px` pada area sentuh prototype Mobile |
| 7 | `src/pages/ketua/Dashboard.tsx`, `ketua/Kas.tsx` | Iframe Streamlit eksternal (`Prediksi Kas RT`, `Dasbor Analitik RT`) | Konten eksternal via iframe | Di Figma buat frame statis/interaktif yang menyerupai layout Streamlit agar uji Maze tidak bergantung iframe eksternal |
