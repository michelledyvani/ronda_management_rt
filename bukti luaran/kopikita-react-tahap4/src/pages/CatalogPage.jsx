/**
 * src/pages/CatalogPage.jsx — Halaman Katalog memakai useDebounce + React.memo + Tailwind Grid
 */

import { useCallback, useMemo, useState } from "react";
import { products } from "../data/products";
import { useDebounce } from "../hooks/useDebounce";
import { useCart } from "../context/CartContext";
import ProductCard from "../components/ProductCard";

export default function CatalogPage() {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 350); // Jeda pencarian 350 ms
  const { dispatch } = useCart();

  // useCallback menjaga referensi fungsi stabil agar React.memo pada ProductCard bekerja optimal
  const handleAdd = useCallback(
    (product) => dispatch({ type: "ADD_ITEM", payload: product }),
    [dispatch]
  );

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => `${p.name} ${p.category} ${p.flavor}`.toLowerCase().includes(q));
  }, [debouncedSearch]);

  return (
    <section className="space-y-5">
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#E6DACD] bg-white p-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-black text-[#4E2F1E]">Katalog Menu KopiKita</h1>
          <p className="text-xs text-[#6B584D]">
            Pencarian memakai <code>useDebounce(350ms)</code> · Kartu memakai <code>React.memo</code>
          </p>
        </div>
        <div className="w-full sm:w-80">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="🔍 Cari menu (mis. Gula Aren, Signature)..."
            className="w-full rounded-xl border border-[#D8C8B8] bg-[#FAF5EF] px-3.5 py-2 text-sm focus:border-[#4E2F1E] focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((item) => (
          <ProductCard key={item.id} product={item} onAdd={handleAdd} />
        ))}
      </div>
    </section>
  );
}
