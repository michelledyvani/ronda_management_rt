import "dotenv/config";

function req(name: string, fallback?: string): string {
  const v = process.env[name] ?? fallback;
  if (v === undefined) {
    throw new Error(`Environment variable ${name} is required`);
  }
  return v;
}

export const ENV = {
  NODE_ENV: process.env.NODE_ENV ?? "development",
  PORT: Number(process.env.PORT ?? 4000),
  JWT_SECRET: req("JWT_SECRET", "dev-jwt-secret-change-me-aaaaaaaaaaaaaaaaaaaa"),
  REFRESH_SECRET: req("REFRESH_SECRET", "dev-refresh-secret-change-me-bbbbbbbbbbbb"),
  // 32 bytes hex. Dev fallback is all-zero; replace in production.
  NIK_ENCRYPTION_KEY: req(
    "NIK_ENCRYPTION_KEY",
    "0000000000000000000000000000000000000000000000000000000000000000",
  ),
  BLIND_INDEX_HMAC_KEY: req("BLIND_INDEX_HMAC_KEY", "dev-blind-index-key-cccc"),
  QR_SIGNING_SECRET: req("QR_SIGNING_SECRET", "dev-qr-secret-dddd"),
  DATABASE_FILE: process.env.DATABASE_FILE ?? "data/rt.db",
  RESEND_API_KEY: process.env.RESEND_API_KEY ?? "",
};

export const IS_PROD = ENV.NODE_ENV === "production";
