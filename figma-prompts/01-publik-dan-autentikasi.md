# FILE 01 — MODUL PUBLIK, AUTENTIKASI, PENDAFTARAN & VERIFIKASI SURAT (PROMPT SIAP TEMPEL)

> **Prasyarat:** Jalankan **File `00-design-system.md`** terlebih dahulu. Semua warna, tipografi, dan komponen pada modul ini WAJIB menggunakan **Instance** dari halaman `00 · Design System`.

--- MULAI PROMPT ---

## 1. PERAN & TUJUAN
- **Peran:** **Publik (Tamu)** dan **Warga Pending / Ditolak**.
- **Tujuan:** Membangun alur lengkap pintu masuk aplikasi RONDA di **dua halaman Figma terpisah**:
  - Halaman Figma `01 · Laptop · Publik & Auth` (kanvas `1440 × 900 px`)
  - Halaman Figma `01 · Mobile · Publik & Auth` (kanvas `390 × 844 px`)
- **Cakupan Rute:** Landing (`/`), Masuk Portal Tunggal (`/masuk` — 6 tahap termasuk 2FA Ketua RT, Lupa Kata Sandi, Ganti Nomor HP tatap muka), Daftar pakai Kode Undangan (`/daftar`), Gerbang Status Menunggu/Ditolak (`/pending`), dan Verifikasi Keaslian Surat Publik (`/verifikasi-surat/:token`).
- **Larangan Mutlak:**
  - JANGAN membuat kotak akun demo, sandi asli, PIN asli, atau banner dev OTP.
  - JANGAN menambahkan tombol/tab "Masuk Pengurus RT", tombol "Passkey", teks "minimal 15 karakter" pada halaman Masuk, maupun placeholder titik-titik (`••••••`) pada kolom kata sandi/PIN.
  - Gunakan **Instance** dari `00 · Design System` (tanpa detach).

---

## 2. DAFTAR FRAME, MODAL, URUTAN ELEMEN & PERBEDAAN LAPTOP VS MOBILE

### 2.1 Halaman Landing (`/`)
- **Frame:** `Laptop/Publik/Landing/Default`, `Laptop/Publik/Landing/Loading` | `Mobile/Publik/Landing/Default`, `Mobile/Publik/Landing/Loading`.
- **Urutan Elemen (atas ke bawah):**
  1. **Navbar Sticky (`h: 64 px`, `surface/header-blur`, `border/hairline` bawah):**
     - Kiri: `Asset/AppIcon (32×32)` + teks `RONDA`.
     - Tengah (*Hanya Laptop*, tersembunyi di Mobile): 5 tautan jangkar persis website (`Fitur`, `Cara Kerja`, `Profil Lingkungan`, `Layanan Warga`, `Dokumentasi`).
     - Kanan: `Button/Outline` (`Masuk`) + `Button/Primary` (`Daftar Sekarang`).
  2. **Hero Section (`max-w: 1152 px`):**
     - *Laptop:* 2 kolom sejajar (`gap: 40 px`). Kiri: logo vertikal `/logo-ronda.png`, badge `Transparansi · Akuntabel · Ramah Lansia`, `Display/Hero` headline **`Tata kelola lingkungan RT yang terbuka & terpercaya`**, subjudul `"Satu portal untuk kas & iuran transparan, layanan surat resmi, aspirasi warga, dan presensi kegiatan ber-QR — aman sesuai UU PDP."`, 2 tombol CTA (`Daftar sebagai Warga →` & `Masuk`), serta baris 3 angka statistik publik (`KK Terdaftar`, `Kegiatan`, `Surat Terbit`). Kanan: Kartu **`Ringkasan Kas RT`** (badge `Transparan`) berisi kartu emerald **`Saldo Kas Lingkungan`** + 4 kartu kantong aktif 2×2 (`Kas Rutin RT`, `Dana Darurat RT`, `Perbaikan Saluran Gang B`, `Pembangunan & Fasilitas`).
     - *Mobile:* 1 kolom bertumpuk; kartu `Ringkasan Kas RT` di bawah CTA & statistik.
  3. **6 Kartu Fitur Utama (`#fitur`):** Grid 3 kolom (Laptop) / 1 kolom (Mobile), termasuk kartu **`Data Warga Terlindungi`**.
  4. **Section Cara Kerja (`#cara-kerja`, latar gelap `#1C211E`, teks putih):** Eyebrow `CARA KERJA`, judul `Tiga langkah menuju akses penuh`, 3 kartu langkah bernomor transparan (`1`, `2`, `3`) — Grid 3 kolom (Laptop) / 1 kolom (Mobile).
  5. **Section Tentang (`#tentang`, latar `#EBF4F0` 40%):** Profil RT 14 / RW 13 Sidotopo Wetan, Kenjeran, Surabaya.
  6. **Section Manfaat:** 2 kartu (`Untuk Warga` & `Untuk Pengurus RT`) — Grid 2 kolom (Laptop) / 1 kolom (Mobile).
  7. **Katalog Layanan Administrasi (`#layanan`):** 6 kartu layanan surat dengan ikon `Mail` — Grid 3 kolom (Laptop) / 1 kolom (Mobile).
  8. **Dokumentasi Kegiatan Terlaksana (`#galeri`):** 6 kartu foto + stempel waktu — Grid 3 kolom (Laptop) / 2 kolom (Mobile).
  9. **Banner Stop Gate CTA:** Kartu gradien `emerald` → `emerald-hover`, `radius: 24`, ikon `Lock`, judul `Akses layanan penuh butuh akun terverifikasi`, tombol `Daftar Sekarang` (`Button/Secondary`) & `Masuk` (`Button/Outline` transparan putih).
  10. **Footer:** 3 kolom (Laptop) / 1 kolom (Mobile) + baris hak cipta bawah.

### 2.2 Halaman Masuk Portal Tunggal (`/masuk`)
- **Perbedaan Layout Laptop vs Mobile (persis screenshot `01-login-mfa.png` & `01-login-cred.png`):**
  - *Laptop (`1440 × 900 px`):* **Split-screen 2 kolom 50/50 (`720 px | 720 px`)**. Panel kiri penuh warna `brand/emerald` menampilkan logo `RONDA` di kiri atas, judul `"Satu portal masuk yang aman untuk lingkungan RT"`, subjudul `"Sistem mengenali akun secara otomatis dan menerapkan perlindungan sesuai peran Anda."`, 3 poin keamanan berikon (`Enkripsi sesi aman`, `Proteksi percobaan gagal`, `Pemulihan terkontrol`), dan hak cipta `© 2026 RONDA · Manajemen RT` di bawah. Panel kanan berlatar `surface/cream` dengan form terpusat `max-w: 400 px` (tanpa box kartu putih).
  - *Mobile (`390 × 844 px`):* Panel hijau kiri tersembunyi; 1 kolom penuh berlatar `surface/cream` (`px: 24 px`).
- **Frame Stage 1 (`cred` — Form Masuk Tunggal):**
  - `Laptop/Auth/Masuk/Kosong`, `Terisi`, `PasswordTerlihat`, `Error`, `Loading`
  - `Mobile/Auth/Masuk/Kosong`, `FokusKeyboard`, `Terisi`, `PasswordTerlihat`, `Error`, `Loading`
  - **Urutan elemen form (persis website):** Tautan atas `← Beranda`, judul `Masuk`, subjudul `Masukkan email dan kata sandi akun Anda.`, `Input/Email` (`Email`, placeholder `nama@email.com`), `Input/Password` (`Kata Sandi` — **placeholder kosong**, ikon mata `Eye`/`EyeOff` ≥ 44 px, **tanpa teks minimal 15 karakter**), tautan rata kanan `Lupa kata sandi?`, `Button/Primary` lebar penuh (`Masuk`), tautan terpusat tepat di bawah tombol: `Warga baru? Daftar pakai kode`, garis pemisah `border/hairline`, dan tautan berikon ponsel `Ganti nomor HP? (Verifikasi tatap muka RT)`.
- **Frame Stage 2 (`mfa` — Verifikasi 2FA Ketua RT):**
  - `Laptop/Auth/Masuk2FA/Kosong`, `Terisi`, `Salah`, `Terkunci5x`, `Loading` (dan versi `Mobile/...`).
  - **Urutan elemen:** Ikon perisai di kotak `emerald-soft`, judul `Verifikasi Pengurus`, instruksi `"Masukkan PIN Otorisasi (6 digit) dan kode OTP 2FA (6 digit) untuk masuk."`, `Input/Password` (`PIN Otorisasi (6 digit)` `*` — placeholder kosong, ikon mata kanan), `Input/OTP_PIN` (`Kode OTP 2FA (6 digit)` `*` — placeholder kosong, hint `Berlaku 5 menit · maks 5× salah`), `Button/Primary` (`Verifikasi & Masuk`), dan tombol bawah `← Kembali`.
- **Frame Stage 3 (`forgot_email` — Lupa Kata Sandi Langkah 1):**
  - `Laptop/Auth/LupaSandiStep1/Kosong`, `Terisi`, `Loading` (dan versi `Mobile/...`).
  - **Urutan elemen:** `← Kembali`, judul `Lupa Kata Sandi`, deskripsi, `Input/Email` (`Email Terdaftar`), `Button/Primary` (`Kirim Kode OTP`).
- **Frame Stage 4 (`forgot_reset` — Lupa Kata Sandi Langkah 2):**
  - `Laptop/Auth/LupaSandiStep2/Kosong`, `TidakValidSandiPendek`, `Terisi`, `OTPHangus5x`, `Sukses` (dan versi `Mobile/...`).
  - **Urutan elemen:** `← Kembali`, banner info `"Jika email terdaftar, kode OTP reset telah dikirim (berlaku 5 menit)."`, `Input/OTP_PIN` (`Kode OTP 6 digit`), `Input/Password` (`Kata Sandi Baru` — **hint wajib: "Minimal 15 karakter"**, ikon mata, placeholder kosong), `Input/Password` (`Konfirmasi Kata Sandi Baru` — ikon mata, placeholder kosong), `Button/Primary` (`Simpan Kata Sandi Baru`).
- **Frame Stage 5 & 6 (`phone_form` & `phone_done` — Ganti Nomor HP Tatap Muka):**
  - `Laptop/Auth/GantiHP/Form`, `Terisi`, `Selesai` (dan versi `Mobile/...`).
  - **Urutan elemen Form:** `← Kembali`, judul `Pengajuan Ganti Nomor HP`, kotak info `emerald-soft` (`"Demi keamanan OTP, nomor HP tidak berubah otomatis. Anda perlu menemui Ketua RT secara tatap muka untuk verifikasi identitas."`), input `Email atau Nama Lengkap`, `Nomor HP Baru`, `Alasan Singkat`, `Button/Primary` (`Kirim Pengajuan`).
  - **Urutan elemen Selesai:** Ikon `CheckCircle2` hijau, judul `Pengajuan Diterima`, instruksi membawa KTP/KK asli ke Balai Warga RT 14, `Button/Primary` (`Kembali ke Halaman Masuk`).

### 2.3 Halaman Pendaftaran Warga (`/daftar`)
- **Layout:** Kartu terpusat `max-w: 520 px`, di atasnya `Stepper` 3 langkah (`1. Kode & Data` · `2. Verifikasi OTP` · `3. Menunggu RT`).
- **Frame Step 1 (`step0`):** `Kosong`, `Terisi`, `ErrorKodeKedaluwarsa`, `ErrorSandiPendek`, `Loading` (Laptop & Mobile).
  - **Urutan input (TANPA NIK & TANPA No. KK):** `Kode Undangan`, `Nama Lengkap` (sesuai KK), `Tanggal Lahir`, `Nama Anggota Keluarga`, `Email`, `Kata Sandi` (**hint: "Minimal 15 karakter"**, ikon mata, placeholder kosong), `Konfirmasi Kata Sandi` (ikon mata, placeholder kosong), `Button/Primary` (`Lanjut & Kirim OTP`), tautan `Sudah punya akun? Masuk`.
- **Frame Step 2 (`step1` — OTP):** `Kosong`, `Terisi`, `OTPSalah`, `OTPTerkunci5x`, `Loading` (Laptop & Mobile).
  - Info OTP dikirim ke nomor HP tersamar yang tercatat RT (`0812-••••-4114`), berlaku 5 menit, maks 5× salah. Input `Kode OTP (6 digit)` placeholder kosong, tombol `← Kembali` & `Verifikasi OTP`.

### 2.4 Halaman Gerbang Status (`/pending`)
- **Frame:** `Laptop/Pending/Menunggu/Default`, `Laptop/Pending/Ditolak/Default` (dan versi `Mobile/...`).
- **State Menunggu (`MENUNGGU`):** Kartu terpusat `max-w: 512 px`, ikon jam amber, `Badge/Waspada` (`Menunggu Persetujuan RT`), judul `Akun Anda Sedang Diverifikasi`, nama `Dimas Pratama`, ringkasan status 3 tahap, tombol `Muat Ulang Status` (`Button/Primary`) & `Keluar` (`Button/Outline`).
- **State Ditolak (`REJECTED`):** Ikon peringatan merah, `Badge/Bahaya` (`Pengajuan Ditolak`), kotak merah lembut berisi `Alasan Penolakan dari Ketua RT`, tombol `Daftar Ulang` (`Button/Primary`) & `Keluar` (`Button/Outline`).

### 2.5 Halaman Verifikasi Keaslian Surat Publik (`/verifikasi-surat/:token`)
- **Frame:** `Laptop/Publik/VerifikasiSurat/Loading`, `Sah`, `Dicabut`, `TidakDitemukan` (dan versi `Mobile/...`).
- **State Sah:** Kartu terpusat `max-w: 512 px`, header logo RONDA, `Badge/Aman` (`SAH / VALID`), rincian Nomor Surat, Jenis Surat, Tanggal Terbit, Nama Pemohon tersamar (`R*** K******`), Penandatangan (`Ketua RT 14 / RW 13`), catatan privasi `"Demi perlindungan data pribadi, NIK dan alamat lengkap tidak ditampilkan."`.
- **State Dicabut:** `Badge/Bahaya` (`DICABUT — TIDAK BERLAKU`), keterangan pencabutan.
- **State Tidak Ditemukan:** Ikon silang bahaya, pesan `"Kode verifikasi surat tidak ditemukan atau tidak valid."`.

---

## 3. TEKS PERSIS WEBSITE & DATA DUMMY KONSISTEN

- **Hero Landing:**
  - Badge: `RT 14 / RW 13 · Sidotopo Wetan, Surabaya`
  - Statistik dummy: `38 KK Terdaftar`, `Rp 24.850.000 Total Kas RT`, `14 Kegiatan Terlaksana`, `78% Rata-rata Kehadiran`
- **Kartu Keamanan Landing (persis website):**
  - Judul: `Data Warga Terlindungi`
  - Isi: `Data penting dienkripsi, akses dibatasi sesuai peran, dan aktivitas penting tercatat. Dirancang mengacu pada UU PDP`
- **Tiga Langkah Landing (persis website):**
  - Langkah 1: `Daftar pakai kode` — `Minta kode ke Ketua RT, lalu isi nama, tanggal lahir, dan anggota keluarga`
  - Langkah 2: `Verifikasi` — `Masukkan OTP, lalu tunggu persetujuan Ketua RT`
  - Langkah 3: `Mulai gunakan` — `Cek iuran, kirim aduan dan aspirasi, ajukan surat, dan presensi kegiatan`
- **Data Dummy Form (Fiktif & Konsisten):**
  - Login Warga: Email `rina.kartika@contoh.id` | Sandi simulasi `SandiContohWarga#2026` (saat hidden tampil sebagai mask input browser, saat kosong benar-benar kosong).
  - Login Ketua RT: Email `ketua.rt14@contoh.id` | PIN simulasi `000000` | OTP simulasi `482910`.
  - Daftar Warga: Kode Undangan `RND-DEMO-8821` | Nama `Dimas Pratama` | Tanggal Lahir `18/05/1994` | Anggota Keluarga `Dimas Pratama, Sinta Dewi` | Email `dimas.pratama@contoh.id`.
  - Ganti HP: Email/Nama `Rina Kartika` | No. HP Baru `0813-0000-9914` | Alasan `Nomor HP lama hilang saat ganti perangkat.`
  - Ditolak (`/pending`): Nama `Tono Wijaya` | Alasan: `Nama kepala keluarga tidak ditemukan di daftar KK Blok C; mohon konfirmasi langsung ke Balai RT.`
  - Verifikasi Surat Sah: Nomor `018/RT14-RW13/XII/2026` | Jenis `Surat Keterangan Domisili` | Tanggal `20 Des 2026` | Nama `R*** K******` | Penandatangan `Slamet Raharjo (Ketua RT 14 / RW 13)`.
- **Catatan Copywriting Website (jangan diubah diam-diam):** Banner dev `"Mode development — Simulasi OTP"` hanya muncul di lingkungan lokal dan **TIDAK** disertakan pada frame produksi/Maze ini.

---

## 4. MATRIKS CASE & KELENGKAPAN STATE

| Kategori | State | Status di Modul 01 |
|---|---|---|
| **Form** | Kosong | Ada (Landing, Login `cred`/`mfa`/`forgot`/`phone`, Register step 1 & 2) |
| | Fokus | Ada (Laptop: FocusRing; Mobile: FocusRing + `Mobile/VirtualKeyboard`) |
| | Terisi sebagian | Ada (klik kolom Email/Kode Undangan mengisi sebagian field) |
| | Lengkap | Ada (semua kolom valid terisi, tombol utama aktif) |
| | Tidak valid | Ada (Sandi < 15 karakter di Daftar & Reset; Konfirmasi tidak sama; Kode kedaluwarsa; OTP salah 1–4× & hangus 5×) |
| | Mengirim | Ada (Button `Loading` + input disabled) |
| | Sukses | Ada (Masuk → Beranda Warga/2FA; Daftar OTP → `/pending`; Reset → Toast & Login; Ganti HP → `phone_done`) |
| | Gagal | Ada (`401` generik: `"Email atau kata sandi salah"`; OTP terkunci 5×) |
| **Tombol** | Normal / Hover (Laptop) / Ditekan (Mobile) / Nonaktif / Aktif / Loading | Semua Ada di variant `Button` |
| **Pilihan** | Dropdown / Checkbox / Tab aktif | Tidak ada (di Modul 01 tidak memakai dropdown/checkbox/tab; gunakan Stepper pada Daftar) |
| **Daftar/Kartu** | Ada data / Loading | Ada (Landing statistik & galeri; Verifikasi Surat) |
| | Kosong / Error / Pencarian tidak ditemukan | `Error` / `TidakDitemukan` ada di Verifikasi Surat; `Pencarian tidak ditemukan` **tidak ada** di Modul 01 |
| **Alur** | Berhasil / Ditolak / Batal / Kembali | Semua Ada (`Ditolak` di `/pending`, `Kembali` di `mfa`, `forgot`, `phone`, `register step 2`) |

---

## 5. PERINTAH MEMBUAT PROTOTYPE (TERPISAH LAPTOP & MOBILE)

Buat sambungan prototype identik namun **terpisah 100%** di halaman `01 · Laptop · Publik & Auth` dan `01 · Mobile · Publik & Auth`:

1. `Landing/Default` → klik `Masuk` → `Auth/Masuk/Kosong` (`Dissolve 150ms`).
2. `Landing/Default` → klik `Daftar` / `Daftar Sekarang` → `Auth/DaftarStep1/Kosong` (`Dissolve 150ms`).
3. `Auth/Masuk/Kosong` → klik input Email/Sandi → *(Mobile: muncul `FokusKeyboard`)* → klik lagi untuk simulasi terisi → `Auth/Masuk/Terisi` (`Smart Animate 200ms`).
4. `Auth/Masuk/Terisi` → klik ikon `Eye` → `Auth/Masuk/PasswordTerlihat` (`Smart Animate 150ms`), klik `EyeOff` kembali ke `Terisi`.
5. `Auth/Masuk/Terisi` → klik `Masuk` (simulasi Warga) → `Auth/Masuk/Loading` → after delay `400ms` → sambung ke **`Warga/Beranda/Default`** (disambungkan di File 10).
6. `Auth/Masuk/Terisi` (varian email Ketua RT) → klik `Masuk` → `Auth/Masuk2FA/Kosong` (`Smart Animate 200ms`) → klik input → `Auth/Masuk2FA/Terisi` → klik `Verifikasi & Masuk` → sambung ke **`Ketua/Beranda/Default`** (disambungkan di File 10).
7. `Auth/Masuk2FA/*` → klik `← Kembali` → `Auth/Masuk/Terisi` (`Smart Animate 200ms`).
8. `Auth/Masuk/Kosong` → klik `Warga baru? Daftar pakai kode` → `Auth/DaftarStep1/Kosong` (`Dissolve 150ms`).
9. `Auth/Masuk/Kosong` → klik `Lupa kata sandi?` → `Auth/LupaSandiStep1/Kosong` → isi email → klik `Kirim Kode OTP` → `Auth/LupaSandiStep2/Kosong` → isi OTP & sandi ≥ 15 karakter → klik `Simpan Kata Sandi Baru` → `Auth/LupaSandiStep2/Sukses` → `Auth/Masuk/Kosong`.
10. `Auth/Masuk/Kosong` → klik `Ganti nomor HP? (Verifikasi tatap muka RT)` → `Auth/GantiHP/Form` → klik form → `Auth/GantiHP/Terisi` → klik `Kirim Pengajuan` → `Auth/GantiHP/Selesai` → klik `Kembali ke Halaman Masuk` → `Auth/Masuk/Kosong`.
11. `Auth/DaftarStep1/Kosong` → klik form → `Auth/DaftarStep1/Terisi` → klik `Lanjut & Kirim OTP` → `Auth/DaftarStep2/Kosong` → klik OTP → `Auth/DaftarStep2/Terisi` → klik `Verifikasi OTP` → `Pending/Menunggu/Default` (`Dissolve 150ms`).
12. `Pending/Menunggu/Default` & `Pending/Ditolak/Default` → klik `Keluar` → `Auth/Masuk/Kosong`; klik `Daftar Ulang` → `Auth/DaftarStep1/Kosong`.
13. `Auth/Masuk/Kosong` → klik `← Kembali ke Beranda` → `Landing/Default`.

---

## 6. TITIK AWAL FLOW & TUGAS MAZE (TERPISAH LAPTOP & MOBILE)

- **Flow 1A (Laptop) & Flow 1B (Mobile) — Pendaftaran Warga pakai Kode Undangan:**
  - *Titik awal:* `Landing/Default`
  - *Tugas Maze:* "Anda adalah warga baru yang sudah mendapat kode undangan dari Ketua RT. Daftar akun baru menggunakan kode undangan hingga masuk ke halaman status menunggu persetujuan RT."
  - *Frame sukses:* `Laptop/Pending/Menunggu/Default` (Laptop) · `Mobile/Pending/Menunggu/Default` (Mobile).
- **Flow 2A (Laptop) & Flow 2B (Mobile) — Pemulihan Lupa Kata Sandi:**
  - *Titik awal:* `Auth/Masuk/Kosong`
  - *Tugas Maze:* "Anda lupa kata sandi akun RONDA Anda. Lakukan proses atur ulang kata sandi menggunakan kode OTP dan buat sandi baru minimal 15 karakter."
  - *Frame sukses:* `Laptop/Auth/LupaSandiStep2/Sukses` (Laptop) · `Mobile/Auth/LupaSandiStep2/Sukses` (Mobile).
- **Flow 3A (Laptop) & Flow 3B (Mobile) — Pengajuan Ganti Nomor HP Tatap Muka:**
  - *Titik awal:* `Auth/Masuk/Kosong`
  - *Tugas Maze:* "Nomor HP Anda yang terdaftar di RT sudah hilang. Ajukan perubahan nomor HP agar diverifikasi secara tatap muka oleh Ketua RT."
  - *Frame sukses:* `Laptop/Auth/GantiHP/Selesai` (Laptop) · `Mobile/Auth/GantiHP/Selesai` (Mobile).

---

## 7. SCREENSHOT ACUAN YANG HARUS DILAMPIRKAN KE AI FIGMA

Lampirkan pasangan screenshot dari `figma-prompts/screenshots/laptop/` (untuk halaman Laptop) dan `figma-prompts/screenshots/mobile/` (untuk halaman Mobile):
- `01-landing-top.png`
- `01-landing-cara-kerja.png`
- `01-login-cred.png`
- `01-login-mfa.png`
- `01-login-forgot.png`
- `01-login-phone.png`
- `01-register-step1.png`
- `01-pending-waiting.png`
- `01-pending-rejected.png`
- `01-verify-letter-valid.png`
- `01-verify-letter-invalid.png`

---

## 8. CHECKLIST KECOCOKAN MODUL 01
- [ ] Tidak ada tombol/tulisan "Masuk Pengurus RT", tombol Passkey, atau kotak akun demo.
- [ ] Halaman Masuk tidak mencantumkan syarat "minimal 15 karakter"; syarat tersebut hanya muncul di Daftar dan Reset Kata Sandi.
- [ ] Seluruh kolom password, PIN, dan OTP memiliki placeholder kosong (tanpa `••••••`) dan tombol ikon mata ≥ 44 px.
- [ ] Tautan `Warga baru? Daftar pakai kode` berada tepat di bawah tombol `Masuk`, dan tautan pemulihan berlabel `Lupa kata sandi?`.
- [ ] Form pendaftaran warga hanya meminta Kode Undangan, Nama Lengkap, Tanggal Lahir, Nama Anggota Keluarga, Email, dan Sandi (tanpa NIK/No. KK).
- [ ] Halaman Verifikasi Surat menampilkan nama tersamar (`R*** K******`) tanpa NIK dan alamat lengkap.
- [ ] Semua tombol `← Kembali` berfungsi tanpa jalan buntu; prototype Laptop dan Mobile tidak saling tersambung.

--- SELESAI PROMPT ---
