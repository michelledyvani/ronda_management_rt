/**
 * src/pages/CartPage.jsx — Keranjang Belanja Berbasis useReducer + Diskon Otomatis 10%
 */

import { Link } from "react-router-dom";
import { useCart } from "../context/CartContext";

export default function CartPage() {
  const { cart, dispatch, subtotal } = useCart();
  const discount = subtotal >= 50000 ? Math.round(subtotal * 0.1) : 0;
  const grandTotal = subtotal - discount;

  return (
    <section className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-black text-[#4E2F1E]">Keranjang Belanja (useReducer)</h1>
        {cart.length > 0 && (
          <button
            type="button"
            onClick={() => dispatch({ type: "CLEAR_CART" })}
            className="text-xs font-bold text-red-700 hover:underline"
          >
            Kosongkan Keranjang
          </button>
        )}
      </div>

      {cart.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D8C8B8] bg-white p-8 text-center">
          <p className="text-sm text-[#6B584D]">Keranjang Anda masih kosong.</p>
          <Link to="/katalog" className="mt-3 inline-block rounded-xl bg-[#4E2F1E] px-4 py-2 text-xs font-bold text-white">
            Pilih Menu Kopi →
          </Link>
        </div>
      ) : (
        <div className="space-y-3 rounded-2xl border border-[#E6DACD] bg-white p-5 shadow-sm">
          {cart.map((item) => (
            <div key={item.id} className="flex items-center justify-between border-b border-[#F0E8DF] pb-3 last:border-none last:pb-0">
              <div>
                <h3 className="font-bold text-[#4E2F1E]">{item.name}</h3>
                <p className="text-xs text-[#6B584D]">Rp {item.price.toLocaleString("id-ID")} / gelas</p>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => dispatch({ type: "DEC_QTY", id: item.id })} className="h-8 w-8 rounded-lg border font-bold">-</button>
                <span className="w-6 text-center text-sm font-bold">{item.qty}</span>
                <button type="button" onClick={() => dispatch({ type: "INC_QTY", id: item.id })} className="h-8 w-8 rounded-lg border font-bold">+</button>
                <button type="button" onClick={() => dispatch({ type: "REMOVE_ITEM", id: item.id })} className="ml-2 text-xs font-bold text-red-600">Hapus</button>
              </div>
            </div>
          ))}

          <div className="space-y-1 border-t border-[#E6DACD] pt-3 text-sm">
            <div className="flex justify-between"><span>Subtotal</span><b>Rp {subtotal.toLocaleString("id-ID")}</b></div>
            <div className="flex justify-between text-emerald-700"><span>Diskon 10% (≥ Rp50.000)</span><b>-Rp {discount.toLocaleString("id-ID")}</b></div>
            <div className="flex justify-between text-base font-black text-[#4E2F1E]"><span>Total Bayar</span><span>Rp {grandTotal.toLocaleString("id-ID")}</span></div>
          </div>
        </div>
      )}
    </section>
  );
}
