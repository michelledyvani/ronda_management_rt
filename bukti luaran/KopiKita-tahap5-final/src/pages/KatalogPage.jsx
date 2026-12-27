/**
 * src/pages/KatalogPage.jsx — Katalog Produk Kopi terhubung ke GET & POST /api/products
 * Menggunakan Axios instance (JWT otomatis di header Authorization) dan Redux cartSlice.
 */

import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import api from "../services/api";
import { addItem } from "../store/cartSlice";

const FALLBACK_PRODUCTS = [
  { id: 1, name: "Kopi Susu Gula Aren", category: "Signature", price: 22000, stock: 24 },
  { id: 2, name: "Americano Arabika Gayo", category: "Espresso", price: 18000, stock: 30 },
  { id: 3, name: "Caramel Macchiato", category: "Espresso", price: 28000, stock: 16 },
  { id: 4, name: "Matcha Oat Latte", category: "Non-Kopi", price: 26000, stock: 18 },
];

export default function KatalogPage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState("");
  const [newName, setNewName] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [saving, setSaving] = useState(false);

  const dispatch = useDispatch();

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/products?page=1&limit=12");
      setProducts(data.data || []);
      setStatusMsg("Terhubung langsung ke KopiKita-backend (GET /api/products).");
    } catch {
      setProducts(FALLBACK_PRODUCTS);
      setStatusMsg("Mode pratinjau lokal: jalankan KopiKita-backend di port 5000 untuk data live.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  // Tambah produk baru ke backend (header Authorization: Bearer <JWT> disisipkan otomatis oleh Axios)
  const handleCreateProduct = async (e) => {
    e.preventDefault();
    if (!newName.trim() || Number(newPrice) <= 0) return;
    setSaving(true);
    try {
      const { data } = await api.post("/products", {
        name: newName.trim(),
        category: "Signature",
        price: Number(newPrice),
        stock: 20,
      });
      setProducts((prev) => [data.data, ...prev]);
      setNewName("");
      setNewPrice("");
      setStatusMsg(`Produk "${data.data.name}" berhasil disimpan via POST /api/products (JWT valid).`);
    } catch (err) {
      setStatusMsg(err?.response?.data?.message || "Gagal menambah produk ke backend.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="stack">
      <div className="info-bar">{statusMsg}</div>

      <form className="card add-form" onSubmit={handleCreateProduct}>
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Nama menu baru (uji POST /api/products + JWT)..."
        />
        <input
          type="number"
          value={newPrice}
          onChange={(e) => setNewPrice(e.target.value)}
          placeholder="Harga (Rp)"
        />
        <button type="submit" className="btn-primary" disabled={saving}>
          {saving ? "Menyimpan..." : "+ Tambah ke Backend"}
        </button>
      </form>

      {loading ? (
        <div className="card">Memuat katalog kopi dari backend...</div>
      ) : (
        <div className="grid-cards">
          {products.map((p) => (
            <article key={p.id} className="card prod-card">
              <span className="pill">{p.category || "Kopi"}</span>
              <h3>{p.name}</h3>
              <p className="price">Rp{Number(p.price).toLocaleString("id-ID")}</p>
              <button
                type="button"
                className="btn-primary"
                onClick={() => dispatch(addItem(p))}
              >
                + Tambah ke Keranjang (Redux)
              </button>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
