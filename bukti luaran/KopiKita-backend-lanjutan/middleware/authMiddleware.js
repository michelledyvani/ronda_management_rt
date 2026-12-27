/**
 * middleware/authMiddleware.js — Verifikasi JWT (JSON Web Token)
 * Jika header Authorization tidak ada / token salah -> kembalikan HTTP 401.
 */

const jwt = require("jsonwebtoken");

// Kunci rahasia diambil dari environment variable (fallback khusus demo lokal)
const JWT_SECRET = process.env.JWT_SECRET || "kopikita_demo_secret_jangan_pakai_di_produksi";

const verifyToken = (req, res, next) => {
  const authHeader = req.headers.authorization || "";

  // Format wajib: "Bearer <token_jwt>"
  if (!authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      success: false,
      message: "Akses ditolak: token autentikasi (Bearer Token) wajib disertakan.",
    });
  }

  const token = authHeader.slice(7).trim();
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded; // Simpan identitas pengguna ke objek request
    next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: "Token tidak valid atau sudah kedaluwarsa. Silakan login ulang.",
    });
  }
};

module.exports = { verifyToken, JWT_SECRET };
