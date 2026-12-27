import { Link, useParams } from "react-router-dom";
import { products } from "../data/products";
import { useCart } from "../context/CartContext";

export default function ProductDetailPage() {
  const { id } = useParams();
  const { dispatch } = useCart();
  const product = products.find((p) => p.id === Number(id));

  if (!product) {
    return (
      <div className="rounded-2xl border border-[#E6DACD] bg-white p-6 text-center">
        <p className="font-bold text-[#4E2F1E]">Produk tidak ditemukan.</p>
        <Link to="/katalog" className="mt-3 inline-block text-sm font-bold text-[#C48341] underline">
          ← Kembali ke Katalog
        </Link>
      </div>
    );
  }

  return (
    <section className="mx-auto max-w-2xl rounded-2xl border border-[#E6DACD] bg-white p-6 shadow-sm">
      <Link to="/katalog" className="text-xs font-bold text-[#C48341] hover:underline">
        ← Kembali ke Katalog
      </Link>
      <div className="mt-3 flex items-center gap-2">
        <span className="rounded-full bg-[#F3EAE0] px-3 py-0.5 text-xs font-bold text-[#4E2F1E]">{product.category}</span>
        {product.isFavorite && (
          <span className="rounded-full bg-amber-100 px-3 py-0.5 text-xs font-bold text-amber-800">★ Favorit</span>
        )}
      </div>
      <h1 className="mt-2 text-2xl font-black text-[#4E2F1E]">{product.name}</h1>
      <p className="text-sm font-semibold text-[#C48341]">{product.flavor}</p>
      <p className="mt-3 text-sm leading-relaxed text-[#6B584D]">{product.description}</p>
      <div className="mt-5 flex items-center justify-between border-t border-[#F0E8DF] pt-4">
        <strong className="text-2xl font-black text-[#2A1C15]">
          Rp {product.price.toLocaleString("id-ID")}
        </strong>
        <button
          type="button"
          disabled={product.stock === 0}
          onClick={() => dispatch({ type: "ADD_ITEM", payload: product })}
          className="rounded-xl bg-[#4E2F1E] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#351F13] disabled:bg-stone-300"
        >
          {product.stock === 0 ? "Stok Habis" : "+ Tambah ke Keranjang"}
        </button>
      </div>
    </section>
  );
}
