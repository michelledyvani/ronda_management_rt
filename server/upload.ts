/**
 * Validasi terpusat untuk unggahan gambar & lampiran berbasis Data URL / base64.
 * Menolak SVG/HTML/JS, memastikan MIME header cocok dengan magic bytes biner asli,
 * dan membatasi ukuran berkas.
 */

const ALLOWED_IMAGE_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
const ALLOWED_ATTACHMENT_MIMES = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_ATTACHMENT_BYTES = 2 * 1024 * 1024; // 2 MB

function detectMagicMime(buf: Buffer): string | null {
  if (buf.length < 4) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "image/png";
  // WebP: RIFF....WEBP
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  // PDF: %PDF-
  if (buf.subarray(0, 5).toString("ascii") === "%PDF-") return "application/pdf";
  return null;
}

function parseDataUrl(raw: string): { mime: string | null; b64: string } {
  const m = raw.match(/^data:([^;,\s]+);base64,([A-Za-z0-9+/=\r\n]+)$/);
  if (m) return { mime: m[1].trim().toLowerCase(), b64: m[2].replace(/\s+/g, "") };
  return { mime: null, b64: "" };
}

/** Validasi data URL foto (hanya JPEG, PNG, WebP asli — menolak SVG, HTML, teks biasa). */
export function validateImageDataUrl(
  raw?: string | null,
  options: { required?: boolean; maxBytes?: number; fieldLabel?: string } = {},
): { ok: true; data: string | null; mime: string | null } | { ok: false; error: string } {
  const label = options.fieldLabel ?? "Foto";
  const maxBytes = options.maxBytes ?? MAX_IMAGE_BYTES;
  const trimmed = String(raw ?? "").trim();
  if (!trimmed) {
    if (options.required) return { ok: false, error: `${label} wajib dilampirkan.` };
    return { ok: true, data: null, mime: null };
  }
  const { mime, b64 } = parseDataUrl(trimmed);
  if (!mime || !b64) {
    return { ok: false, error: `${label} harus berupa berkas gambar yang valid (JPG, PNG, atau WebP).` };
  }
  if (!ALLOWED_IMAGE_MIMES.has(mime)) {
    return { ok: false, error: `Format ${label.toLowerCase()} tidak didukung. Gunakan JPG, PNG, atau WebP.` };
  }
  const buf = Buffer.from(b64, "base64");
  if (buf.length === 0) return { ok: false, error: `${label} kosong atau rusak.` };
  if (buf.length > maxBytes) {
    return { ok: false, error: `Ukuran ${label.toLowerCase()} melebihi batas maksimal ${Math.round(maxBytes / (1024 * 1024))} MB.` };
  }
  const detected = detectMagicMime(buf);
  if (!detected || !ALLOWED_IMAGE_MIMES.has(detected)) {
    return { ok: false, error: `Isi berkas ${label.toLowerCase()} bukan gambar JPG, PNG, atau WebP yang sah.` };
  }
  if (detected !== mime) {
    return { ok: false, error: `Format ${label.toLowerCase()} tidak sesuai dengan isi berkas.` };
  }
  return { ok: true, data: `data:${detected};base64,${b64}`, mime: detected };
}

/** Validasi lampiran surat (hanya JPG, PNG, WebP, atau PDF asli — kecocokan MIME & magic bytes wajib). */
export function validateAttachmentStrict(
  name?: string | null,
  declaredMime?: string | null,
  rawData?: string | null,
): { ok: true; name: string | null; mime: string | null; data: string | null } | { ok: false; error: string } {
  const trimmed = String(rawData ?? "").trim();
  if (!trimmed) return { ok: true, name: null, mime: null, data: null };

  const cleanDeclared = String(declaredMime ?? "").trim().toLowerCase();
  const parsed = parseDataUrl(trimmed);
  if (!parsed.mime || !parsed.b64) {
    return { ok: false, error: "Format lampiran tidak valid. Unggah berkas JPG, PNG, WebP, atau PDF." };
  }
  if (cleanDeclared && cleanDeclared !== parsed.mime) {
    return { ok: false, error: "Tipe lampiran tidak sesuai dengan isi berkas." };
  }
  if (!ALLOWED_ATTACHMENT_MIMES.has(parsed.mime)) {
    return { ok: false, error: "Format lampiran tidak didukung. Gunakan JPG, PNG, WebP, atau PDF." };
  }

  const buf = Buffer.from(parsed.b64, "base64");
  if (buf.length === 0) return { ok: false, error: "Berkas lampiran kosong atau rusak." };
  if (buf.length > MAX_ATTACHMENT_BYTES) {
    return { ok: false, error: "Ukuran lampiran melebihi batas maksimal 2 MB." };
  }

  const detected = detectMagicMime(buf);
  if (!detected || !ALLOWED_ATTACHMENT_MIMES.has(detected) || detected !== parsed.mime) {
    return { ok: false, error: "Isi lampiran tidak sesuai dengan tipe berkas yang diizinkan (JPG, PNG, WebP, PDF)." };
  }

  // Bersihkan nama berkas dari karakter berbahaya (HTML/path traversal)
  const safeName = String(name ?? "lampiran")
    .replace(/[<>"'`/\\]/g, "_")
    .trim()
    .slice(0, 120) || "lampiran";

  return {
    ok: true,
    name: safeName,
    mime: detected,
    data: `data:${detected};base64,${parsed.b64}`,
  };
}
