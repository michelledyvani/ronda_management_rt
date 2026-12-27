import { create } from "zustand";

export interface TourStep { path: string; title: string; body: string; }

export const TOUR_STEPS: TourStep[] = [
  { path: "/app", title: "Beranda", body: "Pusat aksi Anda: ringkasan tagihan, ringkasan kepatuhan pribadi, agenda terdekat, dan aksi cepat." },
  { path: "/app/kas", title: "Kas & Iuran", body: "Lihat tagihan per bulan, bayar iuran, serta pantau transparansi kas RT (saldo, transaksi, serta tren pemasukan dan pengeluaran)." },
  { path: "/app/layanan", title: "Layanan Warga", body: "Kirim aduan ber-kode tiket dan lacak batas waktu penanganannya, usulkan aspirasi, dan ajukan surat resmi. Semua formulir dilengkapi draf otomatis." },
  { path: "/app/kegiatan", title: "Kegiatan & Presensi", body: "Konfirmasi kehadiran dan pindai QR presensi dinamis saat acara berlangsung." },
  { path: "/app/kalender", title: "Kalender Terpadu", body: "Semua agenda kegiatan dan jatuh tempo iuran dalam tampilan kalender bulanan maupun daftar." },
  { path: "/app/notulen", title: "Arsip Notulen", body: "Telusuri notulen rapat resmi yang sudah final dan terkunci, lengkap dengan kode verifikasi keaslian." },
  { path: "/app/profil", title: "Profil & Keluarga", body: "Lihat data diri, daftar anggota keluarga, atur ukuran teks ramah lansia, ubah kata sandi dengan OTP, dan pantau sesi perangkat aktif." },
];

interface TourState {
  active: boolean;
  step: number;
  start: () => void;
  next: () => void;
  prev: () => void;
  stop: () => void;
}

export const useTour = create<TourState>((set, get) => ({
  active: false,
  step: 0,
  start: () => set({ active: true, step: 0 }),
  next: () => { const s = get().step; if (s >= TOUR_STEPS.length - 1) set({ active: false }); else set({ step: s + 1 }); },
  prev: () => set({ step: Math.max(0, get().step - 1) }),
  stop: () => set({ active: false }),
}));
