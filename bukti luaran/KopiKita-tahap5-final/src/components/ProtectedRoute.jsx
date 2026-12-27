/**
 * src/components/ProtectedRoute.jsx — Pelindung Halaman Berbasis JWT (Redux authSlice)
 * Jika pengguna belum login (token kosong), otomatis diarahkan ke /login dengan menyimpan rute tujuan.
 */

import { Navigate, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import { selectIsAuthenticated } from "../store/authSlice";

export default function ProtectedRoute({ children }) {
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const location = useLocation();

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname }}
      />
    );
  }

  return children;
}
