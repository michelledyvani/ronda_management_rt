/**
 * src/data/products.js — Data Katalog KopiKita (Migrasi dari HTML Statis Minggu 4)
 * Menambahkan properti `stock` dan `isFavorite` untuk demo Conditional Rendering.
 */

export const products = [
  {
    id: 1,
    name: "Kopi Susu Gula Aren",
    category: "Kopi Susu",
    price: 20000,
    description: "Espresso arabika dengan susu segar dan gula aren organik yang lembut.",
    flavor: "Creamy · Manis Seimbang",
    stock: 15,
    isFavorite: true,
  },
  {
    id: 2,
    name: "Caffe Latte Klasik",
    category: "Kopi Susu",
    price: 22000,
    description: "Perpaduan espresso lembut dengan microfoam susu hangat bertekstur halus.",
    flavor: "Lembut · Susu Segar",
    stock: 10,
    isFavorite: false,
  },
  {
    id: 3,
    name: "Iced Americano Nusantara",
    category: "Kopi Hitam",
    price: 18000,
    description: "Double shot espresso biji lokal pilihan dengan rasa bersih dan menyegarkan.",
    flavor: "Bold · Segar",
    stock: 12,
    isFavorite: true,
  },
  {
    id: 4,
    name: "Cappuccino Espresso",
    category: "Kopi Hitam",
    price: 22000,
    description: "Keseimbangan espresso, susu panas, dan busa tebal dengan aroma cokelat.",
    flavor: "Seimbang · Foam Tebal",
    stock: 0, // Contoh stok 0 -> menampilkan badge "Habis" & tombol nonaktif
    isFavorite: false,
  },
  {
    id: 5,
    name: "Caramel Macchiato",
    category: "Signature",
    price: 25000,
    description: "Susu creamy berlapis espresso dan saus karamel buatan dapur KopiKita.",
    flavor: "Manis · Karamel Lembut",
    stock: 8,
    isFavorite: true,
  },
  {
    id: 6,
    name: "Es Kopi Pandan Susu",
    category: "Signature",
    price: 23000,
    description: "Racikan kopi susu dingin dengan ekstrak daun pandan wangi alami.",
    flavor: "Wangi Pandan · Creamy",
    stock: 0, // Contoh stok 0 -> conditional rendering "Habis"
    isFavorite: false,
  },
];
