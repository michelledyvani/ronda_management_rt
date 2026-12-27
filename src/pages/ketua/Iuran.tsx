import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  CheckCircle2, Receipt, Plus, Search, AlertTriangle, Sparkles, Filter,
  ArrowUpDown, ChevronDown, ChevronRight, ArrowDownLeft, ArrowUpRight,
  Wallet, Power, Eye, Check, ShieldCheck, Download,
} from "lucide-react";
import { useApi, fmtDate } from "../../lib/useApi";
import { api } from "../../api/client";
import {
  Card, SectionTitle, Spinner, ErrorState, Badge, InvoiceStatusBadge, Button, Modal,
  Field, TextInput, TextArea, Select, FilterDropdown, Stepper, money, cn,
} from "../../components/ui";
import { ConfirmPinModal } from "../../components/PinModal";
import { ActivityStrip } from "../../components/ActivityStrip";
import { PhotoInput } from "../../components/PhotoInput";
import { toast } from "../../store/toast";

const FOUR_EYES = 1_000_000;

const SEVEN_CATEGORIES = [
  "Iuran Warga",
  "Dana Darurat",
  "Iuran Khusus",
  "Pembangunan & Fasilitas",
  "Kebersihan & Lingkungan",
  "Keamanan & Penerangan",
  "Kegiatan & Sosial Warga",
] as const;

const KIND_TONE: Record<string, "emerald" | "bahaya" | "waspada"> = {
  RUTIN: "emerald",
  DARURAT: "bahaya",
  KHUSUS: "waspada",
};

const KIND_LABEL: Record<string, string> = {
  RUTIN: "Rutin",
  DARURAT: "Darurat",
  KHUSUS: "Khusus",
  INSIDENTIL: "Khusus",
};

function FilterSelect({
  icon,
  label,
  value,
  onChange,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  onChange: (v: string) => void;
  children: React.ReactNode;
}) {
  return (
    <FilterDropdown
      icon={icon}
      ariaLabel={label}
      value={value}
      onChange={onChange}
      active={value !== "" && value !== "recent"}
      fullWidth
    >
      {children}
    </FilterDropdown>
  );
}

export default function KetuaIuran() {
  const [params, setParams] = useSearchParams();
  const validTab = (v: string | null): "verif" | "status" | "campaign" =>
    v === "status" || v === "campaign" ? v : "verif";
  const [tab, setTab] = useState<"verif" | "status" | "campaign">(() => validTab(params.get("tab")));
  const [actTick, setActTick] = useState(0);
  const urlFilter = params.get("filter") ?? "";
  const urlSort = params.get("sort") ?? "recent";

  useEffect(() => {
    const t = params.get("tab");
    if (t) setTab(validTab(t));
  }, [params]);

  function switchTab(next: "verif" | "status" | "campaign") {
    setTab(next);
    const p = new URLSearchParams(params);
    p.set("tab", next);
    if (next !== "status") {
      p.delete("filter");
      p.delete("sort");
    }
    setParams(p, { replace: true });
  }

  const auditConfig =
    tab === "verif"
      ? { scope: "iuran_verif" as const, title: "Jejak audit Verifikasi Bukti" }
      : tab === "status"
        ? { scope: "iuran_status" as const, title: "Jejak audit Status Bayar" }
        : { scope: "iuran_program" as const, title: "Jejak audit Program Iuran & Kas" };

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-charcoal">Manajemen Iuran</h1>

      {/* Navigasi atas mobile-friendly: 3 kolom proporsional */}
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-white p-1">
        {([
          ["verif", "Verifikasi Bukti"],
          ["status", "Status Bayar"],
          ["campaign", "Program Iuran"],
        ] as const).map(([k, l]) => (
          <button
            key={k}
            type="button"
            onClick={() => switchTab(k)}
            className={cn(
              "min-h-[42px] rounded-lg px-1.5 py-2 text-center text-[11px] font-semibold leading-tight transition sm:text-sm",
              tab === k ? "bg-emerald text-white shadow-sm" : "text-warmgray hover:text-charcoal",
            )}
          >
            {l}
          </button>
        ))}
      </div>

      {tab === "verif" && <Verif onChanged={() => setActTick((n) => n + 1)} />}
      {tab === "status" && <Status initialFilter={urlFilter} initialSort={urlSort} />}
      {tab === "campaign" && <Campaigns onChanged={() => setActTick((n) => n + 1)} />}

      {/* Jejak audit terpisah untuk masing-masing 3 menu */}
      <ActivityStrip scope={auditConfig.scope} title={auditConfig.title} refreshKey={`${tab}-${actTick}`} />
    </div>
  );
}

// ============================================================================
// TAB 1: VERIFIKASI BUKTI (Pisah Perlu Cek vs Cocok Otomatis + Batch Setuju 1x PIN)
// ============================================================================

function TransferProofVisual({ payment }: { payment: any }) {
  const isMismatch = payment.ocr_amount != null && Number(payment.ocr_amount) !== Number(payment.amount);
  return (
    <div className="overflow-hidden rounded-xl border border-hairline bg-cream/60">
      <div className="flex items-center justify-between bg-emerald px-4 py-2.5 text-white">
        <div className="flex items-center gap-2 text-xs font-semibold">
          <Receipt size={15} /> Bukti Transfer Warga ({payment.method})
        </div>
        <span className="num text-[11px] opacity-90">{payment.receipt_code}</span>
      </div>
      <div className="space-y-2.5 p-4 text-xs sm:text-sm">
        <div className="flex items-center justify-between border-b border-dashed border-hairline pb-2">
          <span className="text-warmgray">Pengirim</span>
          <b className="text-charcoal">{payment.full_name ?? "Warga"} ({payment.gang ?? "-"})</b>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-warmgray">Nominal Tagihan</span>
          <b className="num text-charcoal">{money(payment.amount)}</b>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-warmgray">Nominal Terbaca Otomatis</span>
          <b className={cn("num", isMismatch ? "text-bahaya" : "text-aman")}>
            {money(payment.ocr_amount ?? payment.amount)}
          </b>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-warmgray">Tanggal Transfer</span>
          <span className="num font-medium text-charcoal">{payment.ocr_date ?? fmtDate(payment.created_at)}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-warmgray">Periode Iuran</span>
          <span className="num font-medium text-charcoal">{payment.period ?? "-"}</span>
        </div>
      </div>
    </div>
  );
}

function Verif({ onChanged }: { onChanged: () => void }) {
  const { data, loading, error, refetch } = useApi<any>("/dues/payments/pending");
  const [inspect, setInspect] = useState<any>(null); // Modal Cek bukti manual
  const [confirmOne, setConfirmOne] = useState<any>(null); // PIN tunggal
  const [selectedAutoIds, setSelectedAutoIds] = useState<number[]>([]);
  const [confirmBatch, setConfirmBatch] = useState(false); // PIN batch cocok otomatis
  const [busy, setBusy] = useState(false);

  const payments: any[] = data?.payments ?? [];
  const needsCheck = payments.filter((p) => p.verify_flag !== "AUTO_MATCH");
  const autoMatch = payments.filter((p) => p.verify_flag === "AUTO_MATCH");

  useEffect(() => {
    setSelectedAutoIds(autoMatch.map((p) => p.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  function toggleAutoId(id: number) {
    setSelectedAutoIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function verifyOne(pin: string) {
    if (!confirmOne) return;
    setBusy(true);
    try {
      await api(`/dues/payments/${confirmOne.id}/verify`, { method: "POST", pin });
      toast.success("Pembayaran disetujui dan masuk ke kas RT.");
      setConfirmOne(null);
      setInspect(null);
      refetch();
      onChanged();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function verifyBatch(pin: string) {
    if (selectedAutoIds.length === 0) return;
    setBusy(true);
    try {
      const res = await api<any>("/dues/payments/verify-batch", {
        method: "POST",
        pin,
        body: { paymentIds: selectedAutoIds },
      });
      toast.success(`${res.verifiedCount} bukti bayar disetujui sekaligus (${money(res.totalAmount)}).`);
      setConfirmBatch(false);
      refetch();
      onChanged();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={refetch} />;

  const selectedAutoTotal = autoMatch
    .filter((p) => selectedAutoIds.includes(p.id))
    .reduce((s, p) => s + Number(p.amount), 0);

  return (
    <div className="space-y-5">
      {/* Keterangan singkat tanpa card panjang */}
      <p className="flex items-center gap-1.5 text-xs text-warmgray">
        <Sparkles size={14} className="shrink-0 text-emerald" />
        Sistem mengecek kecocokan nominal dan tanggal transfer.
      </p>

      {payments.length === 0 ? (
        <Card>
          <p className="text-center text-sm text-warmgray">Tidak ada bukti bayar yang menunggu verifikasi. 🎉</p>
        </Card>
      ) : (
        <>
          {/* BAGIAN 1: PERLU DICEK MANUAL */}
          {needsCheck.length > 0 && (
            <section className="space-y-3">
              <SectionTitle
                title={`Perlu Cek Manual (${needsCheck.length})`}
                sub="Periksa bukti transfer dan catatan sistem terlebih dahulu sebelum menyetujui"
              />
              {needsCheck.map((p: any) => (
                <Card key={p.id} className="border-waspada/45 !p-4">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="num text-lg font-bold text-charcoal">{money(p.amount)}</div>
                        <div className="mt-0.5 text-sm font-semibold text-charcoal truncate">{p.full_name ?? "Warga"}</div>
                        <div className="text-xs text-warmgray">
                          {p.gang ?? "-"} · {p.method} · <span className="num">{p.receipt_code}</span>
                        </div>
                      </div>
                      <Badge tone="waspada">
                        <AlertTriangle size={11} className="mr-1 shrink-0" /> Perlu Cek
                      </Badge>
                    </div>

                    <div className="rounded-xl bg-bahaya-soft/60 px-3 py-2 text-xs text-bahaya">
                      Nominal terbaca <b className="num">{money(p.ocr_amount ?? 0)}</b> ≠ tagihan <b className="num">{money(p.amount)}</b>
                    </div>

                    <div className="border-t border-hairline pt-2.5 sm:flex sm:justify-end">
                      <Button variant="outline" className="min-h-[42px] w-full sm:w-auto" onClick={() => setInspect(p)}>
                        <Eye size={15} /> Cek
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </section>
          )}

          {/* BAGIAN 2: COCOK OTOMATIS (Bisa Setuju Sekaligus dalam 1x PIN) */}
          {autoMatch.length > 0 && (
            <section className="space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <SectionTitle
                  title={`Siap Disetujui — Cocok Otomatis (${autoMatch.length})`}
                  sub="Nominal & tanggal sudah cocok; Anda bisa menyetujui sekaligus dalam 1× PIN"
                />
                <Button
                  className="min-h-[42px] w-full shrink-0 sm:w-auto"
                  disabled={selectedAutoIds.length === 0}
                  onClick={() => setConfirmBatch(true)}
                >
                  <Check size={15} /> Setuju Terpilih ({selectedAutoIds.length})
                </Button>
              </div>

              {autoMatch.map((p: any) => {
                const checked = selectedAutoIds.includes(p.id);
                return (
                  <Card
                    key={p.id}
                    className={cn("!p-4 transition", checked ? "border-emerald/35 bg-emerald-soft/15" : "border-hairline")}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          aria-label={`Pilih bukti bayar ${p.full_name ?? "Warga"}`}
                          checked={checked}
                          onChange={() => toggleAutoId(p.id)}
                          className="mt-1 h-4 w-4 shrink-0 accent-emerald"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="num text-lg font-bold text-charcoal">{money(p.amount)}</span>
                            <Badge tone="aman">
                              <CheckCircle2 size={11} className="mr-1 shrink-0" /> Cocok Otomatis
                            </Badge>
                          </div>
                          <div className="mt-0.5 text-sm font-semibold text-charcoal truncate">{p.full_name ?? "Warga"}</div>
                          <div className="text-xs text-warmgray">
                            {p.gang ?? "-"} · {p.method} · <span className="num">{p.receipt_code}</span>
                          </div>
                        </div>
                      </div>

                      <div className="border-t border-hairline pt-2.5 sm:flex sm:justify-end">
                        <Button className="min-h-[40px] w-full sm:w-auto" onClick={() => setConfirmOne(p)}>
                          <Check size={15} /> Setuju
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </section>
          )}
        </>
      )}

      {/* Modal Detail Cek Bukti Transfer (untuk status Perlu Cek Manual) */}
      <Modal open={!!inspect} onClose={() => setInspect(null)} title="Cek Bukti Transfer" wide>
        {inspect && (
          <div className="space-y-4">
            <TransferProofVisual payment={inspect} />

            <div className="rounded-xl border border-waspada/40 bg-waspada-soft p-3.5 text-xs leading-relaxed text-[#7c4d0b]">
              <div className="mb-1 flex items-center gap-1.5 font-bold">
                <AlertTriangle size={15} className="shrink-0" /> Alasan Perlu Cek Manual
              </div>
              <p>{inspect.check_reason}</p>
            </div>

            <div className="grid grid-cols-2 gap-2 border-t border-hairline pt-3">
              <Button variant="outline" onClick={() => setInspect(null)}>Kembali</Button>
              <Button onClick={() => setConfirmOne(inspect)}>
                <Check size={15} /> Setuju
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal PIN Setuju 1 Pembayaran */}
      <ConfirmPinModal
        open={!!confirmOne}
        onClose={() => setConfirmOne(null)}
        onConfirm={verifyOne}
        loading={busy}
        title="Setujui Bukti Bayar"
        message={
          <>
            Setujui pembayaran <b>{confirmOne?.full_name ?? "Warga"}</b> sebesar{" "}
            <b className="num">{money(confirmOne?.amount ?? 0)}</b>? Tagihan akan ditandai lunas dan otomatis tercatat di kas RT.
          </>
        }
      />

      {/* Modal PIN Setuju Batch (Sekaligus untuk Cocok Otomatis) */}
      <ConfirmPinModal
        open={confirmBatch}
        onClose={() => setConfirmBatch(false)}
        onConfirm={verifyBatch}
        loading={busy}
        title="Setujui Sekaligus (Cocok Otomatis)"
        message={
          <>
            Menyetujui <b>{selectedAutoIds.length} bukti bayar</b> yang sudah cocok otomatis dengan total{" "}
            <b className="num">{money(selectedAutoTotal)}</b> dalam 1× otorisasi PIN. Lanjutkan?
          </>
        }
      />
    </div>
  );
}

// ============================================================================
// TAB 2: STATUS BAYAR (Filter jelas terlihat sebagai tombol dropdown)
// ============================================================================

function Status({ initialFilter = "", initialSort = "recent" }: { initialFilter?: string; initialSort?: string }) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState(initialFilter);
  const [sort, setSort] = useState(initialSort);

  useEffect(() => {
    if (initialFilter) setFilter(initialFilter);
    if (initialSort) setSort(initialSort);
  }, [initialFilter, initialSort]);

  const { data, loading, error, refetch } = useApi<any>(
    `/dues/warga-status?q=${encodeURIComponent(q)}&filter=${filter}&sort=${sort}`,
    [q, filter, sort],
  );

  function exportStatusCsv() {
    const rows: any[] = data?.warga ?? [];
    const head = ["Nama Warga", "Gang", "Status", "Bulan Lunas", "Total Tagihan", "Tunggakan (Bulan)", "Nominal Belum Bayar (Rp)"];
    const body = rows.map((w) => [
      String(w.name ?? "").replace(/"/g, '""'),
      String(w.gang ?? "").replace(/"/g, '""'),
      w.status === "LUNAS" ? "Lunas" : w.status === "WAITING" ? "Menunggu Verifikasi" : w.status === "TELAT" ? "Terlambat" : "Belum Bayar",
      w.paid,
      w.total,
      w.unpaidMonths ?? 0,
      w.outstanding ?? 0,
    ]);
    const csv = [head, ...body].map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rekap-status-iuran-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="flex flex-1 items-center gap-2 rounded-xl border border-hairline bg-white px-3">
          <Search size={16} className="text-warmgray" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari nama warga..."
            className="w-full py-2.5 text-sm outline-none"
          />
        </div>
        <Button
          variant="outline"
          className="w-full shrink-0 !px-3.5 !py-2.5 !text-xs sm:w-auto"
          disabled={!data?.warga?.length}
          onClick={exportStatusCsv}
        >
          <Download size={14} /> Ekspor Rekap CSV
        </Button>
      </div>

      {/* 2 Filter dropdown yang tegas terlihat sebagai tombol filter */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <FilterSelect icon={<Filter size={15} />} label="Filter status bayar" value={filter} onChange={setFilter}>
          <option value="">Filter: Semua Status</option>
          <option value="BELUM_LUNAS">Filter: Semua Belum Lunas</option>
          <option value="MENUNGGAK">Filter: Menunggak (≥ 2 Bulan)</option>
          <option value="LUNAS">Filter: Lunas</option>
          <option value="WAITING">Filter: Menunggu Verifikasi</option>
          <option value="BELUM">Filter: Belum Bayar</option>
          <option value="TELAT">Filter: Terlambat</option>
        </FilterSelect>

        <FilterSelect icon={<ArrowUpDown size={15} />} label="Urutkan daftar" value={sort} onChange={setSort}>
          <option value="recent">Urutkan: Terbaru</option>
          <option value="arrears">Urutkan: Tunggakan Terlama</option>
          <option value="unpaid">Urutkan: Belum Bayar</option>
          <option value="name">Urutkan: Nama (A–Z)</option>
        </FilterSelect>
      </div>

      {loading ? (
        <Spinner />
      ) : error ? (
        <ErrorState message={error} onRetry={refetch} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <button type="button" onClick={() => setFilter(filter === "LUNAS" ? "" : "LUNAS")} className="text-left">
              <Card className={cn("!p-3 text-center transition", filter === "LUNAS" && "ring-2 ring-aman")}>
                <div className="num text-xl font-bold text-aman">{data.counts.lunas}</div>
                <div className="text-[11px] font-medium text-warmgray">Lunas</div>
              </Card>
            </button>
            <button type="button" onClick={() => setFilter(filter === "WAITING" ? "" : "WAITING")} className="text-left">
              <Card className={cn("!p-3 text-center transition", filter === "WAITING" && "ring-2 ring-waspada")}>
                <div className="num text-xl font-bold text-waspada">{data.counts.waiting ?? 0}</div>
                <div className="text-[11px] font-medium text-warmgray">Menunggu</div>
              </Card>
            </button>
            <button type="button" onClick={() => setFilter(filter === "BELUM" ? "" : "BELUM")} className="text-left">
              <Card className={cn("!p-3 text-center transition", filter === "BELUM" && "ring-2 ring-waspada")}>
                <div className="num text-xl font-bold text-waspada">{data.counts.belum}</div>
                <div className="text-[11px] font-medium text-warmgray">Belum Bayar</div>
              </Card>
            </button>
            <button type="button" onClick={() => setFilter(filter === "TELAT" ? "" : "TELAT")} className="text-left">
              <Card className={cn("!p-3 text-center transition", filter === "TELAT" && "ring-2 ring-bahaya")}>
                <div className="num text-xl font-bold text-bahaya">{data.counts.telat}</div>
                <div className="text-[11px] font-medium text-warmgray">Terlambat</div>
              </Card>
            </button>
          </div>

          <Card className="!p-0 overflow-hidden">
            {data.warga.length === 0 ? (
              <p className="p-6 text-center text-sm text-warmgray">Tidak ada warga yang sesuai filter ini.</p>
            ) : (
              <div className="divide-y divide-hairline">
                {data.warga.map((w: any) => (
                  <div
                    key={w.family_id}
                    className={cn(
                      "flex items-center gap-3 p-3.5",
                      w.status === "LUNAS" && "bg-aman-soft/30",
                      w.status === "WAITING" && "bg-waspada-soft/35",
                    )}
                  >
                    <div
                      className={cn(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white",
                        w.status === "LUNAS" ? "bg-aman" : w.status === "WAITING" ? "bg-waspada" : "bg-terracotta",
                      )}
                    >
                      {w.status === "LUNAS" ? <CheckCircle2 size={18} /> : w.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-charcoal">{w.name}</div>
                      <div className="text-xs text-warmgray">
                        {w.gang} · lunas {w.paid}/{w.total}
                        {w.waiting > 0 && ` · ${w.waiting} menunggu`}
                        {(w.unpaidMonths ?? w.overdueMonths) > 0 && (
                          <span className="font-semibold text-bahaya"> · menunggak {w.unpaidMonths ?? w.overdueMonths} bln</span>
                        )}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <InvoiceStatusBadge status={w.status} />
                      {w.outstanding > 0 && <div className="num mt-0.5 text-[11px] text-terracotta">{money(w.outstanding)}</div>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}

// ============================================================================
// TAB 3: PROGRAM IURAN (7 Kantong Kategori Kas + Transaksi Masuk/Keluar + Kas Keluar + Wizard Ramah RT)
// ============================================================================

function Campaigns({ onChanged }: { onChanged: () => void }) {
  const { data, loading, error, refetch } = useApi<any>("/dues/campaigns");
  const pocketsApi = useApi<any>("/dues/pockets");
  const [wizard, setWizard] = useState(false);
  const [activePocketId, setActivePocketId] = useState<number | null>(null);
  const [expensePocket, setExpensePocket] = useState<any>(null); // Modal catat kas keluar

  if (loading || pocketsApi.loading) return <Spinner />;
  if (error || pocketsApi.error) return <ErrorState message={error || pocketsApi.error || "Gagal memuat program iuran."} onRetry={() => { refetch(); pocketsApi.refetch(); }} />;

  const pockets: any[] = pocketsApi.data?.pockets ?? [];
  const campaigns: any[] = data?.campaigns ?? [];
  const activeKK: number = data?.activeKK ?? 100;
  const activePocket = pockets.find((p) => p.id === activePocketId) ?? null;

  function refreshAll() {
    refetch();
    pocketsApi.refetch();
    onChanged();
  }

  function openCampaignPocket(c: any) {
    const found =
      pockets.find((p) => p.id === c.account_id) ??
      pockets.find((p) => p.pos.toLowerCase() === String(c.pos ?? "").toLowerCase());
    if (found) setActivePocketId(found.id);
    else toast.info("Detail kantong tidak ditemukan.");
  }

  return (
    <div className="space-y-6">
      {/* Baris aksi atas mobile-friendly */}
      <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
        <Button
          variant="outline"
          className="min-h-[42px] w-full sm:w-auto"
          onClick={() => setExpensePocket(pockets[0] ?? null)}
        >
          <ArrowUpRight size={16} /> Catat Kas Keluar
        </Button>
        <Button className="min-h-[42px] w-full sm:w-auto" onClick={() => setWizard(true)}>
          <Plus size={16} /> Buat Iuran Baru
        </Button>
      </div>

      {/* 7 Kantong Kategori Kas */}
      <section className="space-y-3">
        <SectionTitle
          title="7 Kantong Kategori Kas"
          sub="Ketuk kantong untuk melihat transaksi masuk & keluar, status aktif, serta mencatat pengeluaran"
        />
        <div className="grid gap-3 sm:grid-cols-2">
          {pockets.map((p: any) => (
            <Card
              key={p.id}
              className={cn(
                "!p-4 transition hover:border-emerald/45 hover:shadow-md",
                !p.active && "opacity-70 bg-cream/60",
              )}
            >
              <button type="button" onClick={() => setActivePocketId(p.id)} className="w-full text-left space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-soft text-emerald">
                      <Wallet size={17} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-sm font-bold text-charcoal">{p.name}</h3>
                        <Badge tone={p.active ? "aman" : "neutral"}>{p.active ? "Aktif" : "Nonaktif"}</Badge>
                      </div>
                      <p className="mt-0.5 text-xs leading-snug text-warmgray">{p.description}</p>
                    </div>
                  </div>
                  <ChevronRight size={17} className="mt-1 shrink-0 text-warmgray" />
                </div>

                {/* Ringkasan Masuk / Keluar / Saldo */}
                <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-cream/70 p-2.5 text-center">
                  <div>
                    <div className="text-[10px] text-warmgray">Masuk</div>
                    <div className="num text-xs font-bold text-aman">{money(p.total_in)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-warmgray">Keluar</div>
                    <div className="num text-xs font-bold text-terracotta">{money(p.total_out)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-warmgray">Saldo</div>
                    <div className="num text-xs font-bold text-charcoal">{money(p.balance)}</div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-warmgray">
                  <span>{p.campaigns?.length ?? 0} program iuran · {p.transaction_count} transaksi</span>
                  <span className="font-semibold text-emerald">Lihat rincian →</span>
                </div>
              </button>
            </Card>
          ))}
        </div>
      </section>

      {/* Daftar Program Iuran */}
      <section className="space-y-3">
        <SectionTitle
          title={`Program Iuran Berjalan (${campaigns.length})`}
          sub="Ketuk program untuk melihat pemasukan, pengeluaran, dan sisa saldo kasnya"
        />
        {campaigns.length === 0 ? (
          <Card><p className="text-center text-sm text-warmgray">Belum ada program iuran.</p></Card>
        ) : (
          campaigns.map((c: any) => {
            const pct = c.invoice_count ? Math.round((c.paid_count / c.invoice_count) * 100) : 0;
            return (
              <Card key={c.id} className="!p-4 transition hover:border-emerald/45 hover:shadow-md">
                <button type="button" onClick={() => openCampaignPocket(c)} className="w-full text-left space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone={KIND_TONE[c.type] ?? "emerald"}>{KIND_LABEL[c.type] ?? c.type}</Badge>
                        <Badge tone="neutral">{c.pos}</Badge>
                        <Badge tone={c.account_active === 0 ? "neutral" : "aman"}>
                          {c.account_active === 0 ? "Nonaktif" : "Aktif"}
                        </Badge>
                      </div>
                      <h3 className="text-base font-bold text-charcoal">{c.name}</h3>
                      <div className="text-xs text-warmgray">
                        Iuran <b className="num text-charcoal">{money(c.per_kk_amount)}/KK</b> · Jatuh tempo <span className="num">{c.due_date}</span>
                      </div>
                    </div>
                    <ChevronRight size={18} className="mt-1 shrink-0 text-warmgray" />
                  </div>

                  {/* Ringkasan Masuk / Keluar / Saldo Balance */}
                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-cream/70 p-2.5 text-center">
                    <div>
                      <div className="text-[10px] text-warmgray">Terkumpul</div>
                      <div className="num text-xs font-bold text-aman sm:text-sm">{money(c.total_in ?? c.collected)}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-warmgray">Terpakai</div>
                      <div className="num text-xs font-bold text-terracotta sm:text-sm">{money(c.total_out ?? 0)}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-warmgray">Saldo</div>
                      <div className="num text-xs font-bold text-charcoal sm:text-sm">{money(c.balance ?? c.collected)}</div>
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between text-[11px] text-warmgray">
                      <span>Progres pembayaran warga</span>
                      <span className="num font-semibold text-charcoal">{c.paid_count}/{c.invoice_count} lunas ({pct}%)</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-hairline">
                      <div className="h-full rounded-full bg-emerald" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                </button>
              </Card>
            );
          })
        )}
      </section>

      {/* Modal Detail Kantong / Program Iuran (Transaksi Masuk & Keluar + Toggle Aktif + Catat Kas Keluar) */}
      {activePocket && (
        <PocketDetailModal
          pocket={activePocket}
          onClose={() => setActivePocketId(null)}
          onAddExpense={() => setExpensePocket(activePocket)}
          onToggled={refreshAll}
        />
      )}

      {/* Modal Catat Kas Keluar (Pengeluaran) */}
      {expensePocket && (
        <ExpenseModal
          pockets={pockets}
          defaultPocket={expensePocket}
          onClose={() => setExpensePocket(null)}
          onSaved={() => {
            setExpensePocket(null);
            refreshAll();
          }}
        />
      )}

      {/* Wizard Buat Program Iuran (4 Tahap, ramah Ketua RT, tanpa kantong tujuan) */}
      {wizard && (
        <Wizard
          activeKK={activeKK}
          onClose={() => setWizard(false)}
          onDone={() => {
            setWizard(false);
            refreshAll();
          }}
        />
      )}
    </div>
  );
}

function PocketDetailModal({
  pocket,
  onClose,
  onAddExpense,
  onToggled,
}: {
  pocket: any;
  onClose: () => void;
  onAddExpense: () => void;
  onToggled: () => void;
}) {
  const [txFilter, setTxFilter] = useState<"ALL" | "IN" | "OUT">("ALL");
  const [toggleConfirm, setToggleConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  const txAll: any[] = pocket.transactions ?? [];
  const txShown = txFilter === "ALL" ? txAll : txAll.filter((t) => t.type === txFilter);

  async function doToggle(pin: string) {
    setBusy(true);
    try {
      await api(`/dues/accounts/${pocket.id}/toggle`, {
        method: "POST",
        pin,
        body: { active: !pocket.active, resetBalance: false },
      });
      toast.success(pocket.active ? "Kantong dinonaktifkan." : "Kantong diaktifkan kembali.");
      setToggleConfirm(false);
      onToggled();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open onClose={onClose} title={`Kantong: ${pocket.name}`} wide>
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2 rounded-xl bg-cream/70 p-3.5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone={pocket.active ? "aman" : "neutral"}>{pocket.active ? "Aktif" : "Nonaktif"}</Badge>
              <Badge tone={KIND_TONE[pocket.kind] ?? "neutral"}>{KIND_LABEL[pocket.kind] ?? pocket.kind}</Badge>
            </div>
            <p className="mt-1.5 text-xs text-warmgray">{pocket.description}</p>
          </div>
          <Button variant="outline" className="!px-3 !py-1.5 !text-xs" onClick={() => setToggleConfirm(true)}>
            <Power size={13} /> {pocket.active ? "Nonaktifkan" : "Aktifkan"}
          </Button>
        </div>

        {/* Ringkasan Balance */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-aman/25 bg-aman-soft/40 p-3 text-center">
            <div className="text-[11px] text-warmgray">Total Masuk</div>
            <div className="num mt-0.5 text-sm font-bold text-aman sm:text-base">{money(pocket.total_in)}</div>
          </div>
          <div className="rounded-xl border border-terracotta/25 bg-bahaya-soft/40 p-3 text-center">
            <div className="text-[11px] text-warmgray">Total Keluar</div>
            <div className="num mt-0.5 text-sm font-bold text-terracotta sm:text-base">{money(pocket.total_out)}</div>
          </div>
          <div className="rounded-xl border border-emerald/25 bg-emerald-soft/40 p-3 text-center">
            <div className="text-[11px] text-warmgray">Saldo</div>
            <div className="num mt-0.5 text-sm font-bold text-charcoal sm:text-base">{money(pocket.balance)}</div>
          </div>
        </div>

        {/* Program Iuran dalam kantong ini */}
        {pocket.campaigns?.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-charcoal">Program Iuran Terkait ({pocket.campaigns.length})</div>
            <div className="space-y-1.5">
              {pocket.campaigns.map((c: any) => (
                <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-hairline bg-white px-3 py-2 text-xs">
                  <span className="font-semibold text-charcoal">{c.name}</span>
                  <span className="num text-warmgray">{money(c.per_kk_amount)}/KK · {c.paid_count}/{c.invoice_count} lunas</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Filter transaksi + tombol catat kas keluar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1.5">
            {([
              ["ALL", `Semua (${txAll.length})`],
              ["IN", `Masuk (${txAll.filter((t) => t.type === "IN").length})`],
              ["OUT", `Keluar (${txAll.filter((t) => t.type === "OUT").length})`],
            ] as const).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTxFilter(k)}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[11px] font-semibold",
                  txFilter === k ? "border-emerald bg-emerald text-white" : "border-hairline text-warmgray",
                )}
              >
                {lbl}
              </button>
            ))}
          </div>
          <Button className="!px-3 !py-1.5 !text-xs" onClick={onAddExpense}>
            <ArrowUpRight size={14} /> Catat Kas Keluar
          </Button>
        </div>

        {/* Daftar Transaksi */}
        <div className="max-h-72 space-y-2 overflow-y-auto">
          {txShown.length === 0 ? (
            <p className="py-6 text-center text-xs text-warmgray">Belum ada transaksi pada filter ini.</p>
          ) : (
            txShown.map((t: any) => (
              <div key={t.seq} className="flex items-center gap-3 rounded-xl border border-hairline p-3 text-xs sm:text-sm">
                <div className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", t.type === "IN" ? "bg-aman-soft text-aman" : "bg-bahaya-soft text-bahaya")}>
                  {t.type === "IN" ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold text-charcoal">{t.description}</div>
                  <div className="text-[11px] text-warmgray">
                    {fmtDate(t.occurred_on)} · #{t.seq}
                    {t.four_eyes_by && ` · Persetujuan Ganda: ${t.four_eyes_by}`}
                  </div>
                </div>
                <div className={cn("num shrink-0 font-bold", t.type === "IN" ? "text-aman" : "text-terracotta")}>
                  {t.type === "IN" ? "+" : "-"}{money(t.amount)}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <ConfirmPinModal
        open={toggleConfirm}
        onClose={() => setToggleConfirm(false)}
        onConfirm={doToggle}
        loading={busy}
        title={pocket.active ? "Nonaktifkan Kantong Kas" : "Aktifkan Kantong Kas"}
        message={
          pocket.active
            ? <>Kantong <b>{pocket.name}</b> akan dinonaktifkan sementara. Riwayat transaksi tetap tersimpan aman.</>
            : <>Aktifkan kembali kantong <b>{pocket.name}</b> agar dapat menerima transaksi?</>
        }
      />
    </Modal>
  );
}

/** Modal input kas keluar agar pemasukan & pengeluaran pada tiap iuran/kantong balance. */
function ExpenseModal({
  pockets,
  defaultPocket,
  onClose,
  onSaved,
}: {
  pockets: any[];
  defaultPocket: any;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [pocketId, setPocketId] = useState<string>(String(defaultPocket?.id ?? pockets[0]?.id ?? ""));
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [occurredOn, setOccurredOn] = useState(() => new Date().toISOString().slice(0, 10));
  const [photo, setPhoto] = useState("");
  const [fourEyes, setFourEyes] = useState("");
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);

  const selectedPocket = pockets.find((p) => String(p.id) === pocketId) ?? pockets[0];
  const numericAmount = Number(amount || 0);
  const needFourEyes = numericAmount > FOUR_EYES;

  async function submit() {
    if (!selectedPocket || !description.trim() || numericAmount <= 0 || !photo || pin.length !== 6) return;
    setBusy(true);
    try {
      await api("/dues/cash/entry", {
        method: "POST",
        pin,
        body: {
          type: "OUT",
          pos: selectedPocket.pos,
          account_id: selectedPocket.id,
          description: description.trim(),
          amount: numericAmount,
          occurred_on: occurredOn,
          note_photo: photo,
          four_eyes_code: needFourEyes ? fourEyes.trim() : undefined,
        },
      });
      toast.success(`Kas keluar ${money(numericAmount)} tercatat di kantong ${selectedPocket.name}.`);
      onSaved();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open onClose={onClose} title="Catat Kas Keluar (Pengeluaran)" wide>
      <div className="space-y-3.5">
        <Field label="Kategori Kas / Kantong" required>
          <Select value={pocketId} onChange={(e) => setPocketId(e.target.value)}>
            {pockets.map((p) => (
              <option key={p.id} value={String(p.id)}>
                {p.name} (Saldo: {money(p.balance)})
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Untuk Keperluan / Keterangan" required>
          <TextInput
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Contoh: Pembelian lampu LED Gang C & kabel"
          />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Nominal Pengeluaran (Rp)" required>
            <TextInput
              type="number"
              inputMode="numeric"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Contoh: 250000"
              className="num"
            />
          </Field>
          <Field label="Tanggal Pengeluaran" required>
            <TextInput type="date" value={occurredOn} onChange={(e) => setOccurredOn(e.target.value)} />
          </Field>
        </div>
        <Field label="Foto Nota / Kuitansi" required hint="Wajib unggah foto nota asli dari kamera atau galeri">
          <PhotoInput value={photo} onChange={setPhoto} label="Unggah foto nota" />
        </Field>
        {needFourEyes && (
          <Field label="Kode Persetujuan Pengurus Kedua" required hint="Wajib untuk pengeluaran di atas Rp 1.000.000 (gunakan kode Bendahara/Sekretaris RT)">
            <TextInput type="password" value={fourEyes} onChange={(e) => setFourEyes(e.target.value)} placeholder="Masukkan kode pengurus kedua" />
          </Field>
        )}
        <div className="flex items-center gap-1.5 rounded-xl bg-cream px-3 py-2 text-[11px] text-warmgray">
          <ShieldCheck size={14} className="shrink-0 text-emerald" />
          Transaksi yang sudah tersimpan tidak dapat dihapus atau diubah agar saldo kas selalu seimbang.
        </div>
        <Field label="PIN Otorisasi Ketua RT (6 digit)" required>
          <TextInput
            type="password"
            inputMode="numeric"
            maxLength={6}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
            className="num tracking-[0.3em]"
          />
        </Field>
        <Button
          className="w-full"
          loading={busy}
          disabled={!description.trim() || numericAmount <= 0 || !photo || pin.length !== 6 || (needFourEyes && !fourEyes.trim())}
          onClick={submit}
        >
          Simpan Kas Keluar
        </Button>
      </div>
    </Modal>
  );
}

/** Wizard Buat Program Iuran (4 Tahap) dengan bahasa mudah dipahami Ketua RT & tanpa pilih Kantong Tujuan (otomatis ke 7 Kategori Kas). */
function Wizard({ activeKK, onClose, onDone }: { activeKK: number; onClose: () => void; onDone: () => void }) {
  const [step, setStep] = useState(0);
  const [f, setF] = useState<any>({
    name: "",
    type: "INSIDENTIL",
    description: "",
    pos: "Iuran Khusus",
    target_amount: 5000000,
    subsidy_amount: 1000000,
    scheme: "RATA",
    issue_date: new Date().toISOString().slice(0, 10),
    due_date: new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10),
    rab_note: "",
  });
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: any) => setF((p: any) => ({ ...p, [k]: v }));

  const kkCount = Math.max(1, activeKK);
  const perKK =
    f.type === "RUTIN"
      ? 50000
      : Math.ceil(Math.max(0, Number(f.target_amount || 0) - Number(f.subsidy_amount || 0)) / kkCount);

  async function publish(pin: string) {
    setBusy(true);
    try {
      const body: any = {
        ...f,
        target_amount: Number(f.target_amount || 0),
        subsidy_amount: Number(f.subsidy_amount || 0),
      };
      const r = await api<any>("/dues/campaigns", { method: "POST", pin, body });
      toast.success(`Iuran diterbitkan: ${money(r.perKK)}/KK untuk ${r.kkCount} KK aktif.`);
      onDone();
    } catch (e: any) {
      toast.error(e.message);
      setConfirm(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open onClose={onClose} title="Buat Program Iuran Baru (4 Langkah)" wide>
      <Stepper step={step} labels={["Info Iuran", "Biaya & Target", "Batas Waktu", "Cek & Terbitkan"]} />

      {step === 0 && (
        <div className="space-y-3.5">
          <Field label="Nama Program Iuran" required>
            <TextInput value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Contoh: Perbaikan Saluran Air Gang B" />
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Sifat Iuran">
              <Select value={f.type} onChange={(e) => set("type", e.target.value)}>
                <option value="RUTIN">Rutin Bulanan</option>
                <option value="INSIDENTIL">Sekali Tarik / Khusus</option>
                <option value="DARURAT">Dana Darurat</option>
              </Select>
            </Field>
            <Field label="Masuk ke Kategori Kas" hint="Otomatis masuk ke kantong kategori kas terpilih">
              <Select value={f.pos} onChange={(e) => set("pos", e.target.value)}>
                {SEVEN_CATEGORIES.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Tujuan / Alasan Diadakannya Iuran">
            <TextArea
              value={f.description}
              onChange={(e) => set("description", e.target.value)}
              placeholder="Jelaskan secara singkat manfaat program ini bagi warga..."
            />
          </Field>
          <Button className="w-full" disabled={f.name.trim().length < 3} onClick={() => setStep(1)}>
            Lanjut ke Biaya & Target
          </Button>
        </div>
      )}

      {step === 1 && (
        <div className="space-y-3.5">
          <Field label="Total Dana yang Dibutuhkan (Rp)" required>
            <TextInput type="number" value={f.target_amount} onChange={(e) => set("target_amount", e.target.value)} className="num" />
          </Field>
          <Field label="Dana Talangan / Subsidi dari Kas RT (Rp)" hint="Isi 0 jika seluruh biaya ditanggung dari iuran warga">
            <TextInput type="number" value={f.subsidy_amount} onChange={(e) => set("subsidy_amount", e.target.value)} className="num" />
          </Field>
          <Field label="Cara Pembagian per KK">
            <Select value={f.scheme} onChange={(e) => set("scheme", e.target.value)}>
              <option value="RATA">Dibagi Rata per KK</option>
              <option value="SUBSIDI">Subsidi Silang (Mampu Bantu Kurang Mampu)</option>
              <option value="CICILAN">Boleh Dicicil (2× / 4×)</option>
            </Select>
          </Field>
          <div className="rounded-xl bg-emerald-soft p-3.5 text-sm text-emerald">
            Perkiraan tagihan: <b className="num">{money(perKK)}</b> per KK (untuk {kkCount} KK aktif)
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setStep(0)}>Kembali</Button>
            <Button className="flex-1" onClick={() => setStep(2)}>Lanjut ke Batas Waktu</Button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Mulai Ditagihkan Tanggal">
              <TextInput type="date" value={f.issue_date} onChange={(e) => set("issue_date", e.target.value)} />
            </Field>
            <Field label="Batas Akhir Pembayaran">
              <TextInput type="date" value={f.due_date} onChange={(e) => set("due_date", e.target.value)} />
            </Field>
          </div>
          <div className="rounded-xl border border-hairline bg-cream/60 p-3 text-xs text-warmgray">
            Warga akan menerima pengingat otomatis saat tagihan terbit, 7 hari sebelumnya, 3 hari sebelumnya, dan saat jatuh tempo.
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setStep(1)}>Kembali</Button>
            <Button className="flex-1" onClick={() => setStep(3)}>Cek Ringkasan</Button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-3.5">
          <Field label="Rincian Rencana Pengeluaran (opsional)">
            <TextArea value={f.rab_note} onChange={(e) => set("rab_note", e.target.value)} placeholder="Contoh: Semen, pasir, upah tukang..." />
          </Field>
          <div className="rounded-xl border border-hairline bg-cream/40 p-4 text-sm space-y-1.5">
            <div className="font-bold text-charcoal">{f.name}</div>
            <div className="flex justify-between text-xs"><span className="text-warmgray">Masuk ke Kantong Kas</span><b className="text-charcoal">{f.pos}</b></div>
            <div className="num flex justify-between text-xs"><span className="text-warmgray">Tagihan per KK</span><b className="text-emerald">{money(perKK)}</b></div>
            <div className="num flex justify-between text-xs"><span className="text-warmgray">Batas Bayar</span><b>{f.due_date}</b></div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setStep(2)}>Kembali</Button>
            <Button className="flex-1" onClick={() => setConfirm(true)}>Terbitkan Iuran</Button>
          </div>
        </div>
      )}

      <ConfirmPinModal
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={publish}
        loading={busy}
        title="Terbitkan Program Iuran"
        message={
          <>
            Tagihan <b className="num">{money(perKK)}/KK</b> akan dikirim ke seluruh {kkCount} KK aktif dan masuk ke kantong{" "}
            <b>{f.pos}</b>. Lanjutkan?
          </>
        }
      />
    </Modal>
  );
}
