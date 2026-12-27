/**
 * routes/orderRoutes.js — Definisi Route Pesanan KopiKita (Async 9)
 * Base path: /api/orders
 */

const express = require("express");
const router = express.Router();

const {
  getAllOrders,
  getOrderById,
  createOrder,
  updateOrderStatus,
  deleteOrder,
  simulateServerError,
} = require("../controllers/orderController");

// Ambil seluruh daftar pesanan KopiKita
router.get("/", getAllOrders);

// Route simulasi terkendali untuk membuktikan Global Error Handler HTTP 500
router.get("/test-error", simulateServerError);

// Ambil detail 1 pesanan (validasi ID angka -> 400, ID tidak ada -> 404)
router.get("/:id", getOrderById);

// Tambah pesanan baru (dilengkapi validasi input dasar -> 400 jika tidak valid)
router.post("/", createOrder);

// Perbarui status pesanan (MENUNGGU | DIPROSES | SELESAI | DIBATALKAN)
router.put("/:id", updateOrderStatus);

// Hapus pesanan berdasarkan ID
router.delete("/:id", deleteOrder);

module.exports = router;
