/**
 * routes/authRoutes.js — Endpoint Login & Generate Token JWT
 */

const express = require("express");
const jwt = require("jsonwebtoken");
const { JWT_SECRET } = require("../middleware/authMiddleware");

const router = express.Router();

// Akun demo untuk latihan Postman (di produksi wajib simpan hash password di database)
const DEMO_ADMIN = {
  id: 1,
  name: "Barista Admin KopiKita",
  email: "admin@kopikita.id",
  password: "kopikita2026",
  role: "ADMIN",
};

// POST /api/auth/login — Memverifikasi akun dan menerbitkan token JWT (berlaku 1 jam)
router.post("/login", (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({
      success: false,
      message: "Email dan kata sandi wajib diisi.",
    });
  }

  if (email !== DEMO_ADMIN.email || password !== DEMO_ADMIN.password) {
    return res.status(401).json({
      success: false,
      message: "Email atau kata sandi salah.",
    });
  }

  // Generate token JWT berisi identitas minimal (tanpa password)
  const token = jwt.sign(
    { id: DEMO_ADMIN.id, email: DEMO_ADMIN.email, role: DEMO_ADMIN.role },
    JWT_SECRET,
    { expiresIn: "1h" }
  );

  res.status(200).json({
    success: true,
    message: "Login berhasil. Gunakan token ini pada header Authorization: Bearer <token>.",
    token,
    expiresIn: "1h",
    user: { id: DEMO_ADMIN.id, name: DEMO_ADMIN.name, role: DEMO_ADMIN.role },
  });
});

module.exports = router;
