-- ============================================================================
-- SKRIP SQL POSTGRESQL DASAR — DATABASE KEDAI KOPI KOPIKITA
-- Mencakup: DDL (3 Tabel Berelasi), DML (INSERT), SELECT, UPDATE IN, DELETE IN
-- Jalankan di PostgreSQL: psql -U postgres -d kopikita_db -f dasar_kopikita.sql
-- ============================================================================

-- Bersihkan tabel lama jika skrip dijalankan ulang (urutan dari anak ke induk)
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS products;
DROP TABLE IF EXISTS categories;

-- ============================================================================
-- 1. DDL (DATA DEFINITION LANGUAGE) — CREATE TABLE DENGAN PK & FK
-- ============================================================================

-- Tabel 1: categories (menyimpan kategori menu KopiKita)
CREATE TABLE categories (
  id          SERIAL PRIMARY KEY,
  name        VARCHAR(80) NOT NULL UNIQUE,
  description TEXT
);

-- Tabel 2: products (berelasi Many-to-One ke tabel categories)
CREATE TABLE products (
  id             SERIAL PRIMARY KEY,
  category_id    INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  name           VARCHAR(120) NOT NULL,
  price          INTEGER NOT NULL CHECK (price > 0),
  flavor_profile VARCHAR(100),
  is_available   BOOLEAN NOT NULL DEFAULT TRUE
);

-- Tabel 3: orders (berelasi Many-to-One ke tabel products)
CREATE TABLE orders (
  id             SERIAL PRIMARY KEY,
  product_id     INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  customer_name  VARCHAR(100) NOT NULL,
  quantity       INTEGER NOT NULL CHECK (quantity > 0),
  total_price    INTEGER NOT NULL CHECK (total_price > 0),
  payment_method VARCHAR(30) NOT NULL DEFAULT 'QRIS',
  status         VARCHAR(30) NOT NULL DEFAULT 'MENUNGGU',
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 2. DML (DATA MANIPULATION LANGUAGE) — INSERT DATA AWAL
-- ============================================================================

-- Insert 3 kategori utama
INSERT INTO categories (name, description) VALUES
  ('Kopi Susu', 'Racikan espresso dengan susu segar dan pemanis alami'),
  ('Kopi Hitam', 'Sajian espresso murni dan kopi hitam aromatik'),
  ('Signature', 'Menu khas KopiKita dengan sentuhan rasa unik');

-- Insert 6 produk kopi (terhubung ke categories.id 1..3)
INSERT INTO products (category_id, name, price, flavor_profile, is_available) VALUES
  (1, 'Kopi Susu Gula Aren',      20000, 'Creamy · Manis Seimbang', TRUE),
  (1, 'Caffe Latte Klasik',       22000, 'Lembut · Susu Segar',     TRUE),
  (2, 'Iced Americano Nusantara', 18000, 'Bold · Segar',            TRUE),
  (2, 'Cappuccino Espresso',      22000, 'Seimbang · Foam Tebal',   TRUE),
  (3, 'Caramel Macchiato',        25000, 'Manis · Karamel Lembut',  TRUE),
  (3, 'Es Kopi Pandan Susu',      23000, 'Wangi Pandan · Creamy',   TRUE);

-- Insert 3 data pesanan pelanggan (terhubung ke products.id)
INSERT INTO orders (product_id, customer_name, quantity, total_price, payment_method, status) VALUES
  (1, 'Nadia Putri',  2, 40000, 'QRIS',     'MENUNGGU'),
  (3, 'Raka Pratama', 1, 18000, 'Tunai',    'MENUNGGU'),
  (5, 'Budi Santoso', 3, 75000, 'Transfer', 'DIBATALKAN');

-- ============================================================================
-- 3. CONTOH QUERY SELECT, UPDATE ... WHERE id IN (...), & DELETE ... WHERE id IN (...)
-- ============================================================================

-- 3A. SELECT: Menampilkan katalog produk beserta nama kategorinya (JOIN)
SELECT
  p.id,
  p.name AS nama_produk,
  c.name AS kategori,
  p.price AS harga,
  p.flavor_profile AS profil_rasa,
  p.is_available AS tersedia
FROM products p
JOIN categories c ON c.id = p.category_id
ORDER BY p.id ASC;

-- 3B. SELECT: Menampilkan seluruh pesanan awal beserta nama produknya
SELECT
  o.id,
  o.customer_name AS pemesan,
  p.name AS menu,
  o.quantity AS jumlah,
  o.total_price AS total_bayar,
  o.payment_method AS metode,
  o.status
FROM orders o
JOIN products p ON p.id = o.product_id
ORDER BY o.id ASC;

-- 3C. UPDATE ... WHERE id IN (...): Menandai pesanan id 1 dan 2 menjadi SELESAI
UPDATE orders
SET status = 'SELESAI'
WHERE id IN (1, 2);

-- 3D. DELETE ... WHERE id IN (...): Menghapus pesanan dibatalkan (id 3)
DELETE FROM orders
WHERE id IN (3);

-- 3E. SELECT verifikasi akhir tabel orders setelah UPDATE dan DELETE
SELECT
  o.id,
  o.customer_name AS pemesan,
  p.name AS menu,
  o.quantity AS jumlah,
  o.total_price AS total_bayar,
  o.status
FROM orders o
JOIN products p ON p.id = o.product_id
ORDER BY o.id ASC;
