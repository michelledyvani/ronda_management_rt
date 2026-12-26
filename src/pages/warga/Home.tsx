import { Link } from "react-router-dom";
import { Wallet, CalendarDays, FileText, QrCode, ArrowRight, TrendingUp, MessageSquareWarning, Megaphone, Share2 } from "lucide-react";
import { useApi, fmtDate } from "../../lib/useApi";
import { useAuth } from "../../store/auth";
import { Card, SectionTitle, Spinner, Badge, money, ragTone, ragLabel, Button } from "../../components/ui";
import { ActivityStrip } from "../../components/ActivityStrip";
import { CalendarView } from "../../components/CalendarView";

export default function WargaHome() {
  const { user } = useAuth();
  const home = useApi<any>("/me/home");
  const sc = useApi<any>("/sie/warga-scorecard");
  const ann = useApi<any>("/me/announcements");

  if (home.loading) return <Spinner />;
  const h = home.data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-charcoal">Halo, {h.nickname} 👋</h1>
        <p className="text-sm text-warmgray">Ringkasan tata kelola lingkungan Anda hari ini.</p>
      </div>

      {h.liveEvent && (
        <Link to="/app/kegiatan" className="block">
          <div className="flex items-center gap-3 rounded-2xl bg-terracotta p-4 text-white press">
            <QrCode size={24} />
            <div className="flex-1">
              <div className="font-semibold">Acara sedang berlangsung: {h.liveEvent.title}</div>
              <div className="text-sm opacity-90">Ketuk untuk Scan QR Presensi Sekarang</div>
            </div>
            <ArrowRight />
          </div>
        </Link>
      )}

      {/* Tagihan */}
      <Card className="bg-emerald text-white">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm opacity-80">Total Tagihan Iuran</div>
            <div className="num mt-1 text-3xl font-bold">{money(h.outstandingTotal)}</div>
            <div className="mt-1 text-sm opacity-80">{h.outstandingCount} tagihan tertunggak</div>
          </div>
          <Link to="/app/kas"><Button variant="secondary">Bayar Semua <ArrowRight size={16} /></Button></Link>
        </div>
      </Card>

      {/* KPI RAG pribadi */}
      <div>
        <SectionTitle title="KPI RAG Pribadi" sub="Skor kepatuhan & kesehatan lingkungan Anda" />
        <div className="grid gap-4 sm:grid-cols-3">
          {sc.loading && <Spinner />}
          {sc.data?.cards.map((c: any) => (
            <Card key={c.key}>
              <div className="flex items-center justify-between">
                <span className="text-sm text-warmgray">{c.label}</span>
                <Badge tone={ragTone(c.status)}>{ragLabel(c.status)}</Badge>
              </div>
              <div className="num mt-3 text-2xl font-bold text-charcoal">{c.display}</div>
              <div className="text-xs text-warmgray">{c.sub}</div>
            </Card>
          ))}
        </div>
      </div>

      {/* Kalender Terpadu langsung di beranda */}
      <CalendarView action={<Link to="/app/kalender" className="text-sm font-semibold text-emerald">Buka lengkap →</Link>} />

      <div>
        {/* Aksi cepat */}
        <Card>
          <SectionTitle title="Aksi Cepat" />
          <div className="grid grid-cols-2 gap-3">
            {[
              { to: "/app/layanan", icon: <MessageSquareWarning />, label: "Buat Laporan" },
              { to: "/app/layanan", icon: <FileText />, label: "Ajukan Surat" },
              { to: "/app/kas", icon: <Wallet />, label: "Bayar Iuran" },
              { to: "/app/kas", icon: <TrendingUp />, label: "Transparansi Kas" },
            ].map((a, i) => (
              <Link key={i} to={a.to} className="flex flex-col items-center gap-2 rounded-xl border border-hairline p-4 text-center press hover:border-emerald/40">
                <span className="text-emerald">{a.icon}</span>
                <span className="text-xs font-medium text-charcoal">{a.label}</span>
              </Link>
            ))}
          </div>
        </Card>
      </div>
      {ann.data?.announcements?.length > 0 && (
        <Card>
          <SectionTitle title="Pengumuman RT" />
          <div className="space-y-2">
            {ann.data.announcements.slice(0, 4).map((a: any) => (
              <div key={a.id} className="flex items-start gap-3 rounded-xl border border-hairline p-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-terracotta-soft text-terracotta"><Megaphone size={16} /></div>
                <div className="flex-1">
                  <div className="flex items-center gap-2"><span className="text-sm font-semibold text-charcoal">{a.title}</span>{a.pinned ? <Badge tone="bahaya">Penting</Badge> : null}</div>
                  <p className="text-xs text-warmgray">{a.body}</p>
                </div>
                <button title="Bagikan ke WhatsApp" aria-label="Bagikan pengumuman ke WhatsApp" onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`*${a.title}*\n${a.body}\n\n— Pengumuman RT 14 RW 13 Sidotopo Wetan`)}`, "_blank")} className="shrink-0 rounded-lg p-1.5 text-emerald hover:bg-emerald-soft">
                  <Share2 size={16} />
                </button>
              </div>
            ))}
          </div>
        </Card>
      )}

      <ActivityStrip />
    </div>
  );
}
