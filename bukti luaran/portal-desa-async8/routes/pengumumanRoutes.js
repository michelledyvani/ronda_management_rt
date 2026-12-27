/**
 * routes/pengumumanRoutes.js — Contoh Router CRUD Express.js untuk Portal Desa
 * Base path: /api/pengumuman
 */

const express = require("express");
const router = express.Router();

const {
  getAllPengumuman,
  getPengumumanById,
  createPengumuman,
  updatePengumuman,
  deletePengumuman,
} = require("../controllers/pengumumanController");

// Middleware autentikasi & RBAC sederhana (berbasis header demo x-user-role)
// Di produksi, req.user berasal dari middleware verifikasi JWT.
const requireAuth = (req, res, next) => {
  const role = req.headers["x-user-role"];
  const userId = Number(req.headers["x-user-id"] || 1);
  if (!role) {
    return res.status(401).json({
      success: false,
      message: "Akses ditolak: pengguna belum login.",
    });
  }
  req.user = { id: userId, role: String(role).toUpperCase() };
  next();
};

const requireRole = (...allowedRoles) => (req, res, next) => {
  if (!allowedRoles.includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      message: `Akses ditolak: hanya peran ${allowedRoles.join("/")} yang diizinkan.`,
    });
  }
  next();
};

// Publik / Warga: membaca daftar dan detail pengumuman desa
router.get("/", getAllPengumuman);
router.get("/:id", getPengumumanById);

// Admin Desa / Perangkat: membuat, mengubah, dan menghapus pengumuman desa
router.post("/", requireAuth, requireRole("ADMIN_DESA", "PERANGKAT"), createPengumuman);
router.put("/:id", requireAuth, requireRole("ADMIN_DESA", "PERANGKAT"), updatePengumuman);
router.delete("/:id", requireAuth, requireRole("ADMIN_DESA"), deletePengumuman);

module.exports = router;
