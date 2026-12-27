/**
 * routes/productRoutes.js — Pemisahan Endpoint Publik (READ) & Terproteksi JWT (WRITE)
 */

const express = require("express");
const router = express.Router();
const { verifyToken } = require("../middleware/authMiddleware");
const {
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  uploadProductPhoto,
} = require("../controllers/productController");

// Publik: pelanggan dapat melihat katalog (mendukung ?page=1&limit=5 + caching)
router.get("/", getAllProducts);
router.get("/:id", getProductById);

// Terproteksi JWT: hanya admin/barista yang sudah login (tanpa token -> HTTP 401)
router.post("/", verifyToken, createProduct);
router.put("/:id", verifyToken, updateProduct);
router.delete("/:id", verifyToken, deleteProduct);
router.post("/:id/photo", verifyToken, uploadProductPhoto);

module.exports = router;
