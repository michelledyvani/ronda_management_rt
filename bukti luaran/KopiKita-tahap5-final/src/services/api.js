/**
 * src/services/api.js — Konfigurasi Instance Axios + JWT Request/Response Interceptor
 * Menghubungkan Frontend React (http://localhost:5173) ke KopiKita-backend (http://localhost:5000/api).
 */

import axios from "axios";

export const TOKEN_KEY = "kopikita_jwt";
export const USER_KEY = "kopikita_user";

// Callback opsional agar interceptor 401 dapat me-reset Redux authSlice tanpa circular import
let unauthorizedHandler = null;
export function registerUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api",
  timeout: 10000,
  headers: {
    "Content-Type": "application/json",
  },
});

// 1. REQUEST INTERCEPTOR: Sisipkan token JWT otomatis di header Authorization
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// 2. RESPONSE INTERCEPTOR: Tangani HTTP 401 (Token kosong/kedaluwarsa/tidak sah)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    if (status === 401) {
      // Hapus sesi lokal yang sudah tidak berlaku
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);

      // Sinkronkan state Redux authSlice jika handler terdaftar
      if (typeof unauthorizedHandler === "function") {
        unauthorizedHandler();
      }

      // Arahkan pengguna kembali ke halaman /login (hindari loop jika sudah di /login)
      if (typeof window !== "undefined" && window.location.pathname !== "/login") {
        window.location.assign("/login?expired=1");
      }
    }
    return Promise.reject(error);
  }
);

export default api;
