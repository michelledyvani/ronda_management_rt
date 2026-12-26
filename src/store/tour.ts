import { create } from "zustand";

export interface TourStep { path: string; title: string; body: string; }

export const TOUR_STEPS: TourStep[] = [
  { path: "/app", title: "Beranda", body: "Pusat aksi Anda: ringkasan tagihan, KPI kepatuhan pribadi, agenda terdekat, dan aksi cepat. Saat ini masih kosong karena akun belum disetujui." },
  { path: "/app/kas", title: "Kas & Iuran", body: "Lihat tagihan per bulan, bayar dengan simulasi kepatuhan, serta pantau transparansi kas RT (saldo, transaksi, dan tren pemasukan vs pengeluaran)." },
  { path: "/app/layanan", title: "Layanan Warga", body: "Kirim keluhan/laporan ber-kode tiket & lacak SLA-nya, usulkan aspirasi, dan ajukan surat resmi. Semua formulir bertahap dengan draft otomatis." },
  { path: "/app/kegiatan", title: "Kegiatan & Presensi", body: "Konfirmasi kehadiran (RSVP) dan scan QR presensi dinamis saat acara berlangsung — anti titip absen." },
  { path: "/app/kalender", title: "Kalender Terpadu", body: "Semua agenda kegiatan dan jatuh tempo iuran dalam tampilan kalender bulanan maupun daftar." },
  { path: "/app/notulen", title: "Arsip Notulen", body: "Telusuri notulen rapat resmi yang sudah final & terkunci, lengkap dengan checksum keaslian." },
  { path: "/app/profil", title: "Profil & Keamanan", body: "Kelola data diri, ukuran teks ramah lansia, buka NIK tersamar 60 detik, dan pantau sesi perangkat aktif." },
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
