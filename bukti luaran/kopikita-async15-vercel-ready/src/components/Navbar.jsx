/**
 * src/components/Navbar.jsx — Navigasi Responsif 3 Halaman Utama KopiKita
 */

import { useState } from "react";
import { NavLink } from "react-router-dom";

export default function Navbar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="navbar">
      <div className="nav-inner">
        <NavLink to="/" className="brand" onClick={() => setOpen(false)}>
          <span className="brand-dot">☕</span>
          <div>
            <strong>KopiKita</strong>
            <small>Kedai Kopi Lokal</small>
          </div>
        </NavLink>

        <button
          type="button"
          className="nav-toggle"
          aria-label="Buka menu navigasi"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? "✕" : "☰"}
        </button>

        <nav className={`nav-links ${open ? "is-open" : ""}`} aria-label="Menu utama">
          <NavLink to="/" end onClick={() => setOpen(false)}>
            Beranda
          </NavLink>
          <NavLink to="/katalog" onClick={() => setOpen(false)}>
            Katalog Menu
          </NavLink>
          <NavLink to="/pesan" onClick={() => setOpen(false)}>
            Pesan &amp; Kontak
          </NavLink>
        </nav>
      </div>
    </header>
  );
}
