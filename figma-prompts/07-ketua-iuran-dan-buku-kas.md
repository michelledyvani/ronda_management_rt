# FILE 07 — MODUL KETUA RT: MANAJEMEN IURAN & BUKU KAS AUDIT (PROMPT SIAP TEMPEL)

> **Prasyarat:** Jalankan **File `00-design-system.md`** terlebih dahulu. Seluruh komponen WAJIB memakai **Instance** dari halaman `00 · Design System`.

--- MULAI PROMPT ---

## 1. PERAN & TUJUAN
- **Peran:** **Ketua RT** (`Pak Slamet / Bapak Slamet Raharjo`).
- **Tujuan:** Membangun modul keuangan Ketua RT — **Manajemen Iuran (`/rt/iuran`)** dan **Buku Kas & Audit (`/rt/kas`)** pada dua halaman Figma terpisah:
  - `07 · Laptop · Ketua Iuran & Buku Kas` (`1440 × 900 px`)
  - `07 · Mobile · Ketua Iuran & Buku Kas` (`390 × 844 px`)

---

## 2. DAFTAR FRAME, MODAL, URUTAN ELEMEN & PERBEDAAN LAPTOP VS MOBILE

### 2.1 Manajemen Iuran (`/rt/iuran`)
- **Navigasi Tab Atas (3 tab, mobile-friendly tanpa teks terpotong):** **`Verifikasi Bukti`** | **`Status Bayar`** | **`Program Iuran`**
- **Tab 1 — `Verifikasi Bukti`:**
  - **Frame:** `VerifDefault`, `BatchCocokDipilih`, `ModalBatchPIN`, `ModalCekManual`, `ModalTolakBukti`, `VerifKosong` (Laptop & Mobile).
  - **Urutan Elemen:**
    1. Teks keterangan ringkas (tanpa kotak penjelasan panjang berlebihan): `"Sistem mengecek kecocokan nominal dan tanggal transfer."`
    2. **Bagian 1 — `Cocok Otomatis`:** Daftar bukti transfer yang cocok otomatis, tiap baris ada checkbox + tombol aksi massal **`Setuju Terpilih (1× PIN)`** (agar Ketua RT tidak perlu memasukkan PIN satu per satu!).
    3. **Bagian 2 — `Perlu Cek Manual`:** Kartu tertata rapi & sejajar di Mobile (nama warga, bulan, nominal `.num`, alasan cek manual, dan tombol **`Cek`** — BUKAN "Cek & ACC").
    4. **Modal `Cek Bukti Transfer` (`ModalCekManual`):** Foto bukti transfer, rincian nominal & tanggal, alasan sistem meminta cek manual (`"Nominal berbeda Rp 500 dari tagihan"`), tombol **`Tolak`** (wajib alasan) & **`Setuju`** (membuka `ConfirmPinModal`).
    5. Jejak Audit khusus Verifikasi Bukti (`ActivityStrip`).
- **Tab 2 — `Status Bayar` (judul singkat: `Status Bayar`, bukan "Status Bayar Warga"):**
  - **Frame:** `StatusBayarDefault`, `FilterTerbuka`, `FilterMenunggak`, `Loading` (Laptop & Mobile).
  - 2 `FilterDropdown` visual jelas (`Status: Semua / Lunas / Menunggu / Belum / Menunggak ≥ 2 Bln` dan `Periode: Des 2026`) + tombol **`Ekspor CSV`**.
  - *Laptop:* Tabel lengkap (KK/Warga, Blok, Status centang hijau `Lunas` / `Menunggak 2 bln`, Nominal, Tanggal Bayar). *Mobile:* Daftar kartu ringkas per KK.
  - Jejak Audit khusus Status Bayar (`ActivityStrip`).
- **Tab 3 — `Program Iuran`:**
  - **Frame:** `ProgramDefault`, `ModalDetailKantong`, `ModalKasKeluar`, `WizardStep1`, `WizardStep2`, `WizardStep3`, `WizardStep4` (Laptop & Mobile).
  - Grid **7 Kantong Kas** (`Kas Operasional`, `Dana Darurat`, `Iuran Kebersihan & Sampah`, `Iuran Keamanan / Ronda`, `Dana Sosial & Takziah`, `Kas Pemuda & Karang Taruna`, `Dana Kegiatan & 17-an`) — tiap kartu menampilkan status aktif/nonaktif & saldo balance, dan **dapat diklik** untuk membuka **Modal Detail Kantong** (transaksi masuk + keluar & tombol **`Catat Kas Keluar`**).
  - Daftar Program Iuran + tombol **`Buat Iuran Baru`** → **Modal Wizard 4 Tahap** (bahasa ramah Ketua RT, **tanpa field kantong tujuan manual** karena otomatis masuk kategori kas).
  - Jejak Audit khusus Program Iuran (`ActivityStrip`).

### 2.2 Buku Kas & Audit (`/rt/kas`)
- **Navigasi Tab Atas (2 tab saja — TANPA tab "Buku Transaksi" terpisah):** **`Kantong Kas`** | **`Analisis`**
- **Tab 1 — `Kantong Kas`:**
  - **Frame:** `KasKantongDefault`, `KasBukuKantong`, `ModalCatatTransaksi`, `ModalBuatKantong`, `Loading` (Laptop & Mobile).
  - **Urutan Elemen:**
    1. **Kartu Total Saldo Kas (`Card/HeroEmerald`):** Tipografi rapi, total `Rp 24.850.000`, ringkasan total masuk & keluar bulan berjalan.
    2. **Catatan Integritas (tanpa istilah "append-only"):** `"Transaksi yang sudah tercatat tidak dapat dihapus atau diubah. Pastikan setiap transaksi dicatat dengan benar."`
    3. **Grid Kantong Kas Aktif:** Klik salah satu kantong membuka **`KasBukuKantong` (`PocketLedgerView`)** di halaman yang sama:
       - Tombol `← Kembali ke Kantong`, judul `Kas Operasional`, kartu rekap **Masuk · Keluar · Saldo Akhir** (balance persis dengan angka di kartu kantong!).
       - Bar aksi: Filter Tahun (untuk kas tahunan), tombol **`Catat Transaksi`** (`Button/Primary`), **`Ekspor CSV`**, **`Cetak / PDF`**.
       - Daftar mutasi masuk (`+Rp ...` hijau) dan keluar (`-Rp ...` merah) lengkap dengan foto bukti.
    4. **Modal `Catat Transaksi`:** Pilihan `Pemasukan` / `Pengeluaran`, nominal, tanggal, keterangan, `PhotoInput` bukti, dan `ConfirmPinModal`.
- **Tab 2 — `Analisis`:**
  - **Frame:** `KasAnalisisDefault` (Laptop & Mobile).
  - Menampilkan 4 tab analitik (`Ringkasan`, `Kepatuhan Iuran`, `Arus Kas & Proyeksi`, `Laporan & Ekspor`) dengan grafik batang, KPI, dan tombol ekspor sesuai tampilan Streamlit `Dasbor Analitik RT`.

---

## 3. TEKS PERSIS WEBSITE & DATA DUMMY KONSISTEN

- **Verifikasi Bukti:**
  - *Cocok Otomatis (2):* `Pak Agus Santoso` (`Blok A No. 03` · `Des 2026` · `Rp 50.000` · `Bukti cocok otomatis`), `Bu Sari Dewi` (`Blok B No. 05` · `Des 2026` · `Rp 50.000` · `Bukti cocok otomatis`).
  - *Perlu Cek Manual (1):* `Bu Ratna Sari` (`Blok D No. 02` · `Des 2026` · `Rp 50.500` · Alasan: `Nominal transfer melebihi tagihan Rp 500`).
- **7 Kantong Kas (Balance Total `Rp 24.850.000`):**
  - `Kas Operasional` (`Rp 9.400.000`), `Dana Darurat` (`Rp 8.200.000`), `Iuran Kebersihan & Sampah` (`Rp 2.150.000`), `Iuran Keamanan / Ronda` (`Rp 1.900.000`), `Dana Sosial & Takziah` (`Rp 1.450.000`), `Kas Pemuda & Karang Taruna` (`Rp 950.000`), `Dana Kegiatan & 17-an` (`Rp 800.000`).

---

## 4. MATRIKS CASE & KELENGKAPAN STATE

| Kategori | State | Status di Modul 07 |
|---|---|---|
| **Form** | Kosong / Fokus / Terisi / Tidak valid / Mengirim / Sukses / Gagal | Semua Ada (Modal Catat Transaksi, Modal Kas Keluar, Modal Tolak Bukti, Modal PIN 6 digit, Wizard Buat Iuran 4 langkah) |
| **Tombol** | Normal / Hover (Laptop) / Ditekan (Mobile) / Nonaktif / Aktif / Loading | Semua Ada |
| **Pilihan** | Dropdown terbuka/terpilih, checkbox, tab aktif | Semua Ada (3 Tab Iuran, 2 Tab Buku Kas, Checkbox Batch Cocok Otomatis, 2 Filter Status Bayar, Filter Tahun Buku Transaksi) |
| **Daftar/Kartu** | Ada data / Kosong / Loading / Error | Semua Ada; `Pencarian tidak ditemukan` **tidak ada** |
| **Alur** | Berhasil / Ditolak / Batal / Kembali | Semua Ada (`← Kembali ke Kantong`, `← Kembali` di Wizard) |

---

## 5. PERINTAH MEMBUAT PROTOTYPE (TERPISAH LAPTOP & MOBILE)

1. `Iuran/VerifDefault` → centang 2 bukti Cocok Otomatis → `BatchCocokDipilih` → klik `Setuju Terpilih (1× PIN)` → Open Overlay `ModalBatchPIN` → isi PIN simulasi → `Ya, Saya Setuju` → Toast sukses.
2. `Iuran/VerifDefault` → klik **`Cek`** pada bukti manual `Bu Ratna Sari` → Open Overlay `ModalCekManual` → klik `Setuju` → `ModalBatchPIN` (atau klik `Tolak` → `ModalTolakBukti`).
3. Klik tab `Status Bayar` → `StatusBayarDefault` (`Smart Animate 200ms`) → klik filter status → `FilterMenunggak`.
4. Klik tab `Program Iuran` → `ProgramDefault` → klik kartu `Kas Operasional` → Open Overlay `ModalDetailKantong` → klik `Catat Kas Keluar` → `ModalKasKeluar`. Klik `Buat Iuran Baru` → `WizardStep1` → `WizardStep2` → `WizardStep3` → `WizardStep4`.
5. `Kas/KasKantongDefault` → klik kartu `Kas Operasional` → `Kas/KasBukuKantong` (`Dissolve 150ms`) → klik `Catat Transaksi` → Open Overlay `ModalCatatTransaksi`; klik `← Kembali ke Kantong` → `Kas/KasKantongDefault`.
6. `Kas/KasKantongDefault` → klik tab `Analisis` → `Kas/KasAnalisisDefault` (`Smart Animate 200ms`).

---

## 6. TITIK AWAL FLOW & TUGAS MAZE (TERPISAH LAPTOP & MOBILE)

- **Flow 14A (Laptop) & Flow 14B (Mobile) — Menyetujui Bukti Iuran Cocok Otomatis (1× PIN) & Cek Manual:**
  - *Titik awal:* `Ketua/Iuran/VerifDefault`
  - *Tugas Maze:* "Setujui sekaligus bukti transfer yang cocok otomatis dengan satu kali PIN, lalu periksa foto bukti transfer milik Bu Ratna Sari di daftar Perlu Cek Manual."
  - *Frame sukses:* `Ketua/Iuran/ModalCekManual`.
- **Flow 15A (Laptop) & Flow 15B (Mobile) — Membuka Buku Transaksi Kantong & Mencatat Pengeluaran:**
  - *Titik awal:* `Ketua/Kas/KasKantongDefault`
  - *Tugas Maze:* "Buka kantong Kas Operasional untuk melihat buku transaksi masuk-keluar, lalu buka formulir Catat Transaksi."
  - *Frame sukses:* `Ketua/Kas/ModalCatatTransaksi`.

---

## 7. SCREENSHOT ACUAN YANG HARUS DILAMPIRKAN
Dari `figma-prompts/screenshots/laptop/` dan `figma-prompts/screenshots/mobile/`:
- `07-ketua-iuran-verif.png`
- `07-ketua-iuran-status.png`
- `07-ketua-iuran-program.png`
- `07-ketua-kas-kantong.png`
- `07-ketua-kas-ledger.png`
- `07-ketua-kas-analisis.png`

---

## 8. CHECKLIST KECOCOKAN MODUL 07
- [ ] Seluruh tombol persetujuan berlabel `Setuju` (bukan `ACC`), dan tombol cek manual berlabel `Cek` (bukan `Cek & ACC`).
- [ ] Bukti `Cocok Otomatis` terpisah jelas dari `Perlu Cek Manual` dan mendukung persetujuan massal dengan 1× PIN.
- [ ] Di Buku Kas hanya ada 2 tab (`Kantong Kas` dan `Analisis`); Buku Transaksi tampil saat kantong dibuka dan rekap masuk-keluar balance dengan saldo kantong.
- [ ] Tidak ada istilah teknis `"append-only"`; diganti kalimat Bahasa Indonesia bahwa transaksi tercatat tidak dapat dihapus atau diubah.
- [ ] Jejak audit tiap tab hanya mencatat keputusan dari tab terkait.

--- SELESAI PROMPT ---
