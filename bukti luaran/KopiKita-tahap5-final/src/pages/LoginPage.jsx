/**
 * src/pages/LoginPage.jsx — Halaman Masuk JWT terhubung ke POST /api/auth/login
 */

import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import api from "../services/api";
import { loginSuccess, setAuthError } from "../store/authSlice";

export default function LoginPage() {
  const [email, setEmail] = useState("admin@kopikita.id");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const error = useSelector((state) => state.auth.error);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const from = location.state?.from || "/katalog";
  const isExpired = new URLSearchParams(location.search).get("expired") === "1";

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      return dispatch(setAuthError("Email dan kata sandi wajib diisi."));
    }

    setLoading(true);
    dispatch(setAuthError(null));

    try {
      const { data } = await api.post("/auth/login", {
        email: email.trim(),
        password,
      });
      dispatch(loginSuccess({ token: data.token, user: data.user }));
      navigate(from, { replace: true });
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        "Gagal terhubung ke KopiKita-backend (pastikan server berjalan di http://localhost:5000).";
      dispatch(setAuthError(msg));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-wrap">
      <form className="card login-card" onSubmit={handleSubmit}>
        <span className="eyebrow">KOPIKITA TAHAP 5 · AUTENTIKASI JWT</span>
        <h1>Masuk ke Portal KopiKita</h1>
        <p className="sub">
          Token JWT dari <code>POST /api/auth/login</code> otomatis disimpan di Redux &amp; disisipkan oleh Axios Interceptor.
        </p>

        {isExpired && (
          <div className="alert-warn">
            Sesi berakhir (HTTP 401). Silakan masuk kembali untuk melanjutkan.
          </div>
        )}
        {error && <div className="alert-err">{error}</div>}

        <label className="field">
          <span>Email</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@kopikita.id"
          />
        </label>

        <label className="field">
          <span>Kata Sandi</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Masukkan kata sandi backend"
          />
        </label>

        <button type="submit" className="btn-primary" disabled={loading}>
          {loading ? "Memverifikasi..." : "Masuk & Ambil Token JWT"}
        </button>
      </form>
    </div>
  );
}
