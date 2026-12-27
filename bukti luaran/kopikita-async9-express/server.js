/**
 * server.js — Entry Point Latihan Individu Async 9 Express.js (KopiKita)
 * Mencakup: Routing Pesanan, Penanganan 404 Route, & Global Error Handler (400/500)
 */

const express = require("express");
const cors = require("cors");
const orderRoutes = require("./routes/orderRoutes");

const app = express();
const PORT = process.env.PORT || 5009;

// 1. Middleware dasar: izinkan CORS & parsing body JSON
app.use(cors());
app.use(express.json());

// 2. Endpoint beranda API
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "REST API Pesanan KopiKita — Latihan Individu Async 9 Express.js",
    endpoints: [
      "GET    /api/orders",
      "GET    /api/orders/:id",
      "POST   /api/orders",
      "PUT    /api/orders/:id",
      "DELETE /api/orders/:id",
      "GET    /api/orders/test-error  (simulasi HTTP 500)",
    ],
  });
});

// 3. Pasang router pesanan KopiKita
app.use("/api/orders", orderRoutes);

// 4. Penanganan 404 — jika URL endpoint tidak terdaftar
app.use((req, res) => {
  res.status(404).json({
    success: false,
    statusCode: 404,
    message: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan.`,
  });
});

// 5. Global Error Handler — menangkap JSON rusak (400) & error tak terduga (500)
app.use((err, req, res, _next) => {
  // Jika body JSON yang dikirim Postman formatnya rusak -> 400 Bad Request
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({
      success: false,
      statusCode: 400,
      message: "Format JSON pada request body tidak valid.",
    });
  }

  // Selain itu -> 500 Internal Server Error (jangan bocorkan stack trace sensitif)
  console.error("[ERROR 500]", err.message);
  res.status(err.statusCode || 500).json({
    success: false,
    statusCode: err.statusCode || 500,
    message: "Terjadi kesalahan internal pada server KopiKita. Silakan coba lagi.",
    detail: err.publicMessage || undefined,
  });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server Async 9 KopiKita aktif di http://localhost:${PORT}`);
  });
}

module.exports = app;
