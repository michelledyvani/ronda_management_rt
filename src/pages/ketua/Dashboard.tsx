import { Link } from "react-router-dom";
import {
  ComposedChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  PieChart, Pie, Cell,
} from "recharts";
import { ArrowRight } from "lucide-react";
import { useApi } from "../../lib/useApi";
import { Card, SectionTitle, Spinner, Badge, money, ragTone, ragLabel, ragColor } from "../../components/ui";
import { ActivityStrip } from "../../components/ActivityStrip";

const PREDIKSI_EMBED_URL = "https://rondamanagementrt-sswmnwokhwzty7hjh8g6zd.streamlit.app/?embed=true";
const PREDIKSI_FULL_URL = "https://rondamanagementrt-sswmnwokhwzty7hjh8g6zd.streamlit.app/";

export default function KetuaDashboard() {
  const kpi = useApi<any>("/sie/kpis");
  const action = useApi<any>("/sie/action-center");
  const pie = useApi<any>("/sie/payment-pie");
  const trend = useApi<any>("/dues/cash/trend?months=6");

  if (kpi.loading || action.loading) return <Spinner label="Menyiapkan dashboard..." />;
  const a = action.data;

  return (
    <div className="space-y-6">
      {/* Sapaan + pusat aksi */}
      <div className="rounded-2xl bg-emerald p-6 text-white">
        <h1 className="text-2xl font-bold">Halo, Pak RT 👋</h1>
        <p className="mt-1 text-white/85">
          {a.openReports > 0
            ? <>Hari ini ada <b>{a.openReports} keluhan/laporan</b> warga yang perlu ditindaklanjuti{a.urgentReports > 0 && <> ({a.urgentReports} mendesak)</>}.</>
            : "Semua aduan warga sudah tertangani. Kerja bagus! 🎉"}
        </p>
        {a.totalTasks > 0 && <p className="mt-1 text-sm text-white/70">Total {a.totalTasks} hal menunggu keputusan Anda.</p>}
      </div>

      {a.cards.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {a.cards.map((c: any) => (
            <Link key={c.key} to={c.to}>
              <Card className="press flex items-center justify-between hover:border-emerald/40">
                <div>
                  <div className="num text-2xl font-bold" style={{ color: ragColor(c.tone === "bahaya" ? "RED" : c.tone === "waspada" ? "AMBER" : "GREEN") }}>{c.count}</div>
                  <div className="text-xs text-warmgray">{c.label}</div>
                </div>
                <ArrowRight className="text-warmgray" size={18} />
              </Card>
            </Link>
          ))}
        </div>
      )}
      
      {/* 6 KPI RAG */}
      <div>
        <SectionTitle title="6 Indikator Utama KPI RAG" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {kpi.data.kpis.map((k: any) => (
            <Card key={k.key}>
              <div className="flex items-start justify-between">
                <span className="text-sm font-medium text-warmgray">{k.label}</span>
                <Badge tone={ragTone(k.status)}>{ragLabel(k.status)}</Badge>
              </div>
              <div className="num mt-2 text-3xl font-bold" style={{ color: ragColor(k.status) }}>{k.display}</div>
              <div className="mt-1 text-xs text-warmgray">{k.detail}</div>
            </Card>
          ))}
        </div>
      </div>

      {/* Prediksi Kas RT (Streamlit iframe) */}
      <Prediksi />

      <ActivityStrip />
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
          Buka Fullscreen ↗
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