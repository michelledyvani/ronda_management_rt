import { ENV } from "./env.ts";

export type OtpPurpose =
  | "login_2fa"
  | "register"
  | "RESET_PASSWORD"
  | "CHANGE_PASSWORD";

export interface SendOtpEmailParams {
  to: string;
  code: string;
  purpose: OtpPurpose;
  recipientName?: string | null;
}

export interface SendOtpResult {
  sent: boolean;
  skipped?: boolean;
  error?: string;
}

const PURPOSE_META: Record<OtpPurpose, { subject: string; heading: string; desc: string }> = {
  login_2fa: {
    subject: "Kode OTP 2FA Login Pengurus RT — RONDA",
    heading: "Verifikasi Login Pengurus RT",
    desc: "Gunakan kode OTP 6 digit berikut bersama PIN Otorisasi Anda untuk menyelesaikan proses masuk.",
  },
  register: {
    subject: "Kode OTP Pendaftaran Warga — RONDA",
    heading: "Verifikasi Pendaftaran Akun Warga",
    desc: "Masukkan kode OTP 6 digit berikut untuk menyelesaikan pendaftaran akun RONDA Anda.",
  },
  RESET_PASSWORD: {
    subject: "Kode OTP Reset Kata Sandi — RONDA",
    heading: "Permintaan Reset Kata Sandi",
    desc: "Masukkan kode OTP 6 digit berikut untuk mengatur ulang kata sandi akun RONDA Anda.",
  },
  CHANGE_PASSWORD: {
    subject: "Kode OTP Ganti Kata Sandi — RONDA",
    heading: "Konfirmasi Perubahan Kata Sandi",
    desc: "Masukkan kode OTP 6 digit berikut untuk mengonfirmasi perubahan kata sandi akun Anda.",
  },
};

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/**
 * Mengirim kode OTP 6 digit melalui Resend HTTP API (tanpa dependensi tambahan).
 * - Jika `RESEND_API_KEY` kosong, pengiriman dilewati tanpa error (mode dev lokal).
 * - Jika `OTP_RECIPIENT_OVERRIDE` diisi (mis. untuk akun demo `@rt.local` di tier gratis Resend),
 *   email diarahkan ke alamat override tersebut sambil tetap mencantumkan akun tujuan asli di isi email.
 */
export async function sendOtpEmail(params: SendOtpEmailParams): Promise<SendOtpResult> {
  const apiKey = ENV.RESEND_API_KEY.trim();
  if (!apiKey) {
    return { sent: false, skipped: true };
  }

  const meta = PURPOSE_META[params.purpose];
  const targetTo = ENV.OTP_RECIPIENT_OVERRIDE || params.to;
  const greeting = params.recipientName ? `Halo ${escapeHtml(params.recipientName)},` : "Halo,";
  const accountNote =
    ENV.OTP_RECIPIENT_OVERRIDE && ENV.OTP_RECIPIENT_OVERRIDE.toLowerCase() !== params.to.toLowerCase()
      ? `<p style="font-size:12px;color:#64748b;margin:12px 0 0;">Akun tujuan: <strong>${escapeHtml(params.to)}</strong> (dialihkan via OTP_RECIPIENT_OVERRIDE)</p>`
      : "";

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;background:#FAF8F5;border:1px solid #e5e7eb;border-radius:12px;color:#1f2937;">
      <div style="font-size:13px;font-weight:700;color:#175B49;letter-spacing:0.06em;text-transform:uppercase;">RONDA · Portal RT Digital</div>
      <h2 style="margin:8px 0 12px;font-size:20px;color:#111827;">${meta.heading}</h2>
      <p style="margin:0 0 12px;font-size:14px;line-height:1.6;">${greeting}</p>
      <p style="margin:0 0 20px;font-size:14px;line-height:1.6;">${meta.desc}</p>
      <div style="background:#ffffff;border:2px dashed #175B49;border-radius:10px;padding:16px;text-align:center;margin:0 0 20px;">
        <div style="font-size:32px;font-weight:700;letter-spacing:0.35em;color:#175B49;font-family:monospace;">${escapeHtml(params.code)}</div>
      </div>
      <p style="margin:0;font-size:13px;color:#4b5563;">Kode ini berlaku selama <strong>5 menit</strong> (maksimal 5× percobaan salah). Jangan bagikan kode ini kepada siapa pun.</p>
      ${accountNote}
    </div>
  `.trim();

  const text = [
    `RONDA · Portal RT Digital`,
    meta.heading,
    "",
    meta.desc,
    `Kode OTP: ${params.code}`,
    `Akun: ${params.to}`,
    "Berlaku 5 menit (maksimal 5x salah). Jangan bagikan kode ini kepada siapa pun.",
  ].join("\n");

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: ENV.RESEND_FROM,
        to: [targetTo],
        subject: meta.subject,
        html,
        text,
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      const bodyText = await res.text().catch(() => "");
      const errMsg = `Resend HTTP ${res.status}: ${bodyText.slice(0, 200)}`;
      console.error(`[MAILER] Gagal kirim OTP (${params.purpose}) ke ${targetTo}: ${errMsg}`);
      return { sent: false, error: errMsg };
    }

    return { sent: true };
  } catch (err: any) {
    const errMsg = err?.message ?? String(err);
    console.error(`[MAILER] Error jaringan saat kirim OTP (${params.purpose}) ke ${targetTo}: ${errMsg}`);
    return { sent: false, error: errMsg };
  }
}
