import { useState } from "react";
import { ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from "recharts";
import { Wallet, TrendingUp, Upload, ChevronRight, Receipt, Clock, AlertTriangle, Building2, QrCode, ArrowDownLeft, ArrowUpRight, Download } from "lucide-react";
import { useApi, fmtDate } from "../../lib/useApi";
import { api } from "../../api/client";
import { Card, SectionTitle, Spinner, Badge, Button, Modal, Field, Select, money, cn } from "../../components/ui";
import { ActivityStrip } from "../../components/ActivityStrip";
import { toast } from "../../store/toast";

const STATUS_TONE: Record<string, any> = { PAID: "aman", UNPAID: "bahaya", LATE: "bahaya", WAITING: "waspada" };
const STATUS_LABEL: Record<string, string> = { PAID: "Lunas", UNPAID: "Belum Bayar", LATE: "Telat", WAITING: "Menunggu Verifikasi" };
const MONTHS = ["", "Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

export default function WargaKas() {
  const [tab, setTab] = useState<"iuran" | "transparansi">("iuran");
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-charcoal">Kas & Iuran</h1>
      <div className="flex gap-1 rounded-xl bg-white p-1">
        {([["iuran", "Tagihan Saya"], ["transparansi", "Transparansi Kas"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={cn("flex-1 rounded-lg py-2 text-xs font-semibold sm:text-sm", tab === k ? "bg-emerald text-white shadow-sm" : "text-warmgray")}>{l}</button>
        ))}
      </div>
      {tab === "iuran" && <Tagihan />}
      {tab === "transparansi" && <Transparansi />}
      <ActivityStrip refreshKey={tab} />
    </div>
  );
}

function Tagihan() {
  const [year, setYear] = useState("");
  const { data, loading, refetch } = useApi<any>(`/dues/my-invoices${year ? `?year=${year}` : ""}`, [year]);
  const [selected, setSelected] = useState<number[]>([]);
  const [payOpen, setPayOpen] = useState(false);
  const [sim, setSim] = useState<any>(null);
  const [hash, setHash] = useState<string | null>(null);
  const [method, setMethod] = useState<"TRANSFER" | "QRIS" | "TUNAI">("TRANSFER");
  const [busy, setBusy] = useState(false);
  const payInfo = useApi<any>("/dues/payment-info");

  if (loading) return <Spinner />;
  const invoices = data.invoices as any[];

  // Kelompokkan per bulan (dalam urutan period menurun).
  const groups: Record<string, any[]> = {};
  for (const inv of invoices) (groups[inv.period] ??= []).push(inv);
  const periods = Object.keys(groups).sort().reverse();

  const toggle = (id: number) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const selectAllUnpaid = () => setSelected(invoices.filter((i) => i.status === "UNPAID" || i.status === "LATE").map((i) => i.id));

  async function openPay() {
    if (selected.length === 0) { toast.error("Pilih tagihan dulu"); return; }
    setSim(await api("/dues/simulate", { method: "POST", body: { invoiceIds: selected } }));
    setHash(null); setPayOpen(true);
  }
  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; if (!f) return;
    const digest = await crypto.subtle.digest("SHA-256", await f.arrayBuffer());
    setHash(Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join(""));
  }
  async function pay() {
    setBusy(true);
    try {
      const proofHash = hash ?? (crypto.randomUUID() + crypto.randomUUID()).replace(/-/g, "");
      const r = await api<any>("/dues/pay", { method: "POST", body: { invoiceIds: selected, proofHash, method } });
      toast.success(`Bukti terunggah (${r.flag === "AUTO_MATCH" ? "cocok otomatis" : "perlu dicek pengurus"}). Kuitansi ${r.receiptCode}.`);
      setPayOpen(false); setSelected([]); refetch();
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }

  return (
    <>
      {/* Reminder + rekap */}
      <Card className="bg-emerald text-white">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-sm text-white/80"><Clock size={14} /> Reminder Iuran</div>
            <div className="num mt-1 text-3xl font-bold">{money(data.outstandingTotal)}</div>
            <div className="mt-1 text-sm text-white/80">{data.outstandingCount} tagihan belum lunas{data.overdueCount > 0 && <> · <span className="font-semibold text-white">{data.overdueCount} melewati jatuh tempo</span></>}</div>
          </div>
          <Button variant="secondary" onClick={() => { selectAllUnpaid(); setTimeout(openPay, 50); }} disabled={data.outstandingCount === 0}>
            <Wallet size={16} /> Lunasi Semua
          </Button>
        </div>
      </Card>

      <div className="grid grid-cols-3 gap-3">
        <Card className="!p-4 text-center"><div className="num text-2xl font-bold text-aman">{data.paidCount}</div><div className="text-xs text-warmgray">Lunas</div></Card>
        <Card className="!p-4 text-center"><div className="num text-2xl font-bold text-waspada">{data.waitingCount}</div><div className="text-xs text-warmgray">Menunggu Verifikasi</div></Card>
        <Card className="!p-4 text-center"><div className="num text-2xl font-bold text-bahaya">{data.outstandingCount}</div><div className="text-xs text-warmgray">Belum/Telat</div></Card>
      </div>

      <div className="flex items-center justify-between">
        <SectionTitle title="Rincian Tagihan per Bulan" />
        <Select aria-label="Pilih tahun iuran" value={year} onChange={(e) => { setYear(e.target.value); setSelected([]); }} className="!w-auto !py-1.5">
          <option value="">Semua Tahun</option>
          {data.years.map((y: string) => <option key={y} value={y}>{y}</option>)}
        </Select>
      </div>

      {selected.length > 0 && (
        <div className="sticky top-16 z-10 flex items-center justify-between rounded-xl border border-emerald/30 bg-emerald-soft px-4 py-2.5">
          <span className="text-sm font-medium text-emerald">{selected.length} tagihan dipilih</span>
          <Button onClick={openPay}>Bayar Terpilih</Button>
        </div>
      )}

      <div className="space-y-4">
        {periods.map((period) => {
          const [y, m] = period.split("-");
          return (
            <div key={period}>
              <div className="mb-2 flex items-center gap-2">
                <div className="h-px flex-1 bg-hairline" />
                <span className="text-xs font-bold uppercase tracking-wide text-warmgray">{MONTHS[Number(m)]} {y}</span>
                <div className="h-px flex-1 bg-hairline" />
              </div>
              <div className="space-y-2">
                {groups[period].map((inv) => {
                  const payable = inv.status === "UNPAID" || inv.status === "LATE";
                  return (
                    <label key={inv.id} className={cn("flex items-center gap-3 rounded-xl border p-3", selected.includes(inv.id) ? "border-emerald bg-emerald-soft/40" : "border-hairline", !payable && "opacity-75")}>
                      <input type="checkbox" disabled={!payable} checked={selected.includes(inv.id)} onChange={() => toggle(inv.id)} className="h-5 w-5 accent-emerald" />
                      <div className="flex-1">
                        <div className="text-sm font-semibold text-charcoal">{inv.campaign_name ?? "Iuran"}</div>
                        <div className="num text-xs text-warmgray">{money(inv.amount)} · {inv.campaign_type ?? "RUTIN"}{inv.overdue && <span className="text-bahaya"> · lewat tempo</span>}</div>
                      </div>
                      <Badge tone={STATUS_TONE[inv.status]}>{STATUS_LABEL[inv.status]}</Badge>
                    </label>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <Modal open={payOpen} onClose={() => setPayOpen(false)} title="Bayar Iuran">
        {sim && (
          <div className="space-y-4">
            <div className="rounded-xl bg-emerald-soft p-4">
              <div className="flex items-center justify-between text-sm"><span className="text-emerald">Total dibayar</span><span className="num text-lg font-bold text-emerald">{money(sim.total)}</span></div>
              <div className="mt-2 flex items-center justify-center gap-3 border-t border-emerald/20 pt-2">
                <div className="text-center"><div className="num text-lg font-bold text-warmgray">{sim.before.ratio}%</div><div className="text-[10px] text-warmgray">kepatuhan kini</div></div>
                <ChevronRight className="text-emerald" size={18} />
                <div className="text-center"><div className="num text-lg font-bold text-emerald">{sim.after.ratio}%</div><div className="text-[10px] text-warmgray">setelah bayar</div></div>
              </div>
            </div>

            <div className="rounded-xl border border-hairline p-3">
              <div className="mb-2 text-xs font-semibold text-charcoal">Metode Pembayaran</div>
              <div className="flex gap-2">
                {(["TRANSFER", "QRIS", "TUNAI"] as const).map((mth) => (
                  <button key={mth} onClick={() => setMethod(mth)} className={cn("flex-1 rounded-lg border py-2 text-xs font-semibold", method === mth ? "border-emerald bg-emerald-soft text-emerald" : "border-hairline text-warmgray")}>{mth}</button>
                ))}
              </div>
              {payInfo.data && method !== "TUNAI" && (
                <div className="mt-3 space-y-1.5 rounded-lg bg-cream p-3 text-xs">
                  {method === "TRANSFER" && <div className="flex items-start gap-2"><Building2 size={14} className="mt-0.5 text-emerald" /><span className="num text-charcoal">{payInfo.data.rekening}</span></div>}
                  {method === "QRIS" && <div className="flex items-start gap-2"><QrCode size={14} className="mt-0.5 text-emerald" /><span className="text-charcoal">{payInfo.data.qris}</span></div>}
                  <p className="text-warmgray">Transfer sesuai nominal, lalu unggah bukti di bawah.</p>
                </div>
              )}
            </div>

            <label className="flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border border-dashed border-hairline p-4 text-center hover:border-emerald/50">
              <Upload className="text-emerald" size={20} />
              <span className="text-sm font-medium text-charcoal">
                {method === "TUNAI" ? "Unggah bukti serah terima (opsional)" : method === "QRIS" ? "Unggah bukti pembayaran QRIS" : "Unggah bukti transfer"}
              </span>
              <span className="text-[11px] text-warmgray">
                {method === "TUNAI" ? "Serahkan uang tunai ke pengurus; foto nota bila ada." : hash ? `Hash SHA-256: ${hash.slice(0, 20)}… (anti-duplikat)` : "Hash dihitung di peramban"}
              </span>
              <input type="file" accept="image/*" className="hidden" onChange={onFile} />
            </label>
            <Button className="w-full" loading={busy} onClick={pay}>Kirim Bukti Pembayaran</Button>
          </div>
        )}
      </Modal>
    </>
  );
}

function dl(name: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}

function Transparansi() {
  const accounts = useApi<any>("/dues/cash/accounts");
  const summary = useApi<any>("/dues/cash/summary");
  const [acct, setAcct] = useState("");
  const [type, setType] = useState("");
  const [bukti, setBukti] = useState<string | null>(null);
  const tx = useApi<any>(`/dues/cash/transactions?${acct ? `account=${acct}&` : ""}${type ? `type=${type}&` : ""}months=12`, [acct, type]);

  const rows: any[] = tx.data?.transactions ?? [];
  function exportCSV() {
    const head = ["Tanggal", "Kantong", "Pos", "Jenis", "Keterangan", "Jumlah (Rp)"];
    const body = rows.map((e) => [e.occurred_on, e.account_name, e.pos, e.type === "IN" ? "Masuk" : "Keluar", (e.description || "").replace(/"/g, '""'), e.amount]);
    const csv = [head, ...body].map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
    dl(`transparansi-kas-${new Date().toISOString().slice(0, 10)}.csv`, "\ufeff" + csv, "text/csv;charset=utf-8");
  }
  function exportPDF() {
    const w = window.open("", "_blank"); if (!w) { toast.error("Izinkan popup untuk mengekspor PDF."); return; }
    const trs = rows.map((e) => `<tr><td>${e.occurred_on}</td><td>${e.account_name}</td><td>${e.pos}</td><td>${e.type === "IN" ? "Masuk" : "Keluar"}</td><td>${(e.description || "").replace(/</g, "&lt;")}</td><td class="r">${e.type === "IN" ? "+" : "-"}${money(e.amount)}</td></tr>`).join("");
    w.document.write(`<html><head><title>Transparansi Kas RT 14 RW 13</title><style>body{font-family:system-ui,sans-serif;color:#2b2b2b;padding:24px}h2{margin:0 0 4px}p{color:#666;font-size:12px;margin:0 0 16px}table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #ddd;padding:6px 8px;text-align:left}th{background:#f3f1ee}.r{text-align:right}</style></head><body><h2>Laporan Transparansi Kas — RT 14 / RW 13 Sidotopo Wetan</h2><p>Dicetak ${new Date().toLocaleString("id-ID")} · Total masuk ${money(tx.data.totalIn)} · Total keluar ${money(tx.data.totalOut)}</p><table><thead><tr><th>Tanggal</th><th>Kantong</th><th>Pos</th><th>Jenis</th><th>Keterangan</th><th class="r">Jumlah</th></tr></thead><tbody>${trs}</tbody></table><script>window.onload=function(){window.print()}</script></body></html>`);
    w.document.close();
  }

  if (summary.loading || accounts.loading) return <Spinner />;
  return (
    <>
      <Card className="bg-emerald text-white">
        <div className="text-sm text-white/80">Saldo Total Kas Lingkungan RT</div>
        <div className="num mt-1 text-3xl font-bold">{money(summary.data.total)}</div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-lg bg-white/10 p-2"><div className="num text-sm font-bold">{money(summary.data.operational)}</div><div className="text-[10px] text-white/70">Operasional</div></div>
          <div className="rounded-lg bg-white/10 p-2"><div className="num text-sm font-bold">{money(summary.data.emergency)}</div><div className="text-[10px] text-white/70">Dana Darurat</div></div>
          <div className="rounded-lg bg-white/10 p-2"><div className="num text-sm font-bold">{money(summary.data.special)}</div><div className="text-[10px] text-white/70">Iuran Khusus</div></div>
        </div>
      </Card>

      <div className="flex flex-wrap items-center gap-2">
        <Select aria-label="Filter kantong kas" value={acct} onChange={(e) => setAcct(e.target.value)} className="!w-auto">
          <option value="">Semua Kantong</option>
          {accounts.data.accounts.map((a: any) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </Select>
        <Select aria-label="Filter jenis transaksi" value={type} onChange={(e) => setType(e.target.value)} className="!w-auto">
          <option value="">Masuk & Keluar</option><option value="IN">Uang Masuk</option><option value="OUT">Uang Keluar</option>
        </Select>
        <div className="ml-auto flex gap-2">
          <Button variant="outline" disabled={rows.length === 0} onClick={exportCSV}><Download size={14} /> CSV</Button>
          <Button variant="outline" disabled={rows.length === 0} onClick={exportPDF}><Download size={14} /> PDF</Button>
        </div>
      </div>

      {tx.data && (
        <div className="grid grid-cols-2 gap-3">
          <Card className="!p-4"><div className="flex items-center gap-1.5 text-xs text-warmgray"><ArrowDownLeft size={14} className="text-aman" /> Uang Masuk</div><div className="num mt-1 text-lg font-bold text-aman">{money(tx.data.totalIn)}</div></Card>
          <Card className="!p-4"><div className="flex items-center gap-1.5 text-xs text-warmgray"><ArrowUpRight size={14} className="text-bahaya" /> Uang Keluar</div><div className="num mt-1 text-lg font-bold text-bahaya">{money(tx.data.totalOut)}</div></Card>
        </div>
      )}

      <SectionTitle title="Daftar Transaksi" sub="Transparan — tanpa menampilkan nama warga" />
      {tx.loading ? <Spinner /> : (
        <div className="space-y-2">
          {tx.data.transactions.map((e: any) => (
            <div key={e.seq} className="flex items-center gap-3 rounded-xl border border-hairline bg-white p-3">
              <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${e.type === "IN" ? "bg-aman-soft text-aman" : "bg-bahaya-soft text-bahaya"}`}>
                {e.type === "IN" ? <ArrowDownLeft size={18} /> : <ArrowUpRight size={18} />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium text-charcoal">{e.description}</div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-warmgray"><Badge tone="neutral">{e.pos}</Badge> {e.account_name} · {fmtDate(e.occurred_on)}
                  {e.type === "OUT" && e.note_photo && <button onClick={() => setBukti(e.note_photo)} className="inline-flex items-center gap-0.5 font-semibold text-emerald hover:underline"><Receipt size={11} /> Lihat bukti</button>}
                </div>
              </div>
              <div className={`num text-sm font-semibold ${e.type === "IN" ? "text-aman" : "text-terracotta"}`}>{e.type === "IN" ? "+" : "-"}{money(e.amount)}</div>
            </div>
          ))}
          {tx.data.transactions.length === 0 && <p className="py-6 text-center text-sm text-warmgray">Tidak ada transaksi.</p>}
        </div>
      )}

      {/* Tren & Rekap digabung ke dalam Transparansi */}
      <div className="pt-2"><Tren /></div>

      <Modal open={!!bukti} onClose={() => setBukti(null)} title="Bukti / Nota Pengeluaran">
        {bukti && <img src={bukti} alt="bukti pengeluaran" className="w-full rounded-xl" />}
        <p className="mt-2 text-xs text-warmgray">Nota fisik wajib diunggah pengurus untuk setiap pengeluaran kas — bagian dari transparansi & integritas kas RT.</p>
      </Modal>
    </>
  );
}

function Tren() {
  const { data, loading } = useApi<any>("/dues/cash/trend?months=6");
  if (loading) return <Spinner />;
  const trend = data.trend as any[];
  return (
    <>
      <Card>
        <SectionTitle title="Tren Kas 6 Bulan" sub="Pemasukan vs pengeluaran (Rp)" />
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={trend} margin={{ left: 2, right: 8, top: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e6e2dc" />
              <XAxis dataKey="period" tick={{ fontSize: 10, fill: "#5d6560" }} tickFormatter={(v) => v.slice(5)} />
              <YAxis tick={{ fontSize: 9, fill: "#5d6560" }} tickFormatter={(v) => `${(v / 1e6).toFixed(0)}jt`} />
              <Tooltip formatter={(v: any) => money(v)} contentStyle={{ borderRadius: 12, border: "1px solid #e6e2dc", fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="masuk" name="Pemasukan" fill="#1b7a5a" radius={[4, 4, 0, 0]} />
              <Bar dataKey="keluar" name="Pengeluaran" fill="#b84a39" radius={[4, 4, 0, 0]} />
              <Line type="monotone" dataKey="selisih" name="Selisih" stroke="#175b49" strokeWidth={2.5} dot={{ r: 3 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card className="!p-0 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-cream text-left text-xs text-warmgray">
            <tr><th className="p-3">Bulan</th><th className="p-3 text-right">Masuk</th><th className="p-3 text-right">Keluar</th><th className="p-3 text-right">Selisih</th></tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {trend.map((t) => (
              <tr key={t.period}>
                <td className="p-3 font-medium text-charcoal">{t.period}</td>
                <td className="num p-3 text-right text-aman">{money(t.masuk)}</td>
                <td className="num p-3 text-right text-terracotta">{money(t.keluar)}</td>
                <td className={cn("num p-3 text-right font-semibold", t.selisih >= 0 ? "text-aman" : "text-bahaya")}>{money(t.selisih)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
