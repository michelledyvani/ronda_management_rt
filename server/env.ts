import "dotenv/config";

const NODE_ENV = process.env.NODE_ENV ?? "development";
export const IS_PROD = NODE_ENV === "production";

function reqSecret(name: string, devFallback: string): string {
  const v = process.env[name]?.trim();
  if (IS_PROD) {
    if (!v || v === devFallback || v.length < 16) {
      throw new Error(`Environment variable ${name} wajib diisi dengan nilai rahasia yang kuat saat NODE_ENV=production.`);
    }
    return v;
  }
  return v || devFallback;
}

export const ENV = {
  NODE_ENV,
  PORT: Number(process.env.PORT ?? 4000),
  JWT_SECRET: reqSecret("JWT_SECRET", "dev-jwt-secret-change-me-aaaaaaaaaaaaaaaaaaaa"),
  REFRESH_SECRET: reqSecret("REFRESH_SECRET", "dev-refresh-secret-change-me-bbbbbbbbbbbb"),
  // 32 bytes hex. Dev fallback hanya untuk development lokal.
  NIK_ENCRYPTION_KEY: reqSecret(
    "NIK_ENCRYPTION_KEY",
    "0000000000000000000000000000000000000000000000000000000000000000",
  ),
  BLIND_INDEX_HMAC_KEY: reqSecret("BLIND_INDEX_HMAC_KEY", "dev-blind-index-key-cccc"),
  QR_SIGNING_SECRET: reqSecret("QR_SIGNING_SECRET", "dev-qr-secret-dddd"),
  DATABASE_FILE: process.env.DATABASE_FILE ?? "data/rt.db",
  RESEND_API_KEY: process.env.RESEND_API_KEY ?? "",
  RESEND_FROM: process.env.RESEND_FROM?.trim() || "RONDA <onboarding@resend.dev>",
  OTP_RECIPIENT_OVERRIDE: process.env.OTP_RECIPIENT_OVERRIDE?.trim() || "",
};
