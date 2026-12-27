# Student Management App — Pengumpulan Final Async 14

Aplikasi web manajemen data siswa berbasis **ReactJS + Vite** dengan penyimpanan persisten `localStorage`. Versi final ini menyempurnakan proyek tahap awal Minggu 10 dengan fitur **Edit Data**, **Filter Jurusan**, **Validasi Form (input kosong & NIM duplikat)**, **Modal Konfirmasi Hapus**, serta **Indikator Jumlah Total Siswa**.

## Fitur Utama
- **Tambah & Edit Data Siswa:** Formulir terpadu (`StudentForm.jsx`) yang mendukung mode Tambah baru maupun Edit data yang sudah ada lengkap dengan tombol *Simpan Perubahan* dan *Batal Edit*.
- **Validasi Form Ketat:** Mencegah kolom kosong (Nama, NIM, Angkatan), memeriksa format NIM 5–15 digit angka, dan menolak **NIM duplikat** (sambil mengizinkan NIM tetap sama saat mengedit data pemiliknya sendiri).
- **Filter Jurusan & Pencarian Real-Time:** Menyaring daftar berdasarkan pilihan jurusan sekaligus kata kunci Nama atau NIM, dilengkapi tombol *Reset Filter*.
- **Modal Konfirmasi Sebelum Hapus:** Menampilkan dialog konfirmasi (`ConfirmDeleteModal.jsx`) berisi Nama, NIM, dan Jurusan agar data tidak terhapus secara tidak sengaja.
- **Indikator Jumlah Total Siswa:** Menampilkan total siswa terdaftar, jumlah data sesuai filter aktif, dan jumlah jurusan aktif secara otomatis.
- **Persistensi `localStorage`:** Data tersimpan otomatis melalui `useEffect` dan tetap utuh saat halaman di-refresh.

## Struktur Folder
```text
student-management-async14-final/
├── index.html
├── package.json
├── vite.config.js
├── README.md
├── panduan_uji_fungsional_async14_final.txt
└── src/
    ├── main.jsx
    ├── App.jsx
    ├── index.css
    └── components/
        ├── StudentForm.jsx
        ├── StudentList.jsx
        └── ConfirmDeleteModal.jsx
```

## Cara Instalasi & Menjalankan Aplikasi
Pastikan **Node.js (v18 atau terbaru)** sudah terpasang pada perangkat Anda.

```bash
# 1. Masuk ke folder proyek
cd student-management-async14-final

# 2. Instal dependensi
npm install

# 3. Jalankan server pengembangan lokal
npm run dev
```

Setelah dijalankan, buka tautan lokal yang tampil di terminal (umumnya `http://localhost:5173`).

### Build untuk Produksi
```bash
npm run build
npm run preview
```
