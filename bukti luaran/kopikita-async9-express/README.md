# KopiKita Async 9 — Express.js Routes, Controllers, Validasi & Error 400/404/500

## Menjalankan Server
```bash
npm install
npm start
# Aktif di http://localhost:5009
```

## Contoh Payload Uji di Postman
- **POST `/api/orders` (Berhasil — `201 Created`):**
  ```json
  {
    "customerName": "Dina Kartika",
    "menuName": "Caramel Macchiato",
    "quantity": 2,
    "paymentMethod": "QRIS"
  }
  ```
- **POST `/api/orders` (Gagal Validasi — `400 Bad Request`):**
  ```json
  {
    "customerName": "Al",
    "menuName": "Kopi Tidak Ada",
    "quantity": 0,
    "paymentMethod": "Kripto"
  }
  ```
- **GET `/api/orders/99` (`404 Not Found`)**
- **GET `/api/orders/test-error` (`500 Internal Server Error`)**
