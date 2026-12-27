/**
 * src/pages/KeranjangPage.jsx — Halaman Keranjang Terlindungi (<ProtectedRoute>)
 * Mengelola aksi Redux Toolkit cartSlice: addItem, decreaseItem, removeItem, dan clearCart.
 */

import { useDispatch, useSelector } from "react-redux";
import {
  addItem,
  decreaseItem,
  removeItem,
  clearCart,
  selectCartItems,
  selectCartSubtotal,
  selectCartTotalItems,
} from "../store/cartSlice";

export default function KeranjangPage() {
  const items = useSelector(selectCartItems);
  const totalItems = useSelector(selectCartTotalItems);
  const subtotal = useSelector(selectCartSubtotal);
  const dispatch = useDispatch();

  const diskon = subtotal >= 50000 ? Math.round(subtotal * 0.1) : 0;
  const totalAkhir = subtotal - diskon;

  return (
    <section className="card stack">
      <div className="row-between">
        <div>
          <h2>Keranjang Belanja ({totalItems} item)</h2>
          <p className="sub">Seluruh perubahan langsung tercatat di Redux DevTools (`cart/*`).</p>
        </div>
        {items.length > 0 && (
          <button
            type="button"
            className="btn-danger"
            onClick={() => dispatch(clearCart())}
          >
            Kosongkan Keranjang
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="empty">Keranjang masih kosong. Pilih minuman dari halaman Katalog.</div>
      ) : (
        <>
          <div className="cart-list">
            {items.map((item) => (
              <div key={item.id} className="cart-row">
                <div>
                  <b>{item.name}</b>
                  <div className="sub">
                    Rp{item.price.toLocaleString("id-ID")} × {item.qty}
                  </div>
                </div>
                <div className="qty-controls">
                  <button type="button" onClick={() => dispatch(decreaseItem(item.id))}>-</button>
                  <span>{item.qty}</span>
                  <button type="button" onClick={() => dispatch(addItem(item))}>+</button>
                  <button
                    type="button"
                    className="btn-del-sm"
                    onClick={() => dispatch(removeItem(item.id))}
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="summary">
            <div>Subtotal: <b>Rp{subtotal.toLocaleString("id-ID")}</b></div>
            <div>Diskon 10% (≥ Rp50.000): <b>-Rp{diskon.toLocaleString("id-ID")}</b></div>
            <div className="grand">Total Akhir: Rp{totalAkhir.toLocaleString("id-ID")}</div>
          </div>
        </>
      )}
    </section>
  );
}
