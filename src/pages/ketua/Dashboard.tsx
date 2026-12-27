import { Link } from "react-router-dom";
import {
  ChevronRight, Users, Receipt, MessageSquareWarning, Lightbulb, Mail, AlertTriangle,
} from "lucide-react";
import { useApi } from "../../lib/useApi";
import { Card, SectionTitle, Spinner, ErrorState, Badge, ragTone, ragColor, cn } from "../../components/ui";
import { ActivityStrip } from "../../components/ActivityStrip";

const PREDIKSI_EMBED_URL = "https://rondamanagementrt-sswmnwokhwzty7hjh8g6zd.streamlit.app/?embed=true";
const PREDIKSI_FULL_URL = "https://rondamanagementrt-sswmnwokhwzty7hjh8g6zd.streamlit.app/";

const ACTION_META: Record<string, { icon: React.ReactNode; bg: string; text: string }> = {
  residents: { icon: <Users size={15} />, bg: "bg-waspada-soft", text: "text-waspada" },
  payments: { icon: <Receipt size={15} />, bg: "bg-waspada-soft", text: "text-waspada" },
  reports: { icon: <MessageSquareWarning size={15} />, bg: "bg-bahaya-soft", text: "text-bahaya" },
  aspirasi: { icon: <Lightbulb size={15} />, bg: "bg-emerald-soft", text: "text-emerald" },
  letters: { icon: <Mail size={15} />, bg: "bg-waspada-soft", text: "text-waspada" },
};

function statusLabel(status: "GREEN" | "AMBER" | "RED") {
  if (status === "GREEN") return "Sesuai Target";
  if (status === "AMBER") return "Perlu Perhatian";
  return "Jauh dari Target";
}

export default function KetuaDashboard() {
  const kpi = useApi<any>("/sie/kpis");
  const action = useApi<any>("/sie/action-center");

  if (kpi.loading || action.loading) return <Spinner label="Menyiapkan beranda..." />;
  if (kpi.error || action.error || !kpi.data || !action.data) {
    return <ErrorState message={kpi.error || action.error} onRetry={() => { kpi.refetch(); action.refetch(); }} />;
  }
  const a = action.data;
  const actionCards: any[] = a.cards ?? [];

  return (
    <div className="space-y-6">
      {/* 1. Kartu Sapaan Ringkas & Lega (responsive mobile & laptop) */}
      <div className="rounded-2xl bg-emerald px-5 py-5 text-white shadow-sm sm:px-7 sm:py-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Halo, Pak RT 👋</h1>
            <p className="mt-1.5 text-sm leading-relaxed text-white/85 sm:text-[15px]">
              {a.totalTasks > 0 ? (
                <>Ada <b className="text-white">{a.totalTasks} tugas</b> menunggu tindak lanjut Anda hari ini.</>
              ) : (
                "Semua tugas dan layanan warga hari ini sudah tertangani."
              )}
            </p>
          </div>
          {a.urgentReports > 0 && (
            <Link
              to="/rt/layanan?tab=reports&sort=late"
              className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-white/25"
            >
              <AlertTriangle size={14} />
              <span>{a.urgentReports} laporan mendesak</span>
              <ChevronRight size={14} />
            </Link>
          )}
        </div>
      </div>

      {/* 2. 5 Kartu Tugas Prioritas — kompak di mobile (2 kolom), rapi sejajar di laptop (5 kolom) */}
      {actionCards.length > 0 && (
        <div>
          <SectionTitle title="Perlu Ditindaklanjuti" sub="Ketuk kartu untuk langsung menuju halaman terkait" />
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5 lg:gap-3">
            {actionCards.map((c: any, idx: number) => {
              const meta = ACTION_META[c.key] ?? { icon: <Mail size={15} />, bg: "bg-cream", text: "text-charcoal" };
              const countColor =
                c.count === 0
                  ? "#1b7a5a"
                  : ragColor(c.tone === "bahaya" ? "RED" : c.tone === "waspada" ? "AMBER" : "GREEN");
              // Di mobile 2-kolom dengan 5 item, item ke-5 melebar rapi penuh 2 kolom agar tidak menggantung.
              const spanLastMobile = actionCards.length === 5 && idx === 4 ? "col-span-2 sm:col-span-1" : "";
              return (
                <Link key={c.key} to={c.to} className={cn("block", spanLastMobile)}>
                  <Card className="press flex h-full flex-col justify-between !p-3.5 transition hover:border-emerald/45 hover:shadow-md sm:!p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-xl", meta.bg, meta.text)}>
                        {meta.icon}
                      </span>
                      <span className="num text-xl font-bold sm:text-2xl" style={{ color: countColor }}>
                        {c.count}
                      </span>
                    </div>
                    <div className="mt-2.5 flex items-end justify-between gap-1.5">
                      <span className="text-xs font-medium leading-snug text-charcoal">{c.label}</span>
                      <ChevronRight size={15} className="shrink-0 text-warmgray" />
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. Ringkasan Kinerja RT (6 kartu klikable ke rincian masing-masing) */}
      <div>
        <SectionTitle
          title="Ringkasan Kinerja RT"
          sub="Hijau: sesuai target · Kuning: meleset · Merah: jauh dari target — ketuk kartu untuk melihat rincian"
        />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4">
          {kpi.data.kpis.map((k: any) => (
            <Link key={k.key} to={k.to} className="block">
              <Card className="press flex h-full flex-col justify-between !p-4 transition hover:border-emerald/45 hover:shadow-md sm:!p-5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-semibold text-charcoal">{k.label}</span>
                    <Badge tone={ragTone(k.status)}>{statusLabel(k.status)}</Badge>
                  </div>
                  <div className="mt-2.5 flex items-baseline gap-2">
                    <span className="num text-3xl font-bold" style={{ color: ragColor(k.status) }}>
                      {k.display}
                    </span>
                    {k.targetLabel && (
                      <span className="text-[11px] font-medium text-warmgray">({k.targetLabel})</span>
                    )}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-warmgray">{k.detail}</p>
                </div>
                <div className="mt-3 flex items-center gap-1 border-t border-hairline/70 pt-2.5 text-xs font-semibold text-emerald">
                  <span>Lihat rincian</span>
                  <ChevronRight size={14} />
                </div>
              </Card>
            </Link>
          ))}
        </div>
      </div>

      {/* Prediksi Kas RT (Streamlit iframe) */}
      <Prediksi />

      {/* Jejak Audit General (seluruh aktivitas & menu RT) */}
      <ActivityStrip limit={12} title="Jejak audit seluruh aktivitas RT" />
    </div>
  );
}

function Prediksi() {
  return (
    <Card>
      <div className="mb-2 flex items-start justify-between gap-2">
        <SectionTitle
          title="Prediksi Kas RT"
          sub="Perkiraan saldo kas ke depan berdasarkan perubahan iuran, pembayaran warga, dan rencana biaya"
        />
        <a
          href={PREDIKSI_FULL_URL}
          target="_blank"
          rel="noreferrer"
          className="whitespace-nowrap text-xs font-medium text-emerald hover:underline"
        >
          Buka Layar Penuh ↗
        </a>
      </div>
      <div className="h-[880px] w-full overflow-hidden rounded-xl border border-hairline bg-white">
        <iframe
          title="Prediksi Kas RT"
          src={PREDIKSI_EMBED_URL}
          className="h-full w-full border-0"
          loading="lazy"
          allow="fullscreen"
        />
      </div>
    </Card>
  );
}
