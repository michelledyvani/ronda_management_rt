/**
 * src/pages/HomePage.jsx — Halaman 1: Beranda & Profil Kedai KopiKita
 */

import { Link } from "react-router-dom";

const HIGHLIGHTS = [
  { title: "Biji Arabika Nusantara", desc: "Dipanggang segar setiap pekan dari petani Gayo & Flores Bajawa." },
  { title: "Pesan Cepat Tanpa Antre", desc: "Lihat katalog, pilih menu favorit, dan kirim pesanan dari HP maupun laptop." },
  { title: "Ruang Nyaman & Wi-Fi Cepat", desc: "Cocok untuk belajar, kerja kelompok, hingga diskusi santai." },
];

export default function HomePage() {
  return (
    <div className="stack">
      <section className="hero-card">
        <span className="eyebrow">SELAMAT DATANG DI KOPIKITA SURABAYA</span>
        <h1>Seduhan Kopi Lokal Hangat, Siap Dipesan Kapan Saja</h1>
        <p>
          Nikmati racikan kopi susu gula aren, espresso klasik, hingga matcha oat latte
          dengan tampilan katalog yang rapi dan pemesanan cepat dari perangkat Anda.
        </p>
        <div className="hero-actions">
          <Link to="/katalog" className="btn-primary">
            Lihat Katalog Menu →
          </Link>
          <Link to="/pesan" className="btn-outline">
            Pesan Sekarang
          </Link>
        </div>
      </section>

      <section className="grid-3">
        {HIGHLIGHTS.map((h) => (
          <article key={h.title} className="card">
            <h2 className="card-title">{h.title}</h2>
            <p className="muted">{h.desc}</p>
          </article>
        ))}
      </section>

      <section className="card info-strip">
        <div>
          <strong>Jam Operasional</strong>
          <p className="muted">Setiap hari, 08.00 – 22.00 WIB</p>
        </div>
        <div>
          <strong>Lokasi Kedai</strong>
          <p className="muted">Jl. Ngagel Jaya Selatan No. 42, Surabaya</p>
        </div>
        <div>
          <strong>Kontak Cepat</strong>
          <p className="muted">halo@kopikita.id · 0812-3456-7890</p>
        </div>
      </section>
    </div>
  );
}
