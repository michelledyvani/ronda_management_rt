# KopiKita-backend (Express.js REST API — Tahap 2)

Backend REST API sederhana menggunakan **Node.js & Express.js** untuk katalog produk kedai kopi **KopiKita**.

## Struktur Folder
```
KopiKita-backend/
├── .gitignore
├── package.json
├── README.md
├── server.js
├── routes/
│   └── productRoutes.js
└── controllers/
    └── productController.js
```

## Menjalankan Server Lokal
```bash
npm install
npm start
# Server aktif di http://localhost:5000
```

## Daftar Endpoint CRUD
| Method | Endpoint | Fungsi |
|---|---|---|
| `GET` | `/api/products` | Ambil seluruh daftar produk kopi |
| `GET` | `/api/products/:id` | Ambil detail 1 produk berdasarkan ID |
| `POST` | `/api/products` | Tambah produk kopi baru |
| `PUT` | `/api/products/:id` | Perbarui data produk kopi berdasarkan ID |
| `DELETE` | `/api/products/:id` | Hapus produk kopi berdasarkan ID |

## Contoh Payload JSON (Postman)
**POST `/api/products` (Tambah Produk)**
```json
{
  "name": "Matcha Espresso Fusion",
  "category": "Signature",
  "price": 26000,
  "flavorProfile": "Earthy Matcha · Espresso Halus",
  "available": true
}
```

**PUT `/api/products/7` (Ubah Produk)**
```json
{
  "price": 27000,
  "flavorProfile": "Matcha Premium · Espresso Segar",
  "available": true
}
```

## Panduan Git Push ke GitHub
```bash
cd KopiKita-backend
git init
git add .
git commit -m "feat: inisialisasi backend Express.js CRUD produk KopiKita"
git branch -M main
git remote add origin https://github.com/<username>/KopiKita-backend.git
git push -u origin main
```
