import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from "recharts";
import {
  Wallet, Upload, ChevronRight, ChevronDown, Receipt, Clock, CheckCircle2,
  Building2, ArrowDownLeft, ArrowUpRight, Download, CalendarDays, Filter, Copy,
} from "lucide-react";
import { useApi, fmtDate } from "../../lib/useApi";
import { api } from "../../api/client";
import { Card, SectionTitle, Spinner, ErrorState, Badge, InvoiceStatusBadge, Button, Modal, FilterDropdown, money, cn } from "../../components/ui";
import { ActivityStrip } from "../../components/ActivityStrip";
import { toast } from "../../store/toast";

const MONTHS = ["", "Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const SHORT_MONTHS = ["", "Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

const DUMMY_QRIS_CODE = "ID1026001400138829";

const CAMPAIGN_TYPE_LABEL: Record<string, string> = {
  RUTIN: "Rutin",
  INSIDENTIL: "Khusus",
  DARURAT: "Darurat",
};

const METHOD_LABEL: Record<string, string> = {
  TRANSFER: "Transfer Bank",
  QRIS: "QRIS",
  TUNAI: "Tunai",
};

function fmtPeriodShort(period: string) {
  const [y, m] = period.split("-");
  return `${SHORT_MONTHS[Number(m)] ?? m} ${y}`;
}

/** Kode QRIS dummy SVG deterministik untuk simulasi pembayaran warga. */
function DummyQrisSvg() {
  const size = 21;
  const cells: Array<{ x: number; y: number }> = [];
  const inFinder = (x: number, y: number) =>
    (x < 7 && y < 7) || (x >= size - 7 && y < 7) || (x < 7 && y >= size - 7);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (inFinder(x, y)) continue;
      if (((x * 13 + y * 29 + x * y * 7) % 11) < 5) {
        cells.push({ x, y });
      }
    }
  }
  const Finder = ({ ox, oy }: { ox: number; oy: number }) => (
    <g transform={`translate(${ox},${oy})`}>
      <rect x={0} y={0} width={7} height={7} rx={0.8} fill="#175b49" />
      <rect x={1} y={1} width={5} height={5} rx={0.4} fill="#ffffff" />
      <rect x={2} y={2} width={3} height={3} rx={0.3} fill="#175b49" />
    </g>
  );
  return (
    <svg viewBox={`-1 -1 ${size + 2} ${size + 2}`} className="mx-auto h-36 w-36 rounded-xl border border-hairline bg-white p-1.5" role="img" aria-label="Kode QRIS RT 14">
      <Finder ox={0} oy={0} />
      <Finder ox={size - 7} oy={0} />
      <Finder ox={0} oy={size - 7} />
      {cells.map((c, i) => (
        <rect key={i} x={c.x} y={c.y} width={0.92} height={0.92} rx={0.15} fill="#1c211e" />
      ))}
    </svg>
  );
}

/** Wrapper tombol dropdown filter agar tampak jelas dapat diklik (dengan ikon + chevron). */
function FilterSelect({
  icon,
  value,
  onChange,
  ariaLabel,
  children,
  className,
}: {
  icon?: React.ReactNode;
  value: string;
  onChange: (v: string) => void;
  ariaLabel: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <FilterDropdown icon={icon} ariaLabel={ariaLabel} value={value} onChange={onChange} className={className}>
      {children}
    </FilterDropdown>
  );
}

export default function WargaKas() {
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<"iuran" | "transparansi">(params.get("tab") === "transparansi" ? "transparansi" : "iuran");
  const [auditTick, setAuditTick] = useState(0);

  useEffect(() => {
    const t = params.get("tab");
    if (t === "transparansi" || t === "iuran") setTab(t);
  }, [params]);

  function switchTab(next: "iuran" | "transparansi") {
    setTab(next);
    const p = new URLSearchParams(params);
    p.set("tab", next);
    setParams(p, { replace: true });
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-charcoal">Kas & Iuran</h1>
      <div className="flex gap-1 rounded-xl bg-white p-1">
        {([["iuran", "Tagihan Saya"], ["transparansi", "Transparansi Kas"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => switchTab(k)} className={cn("flex-1 rounded-lg py-2 text-xs font-semibold sm:text-sm", tab === k ? "bg-emerald text-white shadow-sm" : "text-warmgray")}>{l}</button>
        ))}
      </div>
      {tab === "iuran" && <Tagihan initialYear={params.get("year") ?? ""} onPaid={() => setAuditTick((t) => t + 1)} />}
      {tab === "transparansi" && <Transparansi />}
      <ActivityStrip refreshKey={`${tab}-${auditTick}`} scope="kas" title="Jejak audit Kas & Iuran" />
    </div>
  );
}

type StatusFilter = "" | "PAID" | "WAITING" | "UNPAID";

function Tagihan({ initialYear, onPaid }: { initialYear?: string; onPaid?: () => void }) {
  const [year, setYear] = useState(initialYear ?? "");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("");
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialYear !== undefined && initialYear !== "") setYear(initialYear);
  }, [initialYear]);

  const { data, loading, error, refetch } = useApi<any>(`/dues/my-invoices${year ? `?year=${year}` : ""}`, [year]);
  const [selected, setSelected] = useState<number[]>([]);
  const [payOpen, setPayOpen] = useState(false);
  const [sim, setSim] = useState<any>(null);
  const [hash, setHash] = useState<string | null>(null);
  const [method, setMethod] = useState<"TRANSFER" | "QRIS" | "TUNAI">("TRANSFER");
  const [busy, setBusy] = useState(false);
  const payInfo = useApi<any>("/dues/payment-info");

  if (loading) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={refetch} />;
  const invoices = data.invoices as any[];

  const filteredInvoices = invoices.filter((inv) => {
    if (statusFilter === "PAID") return inv.status === "PAID";
    if (statusFilter === "WAITING") return inv.status === "WAITING";
    if (statusFilter === "UNPAID") return inv.status === "UNPAID" || inv.status === "LATE";
    return true;
  });

  // Kelompokkan per bulan (dalam urutan period menurun).
  const groups: Record<string, any[]> = {};
  for (const inv of filteredInvoices) (groups[inv.period] ??= []).push(inv);
  const periods = Object.keys(groups).sort().reverse();

  const toggle = (id: number) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  function focusStatus(next: StatusFilter) {
    setStatusFilter((prev) => (prev === next ? "" : next));
    setTimeout(() => listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  async function openPay(explicitIds?: number[]) {
    const ids = explicitIds ?? selected;
    if (ids.length === 0) { toast.error("Pilih tagihan dulu"); return; }
    if (explicitIds) setSelected(explicitIds);
    setSim(await api("/dues/simulate", { method: "POST", body: { invoiceIds: ids } }));
    setHash(null);
    setPayOpen(true);
  }

  function payAllUnpaid() {
    const ids = invoices.filter((i) => i.status === "UNPAID" || i.status === "LATE").map((i) => i.id);
    if (ids.length === 0) return;
    openPay(ids);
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
      setPayOpen(false);
      setSelected([]);
      refetch();
      onPaid?.();
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }

  const STATUS_FILTER_LABEL: Record<StatusFilter, string> = {
    "": "Semua Status",
    PAID: "Lunas",
    WAITING: "Menunggu Verifikasi",
    UNPAID: "Belum/Terlambat",
  };

  return (
    <>
      {/* (1) Card Pengingat Iuran — mobile friendly & lansia friendly tanpa ganti font */}
      <Card className="bg-emerald !p-5 text-white">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-sm font-medium text-white/90">
              <Clock size={15} className="shrink-0" />
              <span>Pengingat Iuran</span>
            </div>
            <div className="num text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
              {money(data.outstandingTotal)}
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm leading-snug text-white/90">
              <span>{data.outstandingCount} tagihan belum lunas</span>
              {data.overdueCount > 0 && (
                <span className="inline-flex rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold text-white">
                  {data.overdueCount} lewat jatuh tempo
                </span>
              )}
            </div>
          </div>
          <Button
            variant="secondary"
            className="min-h-[44px] w-full justify-center px-5 text-sm sm:w-auto"
            onClick={payAllUnpaid}
            disabled={data.outstandingCount === 0}
          >
            <Wallet size={17} /> Lunasi Semua
          </Button>
        </div>
      </Card>

      {/* (2) 3 card status interaktif — klik untuk langsung memfilter daftar tagihan */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={() => focusStatus("PAID")}
          className={cn(
            "press rounded-2xl border bg-white p-3.5 text-center transition sm:p-4",
            statusFilter === "PAID"
              ? "border-aman bg-aman-soft/45 ring-2 ring-aman/30"
              : "border-hairline hover:border-aman/40",
          )}
        >
          <div className="num text-2xl font-bold text-aman">{data.paidCount}</div>
          <div className="mt-0.5 text-xs font-medium leading-tight text-warmgray">Lunas</div>
        </button>
        <button
          type="button"
          onClick={() => focusStatus("WAITING")}
          className={cn(
            "press rounded-2xl border bg-white p-3.5 text-center transition sm:p-4",
            statusFilter === "WAITING"
              ? "border-waspada bg-waspada-soft/50 ring-2 ring-waspada/30"
              : "border-hairline hover:border-waspada/40",
          )}
        >
          <div className="num text-2xl font-bold text-waspada">{data.waitingCount}</div>
          <div className="mt-0.5 text-xs font-medium leading-tight text-warmgray">Menunggu Verifikasi</div>
        </button>
        <button
          type="button"
          onClick={() => focusStatus("UNPAID")}
          className={cn(
            "press rounded-2xl border bg-white p-3.5 text-center transition sm:p-4",
            statusFilter === "UNPAID"
              ? "border-bahaya bg-bahaya-soft/50 ring-2 ring-bahaya/30"
              : "border-hairline hover:border-bahaya/40",
          )}
        >
          <div className="num text-2xl font-bold text-bahaya">{data.outstandingCount}</div>
          <div className="mt-0.5 text-xs font-medium leading-tight text-warmgray">Belum/Terlambat</div>
        </button>
      </div>

      {/* Ringkasan Iuran Tepat Waktu (sumber data sama dengan kartu Beranda) */}
      <Card className="!p-3.5 flex flex-wrap items-center justify-between gap-2 border-emerald/20 bg-emerald-soft/60">
        <div className="text-xs leading-relaxed text-charcoal sm:text-sm">
          <span className="font-semibold text-emerald">Iuran Tepat Waktu (≤ tgl 10):</span>{" "}
          {data.onTimePct === null ? (
            <span className="text-warmgray">Belum ada data</span>
          ) : (
            <span className="num font-bold text-emerald">{data.onTimePct}% ({data.onTimeCount}/{data.totalEligible} bulan wajib bayar)</span>
          )}
        </div>
        {year && <Badge tone="emerald">Tahun {year}</Badge>}
      </Card>

      {/* (3) Header Rincian Tagihan per Bulan mobile-friendly + Filter Tahun & Filter 3 Kategori Status */}
      <div ref={listRef} className="space-y-3 pt-1">
        <div>
          <h2 className="text-lg font-bold leading-snug text-charcoal">Rincian Tagihan per Bulan</h2>
          <p className="mt-0.5 text-xs text-warmgray">Saring berdasarkan tahun atau status pembayaran</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <FilterSelect
            icon={<CalendarDays size={14} />}
            ariaLabel="Filter tahun iuran"
            value={year}
            onChange={(v) => { setYear(v); setSelected([]); }}
          >
            <option value="">Semua Tahun</option>
            {data.years.map((y: string) => <option key={y} value={y}>{y}</option>)}
          </FilterSelect>

          <FilterSelect
            icon={<Filter size={14} />}
            ariaLabel="Filter status tagihan"
            value={statusFilter}
            onChange={(v) => setStatusFilter(v as StatusFilter)}
          >
            <option value="">Semua Status</option>
            <option value="PAID">Lunas ({data.paidCount})</option>
            <option value="WAITING">Menunggu Verifikasi ({data.waitingCount})</option>
            <option value="UNPAID">Belum/Terlambat ({data.outstandingCount})</option>
          </FilterSelect>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {([
            ["", "Semua"],
            ["PAID", "Lunas"],
            ["WAITING", "Menunggu Verifikasi"],
            ["UNPAID", "Belum/Terlambat"],
          ] as const).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setStatusFilter(k)}
              className={cn(
                "press rounded-full border px-3 py-1.5 text-xs font-semibold transition",
                statusFilter === k
                  ? "border-emerald bg-emerald text-white"
                  : "border-hairline bg-white text-warmgray hover:border-emerald/40 hover:text-charcoal",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* (4) Sticky bar pilihan: tombol "Bayar" */}
      {selected.length > 0 && (
        <div className="sticky top-16 z-10 flex items-center justify-between gap-3 rounded-xl border border-emerald/30 bg-emerald-soft px-4 py-2.5 shadow-sm">
          <span className="text-sm font-medium text-emerald">{selected.length} tagihan dipilih</span>
          <Button onClick={() => openPay()}>Bayar</Button>
        </div>
      )}

      {periods.length === 0 ? (
        <Card>
          <p className="py-4 text-center text-sm text-warmgray">
            Tidak ada tagihan untuk filter <b>{STATUS_FILTER_LABEL[statusFilter]}</b>{year ? ` tahun ${year}` : ""}.
          </p>
        </Card>
      ) : (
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
                    const isPaid = inv.status === "PAID";
                    const isWaiting = inv.status === "WAITING";
                    const payable = inv.status === "UNPAID" || inv.status === "LATE";

                    if (isPaid) {
                      return (
                        <div key={inv.id} className="flex items-center gap-3 rounded-xl border border-aman/30 bg-aman-soft/45 p-3">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-aman/15 text-aman" aria-label="Sudah lunas">
                            <CheckCircle2 size={17} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-semibold text-charcoal">{inv.campaign_name ?? "Iuran"}</div>
                            <div className="num text-xs text-warmgray">
                              {money(inv.amount)} · {CAMPAIGN_TYPE_LABEL[inv.campaign_type ?? "RUTIN"] ?? inv.campaign_type ?? "Rutin"}
                              {inv.paid_at ? ` · dibayar ${fmtDate(inv.paid_at)}` : ""}
                              {inv.on_time ? (
                                <span className="font-medium text-aman"> · tepat waktu</span>
                              ) : inv.late_days > 0 ? (
                                <span className="font-medium text-waspada"> · terlambat {inv.late_days} hari</span>
                              ) : null}
                            </div>
                          </div>
                          <InvoiceStatusBadge status="PAID" />
                        </div>
                      );
                    }

                    if (isWaiting) {
                      return (
                        <div key={inv.id} className="flex items-center gap-3 rounded-xl border border-waspada/35 bg-waspada-soft/50 p-3">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-waspada/15 text-waspada" aria-label="Menunggu verifikasi">
                            <Clock size={16} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-semibold text-charcoal">{inv.campaign_name ?? "Iuran"}</div>
                            <div className="num text-xs text-warmgray">{money(inv.amount)} · {CAMPAIGN_TYPE_LABEL[inv.campaign_type ?? "RUTIN"] ?? inv.campaign_type ?? "Rutin"} · bukti terkirim</div>
                          </div>
                          <InvoiceStatusBadge status="WAITING" />
                        </div>
                      );
                    }

                    return (
                      <label
                        key={inv.id}
                        className={cn(
                          "flex cursor-pointer items-center gap-3 rounded-xl border bg-white p-3 transition-colors",
                          selected.includes(inv.id)
                            ? "border-emerald bg-emerald-soft/40"
                            : inv.overdue || inv.status === "LATE"
                              ? "border-bahaya/30 hover:border-bahaya/60"
                              : "border-hairline hover:border-emerald/40",
                        )}
                      >
                        <input type="checkbox" disabled={!payable} checked={selected.includes(inv.id)} onChange={() => toggle(inv.id)} className="h-5 w-5 shrink-0 cursor-pointer accent-emerald" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-semibold text-charcoal">{inv.campaign_name ?? "Iuran"}</div>
                          <div className="num text-xs text-warmgray">
                            {money(inv.amount)} · {CAMPAIGN_TYPE_LABEL[inv.campaign_type ?? "RUTIN"] ?? inv.campaign_type ?? "Rutin"}
                            {inv.overdue && <span className="font-medium text-bahaya"> · lewat jatuh tempo</span>}
                          </div>
                        </div>
                        <InvoiceStatusBadge status={inv.status} />
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* (5) Modal Bayar Iuran — kode QRIS dummy (tanpa keterangan scan di aplikasi bank) & "Bayar sesuai nominal" */}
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
                  <button key={mth} onClick={() => setMethod(mth)} className={cn("flex-1 rounded-lg border py-2 text-xs font-semibold", method === mth ? "border-emerald bg-emerald-soft text-emerald" : "border-hairline text-warmgray")}>{METHOD_LABEL[mth]}</button>
                ))}
              </div>
              {method === "TRANSFER" && payInfo.data && (
                <div className="mt-3 space-y-1.5 rounded-lg bg-cream p-3 text-xs">
                  <div className="flex items-start gap-2">
                    <Building2 size={14} className="mt-0.5 shrink-0 text-emerald" />
                    <span className="num font-semibold text-charcoal">{payInfo.data.rekening}</span>
                  </div>
                  <p className="text-warmgray">Bayar sesuai nominal, lalu unggah bukti di bawah.</p>
                </div>
              )}
              {method === "QRIS" && (
                <div className="mt-3 space-y-2.5 rounded-lg bg-cream p-3 text-center text-xs">
                  <div className="font-semibold text-charcoal">QRIS Kas RT 14 / RW 13</div>
                  <DummyQrisSvg />
                  <div className="flex items-center justify-center gap-2">
                    <span className="num rounded-lg border border-hairline bg-white px-2.5 py-1 font-semibold text-charcoal">
                      NMID: {DUMMY_QRIS_CODE}
                    </span>
                    <button
                      type="button"
                      onClick={() => { navigator.clipboard?.writeText(DUMMY_QRIS_CODE); toast.success("Kode QRIS disalin."); }}
                      className="inline-flex items-center gap-1 rounded-lg border border-hairline bg-white px-2 py-1 text-[11px] font-semibold text-emerald hover:bg-emerald-soft"
                    >
                      <Copy size={12} /> Salin
                    </button>
                  </div>
                  <p className="text-warmgray">Bayar sesuai nominal, lalu unggah bukti di bawah.</p>
                </div>
              )}
            </div>

            <label className="flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border border-dashed border-hairline p-4 text-center hover:border-emerald/50">
              <Upload className="text-emerald" size={20} />
              <span className="text-sm font-medium text-charcoal">
                {method === "TUNAI" ? "Unggah bukti serah terima (opsional)" : method === "QRIS" ? "Unggah bukti pembayaran QRIS" : "Unggah bukti transfer"}
              </span>
              <span className="text-[11px] text-warmgray">
                {method === "TUNAI" ? "Serahkan uang tunai ke pengurus; foto nota bila ada." : hash ? `Sidik berkas terverifikasi (${hash.slice(0, 12)}… · anti-duplikat)` : "Keaslian berkas diverifikasi otomatis di peramban"}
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
    const w = window.open("", "_blank"); if (!w) { toast.error("Izinkan pop-up untuk mengekspor PDF."); return; }
    const esc = (s: any) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const trs = rows.map((e) => `<tr><td>${esc(e.occurred_on)}</td><td>${esc(e.account_name)}</td><td>${esc(e.pos)}</td><td>${e.type === "IN" ? "Masuk" : "Keluar"}</td><td>${esc(e.description)}</td><td class="r">${e.type === "IN" ? "+" : "-"}${esc(money(e.amount))}</td></tr>`).join("");
    w.document.write(`<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>Transparansi Kas RT 14 RW 13</title><style>body{font-family:system-ui,sans-serif;color:#2b2b2b;padding:24px}h2{margin:0 0 4px}p{color:#666;font-size:12px;margin:0 0 16px}table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #ddd;padding:6px 8px;text-align:left}th{background:#f3f1ee}.r{text-align:right}</style></head><body><h2>Laporan Transparansi Kas — RT 14 / RW 13 Sidotopo Wetan</h2><p>Dicetak ${esc(new Date().toLocaleString("id-ID"))} · Total masuk ${esc(money(tx.data.totalIn))} · Total keluar ${esc(money(tx.data.totalOut))}</p><table><thead><tr><th>Tanggal</th><th>Kantong</th><th>Pos</th><th>Jenis</th><th>Keterangan</th><th class="r">Jumlah</th></tr></thead><tbody>${trs}</tbody></table><script>window.onload=function(){window.print()}</script></body></html>`);
    w.document.close();
  }

  if (summary.loading || accounts.loading) return <Spinner />;
  if (summary.error || accounts.error) return <ErrorState message={summary.error || accounts.error || "Gagal memuat transparansi kas."} onRetry={() => { summary.refetch(); accounts.refetch(); }} />;
  return (
    <>
      {/* (1) Card Total Kas saja tanpa 3 card bawah */}
      <Card className="bg-emerald !p-5 text-white">
        <div className="text-sm font-medium text-white/85">Total Kas</div>
        <div className="num mt-1 text-3xl font-bold sm:text-4xl">{money(summary.data.total)}</div>
      </Card>

      <div className="flex flex-wrap items-center gap-2">
        <FilterSelect icon={<Filter size={14} />} ariaLabel="Filter kantong kas" value={acct} onChange={setAcct}>
          <option value="">Semua Kantong</option>
          {accounts.data.accounts.map((a: any) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </FilterSelect>
        <FilterSelect ariaLabel="Filter jenis transaksi" value={type} onChange={setType}>
          <option value="">Masuk & Keluar</option>
          <option value="IN">Uang Masuk</option>
          <option value="OUT">Uang Keluar</option>
        </FilterSelect>
        <div className="ml-auto flex gap-2">
          <Button variant="outline" className="!px-3 !py-2 !text-xs" disabled={rows.length === 0} onClick={exportCSV}><Download size={14} /> CSV</Button>
          <Button variant="outline" className="!px-3 !py-2 !text-xs" disabled={rows.length === 0} onClick={exportPDF}><Download size={14} /> PDF</Button>
        </div>
      </div>

      {tx.data && (
        <div className="grid grid-cols-2 gap-3">
          <Card className="!p-4"><div className="flex items-center gap-1.5 text-xs text-warmgray"><ArrowDownLeft size={14} className="text-aman" /> Uang Masuk</div><div className="num mt-1 text-base font-bold text-aman sm:text-lg">{money(tx.data.totalIn)}</div></Card>
          <Card className="!p-4"><div className="flex items-center gap-1.5 text-xs text-warmgray"><ArrowUpRight size={14} className="text-bahaya" /> Uang Keluar</div><div className="num mt-1 text-base font-bold text-bahaya sm:text-lg">{money(tx.data.totalOut)}</div></Card>
        </div>
      )}

      <SectionTitle title="Daftar Transaksi" sub="Transparan — tanpa menampilkan nama warga" />
      {tx.loading ? <Spinner /> : (
        <div className="space-y-2">
          {tx.data.transactions.map((e: any) => (
            <div key={e.seq} className="flex items-center gap-3 rounded-xl border border-hairline bg-white p-3">
              <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${e.type === "IN" ? "bg-aman-soft text-aman" : "bg-bahaya-soft text-bahaya"}`}>
                {e.type === "IN" ? <ArrowDownLeft size={18} /> : <ArrowUpRight size={18} />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium text-charcoal">{e.description}</div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-warmgray">
                  <Badge tone="neutral">{e.pos}</Badge>
                  <span>{e.account_name} · {fmtDate(e.occurred_on)}</span>
                  {e.type === "OUT" && e.note_photo && (
                    <button onClick={() => setBukti(e.note_photo)} className="inline-flex items-center gap-0.5 font-semibold text-emerald hover:underline">
                      <Receipt size={11} /> Lihat bukti
                    </button>
                  )}
                </div>
              </div>
              <div className={`num shrink-0 text-xs font-semibold sm:text-sm ${e.type === "IN" ? "text-aman" : "text-terracotta"}`}>
                {e.type === "IN" ? "+" : "-"}{money(e.amount)}
              </div>
            </div>
          ))}
          {tx.data.transactions.length === 0 && <p className="py-6 text-center text-sm text-warmgray">Tidak ada transaksi.</p>}
        </div>
      )}

      {/* (3) & (4) Tren & Rekap Kas (6 Bulan / 1 Tahun) + tabel mobile friendly */}
      <div className="pt-2"><Tren /></div>

      <Modal open={!!bukti} onClose={() => setBukti(null)} title="Bukti / Nota Pengeluaran">
        {bukti && <img src={bukti} alt="bukti pengeluaran" className="w-full rounded-xl" />}
        <p className="mt-2 text-xs text-warmgray">Nota fisik wajib diunggah pengurus untuk setiap pengeluaran kas — bagian dari transparansi & integritas kas RT.</p>
      </Modal>
    </>
  );
}

function Tren() {
  const [months, setMonths] = useState<6 | 12>(6);
  const { data, loading, error, refetch } = useApi<any>(`/dues/cash/trend?months=${months}`, [months]);
  if (loading) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={refetch} />;
  const trend = data.trend as any[];

  return (
    <div className="space-y-4">
      <Card>
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-charcoal">Tren Kas {months === 12 ? "1 Tahun" : "6 Bulan"}</h2>
            <p className="mt-0.5 text-xs text-warmgray sm:text-sm">Pemasukan dan pengeluaran (Rp)</p>
          </div>
          <div className="inline-flex rounded-xl border border-hairline bg-cream p-1 text-xs">
            {([
              [6, "6 Bulan"],
              [12, "1 Tahun"],
            ] as const).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => setMonths(m)}
                className={cn(
                  "rounded-lg px-3 py-1.5 font-semibold transition",
                  months === m ? "bg-emerald text-white shadow-sm" : "text-warmgray hover:text-charcoal",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={trend} margin={{ left: 2, right: 8, top: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e6e2dc" />
              <XAxis dataKey="period" tick={{ fontSize: 10, fill: "#5d6560" }} tickFormatter={(v) => SHORT_MONTHS[Number(String(v).slice(5))] ?? String(v).slice(5)} />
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

      {/* Tabel rekap desktop (4 kolom lega) + tampilan mobile ringkas (kolom Selisih selalu terlihat penuh) */}
      <Card className="!p-0 overflow-hidden">
        <div className="border-b border-hairline bg-cream/60 px-4 py-2.5 text-xs font-semibold text-charcoal">
          Rekap Bulanan ({months === 12 ? "12 Bulan Terakhir" : "6 Bulan Terakhir"})
        </div>

        {/* Mobile view: 100% terbaca tanpa terpotong */}
        <div className="divide-y divide-hairline sm:hidden">
          {trend.map((t) => (
            <div key={t.period} className="space-y-1.5 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-charcoal">{fmtPeriodShort(t.period)}</span>
                <span className={cn("num text-sm font-bold", t.selisih >= 0 ? "text-aman" : "text-bahaya")}>
                  Selisih {t.selisih >= 0 ? "+" : ""}{money(t.selisih)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-warmgray">Masuk: <b className="num text-aman">{money(t.masuk)}</b></span>
                <span className="text-warmgray">Keluar: <b className="num text-terracotta">{money(t.keluar)}</b></span>
              </div>
            </div>
          ))}
        </div>

        {/* Desktop view: tabel 4 kolom rapi */}
        <div className="hidden overflow-x-auto sm:block">
          <table className="w-full text-sm">
            <thead className="bg-cream text-left text-xs text-warmgray">
              <tr>
                <th className="p-3">Bulan</th>
                <th className="p-3 text-right">Masuk</th>
                <th className="p-3 text-right">Keluar</th>
                <th className="p-3 text-right">Selisih</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {trend.map((t) => (
                <tr key={t.period}>
                  <td className="p-3 font-medium text-charcoal">{fmtPeriodShort(t.period)}</td>
                  <td className="num p-3 text-right text-aman">{money(t.masuk)}</td>
                  <td className="num p-3 text-right text-terracotta">{money(t.keluar)}</td>
                  <td className={cn("num p-3 text-right font-semibold", t.selisih >= 0 ? "text-aman" : "text-bahaya")}>
                    {t.selisih >= 0 ? "+" : ""}{money(t.selisih)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
