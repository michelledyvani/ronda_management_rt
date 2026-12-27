/**
 * controllers/orderController.js — Controller CRUD, Validasi Input & Error 400/404/500
 */

// Katalog harga menu resmi KopiKita (digunakan untuk validasi & hitung subtotal)
const MENU_CATALOG = {
  "Kopi Susu Gula Aren": 20000,
  "Caffe Latte Klasik": 22000,
  "Iced Americano Nusantara": 18000,
  "Caramel Macchiato": 25000,
};

const VALID_PAYMENTS = ["QRIS", "Tunai", "Transfer"];
const VALID_STATUSES = ["MENUNGGU", "DIPROSES", "SELESAI", "DIBATALKAN"];

// Penyimpanan array sementara di memori agar mudah diuji lewat Postman
let orders = [
  {
    id: 1,
    customerName: "Nadia Putri",
    menuName: "Kopi Susu Gula Aren",
    quantity: 2,
    unitPrice: 20000,
    totalPrice: 40000,
    paymentMethod: "QRIS",
    status: "SELESAI",
  },
  {
    id: 2,
    customerName: "Raka Pratama",
    menuName: "Iced Americano Nusantara",
    quantity: 1,
    unitPrice: 18000,
    totalPrice: 18000,
    paymentMethod: "Tunai",
    status: "MENUNGGU",
  },
];
let nextId = 3;

// Helper validasi input pesanan baru -> mengembalikan array pesan error
function validateOrderInput({ customerName, menuName, quantity, paymentMethod }) {
  const errors = [];
  if (!customerName || String(customerName).trim().length < 3) {
    errors.push("Nama pemesan wajib diisi minimal 3 karakter.");
  }
  if (!menuName || !MENU_CATALOG[menuName]) {
    errors.push(`Menu tidak tersedia. Pilihan: ${Object.keys(MENU_CATALOG).join(", ")}.`);
  }
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
    errors.push("Jumlah pesanan (quantity) harus bilangan bulat antara 1 sampai 20.");
  }
  if (!paymentMethod || !VALID_PAYMENTS.includes(paymentMethod)) {
    errors.push(`Metode bayar wajib salah satu dari: ${VALID_PAYMENTS.join(", ")}.`);
  }
  return errors;
}

// 1. GET /api/orders — Menampilkan seluruh pesanan
const getAllOrders = (req, res) => {
  res.status(200).json({ success: true, total: orders.length, data: orders });
};

// 2. GET /api/orders/:id — Detail pesanan (cek format ID 400 & eksistensi 404)
const getOrderById = (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({
      success: false,
      statusCode: 400,
      message: "Parameter ID harus berupa bilangan bulat positif.",
    });
  }

  const order = orders.find((o) => o.id === id);
  if (!order) {
    return res.status(404).json({
      success: false,
      statusCode: 404,
      message: `Pesanan dengan ID ${id} tidak ditemukan.`,
    });
  }

  res.status(200).json({ success: true, data: order });
};

// 3. POST /api/orders — Tambah pesanan baru dengan validasi lengkap (201 / 400)
const createOrder = (req, res) => {
  const errors = validateOrderInput(req.body || {});
  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      statusCode: 400,
      message: "Validasi input gagal. Periksa kembali data pesanan Anda.",
      errors,
    });
  }

  const { customerName, menuName, quantity, paymentMethod } = req.body;
  const unitPrice = MENU_CATALOG[menuName];
  const newOrder = {
    id: nextId++,
    customerName: String(customerName).trim(),
    menuName,
    quantity,
    unitPrice,
    totalPrice: unitPrice * quantity,
    paymentMethod,
    status: "MENUNGGU",
  };

  orders.push(newOrder);
  res.status(201).json({
    success: true,
    message: "Pesanan KopiKita berhasil dibuat.",
    data: newOrder,
  });
};

// 4. PUT /api/orders/:id — Perbarui status pesanan (200 / 400 / 404)
const updateOrderStatus = (req, res) => {
  const id = Number(req.params.id);
  const idx = orders.findIndex((o) => o.id === id);
  if (idx === -1) {
    return res.status(404).json({ success: false, statusCode: 404, message: `Pesanan ID ${id} tidak ditemukan.` });
  }

  const { status } = req.body || {};
  if (!status || !VALID_STATUSES.includes(status)) {
    return res.status(400).json({
      success: false,
      statusCode: 400,
      message: `Status tidak valid. Pilih: ${VALID_STATUSES.join(", ")}.`,
    });
  }

  orders[idx] = { ...orders[idx], status };
  res.status(200).json({ success: true, message: "Status pesanan diperbarui.", data: orders[idx] });
};

// 5. DELETE /api/orders/:id — Hapus pesanan berdasarkan ID (200 / 404)
const deleteOrder = (req, res) => {
  const id = Number(req.params.id);
  const idx = orders.findIndex((o) => o.id === id);
  if (idx === -1) {
    return res.status(404).json({ success: false, statusCode: 404, message: `Pesanan ID ${id} tidak ditemukan.` });
  }

  const [deleted] = orders.splice(idx, 1);
  res.status(200).json({ success: true, message: `Pesanan #${deleted.id} berhasil dihapus.`, data: deleted });
};

// 6. GET /api/orders/test-error — Meneruskan error ke middleware 500 di server.js
const simulateServerError = (req, res, next) => {
  const err = new Error("Simulasi koneksi database terputus saat membaca pesanan");
  err.statusCode = 500;
  err.publicMessage = "Simulasi error server (HTTP 500) tertangkap rapi oleh Global Error Handler.";
  next(err);
};

module.exports = {
  getAllOrders,
  getOrderById,
  createOrder,
  updateOrderStatus,
  deleteOrder,
  simulateServerError,
};
