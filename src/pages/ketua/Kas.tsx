import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Plus, ArrowDownLeft, ArrowUpRight, Lock, Wallet, Power, Clock, ShieldCheck,
  Calendar, Filter, ChevronRight, ArrowLeft, Upload, Download,
} from "lucide-react";
import { useApi, fmtDate } from "../../lib/useApi";
import { api } from "../../api/client";
import {
  Card, SectionTitle, Spinner, ErrorState, Badge, Button, Modal, Field,
  TextInput, Select, FilterDropdown, money, cn,
} from "../../components/ui";
import { ActivityStrip } from "../../components/ActivityStrip";
import { compressImage } from "../../lib/img";
import { toast } from "../../store/toast";

const FOUR_EYES = 1_000_000;
const KIND_TONE: Record<string, "emerald" | "bahaya" | "waspada"> = {
  RUTIN: "emerald",
  DARURAT: "bahaya",
  KHUSUS: "waspada",
};
const KIND_LABEL: Record<string, string> = {
  RUTIN: "Kas Rutin",
  DARURAT: "Dana Darurat",
  KHUSUS: "Program Khusus",
};

export default function KetuaKas() {
  const [params, setParams] = useSearchParams();
  const rawTab = params.get("tab");
  const initialKind = params.get("accountKind") ?? (rawTab === "buku" ? "RUTIN" : "");
  const [tab, setTab] = useState<"kantong" | "analisis">(() => (rawTab === "analisis" ? "analisis" : "kantong"));
  const [autoOpenKind, setAutoOpenKind] = useState<string>(initialKind);
  const [actTick, setActTick] = useState(0);

  useEffect(() => {
    const t = params.get("tab");
    const ak = params.get("accountKind");
    if (t === "analisis") {
      setTab("analisis");
    } else if (t === "buku" || ak) {
      setTab("kantong");
      setAutoOpenKind(ak || "RUTIN");
    } else if (t === "kantong") {
      setTab("kantong");
    }
  }, [params]);

  function switchTab(next: "kantong" | "analisis") {
    setTab(next);
    const p = new URLSearchParams(params);
    p.set("tab", next);
    p.delete("accountKind");
    setParams(p, { replace: true });
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-charcoal">Buku Kas & Audit</h1>

      {/* Navigasi tepat 2 tab: Kantong Kas dan Analisis */}
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-white p-1 shadow-[0_1px_2px_rgba(28,33,30,0.04)]">
        {([
          ["kantong", "Kantong Kas"],
          ["analisis", "Analisis"],
        ] as const).map(([k, l]) => (
          <button
            key={k}
            type="button"
            onClick={() => switchTab(k)}
            className={cn(
              "min-h-[40px] rounded-lg px-3 py-2 text-xs font-semibold transition sm:text-sm",
              tab === k ? "bg-emerald text-white shadow-sm" : "text-warmgray hover:text-charcoal",
            )}
          >
            {l}
          </button>
        ))}
      </div>

      {tab === "kantong" && (
        <Kantong
          autoOpenKind={autoOpenKind}
          onAutoOpened={() => setAutoOpenKind("")}
          onActivity={() => setActTick((n) => n + 1)}
        />
      )}
      {tab === "analisis" && <Analisis />}

      <ActivityStrip scope="kas" title="Jejak audit Buku Kas" refreshKey={`${tab}-${actTick}`} />
    </div>
  );
}

function Kantong({
  autoOpenKind,
  onAutoOpened,
  onActivity,
}: {
  autoOpenKind: string;
  onAutoOpened: () => void;
  onActivity: () => void;
}) {
  const { data, loading, error, refetch } = useApi<any>("/dues/accounts");
  const summary = useApi<any>("/dues/cash/summary");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [create, setCreate] = useState(false);
  const [addEntry, setAddEntry] = useState(false);
  const [toggle, setToggle] = useState<any>(null);
  const [resetBalance, setResetBalance] = useState(false);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState<any>({ name: "", kind: "KHUSUS", target_amount: 0, rekening: "", qris: "" });
  const set = (k: string, v: any) => setF((p: any) => ({ ...p, [k]: v }));

  const accounts: any[] = data?.accounts ?? [];

  useEffect(() => {
    if (!autoOpenKind || accounts.length === 0) return;
    const match = accounts.find((a) => a.active && a.kind === autoOpenKind) ?? accounts.find((a) => a.kind === autoOpenKind);
    if (match) setSelectedId(match.id);
    onAutoOpened();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenKind, data]);

  if (loading) return <Spinner />;
  if (error || !data) return <ErrorState message={error} onRetry={refetch} />;

  const active = accounts.filter((a) => a.active);
  const history = accounts.filter((a) => !a.active);
  const selectedAccount = selectedId != null ? accounts.find((a) => a.id === selectedId) ?? null : null;

  function refreshAll() {
    refetch();
    summary.refetch();
    onActivity();
  }

  async function doCreate(pin: string) {
    setBusy(true);
    try {
      await api("/dues/accounts", { method: "POST", pin, body: { ...f, target_amount: Number(f.target_amount) } });
      toast.success("Kantong kas dibuat.");
      setCreate(false);
      setF({ name: "", kind: "KHUSUS", target_amount: 0, rekening: "", qris: "" });
      refreshAll();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function doToggle(pin: string) {
    setBusy(true);
    try {
      await api(`/dues/accounts/${toggle.id}/toggle`, { method: "POST", pin, body: { active: !toggle.active, resetBalance } });
      toast.success("Status kantong diperbarui.");
      setToggle(null);
      setResetBalance(false);
      refreshAll();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  // Jika salah satu kantong kas dibuka -> tampilkan Buku Transaksi & Rekap Kantong tersebut
  if (selectedAccount) {
    return (
      <PocketLedgerView
        account={selectedAccount}
        allAccounts={accounts}
        onBack={() => setSelectedId(null)}
        onMutated={refreshAll}
      />
    );
  }

  const totalActiveBalance = summary.data?.total ?? active.reduce((s, a) => s + (a.balance ?? 0), 0);
  const totalActiveIn = summary.data?.inActive ?? active.reduce((s, a) => s + (a.inSum ?? 0), 0);
  const totalActiveOut = summary.data?.outActive ?? active.reduce((s, a) => s + (a.outSum ?? 0), 0);

  const AcctCard = ({ a }: { a: any }) => {
    const pct = a.target_amount ? Math.min(100, Math.round((a.balance / a.target_amount) * 100)) : 0;
    const met = a.target_amount > 0 && a.balance >= a.target_amount;
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={() => setSelectedId(a.id)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setSelectedId(a.id);
          }
        }}
        className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald/50 rounded-2xl"
      >
      <Card
        className={cn(
          "group cursor-pointer !p-4 transition hover:border-emerald/50 hover:shadow-md",
          !a.active && "opacity-75",
        )}
      >
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-soft text-emerald">
                <Wallet size={18} />
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-charcoal sm:text-base">{a.name}</div>
                <div className="mt-0.5 flex flex-wrap items-center gap-1">
                  <Badge tone={KIND_TONE[a.kind] ?? "neutral"}>{KIND_LABEL[a.kind] ?? a.kind}</Badge>
                  {met && <Badge tone="aman">Target tercapai</Badge>}
                </div>
              </div>
            </div>
            <Button
              variant="outline"
              className="shrink-0 !px-2.5 !py-1.5 !text-xs"
              onClick={(ev) => {
                ev.stopPropagation();
                setToggle(a);
                setResetBalance(false);
              }}
            >
              <Power size={13} /> {a.active ? "Nonaktifkan" : "Aktifkan"}
            </Button>
          </div>

          <div>
            <div className="text-[11px] font-medium text-warmgray">Saldo Kantong</div>
            <div className="num mt-0.5 text-2xl font-bold tracking-tight text-charcoal">{money(a.balance)}</div>
          </div>

          {/* Ringkas Masuk & Keluar agar langsung terlihat balance dengan saldo kartu */}
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-cream/85 p-2.5 text-xs">
            <div>
              <div className="flex items-center gap-1 text-[11px] text-warmgray">
                <ArrowDownLeft size={12} className="text-aman" /> Total Masuk
              </div>
              <div className="num mt-0.5 font-bold text-aman">+{money(a.inSum ?? 0)}</div>
            </div>
            <div>
              <div className="flex items-center gap-1 text-[11px] text-warmgray">
                <ArrowUpRight size={12} className="text-bahaya" /> Total Keluar
              </div>
              <div className="num mt-0.5 font-bold text-bahaya">-{money(a.outSum ?? 0)}</div>
            </div>
          </div>

          {a.target_amount > 0 && (
            <div>
              <div className="flex items-center justify-between text-[11px] text-warmgray">
                <span>Target {money(a.target_amount)}</span>
                <span className="num font-semibold text-charcoal">{pct}%</span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-hairline">
                <div className={cn("h-full rounded-full", met ? "bg-aman" : "bg-emerald")} style={{ width: `${pct}%` }} />
              </div>
            </div>
          )}

          {(a.rekening || a.qris) && (
            <div className="num text-[11px] text-warmgray">
              {a.rekening}{a.rekening && a.qris ? " · " : ""}{a.qris}
            </div>
          )}

          <div className="flex items-center justify-between border-t border-hairline/70 pt-2.5 text-xs font-semibold text-emerald">
            <span>
              {!a.active && a.closed_at ? (
                <span className="inline-flex items-center gap-1 font-normal text-warmgray">
                  <Clock size={11} /> Diarsipkan {fmtDate(a.closed_at)}
                </span>
              ) : (
                "Lihat buku transaksi & rekap"
              )}
            </span>
            <ChevronRight size={15} className="transition group-hover:translate-x-0.5" />
          </div>
        </div>
      </Card>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Card Total Saldo Seluruh Kantong Aktif — tipografi, warna & peletakan lega */}
      <div className="rounded-2xl bg-gradient-to-br from-emerald via-[#165947] to-[#114537] p-5 text-white shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium tracking-wide text-white/80 sm:text-sm">
            Total Saldo Seluruh Kantong Aktif
          </span>
          <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white">
            {active.length} kantong aktif
          </span>
        </div>

        <div className="num mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
          {money(totalActiveBalance)}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:gap-3">
          <div className="rounded-xl bg-white/10 p-3 backdrop-blur-xs">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-white/80 sm:text-xs">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/15 text-[#9ef0c8]">
                <ArrowDownLeft size={13} />
              </span>
              Total Masuk
            </div>
            <div className="num mt-1.5 text-sm font-bold text-white sm:text-lg">{money(totalActiveIn)}</div>
          </div>

          <div className="rounded-xl bg-white/10 p-3 backdrop-blur-xs">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-white/80 sm:text-xs">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/15 text-[#ffb4a8]">
                <ArrowUpRight size={13} />
              </span>
              Total Keluar
            </div>
            <div className="num mt-1.5 text-sm font-bold text-white sm:text-lg">{money(totalActiveOut)}</div>
          </div>
        </div>
      </div>

      {/* Header Kantong Aktif + Aksi */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <SectionTitle title="Kantong Aktif" sub="Ketuk salah satu kantong untuk membuka buku transaksi & rekapnya" />
        <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
          <Button variant="outline" className="!px-3 !py-2 !text-xs sm:!text-sm" onClick={() => setAddEntry(true)}>
            <Plus size={15} /> Catat Transaksi
          </Button>
          <Button className="!px-3 !py-2 !text-xs sm:!text-sm" onClick={() => setCreate(true)}>
            <Plus size={15} /> Kantong Baru
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {active.map((a) => <AcctCard key={a.id} a={a} />)}
      </div>

      {history.length > 0 && (
        <div className="space-y-3 pt-1">
          <SectionTitle title="Riwayat Kantong (Nonaktif)" sub="Program yang sudah selesai / diarsipkan — ketuk untuk lihat riwayat transaksi" />
          <div className="grid gap-3 sm:grid-cols-2">
            {history.map((a) => <AcctCard key={a.id} a={a} />)}
          </div>
        </div>
      )}

      {addEntry && (
        <EntryModal
          accounts={accounts}
          onClose={() => setAddEntry(false)}
          onDone={() => {
            setAddEntry(false);
            refreshAll();
          }}
        />
      )}

      <Modal open={create} onClose={() => setCreate(false)} title="Buat Kantong Kas">
        <div className="space-y-3">
          <Field label="Nama Kantong" required>
            <TextInput value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="cth: Iuran HUT RI" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Jenis">
              <Select value={f.kind} onChange={(e) => set("kind", e.target.value)}>
                <option value="RUTIN">Kas Rutin</option>
                <option value="KHUSUS">Program Khusus</option>
                <option value="DARURAT">Dana Darurat</option>
              </Select>
            </Field>
            <Field label="Target (Rp)">
              <TextInput type="number" value={f.target_amount} onChange={(e) => set("target_amount", e.target.value)} className="num" />
            </Field>
          </div>
          <Field label="No. Rekening">
            <TextInput value={f.rekening} onChange={(e) => set("rekening", e.target.value)} placeholder="Bank & nomor a.n." />
          </Field>
          <Field label="Info QRIS">
            <TextInput value={f.qris} onChange={(e) => set("qris", e.target.value)} />
          </Field>
        </div>
        <CreatePin onConfirm={doCreate} loading={busy} disabled={!f.name.trim()} />
      </Modal>

      <Modal open={!!toggle} onClose={() => setToggle(null)} title={toggle?.active ? "Nonaktifkan Kantong" : "Aktifkan Kantong"}>
        <p className="text-sm text-warmgray">
          {toggle?.active ? (
            <>Kantong <b>{toggle?.name}</b> akan diarsipkan & berhenti menerima transaksi. Saldo tetap tercatat sebagai riwayat.</>
          ) : (
            <>Mengaktifkan kembali <b>{toggle?.name}</b>.</>
          )}
        </p>
        {!toggle?.active && (
          <div className="mt-3 space-y-2">
            <div className="text-xs font-semibold text-charcoal">Saldo saat diaktifkan kembali:</div>
            <label className={cn("flex cursor-pointer items-start gap-2 rounded-xl border p-3 text-sm", !resetBalance ? "border-emerald bg-emerald-soft/40" : "border-hairline")}>
              <input type="radio" name="reset" checked={!resetBalance} onChange={() => setResetBalance(false)} className="mt-0.5 h-4 w-4 accent-emerald" />
              <span><b className="text-charcoal">Lanjutkan saldo lama</b><br /><span className="text-xs text-warmgray">Saldo & riwayat transaksi sebelumnya tetap dihitung.</span></span>
            </label>
            <label className={cn("flex cursor-pointer items-start gap-2 rounded-xl border p-3 text-sm", resetBalance ? "border-emerald bg-emerald-soft/40" : "border-hairline")}>
              <input type="radio" name="reset" checked={resetBalance} onChange={() => setResetBalance(true)} className="mt-0.5 h-4 w-4 accent-emerald" />
              <span><b className="text-charcoal">Mulai dari Rp 0</b><br /><span className="text-xs text-warmgray">Program baru — transaksi lama tidak dihitung (jadi riwayat).</span></span>
            </label>
          </div>
        )}
        <CreatePin onConfirm={doToggle} loading={busy} label={toggle?.active ? "Nonaktifkan" : "Aktifkan"} />
      </Modal>
    </div>
  );
}

// ============================================================================
// DETAIL KANTONG KAS & BUKU TRANSAKSI (Balance dengan saldo di kartu kantong)
// ============================================================================

function PocketLedgerView({
  account,
  allAccounts,
  onBack,
  onMutated,
}: {
  account: any;
  allAccounts: any[];
  onBack: () => void;
  onMutated: () => void;
}) {
  const showYearFilter = account.kind === "RUTIN";
  const [year, setYear] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [add, setAdd] = useState(false);

  const qs = new URLSearchParams({ accountId: String(account.id) });
  if (showYearFilter && year) qs.set("year", year);
  if (typeFilter) qs.set("type", typeFilter);

  const { data, loading, refetch } = useApi<any>(`/dues/cash/ledger?${qs.toString()}`, [account.id, year, typeFilter]);
  const years: string[] = data?.years ?? [];
  const ledger: any[] = data?.ledger ?? [];
  const totalIn = data?.totalIn ?? 0;
  const totalOut = data?.totalOut ?? 0;
  const balance = data?.balance ?? totalIn - totalOut;
  const isFullUnfiltered = !typeFilter && (!showYearFilter || !year);

  const escHtml = (s: any) =>
    String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  function exportLedgerCsv() {
    const head = ["Tanggal", "Kantong", "Kategori", "Jenis", "Keterangan", "Nominal (Rp)"];
    const body = ledger.map((e: any) => [
      e.occurred_on,
      account.name,
      e.pos,
      e.type === "IN" ? "Masuk" : "Keluar",
      String(e.description ?? "").replace(/"/g, '""'),
      e.amount,
    ]);
    const csv = [head, ...body].map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `buku-kas-${String(account.name).toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  function exportLedgerPdf() {
    const w = window.open("", "_blank");
    if (!w) {
      toast.error("Izinkan pop-up untuk mencetak atau menyimpan PDF.");
      return;
    }
    const trs = ledger
      .map(
        (e: any) =>
          `<tr><td>${escHtml(e.occurred_on)}</td><td>${escHtml(e.pos)}</td><td>${e.type === "IN" ? "Masuk" : "Keluar"}</td><td>${escHtml(e.description)}</td><td class="r">${e.type === "IN" ? "+" : "-"}${escHtml(money(e.amount))}</td></tr>`,
      )
      .join("");
    w.document.write(
      `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>Buku Kas ${escHtml(account.name)}</title><style>body{font-family:system-ui,sans-serif;color:#1c211e;padding:24px}h2{margin:0 0 4px}p{color:#515751;font-size:12px;margin:0 0 16px}table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #ddd;padding:6px 8px;text-align:left}th{background:#f3f1ee}.r{text-align:right}</style></head><body><h2>Laporan Buku Kas — ${escHtml(account.name)}</h2><p>Dicetak ${escHtml(new Date().toLocaleString("id-ID"))} · Total Masuk ${escHtml(money(totalIn))} · Total Keluar ${escHtml(money(totalOut))} · Saldo ${escHtml(money(balance))}</p><table><thead><tr><th>Tanggal</th><th>Kategori</th><th>Jenis</th><th>Keterangan</th><th class="r">Nominal</th></tr></thead><tbody>${trs}</tbody></table><script>window.onload=function(){window.print()}</script></body></html>`,
    );
    w.document.close();
  }

  return (
    <div className="space-y-4">
      {/* Baris Kembali & Catat Transaksi */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="outline" className="!px-3 !py-2 !text-xs sm:!text-sm" onClick={onBack}>
          <ArrowLeft size={15} /> Kembali ke Kantong Kas
        </Button>
        {account.active ? (
          <Button className="!px-3.5 !py-2 !text-xs sm:!text-sm" onClick={() => setAdd(true)}>
            <Plus size={15} /> Catat Transaksi
          </Button>
        ) : null}
      </div>

      {/* Header Ringkas Kantong yang Dibuka */}
      <Card className="border-emerald/25 bg-gradient-to-br from-emerald to-[#134c3d] !p-5 text-white">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-medium text-white/80">{KIND_LABEL[account.kind] ?? account.kind}</div>
            <h2 className="mt-0.5 text-lg font-bold text-white sm:text-xl">{account.name}</h2>
          </div>
          <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white">
            {account.active ? "Kantong Aktif" : "Diarsipkan"}
          </span>
        </div>
        <div className="mt-3">
          <div className="text-[11px] text-white/75">Saldo Kantong Saat Ini</div>
          <div className="num mt-0.5 text-2xl font-bold tracking-tight sm:text-3xl">{money(account.balance)}</div>
        </div>
      </Card>

      {/* Catatan aturan pencatatan transaksi */}
      <Card className="flex items-start gap-2.5 bg-emerald-soft/70 !p-3.5 text-xs leading-relaxed text-emerald">
        <Lock size={15} className="mt-0.5 shrink-0" />
        <span>
          Transaksi yang sudah dicatat <b>tidak dapat dihapus dan tidak dapat diubah</b>. Pastikan nominal, keterangan, dan bukti transaksi dicatat dengan benar. Pengeluaran di atas {money(FOUR_EYES)} memerlukan persetujuan pengurus kedua.
        </span>
      </Card>

      {/* Filter: Tahun (khusus kantong Kas Rutin / Iuran) + Jenis Transaksi */}
      <div className="flex flex-wrap items-center gap-2">
        {showYearFilter && (
          <FilterDropdown
            icon={<Calendar size={14} />}
            ariaLabel="Filter tahun transaksi kas"
            value={year}
            onChange={setYear}
          >
            <option value="">Tahun: Semua Tahun</option>
            {years.map((y) => <option key={y} value={y}>Tahun: {y}</option>)}
          </FilterDropdown>
        )}

        <FilterDropdown
          icon={<Filter size={14} />}
          ariaLabel="Filter jenis transaksi kas"
          value={typeFilter}
          onChange={setTypeFilter}
        >
          <option value="">Jenis: Masuk & Keluar</option>
          <option value="IN">Jenis: Uang Masuk</option>
          <option value="OUT">Jenis: Uang Keluar</option>
        </FilterDropdown>

        <div className="ml-auto flex gap-2">
          <Button variant="outline" className="!px-3 !py-2 !text-xs" disabled={ledger.length === 0} onClick={exportLedgerCsv}>
            <Download size={14} /> CSV
          </Button>
          <Button variant="outline" className="!px-3 !py-2 !text-xs" disabled={ledger.length === 0} onClick={exportLedgerPdf}>
            <Download size={14} /> Cetak / PDF
          </Button>
        </div>
      </div>

      {/* Buku Transaksi Kantong */}
      {loading ? (
        <Spinner />
      ) : (
        <>
          <Card className="!p-0 overflow-hidden">
            <div className="border-b border-hairline px-4 py-3">
              <div className="text-sm font-bold text-charcoal">
                Buku Transaksi ({ledger.length})
              </div>
              <div className="text-xs text-warmgray">
                Seluruh pembayaran masuk dan pengeluaran untuk {account.name}
              </div>
            </div>
            <div className="divide-y divide-hairline">
              {ledger.map((e: any) => (
                <div key={e.seq} className="flex items-center gap-3 p-4">
                  <div
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                      e.type === "IN" ? "bg-aman-soft text-aman" : "bg-bahaya-soft text-bahaya",
                    )}
                  >
                    {e.type === "IN" ? <ArrowDownLeft size={18} /> : <ArrowUpRight size={18} />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-charcoal">{e.description}</div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-warmgray">
                      <Badge tone="neutral">{e.pos}</Badge>
                      <span>{fmtDate(e.occurred_on)}</span>
                      {e.four_eyes_by && <Badge tone="waspada">Disetujui: {e.four_eyes_by}</Badge>}
                    </div>
                  </div>
                  {typeof e.note_photo === "string" && e.note_photo.startsWith("data:") && (
                    <img src={e.note_photo} alt="nota" className="h-10 w-10 shrink-0 rounded-lg border border-hairline object-cover" />
                  )}
                  <div className={cn("num shrink-0 text-sm font-bold", e.type === "IN" ? "text-aman" : "text-terracotta")}>
                    {e.type === "IN" ? "+" : "-"}{money(e.amount)}
                  </div>
                </div>
              ))}
              {ledger.length === 0 && (
                <p className="p-6 text-center text-sm text-warmgray">Belum ada transaksi pada filter ini.</p>
              )}
            </div>
          </Card>

          {/* Rekap Transaksi di Bagian Bawah — Balance dengan saldo kartu kantong */}
          <Card className="border-emerald/25 bg-cream/70 !p-4 sm:!p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-bold text-charcoal">
                Rekap Transaksi {showYearFilter && year ? `Tahun ${year}` : account.name}
              </div>
              {isFullUnfiltered && balance === account.balance && (
                <Badge tone="aman">Sesuai dengan saldo kantong</Badge>
              )}
            </div>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div className="rounded-xl bg-white p-3 border border-hairline/70">
                <div className="flex items-center gap-1 text-xs text-warmgray">
                  <ArrowDownLeft size={13} className="text-aman" /> Total Masuk
                </div>
                <div className="num mt-1 text-base font-bold text-aman">+{money(totalIn)}</div>
              </div>
              <div className="rounded-xl bg-white p-3 border border-hairline/70">
                <div className="flex items-center gap-1 text-xs text-warmgray">
                  <ArrowUpRight size={13} className="text-bahaya" /> Total Keluar
                </div>
                <div className="num mt-1 text-base font-bold text-bahaya">-{money(totalOut)}</div>
              </div>
              <div className="rounded-xl bg-emerald-soft/60 p-3 border border-emerald/25">
                <div className="text-xs font-medium text-emerald">
                  {isFullUnfiltered ? "Saldo Akhir (Masuk − Keluar)" : "Selisih Filter (Masuk − Keluar)"}
                </div>
                <div className="num mt-1 text-base font-bold text-charcoal">{money(balance)}</div>
              </div>
            </div>
          </Card>
        </>
      )}

      {add && (
        <EntryModal
          accounts={allAccounts}
          defaultAccountId={account.id}
          onClose={() => setAdd(false)}
          onDone={() => {
            setAdd(false);
            refetch();
            onMutated();
          }}
        />
      )}
    </div>
  );
}

function CreatePin({ onConfirm, loading, disabled, label = "Simpan" }: any) {
  const [pin, setPin] = useState("");
  return (
    <div className="mt-3">
      <Field label="PIN Otorisasi (6 digit)" required>
        <TextInput
          type="password"
          inputMode="numeric"
          maxLength={6}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
          className="num tracking-[0.3em]"
        />
      </Field>
      <Button className="mt-3 w-full" disabled={disabled || pin.length !== 6} loading={loading} onClick={() => onConfirm(pin)}>
        {label}
      </Button>
    </div>
  );
}

function EntryModal({
  accounts,
  defaultAccountId,
  onClose,
  onDone,
}: {
  accounts: any[];
  defaultAccountId?: number;
  onClose: () => void;
  onDone: () => void;
}) {
  const activeAccts = accounts.filter((a) => a.active);
  const initialId = defaultAccountId && activeAccts.some((a) => a.id === defaultAccountId)
    ? defaultAccountId
    : (activeAccts[0]?.id ?? 0);
  const todayIso = new Date().toISOString().slice(0, 10);
  const [f, setF] = useState<any>({
    type: "OUT",
    pos: "Pembangunan & Fasilitas",
    account_id: initialId,
    description: "",
    amount: 500000,
    occurred_on: todayIso,
    note_photo: "",
    income_source: "",
    four_eyes_code: "",
  });
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: any) => setF((p: any) => ({ ...p, [k]: v }));
  const needFour = f.type === "OUT" && Number(f.amount) > FOUR_EYES;
  const CATS_OUT = ["Pembangunan & Fasilitas", "Kebersihan & Lingkungan", "Keamanan & Penerangan", "Kegiatan & Sosial Warga", "Lainnya"];
  const CATS_IN = ["Iuran Warga", "Iuran Khusus", "Sumbangan/Sponsor", "Bantuan RW/Kelurahan", "Lainnya"];

  function switchType(nextType: "IN" | "OUT") {
    const nextPos = nextType === "IN" ? CATS_IN[0] : CATS_OUT[0];
    setF((p: any) => ({ ...p, type: nextType, pos: nextPos }));
  }

  async function submit() {
    setBusy(true);
    try {
      await api("/dues/cash/entry", {
        method: "POST",
        pin,
        body: {
          type: f.type,
          pos: f.pos,
          account_id: Number(f.account_id),
          description: f.description,
          amount: Number(f.amount),
          occurred_on: f.occurred_on,
          note_photo: f.note_photo || undefined,
          income_source: f.type === "IN" ? f.income_source : undefined,
          four_eyes_code: f.four_eyes_code || undefined,
        },
      });
      toast.success("Transaksi kas berhasil dicatat.");
      onDone();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open onClose={onClose} title="Catat Transaksi Kas" wide>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          {(["IN", "OUT"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => switchType(t)}
              className={cn(
                "rounded-xl border py-2.5 text-sm font-semibold transition",
                f.type === t ? "border-emerald bg-emerald-soft text-emerald" : "border-hairline text-warmgray",
              )}
            >
              {t === "IN" ? "Pemasukan" : "Pengeluaran"}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Kantong Kas">
            <Select value={f.account_id} onChange={(e) => set("account_id", e.target.value)}>
              {activeAccts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </Select>
          </Field>
          <Field label="Kategori">
            <Select value={f.pos} onChange={(e) => set("pos", e.target.value)}>
              {(f.type === "IN" ? CATS_IN : CATS_OUT).map((c) => <option key={c}>{c}</option>)}
            </Select>
          </Field>
        </div>
        {f.type === "IN" && (
          <Field label="Sumber Pemasukan" hint="cth: nama sponsor / donatur">
            <TextInput value={f.income_source} onChange={(e) => set("income_source", e.target.value)} />
          </Field>
        )}
        <Field label="Keterangan" required>
          <TextInput value={f.description} onChange={(e) => set("description", e.target.value)} />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Jumlah (Rp)" required>
            <TextInput type="number" value={f.amount} onChange={(e) => set("amount", e.target.value)} className="num" />
          </Field>
          <Field label="Tanggal Transaksi">
            <TextInput type="date" value={f.occurred_on} onChange={(e) => set("occurred_on", e.target.value)} />
          </Field>
        </div>
        <Field label={f.type === "OUT" ? "Foto Nota (wajib)" : "Foto Bukti (opsional)"}>
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-hairline p-3 hover:border-emerald/50">
            {f.note_photo ? <img src={f.note_photo} alt="bukti" className="h-14 w-14 rounded-lg object-cover" /> : <Upload className="text-emerald" size={20} />}
            <span className="text-sm text-warmgray">{f.note_photo ? "Ganti foto" : "Ambil / unggah foto nota atau bukti"}</span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file) set("note_photo", await compressImage(file));
              }}
            />
          </label>
        </Field>
        {needFour && (
          <Field label="Kode Persetujuan Pengurus Kedua (Sekretaris/Bendahara)" required>
            <TextInput value={f.four_eyes_code} onChange={(e) => set("four_eyes_code", e.target.value)} />
          </Field>
        )}
        <div className="flex items-start gap-2 rounded-lg bg-cream p-2.5 text-[11px] text-warmgray">
          <ShieldCheck size={14} className="mt-0.5 shrink-0 text-emerald" />
          <span>Transaksi yang sudah disimpan tidak dapat dihapus atau diubah. Periksa kembali nominal dan keterangannya.</span>
        </div>
        <Field label="PIN Otorisasi (6 digit)" required>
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
          disabled={pin.length !== 6 || !f.description.trim() || (f.type === "OUT" && !f.note_photo) || (needFour && !f.four_eyes_code)}
          onClick={submit}
        >
          Simpan ke Buku Kas
        </Button>
      </div>
    </Modal>
  );
}

function Analisis() {
  const DASHBOARD_URL = "https://rondamanagementrt-cupb5685l52znzhmd9ygvj.streamlit.app/?embed=true";
  const FULL_URL = "https://rondamanagementrt-cupb5685l52znzhmd9ygvj.streamlit.app/";

  return (
    <Card>
      <div className="flex items-start justify-between gap-2 mb-2">
        <SectionTitle
          title="Dasbor Analitik RT"
          sub="Ringkasan kas, iuran, aduan, dan kegiatan warga"
        />
        <a
          href={FULL_URL}
          target="_blank"
          rel="noreferrer"
          className="text-xs font-medium text-[#1b7a5a] hover:underline whitespace-nowrap"
        >
          Buka Layar Penuh ↗
        </a>
      </div>
      <div className="w-full h-[920px] rounded-xl overflow-hidden border border-[#e6e2dc] bg-white">
        <iframe
          title="Dashboard Analitik RT"
          src={DASHBOARD_URL}
          className="w-full h-full border-0"
          loading="lazy"
          allow="fullscreen"
        />
      </div>
    </Card>
  );
}
