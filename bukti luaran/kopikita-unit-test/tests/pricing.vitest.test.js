/**
 * tests/pricing.vitest.test.js — Unit Test Vitest untuk Fungsi Hitung Harga KopiKita
 * Jalankan: npm test  (atau npx vitest run)
 */

import { describe, it, expect } from "vitest";
import { hitungHargaPesanan } from "../src/utils/pricing.js";

describe("hitungHargaPesanan — KopiKita", () => {
  // Skenario 1: Hitung total normal (di bawah Rp50.000 -> tanpa diskon)
  it("Skenario 1: menghitung total normal tanpa diskon bila subtotal < Rp50.000", () => {
    const hasil = hitungHargaPesanan(20000, 2);
    expect(hasil.subtotal).toBe(40000);
    expect(hasil.diskonBerlaku).toBe(false);
    expect(hasil.diskon).toBe(0);
    expect(hasil.totalAkhir).toBe(40000);
  });

  // Skenario 2: Diskon berlaku (subtotal >= Rp50.000 -> diskon otomatis 10%)
  it("Skenario 2: menerapkan diskon 10% otomatis bila subtotal >= Rp50.000", () => {
    const hasil = hitungHargaPesanan(25000, 3);
    expect(hasil.subtotal).toBe(75000);
    expect(hasil.diskonBerlaku).toBe(true);
    expect(hasil.diskon).toBe(7500);
    expect(hasil.totalAkhir).toBe(67500);
  });

  // Skenario 3: Input tidak valid (jumlah <= 0, harga negatif, NaN, atau string)
  it("Skenario 3: melempar error jelas saat input harga atau jumlah tidak valid", () => {
    expect(() => hitungHargaPesanan(20000, 0)).toThrow("bilangan bulat positif");
    expect(() => hitungHargaPesanan(-15000, 2)).toThrow("angka lebih dari 0");
    expect(() => hitungHargaPesanan(NaN, 1)).toThrow("angka lebih dari 0");
    expect(() => hitungHargaPesanan(20000, "dua")).toThrow("bilangan bulat positif");
  });
});
