# FILE 00 — PROMPT DESIGN SYSTEM (SIAP TEMPEL KE AI AGENT FIGMA)

> **Cara pakai:** Salin seluruh isi di dalam blok **`--- MULAI PROMPT ---` hingga `--- SELESAI PROMPT ---`** dan tempelkan ke AI Agent Figma pada file Figma baru bernama **`RONDA — Sistem Manajemen RT (Prototype Maze)`**. Pastikan seluruh Variables, Styles, dan Components selesai dibuat sebelum menjalankan File `01` s.d. `10`.

--- MULAI PROMPT ---

## PERAN & TUJUAN
Anda adalah Senior Design Systems Designer di Figma. Buat **satu Design System tunggal lengkap** di file Figma ini bernama **`RONDA — Sistem Manajemen RT`** yang mendukung dua platform sekaligus (**Laptop `1440 × 900 px`** dan **Mobile `390 × 844 px`**) dengan tampilan persis seperti website produksi RONDA (tema **Civic Clarity — Light Mode Only**).

## ATURAN TETAP (WAJIB DIPATUHI DI FILE INI DAN SEMUA MODUL BERIKUTNYA)
1. **Satu file Figma, dua area terpisah:**
   - Buat halaman Figma khusus Design System: `00 · Design System` (berisi Variables, Styles, dan Master Components).
   - Untuk modul aplikasi nantinya, pisahkan halaman Figma dan alur prototype antara **Laptop (`1440 × 900 px`)** dan **Mobile (`390 × 844 px`)**. **JANGAN PERNAH** menyambungkan prototype Laptop ke Mobile atau sebaliknya.
2. **Konvensi Penamaan Wajib:**
   - Komponen: `Komponen/Varian/State` (contoh: `Button/Primary/Default`, `Button/Primary/Hover`, `Button/Primary/Pressed`, `Button/Primary/Disabled`, `Button/Primary/Loading`, `Input/Password/Focus`).
   - Frame halaman: `Laptop/Modul/Halaman/State` dan `Mobile/Modul/Halaman/State`.
   - Nama layer & hierarki antar-frame yang berpindah memakai Smart Animate **HARUS IDENTIK**.
3. **Auto Layout & Instance Wajib:**
   - Seluruh komponen, kartu, form, navigasi, dan frame WAJIB memakai **Auto Layout**.
   - Semua pemakaian komponen di halaman modul WAJIB berupa **Instance** dari halaman `00 · Design System`.
   - **DILARANG** melakukan *Detach Instance*, dan **DILARANG** membuat warna hex baru, ukuran huruf baru, radius baru, atau jarak di luar token yang didefinisikan di bawah ini.
4. **Tanpa Bingkai OS / Browser:**
   - Jangan menggambar address bar Chrome/Safari, status bar iOS/Android, notch, atau home indicator OS.
   - Ukuran kanvas acuan murni: **Laptop `1440 × 900 px`** (tinggi frame dapat memanjang mengikuti konten saat *Vertical Scroll* diaktifkan dengan viewport `1440 × 900 px`) dan **Mobile `390 × 844 px`** (viewport `390 × 844 px` dengan *Vertical Scroll*).
5. **Aksesibilitas & Target Sentuh:**
   - Pada **Mobile**, seluruh tombol interaktif, ikon klik, checkbox, tab, dan input memiliki area sentuh minimal **`44 × 44 px`** (walau visual ikon lebih kecil, gunakan padding Auto Layout agar box sentuh ≥ 44 px).
   - Pada **Laptop**, wajib sediakan state **`Hover`** dan **`Focus`** (ring `2 px` warna `emerald` 20% + border `emerald`).

---

## 1. FIGMA VARIABLES — WARNA (Collection: `Color Tokens` · Mode: `Light`)

Buat seluruh warna berikut sebagai **Figma Color Variables** (JANGAN menambah warna lain di luar daftar ini):

| Nama Variable | Hex / RGBA | Fungsi Semantik |
|---|---|---|
| `brand/emerald` | `#175B49` | Aksi utama (Primary), nav aktif, fokus, aksen identitas |
| `brand/emerald-hover` | `#114638` | State hover tombol primary & gradient gelap |
| `brand/emerald-soft` | `#EBF4F0` | Latar lembut badge, pil nav aktif mobile, info keamanan |
| `brand/terracotta` | `#B84A39` | Aksen sekunder, avatar inisial, badge notifikasi belum dibaca, banner kegiatan live |
| `brand/terracotta-hover` | `#9A3B2D` | State hover tombol bahaya / terrakota |
| `brand/terracotta-soft` | `#FCEEEA` | Latar lembut badge bahaya / terrakota |
| `surface/cream` | `#FAF8F5` | Latar belakang utama halaman (`body`), latar tab bar & search kbd |
| `surface/white` | `#FFFFFF` | Latar kartu (`Card`), sidebar, modal, input, bottom nav |
| `surface/header-blur` | `rgba(250, 248, 245, 0.80)` | Latar header sticky dengan Background Blur `12 px` |
| `surface/overlay` | `rgba(28, 33, 30, 0.40)` | Backdrop modal & mobile drawer |
| `surface/skeleton-base` | `#EFEAE3` | Warna dasar skeleton shimmer |
| `surface/skeleton-shine` | `#F6F3EE` | Warna kilau skeleton shimmer |
| `text/charcoal` | `#1C211E` | Teks utama, judul, tombol outline, latar section Cara Kerja |
| `text/warmgray` | `#515751` | Teks sekunder, label, subjudul, ikon non-aktif |
| `text/white` | `#FFFFFF` | Teks di atas tombol emerald, terracotta, dan latar gelap |
| `border/hairline` | `#E6E2DC` | Border kartu, input, pemisah sidebar, header, bottom nav |
| `border/scrollbar` | `#D9D4CC` | Warna thumb scrollbar |
| `status/aman` | `#1B7A5A` | Ikon sukses, centang lunas, status aman |
| `status/aman-text` | `#0F5E42` | Teks di atas `status/aman-soft` (kontras tinggi) |
| `status/aman-soft` | `#E7F5EF` | Latar badge & banner status aman / lunas |
| `status/waspada` | `#C47D18` | Tombol secondary, ikon waspada / menunggu |
| `status/waspada-hover` | `#A96912` | State hover tombol secondary |
| `status/waspada-text` | `#8A560D` | Teks di atas `status/waspada-soft` (kontras tinggi) |
| `status/waspada-soft` | `#FDF4E3` | Latar badge & banner status waspada / menunggu |
| `status/bahaya` | `#B84A39` | Ikon & tombol bahaya / terlambat / ditolak |
| `status/bahaya-text` | `#9A3B2D` | Teks di atas `status/bahaya-soft` |
| `status/bahaya-soft` | `#FCEEEA` | Latar badge & banner status bahaya / ditolak |
| `draft/amber-bg` | `#FFFBEB` | Latar banner `DraftRestore` |
| `draft/amber-border` | `#FCD34D` | Border banner `DraftRestore` |
| `draft/amber-icon` | `#D97706` | Ikon `FileClock` pada `DraftRestore` |

---

## 2. FIGMA TEXT STYLES — TIPOGRAFI

Gunakan **2 keluarga font Google Fonts**:
1. **`Poppins`** (`Regular 400`, `Medium 500`, `SemiBold 600`, `Bold 700`) — seluruh teks antarmuka.
2. **`Montserrat`** (`Medium 500`, `SemiBold 600`, `Bold 700`, **OpenType: Tabular Figures / `tabular-nums`**, Letter Spacing `-1%`) — khusus semua angka presisi (`.num`: nominal Rupiah, persentase KPI, jumlah KK, nomor tiket/kode, hitungan mundur, tanggal angka).

Buat **Text Styles** berikut (dan siapkan Mode Variabel `Accessibility: Normal (16px)` vs `Teks Besar (18.5px)` untuk simulasi mode ramah lansia):

| Nama Text Style | Font | Weight | Size (Laptop / Mobile) | Line Height | Tracking |
|---|---|---|---|---|---|
| `Display/Hero` | Poppins | Bold (700) | 44 px / 30 px | 1.15 | -0.02em |
| `Heading/H1` | Poppins | Bold (700) | 24 px / 22 px | 1.3 | -0.01em |
| `Heading/H2` | Poppins | Bold (700) | 20 px / 18 px | 1.35 | 0 |
| `Heading/H3` | Poppins | SemiBold (600) | 16 px / 16 px | 1.4 | 0 |
| `Body/Base` | Poppins | Regular (400) | 14 px / 14 px | 1.5 | 0 |
| `Body/Medium` | Poppins | Medium (500) | 14 px / 14 px | 1.5 | 0 |
| `Body/SemiBold` | Poppins | SemiBold (600) | 14 px / 14 px | 1.45 | 0 |
| `Caption/Regular` | Poppins | Regular (400) | 12 px / 12 px | 1.45 | 0 |
| `Caption/SemiBold` | Poppins | SemiBold (600) | 12 px / 12 px | 1.4 | 0 |
| `Micro/Label` | Poppins | Medium (500) | 11 px / 11 px | 1.35 | 0 |
| `Micro/BottomNav` | Poppins | Medium/SemiBold | — / 10 px | 1.2 | 0 |
| `Eyebrow/Upper` | Poppins | SemiBold (600) | 12 px / 11 px | 1.3 | +0.20em (UPPERCASE) |
| `Num/HeroKPI` | Montserrat | Bold (700) | 30 px / 26 px | 1.15 | -0.01em (Tabular) |
| `Num/CardValue` | Montserrat | Bold (700) | 22 px / 20 px | 1.2 | -0.01em (Tabular) |
| `Num/Amount` | Montserrat | SemiBold (600) | 16 px / 15 px | 1.3 | -0.01em (Tabular) |
| `Num/Table` | Montserrat | Medium (500) | 13 px / 13 px | 1.4 | -0.01em (Tabular) |
| `Num/OTP` | Montserrat | Bold (700) | 18 px / 18 px | 1.2 | +0.30em (Tabular) |

---

## 3. VARIABLES — SPACING, RADIUS, GRID, BORDER & EFFECT STYLES

### 3.1 Spacing Scale (`Spacing` Number Variables)
`space/1 = 4`, `space/1.5 = 6`, `space/2 = 8`, `space/2.5 = 10`, `space/3 = 12`, `space/3.5 = 14`, `space/4 = 16`, `space/5 = 20`, `space/6 = 24`, `space/8 = 32`, `space/10 = 40`, `space/12 = 48`, `space/14 = 56`, `space/16 = 64`.

### 3.2 Corner Radius (`Radius` Number Variables)
`radius/md = 8` (checkbox, badge kecil, kbd), `radius/lg = 10` (tombol mini, pill tab dalam), `radius/xl = 12` (Button, Input, SideLink, Banner), `radius/2xl = 16` (Card, Modal, Popup Notifikasi, Kartu Fitur), `radius/xl2 = 20` (Kartu besar / container hero), `radius/3xl = 24` (Banner CTA Stop Gate), `radius/full = 9999` (Badge pil, avatar lingkaran, indikator aktif bottom nav).

### 3.3 Layout Grid (Terapkan di Setiap Frame Halaman)
- **Laptop (`1440 × 900 px`):**
  - Halaman Publik (`/`): Container terpusat `max-w: 1152 px` (`12 kolom`, gutter `20 px`, margin kiri-kanan `144 px`).
  - Halaman Portal Login (`/app/*` & `/rt/*`): Sidebar tetap kiri `256 px` (`x: 0..256`) + Area Utama `1184 px` (`x: 256..1440`), di dalamnya container `max-w: 1152 px`, padding kiri-kanan `24 px`, padding atas `20 px`, padding bawah `40 px`, grid `12 kolom`, gutter `16 px`.
- **Mobile (`390 × 844 px`):**
  - `4 kolom`, margin kiri-kanan `16 px`, gutter `12 px`, lebar konten efektif `358 px`.
  - Header sticky `64 px` di atas, Bottom Nav fixed `~68 px` di bawah, padding bawah konten `96 px` (`pb-24`) agar tidak tertutup navigasi bawah.

### 3.4 Borders & Effect Styles (Shadows & Blur)
- `Border/Default`: `1 px solid #E6E2DC` (`border/hairline`).
- `Border/DashedUpload`: `1 px dashed #E6E2DC` (hover: `#175B49` 50%).
- `Border/FocusRing`: `1 px solid #175B49` + outer drop shadow `0 0 0 2px rgba(23, 91, 73, 0.20)`.
- `Shadow/Card` (`shadow-sm`): `Y: 1, Blur: 2, Spread: 0, Color: rgba(28, 33, 30, 0.05)`.
- `Shadow/Elevated` (`shadow-md`): `Y: 4, Blur: 6, Spread: -1, Color: rgba(28, 33, 30, 0.07)`.
- `Shadow/Modal` (`shadow-xl`): `Y: 20, Blur: 25, Spread: -5, Color: rgba(28, 33, 30, 0.12)`.
- `Shadow/BottomNav`: `Y: -1, Blur: 6, Spread: 0, Color: rgba(28, 33, 30, 0.05)`.
- `Blur/Header`: Background Blur `12 px`.

---

## 4. ASET BRAND & IKON

### 4.1 Logo & Aset Brand
- **`Asset/AppIcon`**: Impor dari `public/app-icon.png` (kotak sudut `radius/xl` `12 px`, ukuran `36 × 36 px` di sidebar/drawer, `32 × 32 px` di navbar publik, `24 × 24 px` di footer, `48 × 48 px` di header form Login/Daftar).
- **`Asset/BrandLockup`**: Auto Layout horizontal gap `10 px` = `Asset/AppIcon (36×36)` + teks vertikal (`RONDA` Poppins Bold 14 px `#1C211E` + `Manajemen RT` Poppins Regular 11 px `#515751`).

### 4.2 Paket Ikon — `Lucide Icons` (Stroke `1.75–2 px`, Rounded Cap/Join)
Gunakan set ikon **Lucide** dengan ukuran standar `14 px` (inline/badge), `16 px` (tombol/filter), `18 px` (header/input/list), `20 px` (navigasi/sidebar/bottom-nav), `24 px` (kartu fitur/empty state):
`Home`, `LayoutDashboard`, `Wallet`, `Receipt`, `FileText`, `ClipboardList`, `CalendarDays`, `Users`, `Ticket`, `ShieldCheck`, `Settings`, `Bell`, `Search`, `Type`, `Menu`, `X`, `LogOut`, `Eye`, `EyeOff`, `Check`, `CheckCircle2`, `Clock`, `AlertTriangle`, `Info`, `Lock`, `Unlock`, `ChevronRight`, `ChevronDown`, `ChevronLeft`, `ArrowLeft`, `ArrowRight`, `Plus`, `Filter`, `Download`, `Printer`, `Share2`, `Copy`, `Camera`, `Upload`, `Trash2`, `QrCode`, `ThumbsUp`, `Megaphone`, `MapPin`, `Mail`, `Phone`, `FileClock`, `Sparkles`, `Star`, `KeyRound`, `RefreshCw`, `UserCheck`, `UserX`.

---

## 5. MASTER COMPONENTS (Halaman `00 · Design System`)

Buat seluruh komponen berikut sebagai **Figma Component Sets** dengan **Interactive Variants** (transisi `150–200 ms Ease Out` sesuai CSS website):

1. **`Button` (`Komponen/Button/{Variant}/{State}`)**
   - **Variants:** `Primary` (`bg: emerald`, `text: white`), `Secondary` (`bg: waspada`, `text: white`), `Danger` (`bg: bahaya`, `text: white`), `Outline` (`bg: white`, `border: hairline`, `text: charcoal`), `Ghost` (`bg: transparent`, `text: warmgray`).
   - **Sizes:** `Default` (`min-h: 44 px`, `px: 16`, `py: 10`, `radius: 12`, Poppins SemiBold 14 px), `Compact` (`min-h: 36 px` di Laptop / `44 px` area sentuh di Mobile, `px: 12`, `text: 12 px`).
   - **States:** `Default`, `Hover` (Laptop: `emerald-hover` / `waspada-hover` / `terracotta-hover` / `cream`), `Pressed` (scale `97%`, `80 ms Ease`), `Focus` (FocusRing), `Disabled` (opacity `50%`), `Loading` (spinner berputar 16 px + teks).

2. **`Input` (`Komponen/Input/{Type}/{State}`)**
   - **Types:** `Text`, `Email`, `Password` (dengan tombol ikon `Eye`/`EyeOff` di kanan area sentuh `44 × 44 px`, **tanpa placeholder titik-titik**), `OTP_PIN` (`Montserrat Bold 18 px`, tracking `0.3em`, **placeholder kosong**), `Textarea`, `Select` (dengan ikon `ChevronDown` kanan & gaya visual filter jelas), `Search` (ikon `Search` kiri).
   - **Specs:** `min-h: 44 px`, `px: 14`, `py: 10`, `radius: 12`, `bg: white`, `border: hairline`, teks `14 px charcoal`. Label di atas (`14 px Medium charcoal`, tanda `*` merah bila wajib) + `hint` bawah (`12 px warmgray`) + `error` bawah (`12 px bahaya`).
   - **States:** `Empty`, `Focus` (Border/FocusRing), `Filled`, `Error` (`border: bahaya` + pesan error), `Disabled` (`bg: cream`, opacity `60%`), `PasswordVisible` (khusus Password).

3. **`Badge` (`Komponen/Badge/{Tone}`)**
   - Pil (`radius: 9999`, `px: 10`, `py: 2`, Poppins SemiBold `12 px`).
   - **Tones:** `Aman` (`bg: aman-soft`, `text: aman-text`), `Waspada` (`bg: waspada-soft`, `text: waspada-text`), `Bahaya` (`bg: bahaya-soft`, `text: bahaya-text`), `Neutral` (`bg: cream`, `text: warmgray`, `border: hairline`), `Emerald` (`bg: emerald-soft`, `text: emerald`).

4. **`Card` (`Komponen/Card/{Variant}/{State}`)**
   - **Variants:** `Default` (`bg: white`, `border: hairline`, `radius: 16`, `p: 20` Laptop / `16` Mobile, `Shadow/Card`), `Interactive` (hover `Shadow/Elevated` + border `emerald/30`), `HeroEmerald` (gradient `emerald` → `emerald-hover`, teks putih, `radius: 20`), `StatusSummary` (kartu KPI dengan indikator warna `Aman`/`Waspada`/`Bahaya` + chevron kanan).

5. **`Tabs` (`Komponen/Tabs/{Platform}/{State}`)**
   - Container `bg: cream`, `border: hairline`, `radius: 12`, `p: 4`.
   - Item aktif: `bg: white`, `text: emerald`, `Shadow/Card`, `radius: 8`. Item tidak aktif: `text: warmgray`.
   - Varian `Mobile` membungkus rapi / `flex-wrap` atau scrollable horizontal dengan target sentuh `min-h: 44 px`.

6. **`Stepper` (`Komponen/Stepper/{StepCount}/{CurrentStep}`)**
   - Digunakan pada Pendaftaran (3 langkah), Laporan Aduan Warga (4 langkah), Wizard Buat Iuran Ketua RT (4 langkah).
   - Lingkaran bernomor `28 × 28 px` (`bg: emerald` selesai/aktif, `bg: hairline` belum), garis penghubung, label langkah di bawah (`11–12 px`).

7. **`FilterDropdown` (`Komponen/FilterDropdown/{State}`)**
   - Tombol dropdown visual jelas (`bg: white`, `border: hairline`, `radius: 12`, ikon `Filter` kiri + teks nilai + `ChevronDown` kanan, `min-h: 44 px`).
   - **States:** `Closed`, `Hover`, `Open` (panel menu pilihan mengambang dengan item aktif ber-centang `emerald`), `Selected`.

8. **`Checkbox` & `RadioCard` (`Komponen/Control/{Type}/{State}`)**
   - Checkbox `20 × 20 px` di dalam area klik `44 × 44 px` (`Unchecked`, `Checked` emerald + ikon Check putih, `Disabled`).
   - RadioCard untuk pilihan metode bayar & konfirmasi kehadiran (`Unselected`, `Selected` border emerald + bg `emerald-soft/40`).

9. **`PhotoInput` (`Komponen/PhotoInput/{State}`)**
   - **States:** `Empty` (2 tombol sejajar border putus-putus: `Ambil Kamera` & `Unggah Foto`, tinggi `min-h: 44 px`), `Filled` (thumbnail `64 × 64 px`, teks `Foto bukti terlampir` + `Terkompresi otomatis & bebas metadata GPS`, tombol `Hapus` bahaya, + 2 tombol `Foto Ulang` & `Ganti dari Galeri`).

10. **`DraftBar` (`Komponen/DraftBar/{Variant}`)**
    - `DraftRestore` (banner amber: ikon `FileClock`, `"Ada draf tersimpan (Senin, 14:20). Pulihkan isian terakhir Anda?"`, tombol `Pulihkan` & `Buang`).
    - `DraftSaved` (teks 11 px `warmgray`: ikon `Check` emerald + `"Tersimpan otomatis sebagai draf · Senin, 14:20"`).

11. **`Modal` & `ConfirmPinModal` (`Komponen/Modal/{Platform}/{Variant}`)**
    - **Platform:** `Laptop` (terpusat `radius: 16`, lebar `448`/`512`/`576`/`672 px`) & `Mobile` (bottom sheet menempel bawah, `radius-top: 16`, lebar `390 px`, maks tinggi `90%`).
    - **Variants:** `Standard` (header judul + tombol tutup `X` + konten scroll), `Confirm` (pesan + `Batal` + `Ya, ...`), `ConfirmPin` (kotak info `emerald-soft` + `ShieldCheck` + input `PIN Otorisasi Pengurus (6 digit)` placeholder kosong + `Batal` + `Ya, Saya Setuju`).

12. **`Navigation` (`Komponen/Nav/...`)**
    - `Nav/Sidebar/Warga` & `Nav/Sidebar/Ketua` (Laptop `256 × 900 px`, fixed left, lengkap dengan `BrandLockup`, daftar `SideLink` Default/Hover/Active, pemisah hairline, `UserChip`).
    - `Nav/TopHeader/Laptop` (`1184 × 64 px`, sticky top) & `Nav/TopHeader/Mobile` (`390 × 64 px`, sticky top, tombol hamburger `Menu` + judul/search + `Type` + `NotifBell`).
    - `Nav/BottomBar/Warga` & `Nav/BottomBar/Ketua` (Mobile `390 × 68 px`, fixed bottom, 5 kolom grid rata tengah, ikon di pil `44 × 28 px` warna `emerald-soft` saat aktif, teks 10 px center-aligned 1–2 baris).
    - `Nav/MobileDrawer/Warga` & `Nav/MobileDrawer/Ketua` (overlay gelap + panel putih `288 × 844 px` geser dari kiri).
    - `Nav/NotifDropdown/{Tab}/{State}` (`320 px`, tab `Perlu Tindakan` & `Pembaruan Info`, state `Ada Data` & `Kosong`).

13. **`ActivityStrip` (`Komponen/ActivityStrip/{State}`)**
    - Kartu ringkas di bagian bawah setiap halaman menampilkan 3–5 entri jejak audit kontekstual (ikon, teks aksi Bahasa Indonesia sederhana, stempel waktu relatif, dan tombol ekspansi detail). States: `Filled`, `Empty`, `Loading`.

14. **`Toast`, `Skeleton`, `EmptyState` & `VirtualKeyboard`**
    - `Toast/{Success|Error|Info}` (`radius: 12`, `Shadow/Modal`, muncul di pojok kanan atas).
    - `Skeleton/{Card|Row|KPI}` (gradien `skeleton-base` → `skeleton-shine`).
    - `EmptyState` (ikon `48 px` dalam lingkaran `cream`, judul, deskripsi, tombol CTA opsional).
    - `Mobile/VirtualKeyboard` (simulasi keyboard ringan di bagian bawah saat input Mobile difokuskan pada uji Maze).

---

## 6. STANDAR MOTION & PROTOTYPE (BERLAKU GLOBAL)
- **State komponen, tab, akordeon, stepper, filter:** `Smart Animate`, `200 ms`, `Ease Out`.
- **Tekan tombol (`press`):** `Smart Animate`, `80 ms`, `Ease Out` (scale `0.97`).
- **Modal & ConfirmModal:** `Open Overlay`, animasi `Dissolve` (`180 ms Ease Out`) untuk Laptop, `Move In from Bottom` (`220 ms Ease Out`) untuk Mobile, dengan `Close when clicking outside` aktif (kecuali saat loading).
- **Mobile Drawer:** `Open Overlay`, `Move In from Left`, `220 ms Ease Out`, background dim `rgba(28,33,30,0.40)`.
- **Pindah halaman:** `Dissolve` `150 ms Ease Out` (atau `Instant` untuk lompatan tab cepat).
- **Header & Bottom Nav:** Properti `Scroll behavior = Fixed (stay in place)` pada seluruh frame halaman.

--- SELESAI PROMPT ---
