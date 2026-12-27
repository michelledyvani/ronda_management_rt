/**
 * src/pages/CatalogPage.jsx — Halaman 2: Katalog Menu dengan Filter, Loading & Error State
 */

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MENU_ITEMS } from "../data/menuData";
import MenuCard from "../components/MenuCard";
import { LoadingState, ErrorState } from "../components/StatusFeedback";

const CATEGORIES = ["Semua", "Signature", "Espresso", "Non-Kopi"];

export default function CatalogPage() {
  const [items, setItems] = useState([]);
  const [category, setCategory] = useState("Semua");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  // Simulasi pengambilan data katalog (memperlihatkan transisi Loading -> Data/Error)
  const loadMenu = (simulateFail = false) => {
    setLoading(true);
    setError("");
    window.clearTimeout(window.__kk15Timer);
    window.__kk15Timer = window.setTimeout(() => {
      if (simulateFail) {
        setItems([]);
        setError("Gagal mengambil daftar menu dari server. Silakan tekan Coba Lagi.");
      } else {
        setItems(MENU_ITEMS);
      }
      setLoading(false);
    }, 350);
  };

  useEffect(() => {
    loadMenu(false);
    return () => window.clearTimeout(window.__kk15Timer);
  }, []);

  const filtered = items.filter((item) => {
    const matchCat = category === "Semua" || item.category === category;
    const matchQ = item.name.toLowerCase().includes(query.trim().toLowerCase());
    return matchCat && matchQ;
  });

  const handleSelectMenu = (item) => {
    navigate("/pesan", { state: { selectedMenu: item } });
  };

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Katalog Menu KopiKita</h1>
          <p className="muted">Pilih kategori favorit atau ketik nama minuman untuk memesan.</p>
        </div>
        <div className="demo-btns">
          <button type="button" className="btn-ghost" id="btn-sim-load" onClick={() => loadMenu(false)}>
            ↻ Muat Ulang
          </button>
          <button type="button" className="btn-ghost err" id="btn-sim-err" onClick={() => loadMenu(true)}>
            ⚠ Uji Error
          </button>
        </div>
      </div>

      <div className="toolbar">
        <div className="tabs" role="tablist">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`tab-btn ${category === cat ? "is-active" : ""}`}
              onClick={() => setCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
        <input
          type="search"
          className="search-box"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari nama kopi..."
          aria-label="Cari nama kopi"
        />
      </div>

      {loading && <LoadingState label="Menyiapkan daftar menu segar KopiKita..." />}
      {!loading && error && <ErrorState message={error} onRetry={() => loadMenu(false)} />}

      {!loading && !error && (
        filtered.length === 0 ? (
          <div className="empty-box">Menu tidak ditemukan untuk kata kunci "{query}".</div>
        ) : (
          <div className="grid-3">
            {filtered.map((item) => (
              <MenuCard key={item.id} item={item} onSelect={handleSelectMenu} />
            ))}
          </div>
        )
      )}
    </div>
  );
}
