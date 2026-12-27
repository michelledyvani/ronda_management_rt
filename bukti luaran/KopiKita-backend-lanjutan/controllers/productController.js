/**
 * controllers/productController.js — CRUD + Pagination + In-Memory Cache + Konsep Upload Aman
 */

// 8 produk kopi contoh agar pagination (?page=1&limit=5 -> halaman 1 & 2) terlihat nyata
let products = [
  { id: 1, name: "Kopi Susu Gula Aren",      category: "Kopi Susu",  price: 20000, photoUrl: "/uploads/gula-aren.jpg", available: true },
  { id: 2, name: "Caffe Latte Klasik",       category: "Kopi Susu",  price: 22000, photoUrl: "/uploads/latte.jpg",     available: true },
  { id: 3, name: "Iced Americano Nusantara", category: "Kopi Hitam", price: 18000, photoUrl: "/uploads/americano.jpg", available: true },
  { id: 4, name: "Cappuccino Espresso",      category: "Kopi Hitam", price: 22000, photoUrl: "/uploads/cappuccino.jpg",available: true },
  { id: 5, name: "Caramel Macchiato",        category: "Signature",  price: 25000, photoUrl: "/uploads/macchiato.jpg", available: true },
  { id: 6, name: "Es Kopi Pandan Susu",      category: "Signature",  price: 23000, photoUrl: "/uploads/pandan.jpg",    available: true },
  { id: 7, name: "Cold Brew Citrus",         category: "Kopi Hitam", price: 24000, photoUrl: "/uploads/coldbrew.jpg",  available: true },
  { id: 8, name: "Hazelnut Cream Latte",     category: "Kopi Susu",  price: 25000, photoUrl: "/uploads/hazelnut.jpg",  available: true },
];
let nextId = 9;

// Cache sederhana di memori (Map) dengan masa berlaku (TTL) 30 detik
const productCache = new Map();
const CACHE_TTL_MS = 30 * 1000;

// Helper hapus cache setiap kali data berubah (POST / PUT / DELETE) agar tidak basi
function invalidateCache() {
  productCache.clear();
}

// 1. GET /api/products?page=1&limit=5 — Pagination + In-Memory Caching
const getAllProducts = (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 5));
  const category = req.query.category ? String(req.query.category).toLowerCase() : "";
  const cacheKey = `p:${page}|l:${limit}|c:${category || "all"}`;

  // Cek apakah hasil query ini masih ada di cache dan belum kedaluwarsa
  const cached = productCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    res.setHeader("X-Cache", "HIT");
    return res.status(200).json(cached.payload);
  }

  const filtered = category
    ? products.filter((p) => p.category.toLowerCase() === category)
    : products;

  const totalItems = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / limit));
  const startIndex = (page - 1) * limit;
  const pagedData = filtered.slice(startIndex, startIndex + limit);

  const payload = {
    success: true,
    pagination: {
      page,
      limit,
      totalItems,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
    data: pagedData,
  };

  productCache.set(cacheKey, { payload, expiresAt: Date.now() + CACHE_TTL_MS });
  res.setHeader("X-Cache", "MISS");
  res.status(200).json(payload);
};

// 2. GET /api/products/:id — Detail 1 produk
const getProductById = (req, res) => {
  const product = products.find((p) => p.id === Number(req.params.id));
  if (!product) {
    return res.status(404).json({ success: false, message: "Produk tidak ditemukan." });
  }
  res.status(200).json({ success: true, data: product });
};

// 3. POST /api/products (Dilindungi JWT) — Tambah produk baru + invalidasi cache
const createProduct = (req, res) => {
  const { name, category, price, available = true } = req.body;
  if (!name || !category || typeof price !== "number" || price <= 0) {
    return res.status(400).json({
      success: false,
      message: "Field 'name', 'category', dan 'price' (angka > 0) wajib diisi.",
    });
  }

  const created = {
    id: nextId++,
    name: String(name).trim(),
    category: String(category).trim(),
    price,
    photoUrl: "/uploads/default-coffee.jpg",
    available: Boolean(available),
    createdBy: req.user.email,
  };

  products.push(created);
  invalidateCache();
  res.status(201).json({ success: true, message: "Produk berhasil ditambahkan.", data: created });
};

// 4. PUT /api/products/:id (Dilindungi JWT) — Ubah produk
const updateProduct = (req, res) => {
  const idx = products.findIndex((p) => p.id === Number(req.params.id));
  if (idx === -1) {
    return res.status(404).json({ success: false, message: "Produk tidak ditemukan." });
  }

  const { name, category, price, available } = req.body;
  products[idx] = {
    ...products[idx],
    name: name !== undefined ? String(name).trim() : products[idx].name,
    category: category !== undefined ? String(category).trim() : products[idx].category,
    price: typeof price === "number" && price > 0 ? price : products[idx].price,
    available: available !== undefined ? Boolean(available) : products[idx].available,
  };

  invalidateCache();
  res.status(200).json({ success: true, message: "Produk diperbarui.", data: products[idx] });
};

// 5. DELETE /api/products/:id (Dilindungi JWT) — Hapus produk
const deleteProduct = (req, res) => {
  const idx = products.findIndex((p) => p.id === Number(req.params.id));
  if (idx === -1) {
    return res.status(404).json({ success: false, message: "Produk tidak ditemukan." });
  }
  const [deleted] = products.splice(idx, 1);
  invalidateCache();
  res.status(200).json({ success: true, message: `Produk '${deleted.name}' dihapus.`, data: deleted });
};

// 6. POST /api/products/:id/photo (Dilindungi JWT) — Konsep Validasi Unggah File Aman
// Catatan produksi: gunakan middleware `multer` dengan limits: { fileSize: 2 * 1024 * 1024 }
const ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp"];
const MAX_SIZE_BYTES = 2 * 1024 * 1024; // Maksimal 2 MB

const uploadProductPhoto = (req, res) => {
  const product = products.find((p) => p.id === Number(req.params.id));
  if (!product) {
    return res.status(404).json({ success: false, message: "Produk tidak ditemukan." });
  }

  // Simulasi metadata file (di produksi berasal dari req.file milik multer)
  const { fileName, mimeType, fileSize } = req.body;
  if (!fileName || !ALLOWED_MIME.includes(mimeType)) {
    return res.status(400).json({
      success: false,
      message: "Tipe file ditolak. Hanya gambar JPG, PNG, atau WebP yang diizinkan.",
    });
  }
  if (typeof fileSize !== "number" || fileSize <= 0 || fileSize > MAX_SIZE_BYTES) {
    return res.status(400).json({
      success: false,
      message: "Ukuran file melebihi batas maksimal 2 MB.",
    });
  }

  // Ubah nama file agar aman dari path traversal (../) dan karakter berbahaya
  const ext = mimeType === "image/png" ? "png" : mimeType === "image/webp" ? "webp" : "jpg";
  const safeFileName = `product-${product.id}-${Date.now()}.${ext}`;
  product.photoUrl = `/uploads/${safeFileName}`;
  invalidateCache();

  res.status(200).json({
    success: true,
    message: "Foto produk lolos validasi keamanan (MIME, ukuran <= 2 MB, rename aman).",
    photoUrl: product.photoUrl,
  });
};

module.exports = {
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  uploadProductPhoto,
};
