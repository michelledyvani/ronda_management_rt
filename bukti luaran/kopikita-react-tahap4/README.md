# KopiKita React + Vite (Tahap 4 — Lanjutan)

Kelanjutan proyek React KopiKita (Minggu 9) dengan:
1. **Hooks & Optimasi:** `useDebounce` (`src/hooks/useDebounce.js`), `useReducer` (`src/context/CartContext.jsx`), dan `React.memo` (`src/components/ProductCard.jsx`).
2. **Tailwind CSS:** Gaya responsif penuh (`@tailwindcss/vite`).
3. **React Router (`src/router/index.jsx`):** Beranda (`/`), Katalog (`/katalog`), Detail Produk (`/produk/:id`), dan Keranjang (`/keranjang`).
4. **Code Splitting & Ketahanan Error:** `React.lazy` + `Suspense` + `ErrorBoundary.jsx`.

## Menjalankan Proyek
```bash
npm install
npm run dev
# Build produksi (membuktikan chunk code splitting terpisah per halaman):
npm run build
```
