/**
 * server.js — Entry Point Contoh Backend REST API Portal Desa (Async 8)
 */

const express = require("express");
const cors = require("cors");
const pengumumanRoutes = require("./routes/pengumumanRoutes");

const app = express();
const PORT = process.env.PORT || 5050;

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "REST API Portal Desa (Tugas Kelompok Async 8)",
    contohEndpoint: "/api/pengumuman",
  });
});

app.use("/api/pengumuman", pengumumanRoutes);

if (require.main === module) {
  app.listen(PORT, () => console.log(`Portal Desa API berjalan di http://localhost:${PORT}`));
}

module.exports = app;
