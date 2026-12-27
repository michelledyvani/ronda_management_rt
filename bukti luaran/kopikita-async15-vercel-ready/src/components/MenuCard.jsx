/**
 * src/components/MenuCard.jsx — Komponen Kartu Produk Kopi Modular
 */

export default function MenuCard({ item, onSelect }) {
  return (
    <article className={`card menu-card ${!item.available ? "is-soldout" : ""}`}>
      <div className="card-top">
        <span className="cat-pill">{item.category}</span>
        <span className={`status-pill ${item.available ? "ok" : "off"}`}>
          {item.badge}
        </span>
      </div>
      <h3>{item.name}</h3>
      <p className="menu-desc">{item.desc}</p>
      <div className="card-foot">
        <strong className="price">Rp{item.price.toLocaleString("id-ID")}</strong>
        <button
          type="button"
          className="btn-primary btn-sm"
          disabled={!item.available}
          onClick={() => onSelect(item)}
        >
          {item.available ? "Pesan Menu" : "Stok Habis"}
        </button>
      </div>
    </article>
  );
}
