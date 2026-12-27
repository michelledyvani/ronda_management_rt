/**
 * controllers/pengumumanController.js — Contoh Controller CRUD Portal Desa
 * Mengelola resource /api/pengumuman dengan validasi input dan respon JSON standar.
 */

let pengumumanList = [
  {
    id: 1,
    authorId: 1,
    judul: "Jadwal Kerja Bakti Saluran Air Dusun Krajan",
    kategori: "Kegiatan",
    isi: "Diharapkan seluruh warga membawa alat kebersihan pada Minggu pukul 07.00 WIB.",
    tanggalTerbit: "2026-10-18",
    statusTayang: "TERBIT",
  },
  {
    id: 2,
    authorId: 1,
    judul: "Penyaluran Bantuan Pangan Beras Tahap III",
    kategori: "Bansos",
    isi: "Pengambilan dilakukan di Balai Desa mulai pukul 08.30 WIB dengan membawa KTP asli.",
    tanggalTerbit: "2026-10-20",
    statusTayang: "TERBIT",
  },
];
let nextId = 3;

// 1. GET /api/pengumuman — Ambil semua pengumuman (mendukung filter ?kategori= & ?status=)
const getAllPengumuman = (req, res) => {
  const { kategori, status } = req.query;
  let data = pengumumanList;

  if (kategori) {
    data = data.filter((item) => item.kategori.toLowerCase() === String(kategori).toLowerCase());
  }
  if (status) {
    data = data.filter((item) => item.statusTayang.toUpperCase() === String(status).toUpperCase());
  }

  res.status(200).json({ success: true, total: data.length, data });
};

// 2. GET /api/pengumuman/:id — Ambil detail 1 pengumuman berdasarkan ID
const getPengumumanById = (req, res) => {
  const item = pengumumanList.find((p) => p.id === Number(req.params.id));
  if (!item) {
    return res.status(404).json({ success: false, message: "Pengumuman tidak ditemukan." });
  }
  res.status(200).json({ success: true, data: item });
};

// 3. POST /api/pengumuman — Buat pengumuman baru (ADMIN_DESA / PERANGKAT)
const createPengumuman = (req, res) => {
  const { judul, kategori, isi, tanggalTerbit, statusTayang = "TERBIT" } = req.body;

  if (!judul || !kategori || !isi) {
    return res.status(400).json({
      success: false,
      message: "Field 'judul', 'kategori', dan 'isi' pengumuman wajib diisi.",
    });
  }

  const created = {
    id: nextId++,
    authorId: req.user.id,
    judul: String(judul).trim(),
    kategori: String(kategori).trim(),
    isi: String(isi).trim(),
    tanggalTerbit: tanggalTerbit || new Date().toISOString().slice(0, 10),
    statusTayang: String(statusTayang).toUpperCase(),
  };

  pengumumanList.push(created);
  res.status(201).json({
    success: true,
    message: "Pengumuman desa berhasil diterbitkan.",
    data: created,
  });
};

// 4. PUT /api/pengumuman/:id — Perbarui pengumuman (ADMIN_DESA / PERANGKAT)
const updatePengumuman = (req, res) => {
  const idx = pengumumanList.findIndex((p) => p.id === Number(req.params.id));
  if (idx === -1) {
    return res.status(404).json({ success: false, message: "Pengumuman tidak ditemukan." });
  }

  const { judul, kategori, isi, statusTayang } = req.body;
  pengumumanList[idx] = {
    ...pengumumanList[idx],
    judul: judul !== undefined ? String(judul).trim() : pengumumanList[idx].judul,
    kategori: kategori !== undefined ? String(kategori).trim() : pengumumanList[idx].kategori,
    isi: isi !== undefined ? String(isi).trim() : pengumumanList[idx].isi,
    statusTayang: statusTayang !== undefined ? String(statusTayang).toUpperCase() : pengumumanList[idx].statusTayang,
  };

  res.status(200).json({
    success: true,
    message: "Pengumuman desa berhasil diperbarui.",
    data: pengumumanList[idx],
  });
};

// 5. DELETE /api/pengumuman/:id — Hapus pengumuman (Khusus ADMIN_DESA)
const deletePengumuman = (req, res) => {
  const idx = pengumumanList.findIndex((p) => p.id === Number(req.params.id));
  if (idx === -1) {
    return res.status(404).json({ success: false, message: "Pengumuman tidak ditemukan." });
  }

  const [removed] = pengumumanList.splice(idx, 1);
  res.status(200).json({
    success: true,
    message: `Pengumuman '${removed.judul}' berhasil dihapus.`,
    data: removed,
  });
};

module.exports = {
  getAllPengumuman,
  getPengumumanById,
  createPengumuman,
  updatePengumuman,
  deletePengumuman,
};
