/**
 * server.js — Entry Point KopiKita-backend Lanjutan (Keamanan & Fitur Produksi)
 * Mencakup: Helmet, CORS Whitelist, Sanitasi XSS, JWT Auth, Pagination, Cache, OpenAPI
 */

const express = require("express");
const helmet = require("helmet");
const cors = require("cors");

const { corsOptions, sanitizeInput } = require("./middleware/security");
const authRoutes = require("./routes/authRoutes");
const productRoutes = require("./routes/productRoutes");

const app = express();
const PORT = process.env.PORT || 5000;

// 1. Keamanan Header HTTP (X-Content-Type-Options, X-Frame-Options, CSP, dll.)
app.use(helmet());

// 2. CORS Whitelist (hanya mengizinkan origin lokal Frontend React/Vite)
app.use(cors(corsOptions));

// 3. Parsing JSON (batasi ukuran body 2 MB) & Sanitasi Input XSS sederhana
app.use(express.json({ limit: "2mb" }));
app.use(sanitizeInput);

// 4. Route utama & informasi dokumentasi OpenAPI
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "KopiKita-backend v2.0 (Aman & Siap Integrasi React)",
    docs: "Lihat spesifikasi Swagger/OpenAPI 3.0 pada docs/openapi.yaml",
    endpoints: [
      "POST /api/auth/login",
      "GET  /api/products?page=1&limit=5",
      "POST /api/products (Bearer JWT)",
      "POST /api/products/:id/photo (Bearer JWT)",
    ],
  });
});

// 5. Daftarkan modul autentikasi & produk
app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);

// 6. Penanganan error global (termasuk penolakan CORS)
app.use((err, req, res, _next) => {
  const status = err.message.includes("CORS") ? 403 : 500;
  res.status(status).json({ success: false, message: err.message });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`KopiKita-backend v2.0 aktif di http://localhost:${PORT}`);
  });
}

module.exports = app;
