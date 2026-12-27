// ============================================================================
// LATIHAN JAVASCRIPT DASAR — HITUNG PESANAN KEDAI KOPI KOPIKITA
// Jalankan di terminal: node latihan-js.js
// ============================================================================

// 1. VARIABEL & PENGECEKAN TIPE DATA MENGGUNAKAN typeof
const namaPemesan = "Nadia Putri";        // string
const namaMenu = "Kopi Susu Gula Aren";   // string
const hargaSatuan = 20000;                // number (dalam Rupiah)
const jumlahGelas = 3;                    // number
const metodeBayar = "QRIS";               // string: "Tunai" | "QRIS" | "Transfer"
const isPickUp = true;                    // boolean

console.log("==================================================");
console.log("  ☕ KOPIKITA — SIMULASI HITUNG PESANAN (NODE.JS)");
console.log("==================================================");
console.log("\n[1] PENGECEKAN VARIABEL & TIPE DATA (typeof)");
console.log(`- namaPemesan : ${namaPemesan}  (tipe: ${typeof namaPemesan})`);
console.log(`- namaMenu    : ${namaMenu}  (tipe: ${typeof namaMenu})`);
console.log(`- hargaSatuan : ${hargaSatuan}  (tipe: ${typeof hargaSatuan})`);
console.log(`- jumlahGelas : ${jumlahGelas}  (tipe: ${typeof jumlahGelas})`);
console.log(`- metodeBayar : ${metodeBayar}  (tipe: ${typeof metodeBayar})`);
console.log(`- isPickUp    : ${isPickUp}  (tipe: ${typeof isPickUp})`);

// Helper arrow function untuk format angka ke Rupiah
const formatRupiah = (angka) => `Rp${angka.toLocaleString("id-ID")}`;

// 2. KALKULASI TOTAL HARGA PESANAN (HARGA × JUMLAH)
const subtotal = hargaSatuan * jumlahGelas;

console.log("\n[2] KALKULASI SUBTOTAL PESANAN");
console.log(`- Perhitungan : ${formatRupiah(hargaSatuan)} × ${jumlahGelas} gelas`);
console.log(`- Subtotal    : ${formatRupiah(subtotal)}`);

// 3. PERCABANGAN if-else UNTUK DISKON OTOMATIS (BELANJA >= Rp50.000 DISKON 10%)
const batasMinimalDiskon = 50000;
const persenDiskon = 0.10;
let nominalDiskon = 0;
let keteranganDiskon = "";

if (subtotal >= batasMinimalDiskon) {
  nominalDiskon = subtotal * persenDiskon;
  keteranganDiskon = "Selamat! Belanja >= Rp50.000 mendapat diskon otomatis 10%.";
} else {
  const kurangBelanja = batasMinimalDiskon - subtotal;
  nominalDiskon = 0;
  keteranganDiskon = `Belum diskon (tambah ${formatRupiah(kurangBelanja)} lagi untuk diskon 10%).`;
}

console.log("\n[3] CEK DISKON OTOMATIS (if-else)");
console.log(`- Status      : ${keteranganDiskon}`);
console.log(`- Diskon      : -${formatRupiah(nominalDiskon)}`);

// 4. PERCABANGAN switch UNTUK KETERANGAN METODE BAYAR (Tunai, QRIS, Transfer)
let keteranganBayar = "";

switch (metodeBayar) {
  case "Tunai":
    keteranganBayar = "Bayar tunai langsung di kasir KopiKita saat mengambil pesanan.";
    break;
  case "QRIS":
    keteranganBayar = "Pindai kode QRIS KopiKita di kasir/layar; verifikasi otomatis tanpa biaya admin.";
    break;
  case "Transfer":
    keteranganBayar = "Transfer ke Rekening BCA KopiKita 1234-5678-90 a.n. Kedai KopiKita.";
    break;
  default:
    keteranganBayar = "Metode pembayaran belum dikenali. Silakan pilih Tunai, QRIS, atau Transfer.";
    break;
}

console.log("\n[4] KETERANGAN METODE PEMBAYARAN (switch)");
console.log(`- Metode      : ${metodeBayar}`);
console.log(`- Instruksi   : ${keteranganBayar}`);

// 5. ARROW FUNCTION UNTUK MENGHITUNG TOTAL AKHIR SETELAH DISKON
const hitungTotalAkhir = (totalAwal, potongan) => totalAwal - potongan;
const totalAkhir = hitungTotalAkhir(subtotal, nominalDiskon);

console.log("\n[5] RINGKASAN STRUK PESANAN (arrow function)");
console.log("--------------------------------------------------");
console.log(`Pemesan       : ${namaPemesan} (${isPickUp ? "Ambil Sendiri / Pick-Up" : "Minum di Tempat"})`);
console.log(`Menu          : ${namaMenu} (${jumlahGelas}x @ ${formatRupiah(hargaSatuan)})`);
console.log(`Subtotal      : ${formatRupiah(subtotal)}`);
console.log(`Diskon (10%)  : -${formatRupiah(nominalDiskon)}`);
console.log(`TOTAL BAYAR   : ${formatRupiah(totalAkhir)}`);
console.log(`Pembayaran    : ${metodeBayar}`);
console.log("--------------------------------------------------");

// Simulasi singkat cabang else (belanja < Rp50.000) untuk pembuktian
const subtotalKecil = 18000 * 2; // 2x Iced Americano = Rp36.000
const diskonKecil = subtotalKecil >= batasMinimalDiskon ? subtotalKecil * persenDiskon : 0;
const totalKecil = hitungTotalAkhir(subtotalKecil, diskonKecil);
console.log(`\n[Uji Cabang Else] 2x Iced Americano (${formatRupiah(subtotalKecil)}) -> Diskon: ${formatRupiah(diskonKecil)} -> Total: ${formatRupiah(totalKecil)}`);
