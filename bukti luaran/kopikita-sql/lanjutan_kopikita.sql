-- ============================================================================
-- SKRIP SQL POSTGRESQL LANJUTAN — DATABASE KEDAI KOPI KOPIKITA
-- Melanjutkan dasar_kopikita.sql dengan Relasi 1:N, M:N (order_items),
-- serta 4 Query Penting: INNER JOIN, LEFT JOIN, Agregasi, & GROUP BY + HAVING
-- Jalankan: psql -U postgres -d kopikita_db -f lanjutan_kopikita.sql
-- ============================================================================

-- Bersihkan tabel lama agar skrip dapat dijalankan ulang (urutan anak ke induk)
DROP TABLE IF EXISTS order_items;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS products;
DROP TABLE IF EXISTS categories;

-- ============================================================================
-- 1. SKEMA RELASI ONE-TO-MANY (1:N) & MANY-TO-MANY (M:N)
-- ============================================================================

-- Tabel Induk 1: categories
-- Relasi ONE-TO-MANY (1:N): 1 kategori memiliki banyak produk di tabel products
CREATE TABLE categories (
  id          SERIAL PRIMARY KEY,
  name        VARCHAR(80) NOT NULL UNIQUE,
  description TEXT
);

-- Tabel Anak (1:N): products terhubung ke categories melalui FK category_id
CREATE TABLE products (
  id             SERIAL PRIMARY KEY,
  category_id    INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  name           VARCHAR(120) NOT NULL,
  price          INTEGER NOT NULL CHECK (price > 0),
  flavor_profile VARCHAR(100),
  is_available   BOOLEAN NOT NULL DEFAULT TRUE
);

-- Tabel Induk 2: orders (header pesanan, 1 pesanan bisa berisi banyak produk)
CREATE TABLE orders (
  id             SERIAL PRIMARY KEY,
  order_code     VARCHAR(20) NOT NULL UNIQUE,
  customer_name  VARCHAR(100) NOT NULL,
  payment_method VARCHAR(30) NOT NULL DEFAULT 'QRIS',
  status         VARCHAR(30) NOT NULL DEFAULT 'SELESAI',
  ordered_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Tabel Perantara (Junction Table) untuk relasi MANY-TO-MANY (M:N):
-- 1 pesanan dapat memuat banyak produk, dan 1 produk dapat muncul di banyak pesanan
CREATE TABLE order_items (
  id         SERIAL PRIMARY KEY,
  order_id   INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  quantity   INTEGER NOT NULL CHECK (quantity > 0),
  unit_price INTEGER NOT NULL CHECK (unit_price > 0),
  UNIQUE (order_id, product_id)
);

-- ============================================================================
-- 2. DATA CONTOH (SEED) — KATEGORI, PRODUK, PESANAN, & ITEM PESANAN
-- ============================================================================

INSERT INTO categories (name, description) VALUES
  ('Kopi Susu',  'Racikan espresso dengan susu segar dan pemanis alami'),
  ('Kopi Hitam', 'Sajian espresso murni dan kopi hitam aromatik'),
  ('Signature',  'Menu khas KopiKita dengan sentuhan rasa unik');

INSERT INTO products (category_id, name, price, flavor_profile, is_available) VALUES
  (1, 'Kopi Susu Gula Aren',      20000, 'Creamy · Manis Seimbang', TRUE),
  (1, 'Caffe Latte Klasik',       22000, 'Lembut · Susu Segar',     TRUE),
  (2, 'Iced Americano Nusantara', 18000, 'Bold · Segar',            TRUE),
  (2, 'Cappuccino Espresso',      22000, 'Seimbang · Foam Tebal',   TRUE),
  (3, 'Caramel Macchiato',        25000, 'Manis · Karamel Lembut',  TRUE),
  (3, 'Es Kopi Pandan Susu',      23000, 'Wangi Pandan · Creamy',   TRUE); -- belum pernah dipesan

INSERT INTO orders (order_code, customer_name, payment_method, status) VALUES
  ('KK-2026-001', 'Nadia Putri',  'QRIS',     'SELESAI'),
  ('KK-2026-002', 'Raka Pratama', 'Tunai',    'SELESAI'),
  ('KK-2026-003', 'Dina Kartika', 'QRIS',     'SELESAI'),
  ('KK-2026-004', 'Budi Santoso', 'Transfer', 'SELESAI');

-- Setiap order memiliki lebih dari 1 produk (bukti nyata relasi Many-to-Many)
INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES
  (1, 1, 2, 20000),  -- Nadia: 2x Kopi Susu Gula Aren
  (1, 5, 1, 25000),  -- Nadia: 1x Caramel Macchiato
  (2, 3, 2, 18000),  -- Raka : 2x Iced Americano Nusantara
  (2, 4, 1, 22000),  -- Raka : 1x Cappuccino Espresso
  (3, 1, 3, 20000),  -- Dina : 3x Kopi Susu Gula Aren
  (3, 2, 2, 22000),  -- Dina : 2x Caffe Latte Klasik
  (4, 3, 1, 18000),  -- Budi : 1x Iced Americano Nusantara
  (4, 5, 2, 25000);  -- Budi : 2x Caramel Macchiato

-- ============================================================================
-- 3. EMPAT QUERY PENTING (JOIN, AGREGASI, GROUP BY & HAVING)
-- ============================================================================

-- QUERY 1: INNER JOIN — Daftar pesanan lengkap dengan nama produk & kategori
-- Hanya menampilkan baris yang memiliki pasangan valid di keempat tabel.
SELECT
  o.order_code                  AS kode_pesanan,
  o.customer_name               AS pemesan,
  p.name                        AS nama_produk,
  c.name                        AS kategori,
  oi.quantity                   AS qty,
  oi.unit_price                 AS harga_satuan,
  (oi.quantity * oi.unit_price) AS subtotal,
  o.payment_method              AS metode
FROM order_items oi
INNER JOIN orders o     ON o.id = oi.order_id
INNER JOIN products p   ON p.id = oi.product_id
INNER JOIN categories c ON c.id = p.category_id
ORDER BY o.id ASC, oi.id ASC;

-- QUERY 2: LEFT JOIN — Semua produk termasuk yang belum pernah dipesan
-- Produk tanpa transaksi tetap muncul dengan nilai NULL pada kode_pesanan.
SELECT
  p.id                                                    AS id_produk,
  p.name                                                  AS nama_produk,
  c.name                                                  AS kategori,
  o.order_code                                            AS kode_pesanan,
  COALESCE(oi.quantity, 0)                                AS qty_terjual,
  CASE WHEN oi.id IS NULL THEN 'Belum Dipesan'
       ELSE 'Sudah Dipesan' END                           AS status_produk
FROM products p
INNER JOIN categories c ON c.id = p.category_id
LEFT JOIN order_items oi ON oi.product_id = p.id
LEFT JOIN orders o       ON o.id = oi.order_id
ORDER BY p.id ASC, o.id ASC;

-- QUERY 3: AGREGASI (COUNT, SUM, AVG) — Total transaksi per kategori
-- Menghitung jumlah pesanan, total gelas, total omzet, dan rata-rata nilai item.
SELECT
  c.name                                        AS kategori,
  COUNT(DISTINCT oi.order_id)                   AS jml_pesanan,
  COUNT(oi.id)                                  AS jml_item,
  SUM(oi.quantity)                              AS total_gelas,
  SUM(oi.quantity * oi.unit_price)              AS total_transaksi,
  ROUND(AVG(oi.quantity * oi.unit_price), 0)    AS rata_rata_item
FROM categories c
INNER JOIN products p    ON p.category_id = c.id
INNER JOIN order_items oi ON oi.product_id = p.id
GROUP BY c.id, c.name
ORDER BY total_transaksi DESC;

-- QUERY 4: GROUP BY & HAVING — Mencari produk paling laku (terjual >= 3 gelas)
-- HAVING memfilter hasil setelah agregasi SUM(oi.quantity) dihitung per produk.
SELECT
  p.name                           AS nama_produk,
  c.name                           AS kategori,
  COUNT(oi.order_id)               AS frekuensi_dipesan,
  SUM(oi.quantity)                 AS total_terjual,
  SUM(oi.quantity * oi.unit_price) AS total_omzet
FROM products p
INNER JOIN categories c   ON c.id = p.category_id
INNER JOIN order_items oi ON oi.product_id = p.id
GROUP BY p.id, p.name, c.name
HAVING SUM(oi.quantity) >= 3
ORDER BY total_terjual DESC, total_omzet DESC;
