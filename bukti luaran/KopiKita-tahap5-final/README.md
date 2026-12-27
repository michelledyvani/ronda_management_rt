# KopiKita Tahap 5 (Final) — Integrasi Full-Stack React + Express.js

Proyek **KopiKita Tahap 5 (Final)** menghubungkan frontend **React 19 + Vite** ke **`KopiKita-backend`** (Express.js dari Minggu 6/7) menggunakan **Axios JWT Interceptor**, **`ProtectedRoute`**, dan state management global **Redux Toolkit** (`authSlice` & `cartSlice`).

## Arsitektur & Berkas Inti
```text
KopiKita-tahap5-final/
├── .env.example              # Konfigurasi VITE_API_BASE_URL=http://localhost:5000/api
├── .gitignore                # Siap git push (abaikan node_modules, dist, .env)
├── index.html
├── package.json
├── vite.config.js            # Port frontend tetap di http://localhost:5173
└── src/
    ├── main.jsx              # Redux <Provider store={store}>
    ├── App.jsx               # React Router (/login, /katalog, /keranjang)
    ├── services/
    │   └── api.js            # Axios instance + JWT Request & 401 Response Interceptor
    ├── components/
    │   └── ProtectedRoute.jsx # Redirect otomatis ke /login bila belum terautentikasi
    ├── store/
    │   ├── store.js          # configureStore + Redux DevTools + sinkronisasi 401
    │   ├── authSlice.js      # State token JWT, user, loginSuccess, logout
    │   └── cartSlice.js      # State keranjang: addItem, decreaseItem, removeItem, clearCart
    └── pages/
        ├── LoginPage.jsx     # POST /api/auth/login -> simpan token JWT
        ├── KatalogPage.jsx   # GET & POST /api/products (JWT otomatis di header)
        └── KeranjangPage.jsx # Aksi Redux cartSlice + hitung diskon 10%
```

## 1. Menjalankan Backend (`KopiKita-backend`) di Port `5000`
Buka **Terminal 1** lalu jalankan backend Express.js (versi Minggu 7 dengan JWT `/api/auth/login` atau versi Minggu 6):

```bash
cd "../KopiKita-backend-lanjutan"
npm install
npm start
# Server aktif di http://localhost:5000
```

## 2. Menjalankan Frontend (`KopiKita-tahap5-final`) di `http://localhost:5173`
Buka **Terminal 2**:

```bash
cd "KopiKita-tahap5-final"
cp .env.example .env
npm install
npm run dev
# Frontend aktif di http://localhost:5173
```

## 3. Panduan Melihat Perubahan State di Redux DevTools
1. Pasang ekstensi **Redux DevTools** di Chrome / Microsoft Edge.
2. Buka aplikasi di `http://localhost:5173`, tekan **`F12` (DevTools)** → pilih tab **Redux**.
3. Lakukan login (`POST /api/auth/login`) dan amati aksi **`auth/loginSuccess`** muncul di panel kiri (*Action History*), serta token JWT & profil muncul di tab **State → Tree**.
4. Klik tombol **`+ Tambah ke Keranjang`** di halaman Katalog, lalu buka halaman Keranjang dan uji tombol `-`, `Hapus`, serta **`Kosongkan Keranjang`**.
5. Amati urutan aksi **`cart/addItem`**, **`cart/decreaseItem`**, **`cart/removeItem`**, dan **`cart/clearCart`** beserta perubahan tiap properti pada tab **Diff** dan fitur *Time-Travel Debugging* (*Jump / Skip*).

## 4. Perintah Git (Siap Push ke GitHub)
```bash
cd "KopiKita-tahap5-final"
git init
git add .
git commit -m "feat: integrasi KopiKita Tahap 5 (Axios JWT, ProtectedRoute, Redux Toolkit)"
git branch -M main
git remote add origin https://github.com/<username>/kopikita-frontend-final.git
git push -u origin main
```
