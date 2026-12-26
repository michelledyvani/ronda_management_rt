import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend,
  PieChart, Pie, Cell,
} from "recharts";
import { AlertTriangle, Sliders, ChevronRight, ArrowRight } from "lucide-react";
import { useApi, fmtDate } from "../../lib/useApi";
import { api } from "../../api/client";
import { Card, SectionTitle, Spinner, Badge, Button, Field, Select, money, ragTone, ragLabel, ragColor, cn } from "../../components/ui";
import { ActivityStrip } from "../../components/ActivityStrip";

export default function KetuaDashboard() {
  const kpi = useApi<any>("/sie/kpis");
  const action = useApi<any>("/sie/action-center");
  const pie = useApi<any>("/sie/payment-pie");
  const trend = useApi<any>("/dues/cash/trend?months=6");
  const [drill, setDrill] = useState<"finance" | "participation" | "sla">("finance");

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

      <WhatIf cash={kpi.data.cash} />

      {/* Penelusuran */}
      <div>
        <SectionTitle title="Penelusuran Mendalam" />
        <div className="mb-4 flex gap-1 rounded-xl bg-white p-1">
          {([["finance", "Finansial"], ["participation", "Partisipasi"], ["sla", "Efisiensi Layanan"]] as const).map(([k, l]) => (
            <button key={k} onClick={() => setDrill(k)} className={cn("flex-1 rounded-lg py-2 text-sm font-semibold", drill === k ? "bg-emerald text-white shadow-sm" : "text-warmgray")}>{l}</button>
          ))}
        </div>
        {drill === "finance" && <DrillFinance />}
        {drill === "participation" && <DrillParticipation />}
        {drill === "sla" && <DrillSla />}
      </div>

      <ActivityStrip />
    </div>
  );
}

function WhatIf({ cash }: { cash: any }) {
  const [source, setSource] = useState("RUTIN");
  const [budget, setBudget] = useState(5000000);
  const [rate, setRate] = useState(0.85);
  const [result, setResult] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  async function run() {
    setBusy(true);
    try { setResult(await api("/sie/whatif", { method: "POST", body: { source, budget, collectionRate: rate } })); }
    finally { setBusy(false); }
  }
  return (
    <Card>
      <SectionTitle title="Simulasi Keuangan" sub="Cek dulu: kalau RT belanja sekian, kas masih aman atau tidak?" />
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Uang diambil dari"><Select value={source} onChange={(e) => setSource(e.target.value)}><option value="RUTIN">Kas Rutin</option><option value="DARURAT">Dana Darurat</option></Select></Field>
        <Field label="Rencana belanja"><Select value={String(budget)} onChange={(e) => setBudget(Number(e.target.value))}>{[2000000, 5000000, 8500000, 12000000, 16000000].map((b) => <option key={b} value={b}>{money(b)}</option>)}</Select></Field>
        <Field label={`Perkiraan warga bayar iuran: ${Math.round(rate * 100)}%`}>
          <input type="range" min={60} max={100} value={rate * 100} onChange={(e) => setRate(Number(e.target.value) / 100)} className="mt-2 w-full accent-emerald" />
        </Field>
      </div>
      <Button className="mt-3" loading={busy} onClick={run}><Sliders size={16} /> Cek Dampak ke Kas</Button>
      {result && (
        <div className="scale-in mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-hairline p-3"><div className="text-xs text-warmgray">Sisa saldo kas</div><div className="num text-lg font-bold text-charcoal">{money(result.endBalance)}</div></div>
          <div className="rounded-xl border border-hairline p-3"><div className="text-xs text-warmgray">Kas cukup untuk</div><Badge tone={ragTone(result.ragAfter)}>± {result.liquidityAfter} bulan</Badge></div>
          <div className={cn("rounded-xl p-3 text-xs sm:col-span-1", result.ragAfter === "RED" ? "bg-bahaya-soft text-bahaya" : "bg-aman-soft text-aman")}>{result.recommendation}</div>
        </div>
      )}
    </Card>
  );
}

function DrillFinance() {
  const { data, loading } = useApi<any>("/sie/drilldown/finance");
  if (loading) return <Spinner />;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <SectionTitle title="4 Pos Pengeluaran" />
        <div className="space-y-2">
          {data.pos.map((p: any) => (
            <div key={p.pos} className="flex items-center justify-between rounded-xl border border-hairline p-3 text-sm"><span className="text-charcoal">{p.pos}</span><span className="num font-semibold text-terracotta">{money(p.spent)}</span></div>
          ))}
        </div>
      </Card>
      <Card>
        <SectionTitle title="Penunggak per Gang" sub="Tanpa menampilkan NIK" />
        <div className="space-y-2">
          {data.arrearsByGang.map((g: any) => (
            <div key={g.gang} className="flex items-center justify-between rounded-xl border border-hairline p-3 text-sm"><span className="text-charcoal">{g.gang}</span><span className="num font-semibold text-charcoal">{g.kk} KK menunggak</span></div>
          ))}
          {data.arrearsByGang.length === 0 && <p className="text-sm text-warmgray">Tidak ada penunggak 🎉</p>}
        </div>
      </Card>
    </div>
  );
}

function DrillParticipation() {
  const { data, loading } = useApi<any>("/sie/drilldown/participation");
  if (loading) return <Spinner />;
  return (
    <Card>
      <div className="space-y-2">
        {data.events.map((e: any) => (
          <div key={e.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-hairline p-3">
            <div className="flex-1"><div className="text-sm font-semibold text-charcoal">{e.title}</div><div className="text-xs text-warmgray">{fmtDate(e.date)} · {e.category}</div></div>
            <span className="num text-xs text-warmgray">RSVP {e.rsvpHadir} → Hadir {e.checkins}</span>
            <Badge tone={e.minutes === "FINAL" ? "aman" : "waspada"}>Notulen {e.minutes}</Badge>
          </div>
        ))}
      </div>
    </Card>
  );
}

function DrillSla() {
  const { data, loading } = useApi<any>("/sie/drilldown/sla");
  if (loading) return <Spinner />;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <SectionTitle title="Ketepatan SLA per Kategori" />
        <div className="space-y-2">
          {data.byCategory.map((c: any) => {
            const pct = c.done ? Math.round((c.ontime / c.done) * 100) : 0;
            return (
              <div key={c.category} className="rounded-xl border border-hairline p-3">
                <div className="flex justify-between text-sm"><span className="text-charcoal">{c.category}</span><span className="num font-semibold">{pct}%</span></div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-hairline"><div className="h-full rounded-full bg-emerald" style={{ width: `${pct}%` }} /></div>
              </div>
            );
          })}
        </div>
      </Card>
      <Card>
        <SectionTitle title="Tiket Kritis" sub="Prioritas antrian SLA" />
        <div className="space-y-2">
          {data.critical.map((t: any) => (
            <div key={t.ticket_code} className="flex items-center gap-2 rounded-xl border border-hairline p-3">
              <AlertTriangle size={16} className="text-terracotta" />
              <div className="flex-1"><div className="num text-xs text-warmgray">{t.ticket_code}</div><div className="text-sm font-medium text-charcoal">{t.title}</div></div>
              <Badge tone={t.urgency === "DARURAT" ? "bahaya" : "waspada"}>{t.urgency}</Badge>
            </div>
          ))}
          {data.critical.length === 0 && <p className="text-sm text-warmgray">Tidak ada tiket kritis.</p>}
        </div>
      </Card>
    </div>
  );
}
