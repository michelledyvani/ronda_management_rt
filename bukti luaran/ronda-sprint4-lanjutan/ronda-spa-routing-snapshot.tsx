/**
 * RONDA — Snapshot Arsitektur Frontend React 19 SPA (Sprint 4 Lanjutan)
 * Sumber asli repositori:
 *   - src/main.tsx (React.lazy + Suspense, ErrorBoundary, Protected & GuestOnly guards, 23 rute)
 *   - src/components/Layout.tsx (Sidebar lg:w-64, Mobile Drawer, Bottom Nav 5-kolom, Ctrl+K Search, Auto-Logout 15 mnt)
 *   - src/store/auth.ts (Zustand auth store + Mode Teks Besar html.text-besar 18.5px)
 *   - src/index.css (Design System Civic Clarity Light Mode — Tailwind CSS v4 @theme)
 *
 * Catatan: File ini merupakan salinan ringkas terdokumentasi di folder `bukti luaran/`
 * agar dokumentasi Sprint 4 Lanjutan dapat ditinjau tanpa mengubah kode produksi RONDA.
 */

import React, { Suspense, lazy } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";

// ============================================================================
// 1. CODE SPLITTING: 23 RUTE SPA DIMUAT LAZY (React.lazy + Suspense)
// ============================================================================
export const ROUTE_REGISTRY = {
  publikDanKhusus: [
    { path: "/", file: "src/pages/Landing.tsx", akses: "Publik", peran: "Beranda publik & transparansi ringkas" },
    { path: "/masuk", file: "src/pages/Login.tsx", akses: "GuestOnly", peran: "Login Email/Sandi + OTP 6 digit + PIN/Passkey" },
    { path: "/daftar", file: "src/pages/Register.tsx", akses: "GuestOnly", peran: "Pendaftaran warga baru via Token Pendaftaran RT" },
    { path: "/pending", file: "src/pages/PendingGate.tsx", akses: "Warga Pending/Ditolak", peran: "Status antrean verifikasi & alasan penolakan" },
    { path: "/verifikasi-surat/:token", file: "src/pages/VerifyLetter.tsx", akses: "Publik", peran: "Verifikasi keaslian QR surat pengantar RT" },
    { path: "/demo-kriptografi", file: "src/pages/DemoKriptografi.tsx", akses: "Protected (ketua)", peran: "Lab perbandingan kriptografi klasik vs AES-GCM" },
  ],
  wargaAktif: [
    { path: "/app", file: "src/pages/warga/Home.tsx", menu: "Beranda (Bottom Nav #1)" },
    { path: "/app/kas", file: "src/pages/warga/Kas.tsx", menu: "Kas & Iuran (Bottom Nav #2)" },
    { path: "/app/layanan", file: "src/pages/warga/Layanan.tsx", menu: "Layanan: Aduan, Aspirasi, Surat (Bottom Nav #3)" },
    { path: "/app/kegiatan", file: "src/pages/warga/Kegiatan.tsx", menu: "Kegiatan & Presensi QR (Bottom Nav #4)" },
    { path: "/app/kalender", file: "src/pages/warga/Kalender.tsx", menu: "Kalender Terpadu (Sidebar/Drawer)" },
    { path: "/app/notulen", file: "src/pages/warga/Notulen.tsx", menu: "Arsip Notulen Kegiatan (Tautan Kegiatan)" },
    { path: "/app/profil", file: "src/pages/warga/Profil.tsx", menu: "Profil, Keamanan & Teks Besar (Bottom Nav #5)" },
  ],
  ketuaRT: [
    { path: "/rt", file: "src/pages/ketua/Dashboard.tsx", menu: "Beranda Eksekutif & 6 KPI RAG (Bottom Nav #1)" },
    { path: "/rt/warga", file: "src/pages/ketua/Warga.tsx", menu: "Verifikasi Warga & Data KK (Bottom Nav #2)" },
    { path: "/rt/iuran", file: "src/pages/ketua/Iuran.tsx", menu: "Kas & Iuran Bulanan (Bottom Nav #3)" },
    { path: "/rt/layanan", file: "src/pages/ketua/Layanan.tsx", menu: "Tindak Lanjut Aduan, Aspirasi, Surat (Bottom Nav #4)" },
    { path: "/rt/kegiatan", file: "src/pages/ketua/Kegiatan.tsx", menu: "Kegiatan, QR Presensi & Pengumuman (Bottom Nav #5)" },
    { path: "/rt/kalender", file: "src/pages/ketua/Kalender.tsx", menu: "Kalender RT (Sidebar/Drawer)" },
    { path: "/rt/token", file: "src/pages/ketua/Token.tsx", menu: "Token Pendaftaran Warga Baru (Sidebar/Drawer)" },
    { path: "/rt/kas", file: "src/pages/ketua/Kas.tsx", menu: "Buku Kas, Kantong & Audit Saldo (Sidebar/Drawer)" },
    { path: "/rt/audit", file: "src/pages/ketua/Audit.tsx", menu: "Riwayat Aktivitas & Cek Rantai Hash (Sidebar/Drawer)" },
    { path: "/rt/profil", file: "src/pages/ketua/Profil.tsx", menu: "Pengaturan RT, PIN & Mode Lockdown (Sidebar/Drawer)" },
  ],
} as const;

// ============================================================================
// 2. POLA GUARD AKSES PERAN (src/main.tsx:66-77)
// ============================================================================
interface AuthUser {
  role: "warga" | "ketua";
  status: "ACTIVE" | "PENDING" | "REJECTED" | "INACTIVE";
}

export function ProtectedGuard({
  user,
  loading,
  role,
  children,
}: {
  user: AuthUser | null;
  loading: boolean;
  role?: "warga" | "ketua";
  children: React.ReactNode;
}) {
  const loc = useLocation();
  if (loading) return <div className="flex min-h-screen items-center justify-center bg-cream">Menyiapkan portal...</div>;
  if (!user || user.status === "INACTIVE") {
    return <Navigate to="/masuk" replace state={{ from: loc.pathname }} />;
  }
  // Cegah warga membuka /rt/* dan arahkan Ketua RT ke /rt jika mengakses /app/*
  if (role && user.role !== role) {
    return <Navigate to={user.role === "ketua" ? "/rt" : "/app"} replace />;
  }
  // Warga berstatus PENDING/REJECTED diarahkan ke gerbang status /pending
  if (user.role === "warga" && user.status !== "ACTIVE") {
    return <Navigate to="/pending" replace />;
  }
  return <>{children}</>;
}

// ============================================================================
// 3. POLA BREAKPOINT RESPONSIF 390 px (MOBILE) VS 1440 px (DESKTOP)
// ============================================================================
export const RESPONSIVE_SPEC = {
  mobile390: {
    viewport: "390 x 844 px",
    navigation: "Fixed Bottom Nav 5-kolom (grid-cols-5 lg:hidden) + Hamburger Slide Drawer (w-72)",
    mainPadding: "px-4 pb-24 pt-5 (ruang aman bawah agar konten tidak tertutup bottom nav)",
    touchTarget: "min-h-[42px] min-w-[42px] pada tombol header, drawer, dan aksi kartu",
    kpiAndCards: "Warga 1-kolom stack; Ketua 5 kartu tugas 2-kolom dengan kartu ke-5 col-span-2",
    safeArea: "pb-[max(0.5rem,env(safe-area-inset-bottom))] + dukungan html.text-besar (18.5px)",
  },
  desktop1440: {
    viewport: "1440 x 900 px",
    navigation: "Fixed Left Sidebar w-64 (hidden lg:flex) + Header Sticky + Global Search (Ctrl+K)",
    mainPadding: "lg:pl-64 + mx-auto max-w-6xl sm:px-6 lg:pb-10",
    kpiAndCards: "Warga 3-kolom (sm:grid-cols-3); Ketua 5 kartu tugas 5-kolom (lg:grid-cols-5) & 6 KPI 3-kolom (lg:grid-cols-3)",
    accessibility: "Skip-link 'Lewati ke konten utama', focus-visible ring, prefers-reduced-motion",
  },
} as const;

// Contoh lazy route deklaratif mengikuti pola src/main.tsx
const LazyWargaHome = lazy(() => Promise.resolve({ default: () => <div>Beranda Warga</div> }));
export function SampleLazyRoute() {
  return (
    <Suspense fallback={<div>Menyiapkan portal...</div>}>
      <Routes>
        <Route path="/app" element={<LazyWargaHome />} />
      </Routes>
    </Suspense>
  );
}
