import express from "express";
import helmet from "helmet";
import cors from "cors";
import compression from "compression";
import cookieParser from "cookie-parser";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { ENV, IS_PROD } from "./env.ts";
import { initDb, initSchema } from "./db.ts";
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
    contentSecurityPolicy: false, // SPA + inline styles; aktifkan CSP ketat di produksi sesuai kebutuhan.
    crossOriginEmbedderPolicy: false,
  }),
);
app.use(compression());
app.use(express.json({ limit: "2mb" }));
app.use(cookieParser());
if (!IS_PROD) app.use(cors({ origin: "http://localhost:5173", credentials: true }));

app.get("/api/health", (_req, res) => res.json({ ok: true, env: ENV.NODE_ENV, time: Date.now() }));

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

app.use("/api", (_req, res) => res.status(404).json({ error: "Endpoint tidak ditemukan" }));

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

app.listen(ENV.PORT, () => {
  console.log(`\n  Sistem Manajemen RT Digital`);
  console.log(`  API berjalan di http://localhost:${ENV.PORT}  (${ENV.NODE_ENV})`);
  if (!IS_PROD) console.log(`  Frontend dev  : http://localhost:5173\n`);
  else console.log(`  Buka          : http://localhost:${ENV.PORT}\n`);
});
