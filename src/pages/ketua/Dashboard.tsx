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

      {/* Pie status bayar + Bar pemasukan */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <SectionTitle title="Status Pembayaran Iuran" sub={`Periode ${pie.data?.period ?? "-"}`} />
          {pie.loading ? <Spinner /> : (
            <div className="flex items-center gap-4">
              <div className="h-44 w-44 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pie.data.data} dataKey="value" nameKey="name" innerRadius={42} outerRadius={70} paddingAngle={2}>
                      {pie.data.data.map((d: any, i: number) => <Cell key={i} fill={d.color} />)}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e6e2dc", fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex-1 space-y-2">
                {pie.data.data.map((d: any) => (
                  <div key={d.name} className="flex items-center gap-2 text-sm">
                    <span className="h-3 w-3 rounded-sm" style={{ background: d.color }} />
                    <span className="flex-1 text-warmgray">{d.name}</span>
                    <span className="num font-semibold text-charcoal">{d.value} KK</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>

        <Card>
          <SectionTitle title="Tren Pemasukan Iuran" sub="6 bulan terakhir (Rp)" />
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={trend.data?.trend ?? []} margin={{ left: 2, right: 8, top: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e6e2dc" />
                <XAxis dataKey="period" tick={{ fontSize: 10, fill: "#5d6560" }} tickFormatter={(v) => v.slice(5)} />
                <YAxis tick={{ fontSize: 9, fill: "#5d6560" }} tickFormatter={(v) => `${(v / 1e6).toFixed(0)}jt`} />
                <Tooltip formatter={(v: any) => money(v)} contentStyle={{ borderRadius: 12, border: "1px solid #e6e2dc", fontSize: 12 }} />
                <Bar dataKey="masuk" name="Pemasukan" fill="#175b49" radius={[4, 4, 0, 0]} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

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