import React, { Suspense, lazy, useEffect } from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import "./index.css";
import { useAuth } from "./store/auth";
import { Toaster, Spinner, Button, Card } from "./components/ui";
import { Layout } from "./components/Layout";

const Landing = lazy(() => import("./pages/Landing"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const PendingGate = lazy(() => import("./pages/PendingGate"));
const VerifyLetter = lazy(() => import("./pages/VerifyLetter"));
const DemoKriptografi = lazy(() => import("./pages/DemoKriptografi"));

const WargaHome = lazy(() => import("./pages/warga/Home"));
const WargaKas = lazy(() => import("./pages/warga/Kas"));
const WargaLayanan = lazy(() => import("./pages/warga/Layanan"));
const WargaKegiatan = lazy(() => import("./pages/warga/Kegiatan"));
const WargaKalender = lazy(() => import("./pages/warga/Kalender"));
const WargaNotulen = lazy(() => import("./pages/warga/Notulen"));
const WargaProfil = lazy(() => import("./pages/warga/Profil"));

const KetuaDashboard = lazy(() => import("./pages/ketua/Dashboard"));
const KetuaWarga = lazy(() => import("./pages/ketua/Warga"));
const KetuaToken = lazy(() => import("./pages/ketua/Token"));
const KetuaIuran = lazy(() => import("./pages/ketua/Iuran"));
const KetuaKas = lazy(() => import("./pages/ketua/Kas"));
const KetuaLayanan = lazy(() => import("./pages/ketua/Layanan"));
const KetuaKegiatan = lazy(() => import("./pages/ketua/Kegiatan"));
const KetuaKalender = lazy(() => import("./pages/ketua/Kalender"));
const KetuaAudit = lazy(() => import("./pages/ketua/Audit"));
const KetuaProfil = lazy(() => import("./pages/ketua/Profil"));

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || "Terjadi gangguan tampilan." };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-cream p-4">
          <Card className="max-w-md text-center space-y-3">
            <h1 className="text-lg font-bold text-charcoal">Terjadi Gangguan Sementara</h1>
            <p className="text-sm text-warmgray">
              Halaman mengalami kendala saat dimuat. Silakan muat ulang untuk melanjutkan.
            </p>
            <Button className="w-full" onClick={() => window.location.reload()}>
              Muat Ulang Halaman
            </Button>
          </Card>
        </div>
      );
    }
    return this.props.children;
  }
}

function Protected({ role, children }: { role?: "warga" | "ketua"; children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <FullSpinner />;
  if (!user) return <Navigate to="/masuk" replace state={{ from: loc.pathname }} />;
  if (user.status === "INACTIVE") return <Navigate to="/masuk" replace />;
  if (role && user.role !== role) return <Navigate to={user.role === "ketua" ? "/rt" : "/app"} replace />;
  if (user.role === "warga" && user.status !== "ACTIVE") {
    return <Navigate to="/pending" replace />;
  }
  return <>{children}</>;
}

function GuestOnly({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <FullSpinner />;
  if (user && user.status === "ACTIVE") {
    return <Navigate to={user.role === "ketua" ? "/rt" : "/app"} replace />;
  }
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
  useEffect(() => {
    bootstrap();
  }, [bootstrap]);
  if (loading) return <FullSpinner />;
  return (
    <Suspense fallback={<FullSpinner />}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/masuk" element={<GuestOnly><Login /></GuestOnly>} />
        <Route path="/daftar" element={<GuestOnly><Register /></GuestOnly>} />
        <Route path="/pending" element={<PendingGate />} />
        <Route path="/verifikasi-surat/:token" element={<VerifyLetter />} />
        <Route path="/demo-kriptografi" element={<Protected role="ketua"><DemoKriptografi /></Protected>} />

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
    </Suspense>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <App />
        <Toaster />
      </BrowserRouter>
    </ErrorBoundary>
  </React.StrictMode>,
);
