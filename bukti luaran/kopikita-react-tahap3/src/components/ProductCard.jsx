/**
 * src/components/ProductCard.jsx — Komponen Kartu Produk Reusable
 * Menerapkan: Props ({ product, onSelect }) & Conditional Rendering (Favorit / Habis)
 */

export default function ProductCard({ product, onSelect }) {
  const isOutOfStock = product.stock === 0;
  const formattedPrice = `Rp ${product.price.toLocaleString("id-ID")}`;

  return (
    <article className={`product-card ${isOutOfStock ? "is-empty" : ""}`}>
      {/* Baris atas: Kategori + Conditional Rendering Badge Favorit / Habis */}
      <div className="card-badges">
        <span className="badge-cat">{product.category}</span>

        <div className="badge-group">
          {/* Tampilkan badge "Favorit" hanya jika isFavorite bernilai true */}
          {product.isFavorite && (
            <span className="badge-fav">★ Favorit</span>
          )}

          {/* Ternary conditional rendering: stok 0 -> "Habis", selainnya -> "Tersedia" */}
          {isOutOfStock ? (
            <span className="badge-out">Habis</span>
          ) : (
            <span className="badge-ok">Stok {product.stock}</span>
          )}
        </div>
      </div>

      {/* Konten utama kartu menerima data dari props */}
      <h3 className="card-title">{product.name}</h3>
      <p className="card-flavor">{product.flavor}</p>
      <p className="card-desc">{product.description}</p>

      {/* Footer harga & tombol pesan (nonaktif otomatis jika stok 0) */}
      <div className="card-footer">
        <strong className="card-price">{formattedPrice}</strong>
        <button
          type="button"
          className="btn-order"
          disabled={isOutOfStock}
          onClick={() => onSelect(product)}
        >
          {isOutOfStock ? "Stok Habis" : "Pesan"}
        </button>
      </div>
    </article>
  );
}
