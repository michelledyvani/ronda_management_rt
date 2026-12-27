/**
 * src/router/index.jsx — Konfigurasi React Router + Code Splitting (React.lazy & Suspense) + ErrorBoundary
 */

import React, { Suspense } from "react";
import { BrowserRouter, NavLink, Route, Routes } from "react-router-dom";
import ErrorBoundary from "../components/ErrorBoundary";
import { useCart } from "../context/CartContext";

// Code Splitting: setiap halaman hanya diunduh saat pengguna membukanya
const HomePage = React.lazy(() => import("../pages/HomePage"));
const CatalogPage = React.lazy(() => import("../pages/CatalogPage"));
const ProductDetailPage = React.lazy(() => import("../pages/ProductDetailPage"));
const CartPage = React.lazy(() => import("../pages/CartPage"));

function PageLoader() {
  return (
    <div className="rounded-2xl border border-[#E6DACD] bg-white p-8 text-center text-sm font-semibold text-[#6B584D]">
      Memuat halaman KopiKita...
    </div>
  );
}

export default function AppRouter() {
  const { totalItems } = useCart();
  const navCls = ({ isActive }) =>
    `rounded-lg px-3 py-1.5 text-sm font-bold transition ${
      isActive ? "bg-white text-[#4E2F1E]" : "text-amber-100 hover:bg-white/10"
    }`;

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-[#FAF5EF]">
        <header className="sticky top-0 z-20 bg-[#4E2F1E] shadow-sm">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
            <span className="text-base font-black tracking-wide text-white">☕ KopiKita</span>
            <nav className="flex items-center gap-1.5">
              <NavLink to="/" end className={navCls}>Beranda</NavLink>
              <NavLink to="/katalog" className={navCls}>Katalog</NavLink>
              <NavLink to="/keranjang" className={navCls}>
                Keranjang ({totalItems})
              </NavLink>
            </nav>
          </div>
        </header>

        <main className="mx-auto max-w-5xl px-4 py-6">
          {/* ErrorBoundary menangkap crash render; Suspense menampilkan fallback saat lazy-load */}
          <ErrorBoundary>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/katalog" element={<CatalogPage />} />
                <Route path="/produk/:id" element={<ProductDetailPage />} />
                <Route path="/keranjang" element={<CartPage />} />
              </Routes>
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
    </BrowserRouter>
  );
}
