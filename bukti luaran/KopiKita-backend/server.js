/**
 * server.js — Entry Point Backend Express.js KopiKita (Tahap 2)
 * Jalankan: npm start  (atau node server.js)
 */

const express = require("express");
const cors = require("cors");
const productRoutes = require("./routes/productRoutes");

const app = express();
const PORT = process.env.PORT || 5000;

// 1. Middleware global
app.use(cors());         // Mengizinkan akses dari Frontend React (Minggu 11)
app.use(express.json()); // Membaca request body berformat JSON

// 2. Endpoint utama (Health Check & info API)
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Selamat datang di REST API KopiKita (Express.js Tahap 2)",
    endpoints: {
      listProduk: "GET /api/products",
      detailProduk: "GET /api/products/:id",
      tambahProduk: "POST /api/products",
      ubahProduk: "PUT /api/products/:id",
      hapusProduk: "DELETE /api/products/:id",
    },
  });
});

// 3. Routing CRUD produk kopi
app.use("/api/products", productRoutes);

// 4. Penanganan route tidak ditemukan (404)
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan.`,
  });
});

// 5. Jalankan server
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server KopiKita-backend berjalan di http://localhost:${PORT}`);
  });
}

module.exports = app;
