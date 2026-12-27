import express from "express";
import helmet from "helmet";
import cors from "cors";
import compression from "compression";
import cookieParser from "cookie-parser";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { ENV, IS_PROD } from "./env.ts";
import { initDb, initSchema, db } from "./db.ts";
import { apiLimiter, lockdownGuard } from "./middleware.ts";
import { authRouter } from "./routes/auth.ts";
import { residentsRouter } from "./routes/residents.ts";
import { duesRouter } from "./routes/dues.ts";
import { servicesRouter } from "./routes/services.ts";
import { eventsRouter } from "./routes/events.ts";
import { sieRouter } from "./routes/sie.ts";
import { adminRouter } from "./routes/admin.ts";
import { publicRouter, meRouter } from "./routes/common.ts";

await initDb();
initSchema();

const app = express();
app.set("trust proxy", 1);
app.use(
  helmet({
    contentSecurityPolicy: IS_PROD
      ? {
          directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
            fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
            imgSrc: ["'self'", "data:", "blob:"],
            connectSrc: ["'self'"],
            frameSrc: ["'self'", "https://*.streamlit.app"],
            objectSrc: ["'none'"],
            baseUri: ["'self'"],
          },
        }
      : false,
    crossOriginEmbedderPolicy: false,
  }),
);
app.use(compression());
app.use(express.json({ limit: "4mb" }));
app.use(cookieParser());
if (!IS_PROD) app.use(cors({ origin: "http://localhost:5173", credentials: true }));

// Redirect HTTP -> HTTPS saat produksi di balik reverse proxy (kecuali localhost untuk pengujian lokal).
if (IS_PROD) {
  app.use((req, res, next) => {
    const proto = String(req.headers["x-forwarded-proto"] ?? "").split(",")[0].trim().toLowerCase();
    const host = String(req.headers.host ?? "").toLowerCase();
    const isLocalHost = host.startsWith("localhost") || host.startsWith("127.0.0.1");
    if (proto && proto !== "https" && !isLocalHost) {
      return res.redirect(301, `https://${req.headers.host}${req.originalUrl}`);
    }
    next();
  });
}

// Pertahanan CSRF berlapis (defense-in-depth): validasi Origin/Referer pada endpoint berbasis refresh cookie.
app.use(["/api/auth/refresh", "/api/auth/logout"], (req, res, next) => {
  if (req.method !== "POST") return next();
  const origin = req.headers.origin;
  if (!origin) return next();
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const reqHost = String(req.headers.host ?? "").toLowerCase();
    const devAllowed = !IS_PROD && (originHost === "localhost:5173" || originHost === "127.0.0.1:5173");
    if (originHost !== reqHost && !devAllowed) {
      return res.status(403).json({ error: "Permintaan lintas asal ditolak demi perlindungan CSRF." });
    }
  } catch {
    return res.status(403).json({ error: "Header asal permintaan tidak valid." });
  }
  next();
});

app.get("/api/health", (_req, res) => res.json({ ok: true, env: ENV.NODE_ENV, time: Date.now() }));

// Dokumentasi REST API OpenAPI 3.0 (YAML + halaman pratinjau lokal)
const docsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "docs");
app.get("/api/openapi.yaml", (_req, res) => {
  const specPath = path.join(docsDir, "openapi.yaml");
  if (!fs.existsSync(specPath)) return res.status(404).json({ error: "Spesifikasi OpenAPI belum tersedia." });
  res.type("text/yaml; charset=utf-8").sendFile(specPath);
});
app.get("/api/docs", (_req, res) => {
  const specPath = path.join(docsDir, "openapi.yaml");
  const yamlText = fs.existsSync(specPath) ? fs.readFileSync(specPath, "utf8") : "";
  const escaped = yamlText.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  res.type("text/html; charset=utf-8").send(`<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>Dokumentasi REST API — RONDA RT Digital</title>
<style>body{font-family:system-ui,sans-serif;max-width:960px;margin:28px auto;padding:0 20px;background:#faf8f5;color:#1c211e}
h1{color:#175b49;margin-bottom:4px}p{color:#515751}a{color:#175b49;font-weight:600}
pre{background:#fff;border:1px solid #e6e2dc;border-radius:12px;padding:16px;overflow:auto;font-size:12.5px;line-height:1.5}</style>
</head><body><h1>Dokumentasi REST API — RONDA RT Digital (OpenAPI 3.0)</h1>
<p>Unduh spesifikasi mentah: <a href="/api/openapi.yaml">/api/openapi.yaml</a> · Koleksi Postman tersedia di <code>postman/collections/rt-digital.postman_collection.json</code>.</p>
<pre>${escaped}</pre></body></html>`);
});

app.use("/api", apiLimiter);
app.use("/api", lockdownGuard);

app.use("/api/auth", authRouter);
app.use("/api/public", publicRouter);
app.use("/api/me", meRouter);
app.use("/api/residents", residentsRouter);
app.use("/api/dues", duesRouter);
app.use("/api/services", servicesRouter);
app.use("/api/events", eventsRouter);
app.use("/api/sie", sieRouter);
app.use("/api/admin", adminRouter);

app.use("/api", (_req, res) => res.status(404).json({ error: "Layanan yang diminta tidak ditemukan." }));

// ---- Static frontend (produksi) ----
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, "..", "dist");
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get("*", (_req, res) => res.sendFile(path.join(distDir, "index.html")));
} else if (IS_PROD) {
  app.get("*", (_req, res) =>
    res.status(503).send("Frontend belum di-build. Jalankan: npm run build"),
  );
}

// Error handler terakhir.
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ error: "Kesalahan server internal" });
});

const server = app.listen(ENV.PORT, () => {
  console.log(`\n  Sistem Manajemen RT Digital`);
  console.log(`  API berjalan di http://localhost:${ENV.PORT}  (${ENV.NODE_ENV})`);
  if (!IS_PROD) console.log(`  Frontend dev  : http://localhost:5173\n`);
  else console.log(`  Buka          : http://localhost:${ENV.PORT}\n`);
});

function gracefulShutdown() {
  try {
    db.close();
  } catch {
    // ignore
  }
  server.close(() => process.exit(0));
}
process.on("SIGINT", gracefulShutdown);
process.on("SIGTERM", gracefulShutdown);
