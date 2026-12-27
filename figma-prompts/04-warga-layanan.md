# FILE 04 — MODUL WARGA: LAYANAN WARGA (LAPORAN, ASPIRASI & SURAT RESMI) (PROMPT SIAP TEMPEL)

> **Prasyarat:** Jalankan **File `00-design-system.md`** terlebih dahulu. Seluruh komponen WAJIB memakai **Instance** dari halaman `00 · Design System`.

--- MULAI PROMPT ---

## 1. PERAN & TUJUAN
- **Peran:** **Warga Aktif** (`Bu Rina / Rina Kartika`, Blok C No. 14).
- **Tujuan:** Membangun halaman **Layanan Warga (`/app/layanan`)** dengan pencarian lintas layanan terpadu dan **3 tab** (**`Laporan & Aduan`**, **`Aspirasi`**, **`Ajukan Surat`** — TANPA tab pencarian terpisah) pada dua halaman Figma terpisah:
  - `04 · Laptop · Warga Layanan` (`1440 × 900 px`)
  - `04 · Mobile · Warga Layanan` (`390 × 844 px`)

---

## 2. DAFTAR FRAME, MODAL, URUTAN ELEMEN & PERBEDAAN LAPTOP VS MOBILE

### 2.0 Header & Pencarian Terpadu (Muncul di Semua Tab Layanan Warga)
- *Laptop:* Baris horizontal — kiri judul `Layanan Warga`, kanan `Input/Search` (`w: 320 px`, placeholder `"Cari kode tiket, aspirasi, atau surat..."`).
- *Mobile:* Bertumpuk rapi — judul `Layanan Warga` + `Input/Search` lebar penuh di bawahnya.
- Tab Bar (`Komponen/Tabs`, 3 tab): **`Laporan & Aduan`** | **`Aspirasi`** | **`Ajukan Surat`**.
- Frame khusus pencarian: `PencarianKetemu` (menyorot hasil pada tab terkait) & `PencarianTidakDitemukan` (`EmptyState`).

### 2.1 Tab 1 — `Laporan & Aduan` (Keluhan & Laporan Disatukan)
- **Frame:** `Step1Kosong`, `Step1Terisi`, `Step2Kronologi`, `Step3Foto`, `Step4Pratinjau`, `TerkirimSukses`, `ModalDetailLaporan`, `DrafPulihkan`, `Loading`, `Kosong` (Laptop & Mobile).
- **Urutan Elemen:**
  1. `DraftRestore` (pada frame `DrafPulihkan`) & indikator `DraftSaved` berformat **hari, waktu, dan menit** (contoh: `Tersimpan otomatis sebagai draf · Minggu, 14:25`).
  2. **Advanced Form 4 Tahap (`Stepper` 4 langkah):**
     - **Tahap 1 (`Kategori & Urgensi`):** Pilih kategori (`Infrastruktur / PJU`, `Kebersihan & Saluran`, `Keamanan`, `Ketertiban`, `Lainnya`), tingkat urgensi (`Rendah`, `Sedang`, `Tinggi`), tombol `Lanjut →`.
     - **Tahap 2 (`Lokasi & Kronologi`):** Judul singkat, lokasi spesifik, uraian kronologi, checkbox **`Kirim sebagai anonim`** (**TANPA** kolom nomor WA — nomor WA hanya tampil di Ketua RT bila tidak anonim), tombol `← Kembali` & `Lanjut →`.
     - **Tahap 3 (`Foto Bukti`):** `PhotoInput` dengan 2 tombol (`Ambil Kamera` & `Unggah Foto`), tombol `← Kembali` & `Pratinjau →`.
     - **Tahap 4 (`Pratinjau & Kirim`):** Kartu pratinjau Mobile-friendly (ringkasan semua field rapi, thumbnail foto, status anonim), tombol `← Kembali` & `Kirim Laporan`.
  3. **State Sukses Kirim (`TerkirimSukses`):** Ikon centang hijau, kode tiket `ADU-2026-042` + tombol **`Salin`** di samping kode (auto-copy + toast `"Kode disalin"`), 2 tombol sejajar: **`Lihat Status`** (gulir ke Riwayat) & **`Buat Laporan Lagi`**.
  4. **Riwayat Laporan Saya (tepat di bawah form):** Daftar kartu laporan yang dapat diklik.
  5. **Modal Detail Laporan (`ModalDetailLaporan`):** Judul, kode tiket, badge status, **Timeline 4 tahap aktual sesuai aksi Pak RT** (`Terkirim` → `Dibaca Pak RT` → `Diproses` [PJ & Estimasi selesai] → `Selesai` [menampilkan **foto bukti penanganan akhir**]), dan tombol **`Kembali`** / `Tutup`.
  6. **Jejak Audit khusus Laporan (`ActivityStrip`).**

### 2.2 Tab 2 — `Aspirasi`
- **Frame:** `AspirasiDefault`, `AspirasiSaya`, `ModalUsulan`, `ModalKonfirmasiSetuju`, `AspirasiSudahSetuju`, `Kosong` (Laptop & Mobile).
- **Urutan Elemen:**
  1. Baris aksi atas: tombol primer **`Usulkan Aspirasi`** + tombol sekunder lembut (tidak kontras tinggi) **`Aspirasi Saya`** di sampingnya (memudahkan akses tanpa scroll jauh ke bawah).
  2. Daftar kartu papan aspirasi:
     - Kartu milik sendiri memiliki label **`Usulan Anda`** dan tombol jempol nonaktif (tidak bisa menyetujui usulan sendiri).
     - Kartu warga lain memiliki tombol jempol `ThumbsUp` + angka dukungan.
     - Setelah disetujui (1× permanen): tombol jempol berubah **hijau permanen** (`bg: aman-soft`, `text: aman-text`, terkunci tidak bisa ditekan ulang).
  3. **Modal `Usulkan Aspirasi`:** Input Judul, Kategori, Uraian usulan, penanda/badge jelas di atas tombol: **`Usulan ini bersifat anonim`**, tombol `Batal` & `Terbitkan ke Papan Aspirasi`.
  4. **Modal Konfirmasi Setuju (`ModalKonfirmasiSetuju`):** `"Apakah Anda yakin menyetujui aspirasi ini? Dukungan hanya bisa diberikan satu kali dan tidak dapat diubah."`, tombol `Batal` & `Ya, Saya Setuju`.
  5. **Jejak Audit khusus Aspirasi (`ActivityStrip`)** (hanya fokus pembuatan & persetujuan aspirasi).

### 2.3 Tab 3 — `Ajukan Surat`
- **Frame:** `SuratDefault`, `FormTerisi`, `FormErrorKeperluanKosong`, `FormLampiran`, `RevisiKirimUlang`, `ModalLetterView`, `Kosong` (Laptop & Mobile).
- **Urutan Elemen:**
  1. **Form Pengajuan Surat Resmi** *(format selalu fisik — TANPA pilihan format digital/fisik; nama & alamat terisi otomatis dari database; TANPA label "anggota KK" berlebih pada pertanyaan nama pemohon)*:
     - `Jenis Surat` (`FilterDropdown`: `Surat Keterangan Domisili`, `Pengantar KTP / KK`, `Pengantar SKCK`, `Surat Keterangan Usaha`, `Lainnya` — jika `Lainnya` dipilih, tampil input teks jenis surat).
     - `Untuk Siapa` (dropdown anggota KK sendiri: `Rina Kartika`, `Hendra Kusuma`, `Nadia Kusuma`, `Bima Kusuma`).
     - Info otomatis (read-only): `Nama & Alamat: Rina Kartika · Jl. Kenjeran Indah Blok C No. 14`.
     - `Keperluan` (wajib `*`), `Tanggal Dibutuhkan`, `Catatan Tambahan`.
     - `Lampiran` (muncul kondisional bila jenis surat memerlukan; info batas tipe JPG/PNG/PDF maks 2 MB & akses privat).
     - Checkbox **`Data ini benar`** (wajib dicentang).
     - Tombol **`Kirim Pengajuan`**.
     - Catatan tepat di bawah tombol: **`"Pengajuan surat akan ditindaklanjuti oleh Ketua RT melalui WhatsApp apabila diperlukan detail atau kelengkapan tambahan."`**
  2. **Riwayat Pengajuan Surat (di bawah form):**
     - Kartu menampilkan nomor/kode, jenis surat, pemohon, **lama proses & target maks 3 hari kerja**, badge status (`Diajukan`, `Diperiksa`, `Perlu Diperbaiki`, `Ditolak`, `Terbit`).
     - Jika `Perlu Diperbaiki`: tampil catatan RT + tombol **`Perbaiki & Kirim Ulang`**.
     - Jika `Ditolak`: tampil alasan penolakan RT.
     - Jika `Terbit`: tombol **`Lihat`** (BUKAN "Lihat & Cetak").
  3. **Modal `LetterView` (`ModalLetterView`):** Pratinjau dokumen surat resmi (Kop RT 14/RW 13, nomor romawi `018/RT14-RW13/XII/2026`, isi surat, nama Ketua RT `Slamet Raharjo` **tanpa gambar tanda tangan**, **gambar QR asli** dengan keterangan pindai verifikasi), tombol **`Cetak / Simpan sebagai PDF`** & **`Tutup`**.
  4. **Jejak Audit khusus Surat (`ActivityStrip`).**

---

## 3. TEKS PERSIS WEBSITE & DATA DUMMY KONSISTEN

- **Laporan Dummy:**
  - `ADU-2026-041` · `"Lampu PJU Gang C mati sejak 2 hari lalu"` · `Diproses` · PJ: `Pak Hendro (Seksi Sarpras)` · Estimasi: `29 Des 2026`
  - `ADU-2026-035` · `"Saluran air depan Blok C mampet saat hujan"` · `Selesai` · Selesai dalam `3 hari` · Foto bukti penanganan tampil nyata
- **Aspirasi Dummy:**
  - `ASP-2026-019` · `"Penambahan cermin cembung di tikungan Blok B"` · `Diterima` · `14 dukungan` · Label: `Usulan Anda`
  - `ASP-2026-014` · `"Jadwal kerja bakti dipindah ke Minggu pagi pukul 06.30"` · `Terbuka` · `9 dukungan` (belum disetujui → menjadi `10 dukungan` hijau setelah klik setuju)
- **Surat Dummy:**
  - `018/RT14-RW13/XII/2026` · `Surat Keterangan Domisili` · Pemohon `Rina Kartika` · `Terbit` · `Diproses 1 hari kerja (target maks 3 hari kerja)` · Tombol `Lihat`
  - `SRT-2026-022` · `Pengantar SKCK` · Pemohon `Hendra Kusuma` · `Diperiksa` · `Sedang diperiksa Ketua RT`
  - `SRT-2026-021` · `Surat Keterangan Usaha` · Pemohon `Rina Kartika` · `Perlu Diperbaiki` · Catatan: `"Mohon lengkapi nama bidang usaha di kolom keperluan."` · Tombol `Perbaiki & Kirim Ulang`

---

## 4. MATRIKS CASE & KELENGKAPAN STATE

| Kategori | State | Status di Modul 04 |
|---|---|---|
| **Form** | Kosong / Fokus / Terisi sebagian / Lengkap / Tidak valid / Mengirim / Sukses / Gagal | Semua Ada (Laporan 4 tahap + draf otomatis, Modal Usulan Aspirasi, Form Ajukan Surat & Revisi; error jika keperluan kosong / belum centang "Data ini benar") |
| **Tombol** | Normal / Hover (Laptop) / Ditekan (Mobile) / Nonaktif / Aktif / Loading | Semua Ada (termasuk jempol `Setuju` nonaktif pada milik sendiri & terkunci hijau setelah 1× klik) |
| **Pilihan** | Dropdown terbuka/terpilih, checkbox, tab aktif | Semua Ada (3 Tab utama, Kategori Laporan, Urgensi, Anonim, Jenis Surat, Untuk Siapa, Checkbox "Data ini benar") |
| **Daftar/Kartu** | Ada data / Kosong / Loading / Error / Pencarian tidak ditemukan | Semua Ada (via search bar lintas layanan di header) |
| **Alur** | Berhasil / Ditolak / Batal / Kembali | Semua Ada (`← Kembali` di tiap step laporan & detail modal, status `Ditolak` & `Perlu Diperbaiki` pada surat) |

---

## 5. PERINTAH MEMBUAT PROTOTYPE (TERPISAH LAPTOP & MOBILE)

1. Tab Bar: klik `Laporan & Aduan` / `Aspirasi` / `Ajukan Surat` → `Smart Animate 200ms`.
2. **Alur Laporan:** `Step1Kosong` → pilih kategori → `Step1Terisi` → `Lanjut` → `Step2Kronologi` → `Lanjut` → `Step3Foto` → klik `Unggah Foto` → `Pratinjau` → `Step4Pratinjau` → `Kirim Laporan` → `TerkirimSukses` → klik `Lihat Status` → scroll ke Riwayat → klik `ADU-2026-035` → Open Overlay `ModalDetailLaporan` → klik `Kembali` → Close Overlay.
3. **Alur Aspirasi:** `AspirasiDefault` → klik `Usulkan Aspirasi` → Open Overlay `ModalUsulan` → `Terbitkan` → `AspirasiDefault`. Klik tombol jempol pada `ASP-2026-014` → Open Overlay `ModalKonfirmasiSetuju` → `Ya, Saya Setuju` → `AspirasiSudahSetuju` (jempol hijau terkunci, angka naik jadi `10`). Klik `Aspirasi Saya` → `AspirasiSaya`.
4. **Alur Surat:** `SuratDefault` → isi jenis, keperluan, centang `Data ini benar` → `FormTerisi` → `Kirim Pengajuan` → Toast sukses. Klik tombol `Lihat` pada surat terbit → Open Overlay `ModalLetterView` (`Dissolve 180ms` Laptop / `Move In Bottom 220ms` Mobile) → tombol `Cetak / Simpan sebagai PDF` & `Tutup`.
5. **Pencarian Lintas Layanan:** Klik `Input/Search` → ketik kata kunci tidak ada → `PencarianTidakDitemukan`.

---

## 6. TITIK AWAL FLOW & TUGAS MAZE (TERPISAH LAPTOP & MOBILE)

- **Flow 8A (Laptop) & Flow 8B (Mobile) — Mengirim Laporan Aduan 4 Tahap & Melihat Status:**
  - *Titik awal:* `Warga/Layanan/Step1Kosong`
  - *Tugas Maze:* "Laporkan masalah fasilitas lingkungan secara anonim lengkap dengan unggah foto bukti, lalu buka detail status laporan Anda yang sudah selesai."
  - *Frame sukses:* `Warga/Layanan/ModalDetailLaporan`.
- **Flow 9A (Laptop) & Flow 9B (Mobile) — Menyetujui Aspirasi & Melihat Surat Terbit:**
  - *Titik awal:* `Warga/Layanan/AspirasiDefault`
  - *Tugas Maze:* "Berikan dukungan setuju pada usulan jadwal kerja bakti, lalu pindah ke tab Ajukan Surat untuk membuka pratinjau Surat Keterangan Domisili yang sudah terbit."
  - *Frame sukses:* `Warga/Layanan/ModalLetterView`.

---

## 7. SCREENSHOT ACUAN YANG HARUS DILAMPIRKAN
Dari `figma-prompts/screenshots/laptop/` dan `figma-prompts/screenshots/mobile/`:
- `04-warga-layanan-laporan.png`
- `04-warga-layanan-aspirasi.png`
- `04-warga-layanan-surat.png`
- `04-warga-layanan-surat-view.png`

---

## 8. CHECKLIST KECOCOKAN MODUL 04
- [ ] Hanya ada 3 tab (`Laporan & Aduan`, `Aspirasi`, `Ajukan Surat`) dengan 1 kotak pencarian lintas layanan di samping/bawah judul halaman.
- [ ] Form laporan 4 tahap mendukung upload galeri & kamera, tanpa input No. WA publik, dan indikator draf menampilkan hari, jam, menit.
- [ ] Aspirasi mencantumkan keterangan anonim, tombol sekunder `Aspirasi Saya`, jempol nonaktif pada milik sendiri, dan konfirmasi 1× permanen sebelum menjadi hijau.
- [ ] Pengajuan surat hanya format fisik (tanpa pilihan format), memiliki opsi `Lainnya`, checkbox `Data ini benar`, catatan tindak lanjut via WhatsApp, tombol `Lihat` pada surat terbit, serta QR asli dan tanpa tempel gambar tanda tangan pada `LetterView`.

--- SELESAI PROMPT ---
