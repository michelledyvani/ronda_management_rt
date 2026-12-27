# FILE 03 — MODUL WARGA: KAS & IURAN (PROMPT SIAP TEMPEL)

> **Prasyarat:** Jalankan **File `00-design-system.md`** terlebih dahulu. Seluruh komponen WAJIB memakai **Instance** dari halaman `00 · Design System`.

--- MULAI PROMPT ---

## 1. PERAN & TUJUAN
- **Peran:** **Warga Aktif** (`Bu Rina / Rina Kartika`, Blok C No. 14).
- **Tujuan:** Membangun halaman **Kas & Iuran Warga (`/app/kas`)** yang terdiri dari 2 tab utama (**`Tagihan Saya`** & **`Transparansi Kas`**) beserta modal pembayaran dan modal bukti pengeluaran pada dua halaman Figma terpisah:
  - `03 · Laptop · Warga Kas & Iuran` (`1440 × 900 px`)
  - `03 · Mobile · Warga Kas & Iuran` (`390 × 844 px`)

---

## 2. DAFTAR FRAME, MODAL, URUTAN ELEMEN & PERBEDAAN LAPTOP VS MOBILE

### 2.1 Tab 1 — `Tagihan Saya` (`/app/kas`)
- **Frame:** `Default`, `FilterStatusTerbuka`, `FilterLunas`, `FilterTahunTerbuka`, `TagihanDipilih`, `ModalBayarTransfer`, `ModalBayarQRIS`, `ModalBayarTunai`, `ModalBayarTerisi`, `BayarSukses`, `Loading`, `Kosong`, `Error` (masing-masing untuk `Laptop/Warga/Kas/...` dan `Mobile/Warga/Kas/...`).
- **Urutan Elemen:**
  1. **Header Halaman & Tab Bar (`Komponen/Tabs`):** Judul `Kas & Iuran`, 2 tab: **`Tagihan Saya`** (aktif) | **`Transparansi Kas`**.
  2. **Kartu Pengingat Iuran (ramah Mobile & lansia):** Latar lembut, tipografi besar jelas (`"Iuran bulanan Rp 50.000 jatuh tempo setiap tanggal 10."`), tanpa kepadatan berlebih di lebar 390 px.
  3. **3 Kartu Ringkasan Status yang Bisa Diklik sebagai Filter:**
     - *Laptop:* 3 kolom (`grid-cols-3`). *Mobile:* 3 kolom ringkas sejajar atau 1+2 proporsional tanpa teks terpotong.
     - (1) **`Lunas`** (`5 bulan`, ikon centang hijau `status/aman`)
     - (2) **`Menunggu Verifikasi`** (`0 bulan` atau `1 bulan` setelah bayar, ikon jam `status/waspada`)
     - (3) **`Belum / Terlambat`** (`1 bulan · Rp 50.000`, ikon peringatan `status/bahaya`)
  4. **Bar Filter Rincian Tagihan (visual dropdown filter jelas dengan ikon `Filter` & `ChevronDown`):**
     - Judul `Rincian Tagihan per Bulan` (tipografi rapi Mobile-friendly).
     - 2 `FilterDropdown` sejajar: **Filter Status** (`Semua Status`, `Lunas`, `Menunggu Verifikasi`, `Belum / Terlambat`) dan **Filter Tahun** (`Semua Tahun`, `2026`, `2025`).
  5. **Daftar Tagihan per Bulan (Juli–Desember 2026):**
     - **Item `PAID` (Lunas):** Latar lembut non-interaktif, menampilkan **ikon centang hijau `CheckCircle2` + teks `Lunas`** secara jelas (bukan sekadar disabled abu-abu!), tanggal bayar (`Dibayar 05 Jul 2026 · Tepat waktu` / `Dibayar 13 Okt 2026 · Telat 3 hari`), nominal `Rp 50.000` (`.num`).
     - **Item `WAITING` (Menunggu Verifikasi):** `Badge/Waspada` (`Menunggu Verifikasi`), tidak bisa dicentang ulang.
     - **Item `UNPAID` (Belum / Terlambat):** `Checkbox` aktif di kiri (`44×44 px` di Mobile), judul bulan `Desember 2026`, `Badge/Bahaya` (`Terlambat`), nominal `Rp 50.000`.
  6. **Bilah Aksi Pembayaran (muncul di frame `TagihanDipilih`):**
     - *Laptop:* Bar menyatu di bawah daftar. *Mobile:* Sticky bar di atas Bottom Nav (`bottom: 68 px`).
     - Menampilkan `1 tagihan dipilih · Total Rp 50.000` + tombol **`Bayar`** (`Button/Primary` — BUKAN "Bayar Terpilih").
  7. **Jejak Audit Khusus Kas & Iuran (`ActivityStrip`):** Hanya menampilkan keputusan/aktivitas terkait Kas & Iuran (mis. `"Bukti pembayaran iuran Nov 2026 disetujui"`).
- **Modal `Bayar Iuran` (`Modal/Laptop` terpusat `512 px` | `Modal/Mobile` bottom sheet):**
  - Ringkasan tagihan terpilih (`Desember 2026 · Rp 50.000`).
  - Pilihan Metode (`RadioCard` 3 opsi):
    1. **`Bayar sesuai nominal`** (Transfer — menampilkan No. Rekening RT fiktif `Bank Jatim · 0019-2847-10 a.n. Kas RT 14 RW 13` + tombol `Salin`).
    2. **`QRIS`** (menampilkan **gambar kode QR dummy simulasi** + nominal `Rp 50.000`, **TANPA** teks "scan di aplikasi bank").
    3. **`Tunai`** (bayar langsung ke Bendahara RT, tetap bisa lampirkan foto kwitansi).
  - `PhotoInput` (Ambil Kamera / Unggah Foto bukti transfer).
  - Tombol `Batal` & `Kirim Bukti Pembayaran` (aktif setelah bukti terlampir atau metode tunai dipilih).

### 2.2 Tab 2 — `Transparansi Kas` (`/app/kas?tab=transparansi`)
- **Frame:** `Transparansi6Bulan`, `Transparansi1Tahun`, `FilterKantongTerbuka`, `ModalBuktiPengeluaran`, `Loading`, `Kosong` (Laptop & Mobile).
- **Urutan Elemen:**
  1. **1 Kartu Tunggal `Total Kas`:** Kartu `HeroEmerald` menampilkan **`Total Kas`** `Rp 24.850.000` (`.num`) + tanggal pembaruan. **TIDAK ADA** 3 sub-kartu Operasional / Dana Darurat / Iuran Khusus di dalam kartu ini.
  2. **Kartu Tren Kas (Grafik + Tabel):**
     - Header: Judul `Tren Kas` + toggle rentang **`6 Bulan`** | **`1 Tahun`**.
     - Grafik batang berkelompok (`Pemasukan` hijau `aman` vs `Pengeluaran` merah `terracotta`).
     - Tabel ringkas di bawah grafik (`Bulan`, `Masuk`, `Keluar`, `Selisih`): di **Mobile**, seluruh kolom termasuk **`Selisih`** tertata rapi & terlihat penuh tanpa terpotong (gunakan font `Num/Table` 12–13 px & padding ringkas).
  3. **Daftar Transaksi Kas:**
     - `FilterDropdown` Kantong (`Semua Kantong`, `Kas Operasional`, `Dana Darurat`, `Iuran Kebersihan`, `Iuran Keamanan`, dst.) — **setiap kantong menampilkan transaksi dana masuk DAN dana keluar**.
     - *Laptop:* Tabel 5 kolom (`Tanggal`, `Keterangan`, `Kantong`, `Nominal`, `Bukti`). *Mobile:* Daftar kartu bertumpuk (keterangan + kantong, tanggal, nominal hijau `+Rp ...` / merah `-Rp ...`, tombol `Lihat Bukti`).
  4. **Modal `Bukti Pengeluaran`:** Foto struk/nota dummy, keterangan (`Pembelian 3 lampu LED PJU Gang C`), tanggal, kantong (`Kas Operasional`), nominal `-Rp 420.000`, tombol `Tutup`.
  5. **Jejak Audit Khusus Kas & Iuran (`ActivityStrip`).**

---

## 3. TEKS PERSIS WEBSITE & DATA DUMMY KONSISTEN

- **Tagihan Bu Rina (cocok 100% dengan KPI 83% di Beranda):**
  - `Juli 2026` · `Rp 50.000` · **✓ Lunas** (`05 Jul 2026 · Tepat waktu`)
  - `Agustus 2026` · `Rp 50.000` · **✓ Lunas** (`07 Agu 2026 · Tepat waktu`)
  - `September 2026` · `Rp 50.000` · **✓ Lunas** (`08 Sep 2026 · Tepat waktu`)
  - `Oktober 2026` · `Rp 50.000` · **✓ Lunas** (`13 Okt 2026 · Telat 3 hari`)
  - `November 2026` · `Rp 50.000` · **✓ Lunas** (`06 Nov 2026 · Tepat waktu`)
  - `Desember 2026` · `Rp 50.000` · **Terlambat** (`Jatuh tempo 10 Des 2026`)
- **Transparansi Kas:**
  - `Total Kas`: `Rp 24.850.000`
  - Tren 6 Bulan (Jul–Des 2026): contoh Des 2026 Masuk `Rp 2.650.000`, Keluar `Rp 1.420.000`, Selisih `+Rp 1.230.000`.
  - Contoh Transaksi:
    - `+Rp 1.900.000` · `Penerimaan Iuran Bulanan Desember (38 KK)` · `Kas Operasional` · `12 Des 2026`
    - `-Rp 420.000` · `Pembelian 3 lampu LED PJU Gang C` · `Kas Operasional` · `15 Des 2026` (ada `Lihat Bukti`)
    - `+Rp 500.000` · `Alokasi Dana Darurat Bulanan` · `Dana Darurat` · `10 Des 2026`
    - `-Rp 300.000` · `Bantuan Sosial Warga Sakit Blok B` · `Dana Darurat` · `18 Des 2026` (ada `Lihat Bukti`)

---

## 4. MATRIKS CASE & KELENGKAPAN STATE

| Kategori | State | Status di Modul 03 |
|---|---|---|
| **Form** | Kosong / Fokus / Terisi sebagian / Lengkap / Tidak valid / Mengirim / Sukses / Gagal | Ada pada Modal Bayar Iuran (pilih metode + unggah foto bukti) |
| **Tombol** | Normal / Hover (Laptop) / Ditekan (Mobile) / Nonaktif / Aktif / Loading | Semua Ada (tombol `Bayar` muncul saat ≥ 1 tagihan dicentang; `Kirim Bukti Pembayaran` nonaktif sebelum foto diunggah untuk Transfer/QRIS) |
| **Pilihan** | Dropdown terbuka/terpilih, checkbox, tab aktif | Semua Ada (Filter Status, Filter Tahun, Filter Kantong, Checkbox tagihan, Radio metode bayar, Tab `Tagihan Saya`/`Transparansi Kas`, Toggle `6 Bulan`/`1 Tahun`) |
| **Daftar/Kartu** | Ada data / Kosong / Loading / Error | Semua Ada; `Pencarian tidak ditemukan` **tidak ada** (memakai filter status/tahun/kantong) |
| **Alur** | Berhasil / Ditolak / Batal / Kembali | `Berhasil` (berubah ke `Menunggu Verifikasi`), `Batal` (tutup modal); `Ditolak` terlihat sebagai status tagihan perlu unggah ulang |

---

## 5. PERINTAH MEMBUAT PROTOTYPE (TERPISAH LAPTOP & MOBILE)

1. `Kas/TagihanSaya/Default` → klik kartu `Lunas` atau ubah Filter Status ke `Lunas` → `Kas/TagihanSaya/FilterLunas` (`Smart Animate 200ms`).
2. `Kas/TagihanSaya/Default` → klik Filter Status / Filter Tahun → Open Overlay menu dropdown → pilih item → `Smart Animate 200ms`.
3. `Kas/TagihanSaya/Default` → centang `Desember 2026` → `Kas/TagihanSaya/TagihanDipilih` (`Smart Animate 200ms`).
4. `Kas/TagihanSaya/TagihanDipilih` → klik tombol `Bayar` → Open Overlay `ModalBayarTransfer` (`Dissolve 180ms` Laptop / `Move In Bottom 220ms` Mobile).
5. Di dalam Modal Bayar: klik `QRIS` → `ModalBayarQRIS` (`Smart Animate 200ms`); klik `Tunai` → `ModalBayarTunai`; klik `Unggah Foto` → `ModalBayarTerisi` → klik `Kirim Bukti Pembayaran` → `Kas/TagihanSaya/BayarSukses` (toast sukses + status Des 2026 jadi `Menunggu Verifikasi`).
6. Klik tab `Transparansi Kas` → `Kas/Transparansi6Bulan` (`Smart Animate 200ms`) → klik `1 Tahun` → `Kas/Transparansi1Tahun` (`Smart Animate 200ms`).
7. Di daftar transaksi → klik `Lihat Bukti` → Open Overlay `ModalBuktiPengeluaran` → klik `Tutup` → Close Overlay.

---

## 6. TITIK AWAL FLOW & TUGAS MAZE (TERPISAH LAPTOP & MOBILE)

- **Flow 6A (Laptop) & Flow 6B (Mobile) — Membayar Iuran Terlambat via QRIS:**
  - *Titik awal:* `Warga/Kas/TagihanSaya/Default`
  - *Tugas Maze:* "Bayar tagihan iuran bulan Desember 2026 yang terlambat menggunakan metode QRIS dan kirim bukti pembayarannya."
  - *Frame sukses:* `Warga/Kas/TagihanSaya/BayarSukses`.
- **Flow 7A (Laptop) & Flow 7B (Mobile) — Mengecek Tren Kas 1 Tahun & Bukti Pengeluaran:**
  - *Titik awal:* `Warga/Kas/TagihanSaya/Default`
  - *Tugas Maze:* "Buka Transparansi Kas, ubah grafik tren kas menjadi 1 Tahun, lalu lihat foto bukti transaksi pengeluaran lampu PJU."
  - *Frame sukses:* `Warga/Kas/ModalBuktiPengeluaran`.

---

## 7. SCREENSHOT ACUAN YANG HARUS DILAMPIRKAN
Dari `figma-prompts/screenshots/laptop/` dan `figma-prompts/screenshots/mobile/`:
- `03-warga-kas-iuran.png`
- `03-warga-kas-bayar-modal.png`
- `03-warga-kas-transparansi.png`

---

## 8. CHECKLIST KECOCOKAN MODUL 03
- [ ] Setiap tagihan lunas langsung dikenali lewat ikon centang hijau + teks `Lunas` (jelas berbeda dari `Menunggu Verifikasi` dan `Terlambat`).
- [ ] Filter Status dan Filter Tahun terlihat jelas sebagai tombol filter dengan chevron, serta 3 kartu status bisa diklik.
- [ ] Tombol aksi pembayaran berlabel `Bayar` (bukan "Bayar Terpilih"); metode transfer berlabel `Bayar sesuai nominal`; QRIS memakai gambar kode QR dummy tanpa tulisan "scan di aplikasi bank".
- [ ] Kartu `Total Kas` tidak lagi memiliki 3 sub-kartu Operasional/Darurat/Khusus.
- [ ] Tren Kas menyediakan opsi `6 Bulan` dan `1 Tahun`, dan kolom `Selisih` pada tabel terlihat jelas di Mobile `390 px`.
- [ ] Jejak audit di bawah halaman khusus aktivitas Kas & Iuran.

--- SELESAI PROMPT ---
