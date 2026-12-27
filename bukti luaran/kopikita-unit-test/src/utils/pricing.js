/**
 * src/utils/pricing.js — Fungsi Murni Hitung Harga & Diskon Otomatis KopiKita
 * Aturan bisnis: belanja >= Rp50.000 otomatis mendapat diskon 10%.
 */

export const MIN_DISKON = 50000;
export const PERSEN_DISKON = 0.1;

export function hitungHargaPesanan(hargaSatuan, jumlah) {
  // 1. Validasi input: harga & jumlah wajib angka valid (bukan NaN / string / <= 0)
  if (typeof hargaSatuan !== "number" || Number.isNaN(hargaSatuan) || hargaSatuan <= 0) {
    throw new Error("Harga satuan harus berupa angka lebih dari 0.");
  }
  if (typeof jumlah !== "number" || !Number.isInteger(jumlah) || jumlah <= 0) {
    throw new Error("Jumlah pesanan harus berupa bilangan bulat positif.");
  }

  // 2. Hitung subtotal & cek syarat diskon otomatis 10%
  const subtotal = hargaSatuan * jumlah;
  const diskonBerlaku = subtotal >= MIN_DISKON;
  const diskon = diskonBerlaku ? Math.round(subtotal * PERSEN_DISKON) : 0;
  const totalAkhir = subtotal - diskon;

  return {
    hargaSatuan,
    jumlah,
    subtotal,
    diskonBerlaku,
    diskon,
    totalAkhir,
  };
}

export function formatRupiah(nominal) {
  return `Rp ${Math.round(nominal).toLocaleString("id-ID")}`;
}
