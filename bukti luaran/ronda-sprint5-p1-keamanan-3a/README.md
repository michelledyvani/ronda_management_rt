# Sprint 5 Pekan 1 — Keamanan Sistem Informasi (3A & Kriptografi) Proyek RONDA

Folder ini menyimpan dokumen pendukung untuk **Bukti Luaran 61** (Sprint 5 Pekan 1 proyek RONDA), berfokus pada pemetaan kontrol **3A (Authentication, Authorization, Auditing)**, enkripsi **AES-256-GCM + Blind Index HMAC-SHA256**, fitur **Buka NIK 60 detik**, **Lab Kriptografi**, dan **Backup DB ber-PIN**.

## Isi Folder
- `matriks_kontrol_keamanan_3a_ronda.csv` — Tabel pemetaan 11 kontrol keamanan 3A & kriptografi beserta path berkas asli, status jujur (termasuk `RESEND_API_KEY` `[BELUM ADA]`), dan hasil uji.
- `ringkasan_sprint5_p1_keamanan_3a_ronda.txt` — Ringkasan lengkap siap salin ke dokumen laporan/papan Scrum.

## Verifikasi Ulang (Read-Only terhadap Repositori RONDA)
```powershell
node tests/verify-security.mjs
# Hasil terverifikasi: RINGKASAN UJI KEAMANAN: 20 lulus, 0 gagal.
```
