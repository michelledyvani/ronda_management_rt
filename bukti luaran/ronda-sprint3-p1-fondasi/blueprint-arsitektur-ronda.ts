/**
 * blueprint-arsitektur-ronda.ts — Ringkasan Fondasi Teknis Backend RONDA (Sprint 3 Pekan 1)
 * Menyelaraskan: Express.js + TypeScript + Zod + SQLite (sql.js) + Helmet + CORS + Magic Bytes
 * Referensi implementasi asli RONDA: server/index.ts, server/db.ts, server/upload.ts
 */

import express from "express";
import helmet from "helmet";
import cors from "cors";
import { z } from "zod";

// 1. Contoh Skema Validasi Input dengan Zod (Pendaftaran Warga via Kode Undangan)
export const registerResidentSchema = z.object({
  inviteCode: z.string().trim().min(6, "Kode undangan tidak valid"),
  fullName: z.string().trim().min(3, "Nama lengkap minimal 3 karakter"),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal lahir YYYY-MM-DD"),
  familyMemberInput: z.string().trim().min(2, "Nama anggota keluarga wajib diisi"),
  email: z.string().trim().email("Format email tidak valid"),
  password: z.string().min(15, "Kata sandi minimal 15 karakter"),
});

// 2. Validasi Upload Berbasis Magic Bytes Biner (Anti File Spoofing / SVG-JS Injection)
const ALLOWED_MIMES = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB

export function detectMagicMime(buf: Buffer): string | null {
  if (buf.length < 4) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";       // JPEG
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "image/png"; // PNG
  if (buf.length >= 12 && buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") {
    return "image/webp";                                                                // WebP
  }
  if (buf.subarray(0, 5).toString("ascii") === "%PDF-") return "application/pdf";       // PDF
  return null;
}

export function validateStrictUpload(declaredMime: string, base64Body: string) {
  const buf = Buffer.from(base64Body, "base64");
  if (buf.length === 0 || buf.length > MAX_UPLOAD_BYTES) {
    return { ok: false as const, error: "Ukuran berkas tidak valid (maksimal 2 MB)." };
  }
  const actualMime = detectMagicMime(buf);
  if (!actualMime || !ALLOWED_MIMES.has(actualMime) || actualMime !== declaredMime) {
    return { ok: false as const, error: "Isi biner berkas tidak cocok dengan tipe MIME yang diizinkan." };
  }
  return { ok: true as const, mime: actualMime, size: buf.length };
}

// 3. Pipeline Keamanan & Registrasi 6 Kelompok Router Utama RONDA
export function createRondaApp(routers: Record<string, express.Router>) {
  const app = express();
  app.set("trust proxy", 1);

  // Header HTTP aman (CSP, nosniff, frameguard) & CORS whitelist pengembangan lokal
  app.use(helmet({ crossOriginEmbedderPolicy: false }));
  app.use(cors({ origin: "http://localhost:5173", credentials: true }));
  app.use(express.json({ limit: "4mb" }));

  // 6 Kelompok Endpoint Inti Backend RONDA
  app.use("/api/auth", routers.auth);           // 1. Auth (Login tunggal, OTP, 2FA PIN, Reset)
  app.use("/api/residents", routers.residents); // 2. Warga & KK (Verifikasi, Anggota Keluarga, IAM)
  app.use("/api/dues", routers.dues);           // 3. Iuran & Kas (Tagihan, Bukti Bayar, Kantong Kas)
  app.use("/api/services", routers.services);   // 4. Layanan (Aduan Anonim, Aspirasi, Surat QR)
  app.use("/api/events", routers.events);       // 5. Kegiatan & Pengumuman (Presensi QR, Notulensi)
  app.use("/api/admin", routers.admin);         // 6. Admin & Audit (Log Hash-Chain, Lockdown, Backup)

  return app;
}
