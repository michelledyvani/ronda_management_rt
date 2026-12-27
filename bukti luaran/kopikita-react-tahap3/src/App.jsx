/**
 * src/App.jsx — Komponen Utama Katalog KopiKita (ReactJS + Vite Tahap 3)
 * Menerapkan: List Rendering (.map() dengan key unik) & Filter Kategori
 */

import { useState } from "react";
import { products } from "./data/products";
import ProductCard from "./components/ProductCard";

const CATEGORIES = ["Semua", "Kopi Susu", "Kopi Hitam", "Signature"];

export default function App() {
  const [activeCategory, setActiveCategory] = useState("Semua");
  const [selectedProduct, setSelectedProduct] = useState(null);

  // Saring daftar produk sesuai kategori yang dipilih
  const filteredProducts =
    activeCategory === "Semua"
      ? products
      : products.filter((item) => item.category === activeCategory);

  return (
    <div className="app">
      <header className="hero">
        <div className="hero-inner">
          <span className="eyebrow">KOPIKITA · REACTJS + VITE (TAHAP 3)</span>
          <h1>Katalog Menu KopiKita</h1>
          <p>
            Migrasi UI statis Minggu 4 ke komponen React modular memakai{" "}
            <b>Props</b>, <b>List Rendering (.map)</b>, dan{" "}
            <b>Conditional Rendering (Favorit / Habis)</b>.
          </p>
        </div>
      </header>

      <main className="container">
        {/* Filter kategori */}
        <div className="toolbar">
          <div className="tabs">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`tab ${activeCategory === cat ? "active" : ""}`}
                onClick={() => setActiveCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
          <span className="count">Menampilkan {filteredProducts.length} menu</span>
        </div>

        {/* Conditional Rendering notifikasi pesanan terpilih */}
        {selectedProduct && (
          <div className="selected-banner">
            <span>
              ☕ Menu dipilih: <b>{selectedProduct.name}</b> (Rp{" "}
              {selectedProduct.price.toLocaleString("id-ID")})
            </span>
            <button type="button" onClick={() => setSelectedProduct(null)}>
              Tutup
            </button>
          </div>
        )}

        {/* List Rendering memakai .map() dengan key={item.id} */}
        {filteredProducts.length === 0 ? (
          <p className="empty-msg">Belum ada menu pada kategori ini.</p>
        ) : (
          <section className="product-grid" aria-label="Daftar Menu KopiKita">
            {filteredProducts.map((item) => (
              <ProductCard
                key={item.id}
                product={item}
                onSelect={setSelectedProduct}
              />
            ))}
          </section>
        )}
      </main>
    </div>
  );
}
