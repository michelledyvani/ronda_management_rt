/**
 * src/App.jsx — Router Utama KopiKita Tahap 5 (Final)
 * Menghubungkan LoginPage, KatalogPage, dan KeranjangPage dengan ProtectedRoute & Redux Toolkit.
 */

import { BrowserRouter, Routes, Route, Navigate, NavLink } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import ProtectedRoute from "./components/ProtectedRoute";
import LoginPage from "./pages/LoginPage";
import KatalogPage from "./pages/KatalogPage";
import KeranjangPage from "./pages/KeranjangPage";
import { logout, selectAuthUser, selectIsAuthenticated } from "./store/authSlice";
import { selectCartTotalItems } from "./store/cartSlice";

function Navbar() {
  const isAuth = useSelector(selectIsAuthenticated);
  const user = useSelector(selectAuthUser);
  const totalItems = useSelector(selectCartTotalItems);
  const dispatch = useDispatch();

  return (
    <header className="navbar">
      <div className="brand">☕ KopiKita <span>Tahap 5 Final</span></div>
      <nav className="nav-links">
        {isAuth ? (
          <>
            <NavLink to="/katalog">Katalog</NavLink>
            <NavLink to="/keranjang">Keranjang ({totalItems})</NavLink>
            <span className="user-pill">{user?.name || "Pengguna"}</span>
            <button type="button" className="btn-logout" onClick={() => dispatch(logout())}>
              Keluar
            </button>
          </>
        ) : (
          <NavLink to="/login">Masuk</NavLink>
        )}
      </nav>
    </header>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Navbar />
      <main className="container">
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/katalog"
            element={
              <ProtectedRoute>
                <KatalogPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/keranjang"
            element={
              <ProtectedRoute>
                <KeranjangPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/katalog" replace />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}
