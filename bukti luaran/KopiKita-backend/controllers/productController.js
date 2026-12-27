/**
 * controllers/productController.js — Logika CRUD Produk KopiKita
 * Menggunakan data array sementara di memori agar mudah diuji di Postman.
 */

// Data awal produk kopi (selaras dengan katalog KopiKita Minggu 4 & SQL)
let products = [
  { id: 1, name: "Kopi Susu Gula Aren",      category: "Kopi Susu",  price: 20000, flavorProfile: "Creamy · Manis Seimbang", available: true },
  { id: 2, name: "Caffe Latte Klasik",       category: "Kopi Susu",  price: 22000, flavorProfile: "Lembut · Susu Segar",     available: true },
  { id: 3, name: "Iced Americano Nusantara", category: "Kopi Hitam", price: 18000, flavorProfile: "Bold · Segar",            available: true },
  { id: 4, name: "Cappuccino Espresso",      category: "Kopi Hitam", price: 22000, flavorProfile: "Seimbang · Foam Tebal",   available: true },
  { id: 5, name: "Caramel Macchiato",        category: "Signature",  price: 25000, flavorProfile: "Manis · Karamel Lembut",  available: true },
  { id: 6, name: "Es Kopi Pandan Susu",      category: "Signature",  price: 23000, flavorProfile: "Wangi Pandan · Creamy",   available: true },
];
let nextId = 7;

// 1. GET /api/products — Menampilkan seluruh produk kopi
const getAllProducts = (req, res) => {
  const { category } = req.query;
  const hasil = category
    ? products.filter((p) => p.category.toLowerCase() === String(category).toLowerCase())
    : products;

  res.status(200).json({
    success: true,
    total: hasil.length,
    data: hasil,
  });
};

// 2. GET /api/products/:id — Menampilkan detail 1 produk berdasarkan ID
const getProductById = (req, res) => {
  const id = Number(req.params.id);
  const product = products.find((p) => p.id === id);

  if (!product) {
    return res.status(404).json({
      success: false,
      message: `Produk dengan ID ${id} tidak ditemukan.`,
    });
  }

  res.status(200).json({ success: true, data: product });
};

// 3. POST /api/products — Menambahkan produk kopi baru
const createProduct = (req, res) => {
  const { name, category, price, flavorProfile = "", available = true } = req.body;

  if (!name || !category || typeof price !== "number" || price <= 0) {
    return res.status(400).json({
      success: false,
      message: "Field 'name', 'category', dan 'price' (angka > 0) wajib diisi.",
    });
  }

  const newProduct = {
    id: nextId++,
    name: String(name).trim(),
    category: String(category).trim(),
    price,
    flavorProfile: String(flavorProfile).trim(),
    available: Boolean(available),
  };

  products.push(newProduct);
  res.status(201).json({
    success: true,
    message: "Produk kopi berhasil ditambahkan.",
    data: newProduct,
  });
};

// 4. PUT /api/products/:id — Memperbarui data produk kopi
const updateProduct = (req, res) => {
  const id = Number(req.params.id);
  const idx = products.findIndex((p) => p.id === id);

  if (idx === -1) {
    return res.status(404).json({
      success: false,
      message: `Produk dengan ID ${id} tidak ditemukan.`,
    });
  }

  const { name, category, price, flavorProfile, available } = req.body;
  if (price !== undefined && (typeof price !== "number" || price <= 0)) {
    return res.status(400).json({
      success: false,
      message: "Field 'price' harus berupa angka lebih dari 0.",
    });
  }

  products[idx] = {
    ...products[idx],
    name: name !== undefined ? String(name).trim() : products[idx].name,
    category: category !== undefined ? String(category).trim() : products[idx].category,
    price: price !== undefined ? price : products[idx].price,
    flavorProfile: flavorProfile !== undefined ? String(flavorProfile).trim() : products[idx].flavorProfile,
    available: available !== undefined ? Boolean(available) : products[idx].available,
  };

  res.status(200).json({
    success: true,
    message: "Produk kopi berhasil diperbarui.",
    data: products[idx],
  });
};

// 5. DELETE /api/products/:id — Menghapus produk kopi berdasarkan ID
const deleteProduct = (req, res) => {
  const id = Number(req.params.id);
  const idx = products.findIndex((p) => p.id === id);

  if (idx === -1) {
    return res.status(404).json({
      success: false,
      message: `Produk dengan ID ${id} tidak ditemukan.`,
    });
  }

  const [deleted] = products.splice(idx, 1);
  res.status(200).json({
    success: true,
    message: `Produk '${deleted.name}' berhasil dihapus.`,
    data: deleted,
  });
};

module.exports = {
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
};
