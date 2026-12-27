/**
 * middleware/security.js — Konfigurasi CORS Whitelist & Sanitasi Input XSS
 */

// 1. Daftar origin lokal yang diizinkan mengakses API (Frontend React / Vite)
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || "http://localhost:5173,http://localhost:3000,http://127.0.0.1:5173")
  .split(",")
  .map((o) => o.trim());

const corsOptions = {
  origin(origin, callback) {
    // Izinkan request tanpa origin (mis. Postman / curl lokal) atau origin yang terdaftar
    if (!origin || ALLOWED_ORIGINS.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error("Akses ditolak oleh kebijakan CORS: origin tidak diizinkan."));
  },
  methods: ["GET", "POST", "PUT", "DELETE"],
  allowedHeaders: ["Content-Type", "Authorization"],
};

// 2. Fungsi sanitasi XSS sederhana: hapus tag <script> & escape karakter HTML berbahaya
function cleanString(value) {
  return value
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "\"": "&quot;",
      "'": "&#39;",
    }[ch]));
}

function sanitizeObject(data) {
  if (typeof data === "string") return cleanString(data);
  if (Array.isArray(data)) return data.map(sanitizeObject);
  if (data && typeof data === "object") {
    const clean = {};
    for (const [k, v] of Object.entries(data)) {
      clean[k] = sanitizeObject(v);
    }
    return clean;
  }
  return data;
}

// Middleware global untuk membersihkan req.body dan req.query sebelum masuk controller
const sanitizeInput = (req, res, next) => {
  if (req.body && typeof req.body === "object") req.body = sanitizeObject(req.body);
  if (req.query && typeof req.query === "object") req.query = sanitizeObject(req.query);
  next();
};

module.exports = { corsOptions, sanitizeInput, cleanString };
