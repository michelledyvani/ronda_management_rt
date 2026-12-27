import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Wallet, FileText, QrCode, ArrowRight, TrendingUp, MessageSquareWarning,
  Megaphone, Share2, CheckCircle2, ChevronRight,
} from "lucide-react";
import { useApi } from "../../lib/useApi";
import { api } from "../../api/client";
import { Card, SectionTitle, Spinner, ErrorState, Badge, money, ragTone, ragLabel, Button, cn } from "../../components/ui";
import { ActivityStrip } from "../../components/ActivityStrip";
import { CalendarView } from "../../components/CalendarView";
import { toast } from "../../store/toast";

export default function WargaHome() {
  const home = useApi<any>("/me/home");
  const sc = useApi<any>("/sie/warga-scorecard");
  const ann = useApi<any>("/me/announcements");
  const [actTick, setActTick] = useState(0);
  const [readingId, setReadingId] = useState<number | null>(null);

  if (home.loading) return <Spinner />;
  if (home.error || !home.data) return <ErrorState message={home.error} onRetry={home.refetch} />;
  const h = home.data;

  async function toggleRead(a: any) {
    setReadingId(a.id);
    try {
      const next = !a.is_read;
      await api(`/me/announcements/${a.id}/read`, { method: "POST", body: { read: next } });
      toast.success(next ? "Pengumuman ditandai sudah dibaca." : "Ditandai belum dibaca.");
      ann.refetch();
      setActTick((t) => t + 1);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setReadingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-charcoal">Halo, {h.nickname} 👋</h1>
        <p className="text-sm text-warmgray">Ringkasan tata kelola lingkungan Anda hari ini.</p>
      </div>

      {h.liveEvent && (
        <Link to="/app/kegiatan" className="block">
          <div className="flex items-center gap-3 rounded-2xl bg-terracotta p-4 text-white press">
            <QrCode size={24} className="shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="font-semibold">Acara sedang berlangsung: {h.liveEvent.title}</div>
              <div className="text-sm opacity-90">Ketuk untuk Pindai QR Presensi Sekarang</div>
            </div>
            <ArrowRight className="shrink-0" />
          </div>
        </Link>
      )}

      {/* Tagihan (poin 7: ganti "tertunggak" -> "terlambat", tombol diperkecil & proporsional di mobile) */}
      <Card className="bg-emerald !p-4 text-white sm:!p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs opacity-85 sm:text-sm">Total Tagihan Iuran</div>
            <div className="num mt-0.5 text-2xl font-bold sm:text-3xl">{money(h.outstandingTotal)}</div>
            <div className="mt-0.5 text-xs opacity-85 sm:text-sm">{h.outstandingCount} tagihan terlambat</div>
          </div>
          <Link to="/app/kas?tab=iuran" className="shrink-0">
            <Button variant="secondary" className="!px-3 !py-1.5 !text-xs sm:!px-4 sm:!py-2 sm:!text-sm">
              Bayar Semua <ArrowRight size={14} />
            </Button>
          </Link>
        </div>
      </Card>

      {/* Ringkasan Saya (poin 1 & 2: 3 kartu pribadi clickable, tanpa istilah teknikal KPI RAG, tanpa Target Dana) */}
      <div>
        <SectionTitle title="Ringkasan Saya" sub="Catatan iuran, kehadiran kegiatan, dan aduan Anda" />
        {sc.loading ? (
          <Spinner />
        ) : (
          <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
            {sc.data?.cards.map((c: any) => {
              const isEmpty = c.status === "NEUTRAL" || c.display === "Belum ada data";
              return (
                <Link key={c.key} to={c.to ?? "/app"} className="block">
                  <Card className="h-full transition hover:border-emerald/40 hover:shadow-md press">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-medium text-warmgray sm:text-sm">{c.label}</span>
                      {isEmpty ? (
                        <Badge tone="neutral">Kosong</Badge>
                      ) : (
                        <Badge tone={ragTone(c.status)}>{ragLabel(c.status)}</Badge>
                      )}
                    </div>
                    <div className={cn("mt-3 font-bold text-charcoal", isEmpty ? "text-lg text-warmgray" : "num text-2xl")}>
                      {c.display}
                    </div>
                    <div className="mt-1 text-xs text-warmgray">{c.sub}</div>
                    <div className="mt-3 flex items-center gap-1 text-xs font-semibold text-emerald">
                      Lihat rincian <ChevronRight size={14} />
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {/* Kalender ringkas di beranda (poin 3, 4, 5) */}
      <CalendarView
        compact
        fullCalendarPath="/app/kalender"
        onAnnouncementChange={() => {
          ann.refetch();
          setActTick((t) => t + 1);
        }}
      />

      {/* Aksi cepat (poin 9: Ajukan Surat -> /app/layanan?tab=surat; poin 10: Transparansi Kas -> /app/kas?tab=transparansi) */}
      <Card>
        <SectionTitle title="Aksi Cepat" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { to: "/app/layanan?tab=laporan", icon: <MessageSquareWarning />, label: "Buat Laporan" },
            { to: "/app/layanan?tab=surat", icon: <FileText />, label: "Ajukan Surat" },
            { to: "/app/kas?tab=iuran", icon: <Wallet />, label: "Bayar Iuran" },
            { to: "/app/kas?tab=transparansi", icon: <TrendingUp />, label: "Transparansi Kas" },
          ].map((a, i) => (
            <Link key={i} to={a.to} className="flex flex-col items-center gap-2 rounded-xl border border-hairline p-4 text-center press hover:border-emerald/40">
              <span className="text-emerald">{a.icon}</span>
              <span className="text-xs font-medium text-charcoal">{a.label}</span>
            </Link>
          ))}
        </div>
      </Card>

      {/* Pengumuman RT di beranda (poin 6: tombol sudah baca/belum + bagikan WA + rapi di mobile) */}
      {ann.data?.announcements?.length > 0 && (
        <div id="pengumuman-rt">
          <SectionTitle title="Pengumuman RT" sub="Tandai sudah dibaca agar Anda tidak melewatkan info penting" />
          <div className="space-y-3">
            {ann.data.announcements.slice(0, 5).map((a: any) => (
              <Card
                key={a.id}
                className={cn("!p-4", a.is_read ? "border-aman/25 bg-aman-soft/20" : "bg-white")}
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-terracotta-soft text-terracotta">
                    <Megaphone size={13} />
                  </span>
                  {a.category && <Badge tone="neutral">{a.category}</Badge>}
                  {a.pinned ? <Badge tone="bahaya">Penting</Badge> : null}
                  {a.is_read ? (
                    <Badge tone="aman"><CheckCircle2 size={11} className="mr-1 shrink-0" />Sudah dibaca</Badge>
                  ) : (
                    <Badge tone="waspada">Belum dibaca</Badge>
                  )}
                </div>

                <h3 className="mt-2 text-sm font-semibold leading-snug text-charcoal sm:text-base">{a.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-warmgray sm:text-sm">{a.body}</p>

                <div className="mt-3 grid grid-cols-2 gap-2 border-t border-hairline pt-3 sm:flex sm:justify-end">
                  <Button
                    variant={a.is_read ? "outline" : "primary"}
                    loading={readingId === a.id}
                    className="w-full justify-center !px-3 !py-1.5 !text-xs sm:w-auto"
                    onClick={() => toggleRead(a)}
                  >
                    <CheckCircle2 size={14} className="shrink-0" />
                    <span className="truncate">{a.is_read ? "Sudah Dibaca" : "Tandai Baca"}</span>
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full justify-center !px-3 !py-1.5 !text-xs sm:w-auto"
                    onClick={() =>
                      window.open(
                        `https://wa.me/?text=${encodeURIComponent(`*${a.title}*\n${a.body}\n\n— Pengumuman RT 14 RW 13 Sidotopo Wetan`)}`,
                        "_blank",
                      )
                    }
                  >
                    <Share2 size={14} className="shrink-0" />
                    <span className="truncate">Bagikan WA</span>
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      <ActivityStrip refreshKey={actTick} />
    </div>
  );
}
