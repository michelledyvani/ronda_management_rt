/**
 * src/pages/OrderPage.jsx — Halaman 3: Formulir Pemesanan & Kontak Kedai
 */

import { useState } from "react";
import { useLocation } from "react-router-dom";
import { MENU_ITEMS } from "../data/menuData";
import { ErrorState } from "../components/StatusFeedback";

const AVAILABLE_MENUS = MENU_ITEMS.filter((m) => m.available);

export default function OrderPage() {
  const location = useLocation();
  const preselected = location.state?.selectedMenu;

  const [customerName, setCustomerName] = useState("");
  const [menuId, setMenuId] = useState(String(preselected?.id || AVAILABLE_MENUS[0].id));
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  const [formError, setFormError] = useState("");
  const [submitted, setSubmitted] = useState(null);

  const activeMenu = AVAILABLE_MENUS.find((m) => String(m.id) === menuId) || AVAILABLE_MENUS[0];
  const subtotal = activeMenu.price * Math.max(1, Number(qty) || 1);
  const discount = subtotal >= 50000 ? Math.round(subtotal * 0.1) : 0;
  const total = subtotal - discount;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (customerName.trim().length < 2) {
      setSubmitted(null);
      return setFormError("Nama pemesan wajib diisi minimal 2 karakter.");
    }
    if (Number(qty) < 1 || Number(qty) > 20) {
      setSubmitted(null);
      return setFormError("Jumlah pesanan harus antara 1 sampai 20 gelas.");
    }
    setFormError("");
    setSubmitted({
      customerName: customerName.trim(),
      menuName: activeMenu.name,
      qty: Number(qty),
      total,
      note: note.trim(),
    });
  };

  return (
    <div className="order-grid">
      <form className="card stack" onSubmit={handleSubmit} noValidate>
        <div>
          <h1>Formulir Pemesanan Kopi</h1>
          <p className="muted">Diskon otomatis 10% untuk total belanja minimal Rp50.000.</p>
        </div>

        {formError && <ErrorState message={formError} />}
        {submitted && (
          <div className="ok-box" role="status">
            ✓ Pesanan atas nama <b>{submitted.customerName}</b> ({submitted.qty}× {submitted.menuName})
            senilai <b>Rp{submitted.total.toLocaleString("id-ID")}</b> berhasil dicatat!
          </div>
        )}

        <label className="field">
          <span>Nama Pemesan *</span>
          <input
            type="text"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Contoh: Michelle Evelyn"
          />
        </label>

        <div className="grid-2">
          <label className="field">
            <span>Pilih Menu *</span>
            <select value={menuId} onChange={(e) => setMenuId(e.target.value)}>
              {AVAILABLE_MENUS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} — Rp{m.price.toLocaleString("id-ID")}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>Jumlah Gelas *</span>
            <input
              type="number"
              min="1"
              max="20"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
            />
          </label>
        </div>

        <label className="field">
          <span>Catatan Barista (Opsional)</span>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Contoh: Less sugar, es sedikit"
          />
        </label>

        <button type="submit" className="btn-primary">
          Kirim Pesanan — Rp{total.toLocaleString("id-ID")}
        </button>
      </form>

      <aside className="stack">
        <div className="card">
          <h2 className="card-title">Ringkasan Estimasi</h2>
          <div className="sum-row"><span>Menu</span><b>{activeMenu.name}</b></div>
          <div className="sum-row"><span>Subtotal</span><b>Rp{subtotal.toLocaleString("id-ID")}</b></div>
          <div className="sum-row"><span>Diskon 10%</span><b>-Rp{discount.toLocaleString("id-ID")}</b></div>
          <div className="sum-total"><span>Total Bayar</span><strong>Rp{total.toLocaleString("id-ID")}</strong></div>
        </div>

        <div className="card">
          <h2 className="card-title">Kontak Kedai KopiKita</h2>
          <p className="muted">Jl. Ngagel Jaya Selatan No. 42, Surabaya</p>
          <p className="muted">WhatsApp: 0812-3456-7890 · Buka 08.00–22.00 WIB</p>
        </div>
      </aside>
    </div>
  );
}
