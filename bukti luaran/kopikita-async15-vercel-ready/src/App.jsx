/**
 * src/App.jsx — Router 3 Halaman Utama KopiKita (Async 15 · Siap Vercel Async 17)
 */

import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import HomePage from "./pages/HomePage";
import CatalogPage from "./pages/CatalogPage";
import OrderPage from "./pages/OrderPage";

export default function App() {
  return (
    <HashRouter>
      <div className="app-layout">
        <Navbar />
        <main className="main-wrap">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/katalog" element={<CatalogPage />} />
            <Route path="/pesan" element={<OrderPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </HashRouter>
  );
}
