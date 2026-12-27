# ==============================================================================
# CONTOH DOCKERFILE SEDERHANA UNTUK APLIKASI WEB NODE.JS + REACT (MODUL 7)
# ==============================================================================

# 1. Base Image ringan berbasis Alpine Linux dengan Node.js 20 LTS
FROM node:20-alpine

# 2. Tentukan folder kerja utama di dalam container
WORKDIR /app

# 3. Salin daftar dependensi terlebih dahulu agar Docker bisa memanfaatkan layer cache
COPY package*.json ./

# 4. Instal dependensi secara bersih & deterministik sesuai package-lock.json
RUN npm ci

# 5. Salin seluruh kode sumber aplikasi (file sensitif disaring lewat .dockerignore)
COPY . .

# 6. Bangun aset produksi frontend (mis. Vite / React build)
RUN npm run build

# 7. Atur environment produksi & dokumentasikan port layanan
ENV NODE_ENV=production
EXPOSE 5000

# 8. Perintah utama saat container dijalankan
CMD ["npm", "start"]
