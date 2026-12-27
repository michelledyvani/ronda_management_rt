// ============================================================================
// LATIHAN JAVASCRIPT ASYNCHRONOUS — SIMULASI SERVER MENU & VALIDASI KOPIKITA
// Jalankan di terminal: node async-kopikita.js
// ============================================================================

const daftarMenuServer = [
  { nama: "Kopi Susu Gula Aren", harga: 20000 },
  { nama: "Iced Americano Nusantara", harga: 18000 },
  { nama: "Caramel Macchiato", harga: 25000 },
];

// ============================================================================
// 1. PERBANDINGAN CALLBACK VS PROMISE
// - Callback : mengirim fungsi sebagai parameter agar dipanggil saat proses selesai.
//              Kelemahan: jika berantai banyak, kode mudah bertingkat (callback hell).
// - Promise  : mengembalikan "janji" hasil (resolve jika sukses, reject jika gagal).
//              Kelebihan: lebih rapi dan bisa dipakai bersama async/await.
// ============================================================================

// Contoh A: Berbasis Callback
function ambilPromoCallback(callback) {
  setTimeout(() => {
    callback("Promo Callback: Diskon 10% untuk belanja minimal Rp50.000!");
  }, 150);
}

// Contoh B: Berbasis Promise (meniru request ke server dengan setTimeout)
function ambilMenuDariServer(serverAktif) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (serverAktif) {
        resolve(daftarMenuServer); // Berhasil: kirim data menu
      } else {
        reject(new Error("Koneksi ke server KopiKita terputus (Timeout 503)."));
      }
    }, 250);
  });
}

// ============================================================================
// 2. FUNGSI async/await DENGAN try-catch-finally
// ============================================================================
async function muatMenuKopiKita(namaSkenario, serverAktif) {
  console.log(`\n--- ${namaSkenario} ---`);
  console.log("⏳ Loading dinyalakan: menghubungi server KopiKita...");

  try {
    // await menunggu Promise selesai tanpa memblokir program
    const dataMenu = await ambilMenuDariServer(serverAktif);
    console.log("✅ Berhasil mengambil data menu dari server:");
    dataMenu.forEach((item, idx) => {
      console.log(`   ${idx + 1}. ${item.nama} — Rp${item.harga.toLocaleString("id-ID")}`);
    });
  } catch (error) {
    // catch menangkap error agar program tetap berjalan dan tidak crash
    console.log(`❌ Gagal mengambil menu (tertangkap catch): ${error.message}`);
  } finally {
    // finally SELALU dijalankan baik berhasil maupun gagal
    console.log("🏁 [finally] Proses selesai / loading dimatikan.");
  }
}

// ============================================================================
// 3. VALIDASI INPUT JUMLAH PESANAN MEMAKAI isNaN()
// ============================================================================
function validasiJumlahPesanan(inputJumlah, hargaPerGelas = 20000) {
  const angka = Number(inputJumlah);

  // isNaN() bernilai true jika input bukan angka yang valid (mis. "tiga" / "abc")
  if (inputJumlah === "" || inputJumlah === null || isNaN(angka)) {
    console.log(`❌ Input "${inputJumlah}" tidak valid: jumlah pesanan harus berupa angka!`);
    return;
  }

  if (angka <= 0) {
    console.log(`❌ Input "${inputJumlah}" tidak valid: jumlah minimal adalah 1 gelas.`);
    return;
  }

  const total = angka * hargaPerGelas;
  console.log(`✅ Input "${inputJumlah}" valid -> ${angka} gelas × Rp${hargaPerGelas.toLocaleString("id-ID")} = Rp${total.toLocaleString("id-ID")}`);
}

// ============================================================================
// JALANKAN SEMUA SIMULASI SECARA BERURUTAN
// ============================================================================
async function jalankanLatihan() {
  console.log("=========================================================");
  console.log("  ☕ KOPIKITA — LATIHAN ASYNC/AWAIT, PROMISE & isNaN()");
  console.log("=========================================================");

  // Jalankan bagian 1 (Callback)
  console.log("\n[1] DEMO CALLBACK VS PROMISE");
  await new Promise((selesai) => {
    ambilPromoCallback((pesanPromo) => {
      console.log(`• ${pesanPromo}`);
      selesai();
    });
  });
  console.log("• Versi Promise dijalankan melalui async/await di bawah ini:");

  // Jalankan bagian 2 (async/await + try-catch-finally: sukses & gagal)
  console.log("\n[2] DEMO async/await + try-catch-finally");
  await muatMenuKopiKita("Skenario A: Server Normal (BERHASIL)", true);
  await muatMenuKopiKita("Skenario B: Server Gangguan (GAGAL / CATCH)", false);

  // Jalankan bagian 3 (Validasi isNaN)
  console.log("\n[3] DEMO VALIDASI JUMLAH PESANAN DENGAN isNaN()");
  validasiJumlahPesanan("3");      // Valid
  validasiJumlahPesanan("tiga");   // Gagal isNaN()
  validasiJumlahPesanan("0");      // Gagal <= 0
  validasiJumlahPesanan("");       // Gagal kosong

  console.log("\n✔ Seluruh skenario selesai dijalankan tanpa crash!");
}

jalankanLatihan();
