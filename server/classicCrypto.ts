import { performance } from "node:perf_hooks";
import { encrypt, decrypt } from "./crypto.ts";

/**
 * MODUL LAB / DEMO KRIPTOGRAFI (EDUKASI & PERBANDINGAN CPMK KEAMANAN SI).
 *
 * PENTING:
 * - Algoritma klasik (Caesar & Vigenère) di file ini HANYA digunakan untuk demo
 *   edukasi/perbandingan dan kombinasi super-encryption pada teks simulasi.
 * - Data asli warga (NIK & No. KK) di seluruh sistem HANYA dilindungi oleh
 *   kriptografi modern AES-256-GCM + HMAC-SHA256 di `server/crypto.ts`.
 */

function shiftChar(ch: string, delta: number): string {
  const code = ch.charCodeAt(0);
  if (code >= 65 && code <= 90) {
    return String.fromCharCode(((code - 65 + delta + 26 * 10) % 26) + 65);
  }
  if (code >= 97 && code <= 122) {
    return String.fromCharCode(((code - 97 + delta + 26 * 10) % 26) + 97);
  }
  return ch;
}

export function caesarEncrypt(plain: string, shift: number): string {
  const s = ((Math.trunc(shift) % 26) + 26) % 26;
  return Array.from(plain)
    .map((ch) => shiftChar(ch, s))
    .join("");
}

export function caesarDecrypt(cipher: string, shift: number): string {
  return caesarEncrypt(cipher, -shift);
}

function cleanKey(key: string): string {
  const letters = key.toUpperCase().replace(/[^A-Z]/g, "");
  return letters || "RONDA";
}

export function vigenereEncrypt(plain: string, key: string): string {
  const k = cleanKey(key);
  let ki = 0;
  return Array.from(plain)
    .map((ch) => {
      const code = ch.charCodeAt(0);
      const isLetter = (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
      if (!isLetter) return ch;
      const shift = k.charCodeAt(ki % k.length) - 65;
      ki++;
      return shiftChar(ch, shift);
    })
    .join("");
}

export function vigenereDecrypt(cipher: string, key: string): string {
  const k = cleanKey(key);
  let ki = 0;
  return Array.from(cipher)
    .map((ch) => {
      const code = ch.charCodeAt(0);
      const isLetter = (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
      if (!isLetter) return ch;
      const shift = k.charCodeAt(ki % k.length) - 65;
      ki++;
      return shiftChar(ch, -shift);
    })
    .join("");
}

export function frequencyTop5(text: string): Array<{ char: string; count: number; pct: number }> {
  const counts = new Map<string, number>();
  let total = 0;
  for (const ch of text.toUpperCase()) {
    if (ch >= "A" && ch <= "Z") {
      counts.set(ch, (counts.get(ch) ?? 0) + 1);
      total++;
    }
  }
  if (total === 0) return [];
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([char, count]) => ({ char, count, pct: Math.round((count / total) * 100) }));
}

export function runCryptoComparison(sampleText: string, vigenereKey = "RONDA", caesarShift = 5) {
  // Cegah input NIK/No. KK asli (16 digit angka berurutan) masuk ke lab demo
  if (/\d{16}/.test(sampleText.replace(/[\s-]/g, ""))) {
    throw new Error("Demi keamanan data pribadi, Lab Kriptografi hanya untuk teks simulasi, bukan NIK atau No. KK asli (16 digit).");
  }

  const normalizedKey = cleanKey(vigenereKey);
  const shift = ((Math.trunc(caesarShift) % 25) + 25) % 25 || 5;

  // 1. Kriptografi Klasik (Caesar & Vigenère)
  const t0 = performance.now();
  const caesarCipher = caesarEncrypt(sampleText, shift);
  const caesarPlain = caesarDecrypt(caesarCipher, shift);
  const caesarMs = Number((performance.now() - t0).toFixed(4));

  const t1 = performance.now();
  const vigCipher = vigenereEncrypt(sampleText, normalizedKey);
  const vigPlain = vigenereDecrypt(vigCipher, normalizedKey);
  const vigMs = Number((performance.now() - t1).toFixed(4));

  const caesarBrutePreview = [1, 2, 3, shift].map((s) => ({
    shift: s,
    candidate: caesarDecrypt(caesarCipher, s),
    matched: s === shift,
  }));

  // 2. Kriptografi Modern (AES-256-GCM — standar yang dipakai untuk NIK/KK asli di RT Digital)
  const t2 = performance.now();
  const aesCipher1 = encrypt(sampleText);
  const aesPlain = decrypt(aesCipher1);
  const aesMs = Number((performance.now() - t2).toFixed(4));
  const aesCipher2 = encrypt(sampleText); // Enkripsi kedua membuktikan IV acak 12 byte (ciphertext selalu berbeda)

  // Uji anti-tamper (ubah 1 karakter ciphertext AES-GCM -> authTag gagal diverifikasi)
  let tamperDetected = false;
  try {
    const parts = aesCipher1.split(":");
    const ct = parts[2];
    const flipped = (ct[0] === "A" ? "B" : "A") + ct.slice(1);
    decrypt([parts[0], parts[1], flipped].join(":"));
  } catch {
    tamperDetected = true;
  }

  // 3. Kombinasi Super-Encryption (Tahap 1: Vigenère Klasik -> Tahap 2: AES-256-GCM Modern)
  const t3 = performance.now();
  const stage1Classic = vigenereEncrypt(sampleText, normalizedKey);
  const stage2HybridCipher = encrypt(stage1Classic);
  const decStage2 = decrypt(stage2HybridCipher);
  const decStage1 = vigenereDecrypt(decStage2, normalizedKey);
  const hybridMs = Number((performance.now() - t3).toFixed(4));

  return {
    disclaimer:
      "Simulasi edukasi saja. Data warga asli (NIK & No. KK) hanya dilindungi AES-256-GCM + HMAC-SHA256, bukan kriptografi klasik.",
    input: { sampleText, key: normalizedKey, shift },
    classic: {
      caesar: {
        name: `Caesar Cipher (geser +${shift})`,
        ciphertext: caesarCipher,
        decrypted: caesarPlain,
        roundtripOk: caesarPlain === sampleText,
        durationMs: caesarMs,
        vulnerability: "Hanya 25 kemungkinan kunci; dapat dibobol dalam < 1 milidetik lewat brute-force.",
        bruteForceSample: caesarBrutePreview,
        topFrequency: frequencyTop5(caesarCipher),
      },
      vigenere: {
        name: `Vigenère Cipher (kunci "${normalizedKey}")`,
        ciphertext: vigCipher,
        decrypted: vigPlain,
        roundtripOk: vigPlain === sampleText,
        durationMs: vigMs,
        vulnerability: "Struktur spasi/angka tetap terlihat & rentan analisis Kasiski / frekuensi bila kunci pendek.",
        topFrequency: frequencyTop5(vigCipher),
      },
    },
    modern: {
      name: "AES-256-GCM (Authenticated Encryption)",
      ciphertext: aesCipher1,
      secondRunCiphertext: aesCipher2,
      nonDeterministicIv: aesCipher1 !== aesCipher2,
      tamperDetected,
      decrypted: aesPlain,
      roundtripOk: aesPlain === sampleText,
      durationMs: aesMs,
      strength: "Kunci 256-bit, IV acak 12-byte setiap enkripsi, dan AuthTag 128-bit yang langsung menolak manipulasi 1 bit.",
    },
    hybrid: {
      name: "Kombinasi Super-Encryption (Vigenère → AES-256-GCM)",
      stage1ClassicCipher: stage1Classic,
      stage2FinalCipher: stage2HybridCipher,
      decrypted: decStage1,
      roundtripOk: decStage1 === sampleText,
      durationMs: hybridMs,
      note: "Menggabungkan substitusi polialfabetik klasik sebagai lapisan praproses lalu dibungkus AES-256-GCM agar tahan analisis frekuensi sekaligus memiliki integritas AuthTag.",
    },
    comparison: [
      {
        method: "Klasik (Caesar / Vigenère)",
        confidentiality: "Rendah (rentan brute-force & analisis frekuensi)",
        integrity: "Tidak ada (manipulasi tidak terdeteksi)",
        randomizedIv: "Tidak (teks sama → hasil sama)",
        suitableForPii: "TIDAK — hanya demo edukasi",
      },
      {
        method: "Modern (AES-256-GCM)",
        confidentiality: "Tinggi (standar industri 256-bit)",
        integrity: "Ya (AuthTag 128-bit anti-tamper)",
        randomizedIv: "Ya (IV acak 12-byte tiap enkripsi)",
        suitableForPii: "YA — dipakai untuk NIK & No. KK asli",
      },
      {
        method: "Kombinasi (Vigenère + AES-256-GCM)",
        confidentiality: "Tinggi (ditopang lapisan AES-256-GCM)",
        integrity: "Ya (dari AuthTag AES-256-GCM)",
        randomizedIv: "Ya (dari lapisan AES-256-GCM)",
        suitableForPii: "Eksperimen / pembelajaran (AES-256-GCM saja sudah optimal di produksi)",
      },
    ],
  };
}
