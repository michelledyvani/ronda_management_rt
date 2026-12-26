import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Clock, ShieldCheck, LogOut, RefreshCw, CheckCircle2 } from "lucide-react";
import { useAuth } from "../store/auth";
import { api } from "../api/client";
import { Button } from "../components/ui";
import { toast } from "../store/toast";

export default function PendingGate() {
  const { user, logout, setUser } = useAuth();
  const nav = useNavigate();
  const [loading, setLoading] = useState(false);

  if (!user) { nav("/masuk"); return null; }
  if (user.status === "ACTIVE") { nav("/app"); return null; }

  async function check() {
    setLoading(true);
    try {
      const r = await api<{ status: string }>("/auth/check-status");
      if (r.status === "ACTIVE") {
        const me = await api<{ user: any }>("/auth/me");
        setUser(me.user);
        toast.success("Akun Anda telah disetujui! Mengarahkan ke beranda...");
        setTimeout(() => nav("/app"), 800);
      } else if (r.status === "REJECTED") {
        toast.error("Pendaftaran ditolak. Hubungi pengurus RT.");
      } else {
        toast.info("Masih menunggu persetujuan Ketua RT.");
      }
    } catch (e: any) { toast.error(e.message); } finally { setLoading(false); }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-cream p-6">
      <div className="w-full max-w-md rounded-2xl border border-hairline bg-white p-8 text-center fade-up">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-waspada-soft text-waspada"><Clock size={30} /></div>
        <h1 className="text-xl font-bold text-charcoal">Menunggu Persetujuan Ketua RT</h1>
        <p className="mt-2 text-sm text-warmgray">
          Halo <b>{user.full_name}</b>, akun Anda sedang ditinjau pengurus. Akses portal terbuka penuh setelah disetujui (ACC).
        </p>

        <div className="mt-6 rounded-xl border border-hairline bg-cream p-4 text-left text-sm">
          <div className="flex items-center justify-between"><span className="text-warmgray">NIK (tersamar)</span><span className="num font-semibold text-charcoal">{user.nik_mask}</span></div>
          <div className="mt-2 flex items-center justify-between"><span className="text-warmgray">Status</span><span className="font-semibold text-waspada">Menunggu ACC</span></div>
        </div>

        <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-emerald-soft p-3 text-left text-xs text-emerald">
          <ShieldCheck size={16} className="mt-0.5 shrink-0" />
          Bila diperlukan verifikasi fisik, pengurus akan menghubungi Anda melalui kontak terdaftar.
        </div>

        <Button className="mt-6 w-full" onClick={check} loading={loading}>
          <RefreshCw size={16} /> Cek Status Verifikasi
        </Button>
        <button onClick={() => { logout(); nav("/"); }} className="mt-4 inline-flex items-center gap-1.5 text-sm text-warmgray hover:text-terracotta">
          <LogOut size={14} /> Keluar
        </button>

        <p className="mt-6 flex items-center justify-center gap-1 text-[11px] text-warmgray">
          <CheckCircle2 size={12} /> Demo: masuk sebagai Ketua RT lalu ACC akun ini untuk membuka akses.
        </p>
      </div>
    </div>
  );
}
