/**
 * routes/productRoutes.js — Definisi Endpoint CRUD Produk KopiKita
 * Base path: /api/products
 */

const express = require("express");
const router = express.Router();

const {
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
} = require("../controllers/productController");

// READ: Ambil semua produk kopi (mendukung filter opsional ?category=...)
router.get("/", getAllProducts);

// READ: Ambil 1 produk kopi berdasarkan ID
router.get("/:id", getProductById);

// CREATE: Tambah produk kopi baru
router.post("/", createProduct);

// UPDATE: Perbarui data produk kopi berdasarkan ID
router.put("/:id", updateProduct);

// DELETE: Hapus produk kopi berdasarkan ID
router.delete("/:id", deleteProduct);

module.exports = router;
