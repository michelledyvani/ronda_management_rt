/**
 * tests/pricing.node.test.mjs — Runner Bawaan Node.js (node --test) untuk Verifikasi Langsung
 * Menjalankan 3 skenario identik dengan pricing.vitest.test.js tanpa perlu install library tambahan.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { hitungHargaPesanan, formatRupiah } from "../src/utils/pricing.js";

describe("Unit Test hitungHargaPesanan — KopiKita (3 Skenario Wajib)", () => {
  it("Skenario 1: Hitung total normal tanpa diskon (2 x Rp20.000 = Rp40.000)", () => {
    const hasil = hitungHargaPesanan(20000, 2);
    assert.equal(hasil.subtotal, 40000);
    assert.equal(hasil.diskonBerlaku, false);
    assert.equal(hasil.diskon, 0);
    assert.equal(hasil.totalAkhir, 40000);
    assert.equal(formatRupiah(hasil.totalAkhir), "Rp 40.000");
  });

  it("Skenario 2: Diskon 10% berlaku bila subtotal >= Rp50.000 (3 x Rp25.000 -> Rp67.500)", () => {
    const hasil = hitungHargaPesanan(25000, 3);
    assert.equal(hasil.subtotal, 75000);
    assert.equal(hasil.diskonBerlaku, true);
    assert.equal(hasil.diskon, 7500);
    assert.equal(hasil.totalAkhir, 67500);
    assert.equal(formatRupiah(hasil.totalAkhir), "Rp 67.500");
  });

  it("Skenario 3: Input tidak valid ditolak dengan pesan error jelas (0, negatif, NaN, string)", () => {
    assert.throws(() => hitungHargaPesanan(20000, 0), /bilangan bulat positif/);
    assert.throws(() => hitungHargaPesanan(-15000, 2), /angka lebih dari 0/);
    assert.throws(() => hitungHargaPesanan(NaN, 1), /angka lebih dari 0/);
    assert.throws(() => hitungHargaPesanan(20000, "dua"), /bilangan bulat positif/);
  });
});
