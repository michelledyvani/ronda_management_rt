import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Clock, ShieldCheck, LogOut, RefreshCw, XCircle } from "lucide-react";
import { useAuth } from "../store/auth";
import { api } from "../api/client";
import { Button, Badge } from "../components/ui";
import { toast } from "../store/toast";

export default function PendingGate() {
  const { user, logout, setUser } = useAuth();
  const nav = useNavigate();
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<string>(user?.status ?? "MENUNGGU");
  const [rejectReason, setRejectReason] = useState<string | null>(user?.reject_reason ?? null);

  useEffect(() => {
    if (!user) {
      nav("/masuk", { replace: true });
      return;
    }
    if (user.status === "ACTIVE") {
      nav("/app/profil", { replace: true });
      return;
    }
    // Muat status terbaru secara otomatis saat halaman dibuka.
    api<{ status: string; reject_reason: string | null }>("/auth/check-status")
      .then((r) => {
        setStatus(r.status);
        setRejectReason(r.reject_reason ?? null);
        if (r.status === "ACTIVE") {
          api<{ user: any }>("/auth/me").then((me) => {
            setUser(me.user);
            nav("/app/profil", { replace: true });
          });
        }
      })
      .catch(() => {});
  }, [user, nav, setUser]);

  if (!user) return null;

  async function check() {
    setLoading(true);
    try {
      const r = await api<{ status: string; reject_reason: string | null }>("/auth/check-status");
      setStatus(r.status);
      setRejectReason(r.reject_reason ?? null);
      if (r.status === "ACTIVE") {
        const me = await api<{ user: any }>("/auth/me");
        setUser(me.user);
        toast.success("Akun Anda telah disetujui Ketua RT! Mengarahkan ke profil keluarga...");
        setTimeout(() => nav("/app/profil", { replace: true }), 600);
      } else if (r.status === "REJECTED") {
        setUser({ ...user!, status: "REJECTED", reject_reason: r.reject_reason });
        toast.error(`Pendaftaran ditolak: ${r.reject_reason || "Hubungi pengurus RT."}`);
      } else {
        toast.info("Pengajuan masih menunggu persetujuan Ketua RT.");
      }
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  }

  const isRejected = status === "REJECTED";

  return (
    <div className="flex min-h-screen items-center justify-center bg-cream p-6">
      <div className="w-full max-w-md rounded-2xl border border-hairline bg-white p-8 text-center fade-up">
        <div className={`mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full ${isRejected ? "bg-bahaya-soft text-bahaya" : "bg-waspada-soft text-waspada"}`}>
          {isRejected ? <XCircle size={32} /> : <Clock size={30} />}
        </div>

        <h1 className="text-xl font-bold text-charcoal">
          {isRejected ? "Pendaftaran Ditolak Ketua RT" : "Status: Menunggu Persetujuan"}
        </h1>
        <p className="mt-2 text-sm text-warmgray">
          {isRejected ? (
            <>Halo <b>{user.full_name}</b>, pengajuan akun Anda tidak dapat disetujui oleh pengurus RT.</>
          ) : (
            <>Halo <b>{user.full_name}</b>, verifikasi OTP berhasil. Pengajuan Anda kini sedang ditinjau Ketua RT untuk dihubungkan ke data keluarga.</>
          )}
        </p>

        <div className="mt-6 rounded-xl border border-hairline bg-cream p-4 text-left text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-warmgray">Nama Pemohon</span>
            <span className="font-semibold text-charcoal">{user.full_name}</span>
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-warmgray">Status</span>
            {isRejected ? <Badge tone="bahaya">Ditolak</Badge> : <Badge tone="waspada">Menunggu Persetujuan</Badge>}
          </div>
        </div>

        {isRejected ? (
          <div role="alert" className="mt-4 rounded-xl border border-bahaya/30 bg-bahaya-soft p-4 text-left text-sm text-[#9a3b2d]">
            <div className="text-xs font-semibold uppercase tracking-wide">Alasan Penolakan</div>
            <p className="mt-1 font-medium">{rejectReason || "Tidak ada catatan tambahan. Silakan hubungi pengurus RT."}</p>
          </div>
        ) : (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-emerald-soft p-3 text-left text-xs text-emerald">
            <ShieldCheck size={16} className="mt-0.5 shrink-0" />
            <span>Setelah disetujui, akun Anda akan terhubung ke data keluarga RT dan akses penuh portal langsung terbuka.</span>
          </div>
        )}

        <Button className="mt-6 w-full" onClick={check} loading={loading}>
          <RefreshCw size={16} /> Cek Status Verifikasi
        </Button>
        <button
          type="button"
          onClick={async () => {
            await logout();
            nav("/masuk", { replace: true });
          }}
          className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 px-3 text-sm text-warmgray hover:text-terracotta"
        >
          <LogOut size={14} /> Keluar
        </button>
      </div>
    </div>
  );
}
