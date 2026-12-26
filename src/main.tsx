import React, { useEffect } from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import "./index.css";
import { useAuth } from "./store/auth";
import { Toaster, Spinner } from "./components/ui";
import { Layout } from "./components/Layout";

import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Register from "./pages/Register";
import PendingGate from "./pages/PendingGate";

import WargaHome from "./pages/warga/Home";
import WargaKas from "./pages/warga/Kas";
import WargaLayanan from "./pages/warga/Layanan";
import WargaKegiatan from "./pages/warga/Kegiatan";
import WargaKalender from "./pages/warga/Kalender";
import WargaNotulen from "./pages/warga/Notulen";
import WargaProfil from "./pages/warga/Profil";

import KetuaDashboard from "./pages/ketua/Dashboard";
import KetuaWarga from "./pages/ketua/Warga";
import KetuaToken from "./pages/ketua/Token";
import KetuaIuran from "./pages/ketua/Iuran";
import KetuaKas from "./pages/ketua/Kas";
import KetuaLayanan from "./pages/ketua/Layanan";
import KetuaKegiatan from "./pages/ketua/Kegiatan";
import KetuaKalender from "./pages/ketua/Kalender";
import KetuaAudit from "./pages/ketua/Audit";
import KetuaProfil from "./pages/ketua/Profil";

function Protected({ role, children }: { role?: "warga" | "ketua"; children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <FullSpinner />;
  if (!user) return <Navigate to="/masuk" replace state={{ from: loc.pathname }} />;
  // Warga PENDING tetap boleh masuk portal (mode pratinjau + product tour).
  if (role && user.role !== role) return <Navigate to={user.role === "ketua" ? "/rt" : "/app"} replace />;
  return <>{children}</>;
}

function FullSpinner() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-cream">
      <Spinner label="Menyiapkan portal..." />
    </div>
  );
}

function App() {
  const { bootstrap, loading } = useAuth();
  useEffect(() => { bootstrap(); }, [bootstrap]);
  if (loading) return <FullSpinner />;
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/masuk" element={<Login />} />
      <Route path="/daftar" element={<Register />} />
      <Route path="/pending" element={<PendingGate />} />

      <Route element={<Protected role="warga"><Layout /></Protected>}>
        <Route path="/app" element={<WargaHome />} />
        <Route path="/app/kas" element={<WargaKas />} />
        <Route path="/app/layanan" element={<WargaLayanan />} />
        <Route path="/app/kegiatan" element={<WargaKegiatan />} />
        <Route path="/app/kalender" element={<WargaKalender />} />
        <Route path="/app/notulen" element={<WargaNotulen />} />
        <Route path="/app/profil" element={<WargaProfil />} />
      </Route>

      <Route element={<Protected role="ketua"><Layout /></Protected>}>
        <Route path="/rt" element={<KetuaDashboard />} />
        <Route path="/rt/warga" element={<KetuaWarga />} />
        <Route path="/rt/token" element={<KetuaToken />} />
        <Route path="/rt/iuran" element={<KetuaIuran />} />
        <Route path="/rt/kas" element={<KetuaKas />} />
        <Route path="/rt/layanan" element={<KetuaLayanan />} />
        <Route path="/rt/kegiatan" element={<KetuaKegiatan />} />
        <Route path="/rt/kalender" element={<KetuaKalender />} />
        <Route path="/rt/audit" element={<KetuaAudit />} />
        <Route path="/rt/profil" element={<KetuaProfil />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
      <Toaster />
    </BrowserRouter>
  </React.StrictMode>,
);
