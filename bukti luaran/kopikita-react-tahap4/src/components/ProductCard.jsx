/**
 * src/components/ProductCard.jsx — Kartu Produk Dioptimasi dengan React.memo + Tailwind CSS
 * React.memo mencegah re-render kartu yang props-nya tidak berubah saat user mengetik pencarian.
 */

import React from "react";
import { Link } from "react-router-dom";

const ProductCard = React.memo(function ProductCard({ product, onAdd }) {
  const isOut = product.stock === 0;

  return (
    <article
      className={`flex flex-col rounded-2xl border p-4 shadow-sm transition ${
        isOut ? "border-dashed border-stone-300 bg-stone-50 opacity-75" : "border-[#E6DACD] bg-white hover:shadow-md"
      }`}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="rounded-full bg-[#F3EAE0] px-2.5 py-0.5 text-xs font-bold text-[#4E2F1E]">
          {product.category}
        </span>
        <div className="flex items-center gap-1.5">
          {product.isFavorite && (
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
              ★ Favorit
            </span>
          )}
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
              isOut ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-800"
            }`}
          >
            {isOut ? "Habis" : `Stok ${product.stock}`}
          </span>
        </div>
      </div>

      <Link to={`/produk/${product.id}`} className="text-base font-extrabold text-[#4E2F1E] hover:underline">
        {product.name}
      </Link>
      <p className="text-xs font-semibold text-[#C48341]">{product.flavor}</p>
      <p className="mt-1.5 flex-1 text-xs leading-relaxed text-[#6B584D]">{product.description}</p>

      <div className="mt-3 flex items-center justify-between border-t border-[#F0E8DF] pt-3">
        <strong className="text-base font-black text-[#2A1C15]">
          Rp {product.price.toLocaleString("id-ID")}
        </strong>
        <div className="flex gap-2">
          <Link
            to={`/produk/${product.id}`}
            className="rounded-xl border border-[#E6DACD] px-3 py-1.5 text-xs font-bold text-[#4E2F1E] hover:bg-[#FAF5EF]"
          >
            Detail
          </Link>
          <button
            type="button"
            disabled={isOut}
            onClick={() => onAdd(product)}
            className="rounded-xl bg-[#4E2F1E] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#351F13] disabled:cursor-not-allowed disabled:bg-stone-300 disabled:text-stone-500"
          >
            {isOut ? "Habis" : "+ Keranjang"}
          </button>
        </div>
      </div>
    </article>
  );
});

export default ProductCard;
