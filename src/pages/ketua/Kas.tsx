import { useState } from "react";
import { ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from "recharts";
import { Plus, ArrowDownLeft, ArrowUpRight, Lock, Wallet, Power, Clock, ShieldCheck } from "lucide-react";
import { useApi, fmtDate } from "../../lib/useApi";
import { api } from "../../api/client";
import { Card, SectionTitle, Spinner, Badge, Button, Modal, Field, TextInput, TextArea, Select, money, cn } from "../../components/ui";
import { ConfirmPinModal } from "../../components/PinModal";
import { ActivityStrip } from "../../components/ActivityStrip";
import { compressImage } from "../../lib/img";
import { Upload } from "lucide-react";
import { toast } from "../../store/toast";

const FOUR_EYES = 1000000;
const KIND_TONE: any = { RUTIN: "emerald", DARURAT: "bahaya", KHUSUS: "waspada" };

export default function KetuaKas() {
  const [tab, setTab] = useState<"kantong" | "buku" | "tren">("kantong");
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-charcoal">Buku Kas Umum</h1>
      <div className="flex gap-1 rounded-xl bg-white p-1">
        {([["kantong", "Kantong Kas"], ["buku", "Buku Transaksi"], ["tren", "Tren"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={cn("flex-1 rounded-lg py-2 text-sm font-semibold", tab === k ? "bg-emerald text-white shadow-sm" : "text-warmgray")}>{l}</button>
        ))}
      </div>
      {tab === "kantong" && <Kantong />}
      {tab === "buku" && <Buku />}
      {tab === "tren" && <Tren />}
      <ActivityStrip refreshKey={tab} />
    </div>
  );
}

function Kantong() {
  const { data, loading, refetch } = useApi<any>("/dues/accounts");
  const summary = useApi<any>("/dues/cash/summary");
  const [create, setCreate] = useState(false);
  const [toggle, setToggle] = useState<any>(null);
  const [resetBalance, setResetBalance] = useState(false);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState<any>({ name: "", kind: "KHUSUS", target_amount: 0, rekening: "", qris: "" });
  const set = (k: string, v: any) => setF((p: any) => ({ ...p, [k]: v }));

  if (loading) return <Spinner />;
  const active = data.accounts.filter((a: any) => a.active);
  const history = data.accounts.filter((a: any) => !a.active);

  async function doCreate(pin: string) {
    setBusy(true);
    try { await api("/dues/accounts", { method: "POST", pin, body: { ...f, target_amount: Number(f.target_amount) } }); toast.success("Kantong kas dibuat."); setCreate(false); refetch(); summary.refetch(); }
    catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }
  async function doToggle(pin: string) {
    setBusy(true);
    try { await api(`/dues/accounts/${toggle.id}/toggle`, { method: "POST", pin, body: { active: !toggle.active, resetBalance } }); toast.success("Status kantong diperbarui."); setToggle(null); setResetBalance(false); refetch(); summary.refetch(); }
    catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }

  const AcctCard = ({ a }: { a: any }) => {
    const pct = a.target_amount ? Math.min(100, Math.round((a.balance / a.target_amount) * 100)) : 0;
    const met = a.target_amount > 0 && a.balance >= a.target_amount;
    return (
      <Card className={cn(!a.active && "opacity-70")}>
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-soft text-emerald"><Wallet size={18} /></div>
            <div>
              <div className="font-semibold text-charcoal">{a.name}</div>
              <Badge tone={KIND_TONE[a.kind]}>{a.kind}</Badge> {met && <Badge tone="aman">Target tercapai</Badge>}
            </div>
          </div>
          <Button variant="outline" onClick={() => { setToggle(a); setResetBalance(false); }}><Power size={14} /> {a.active ? "Nonaktifkan" : "Aktifkan"}</Button>
        </div>
        <div className="num mt-3 text-2xl font-bold text-charcoal">{money(a.balance)}</div>
        {a.target_amount > 0 && (
          <>
            <div className="mt-1 text-xs text-warmgray">dari target {money(a.target_amount)} · {pct}%</div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-hairline"><div className={cn("h-full rounded-full", met ? "bg-aman" : "bg-emerald")} style={{ width: `${pct}%` }} /></div>
          </>
        )}
        {(a.rekening || a.qris) && <div className="num mt-2 text-[11px] text-warmgray">{a.rekening}{a.rekening && a.qris ? " · " : ""}{a.qris}</div>}
        {!a.active && a.closed_at && <div className="mt-2 flex items-center gap-1 text-[11px] text-warmgray"><Clock size={11} /> diarsipkan {fmtDate(a.closed_at)}</div>}
      </Card>
    );
  };

  return (
    <>
      {summary.data && (
        <Card className="bg-emerald text-white">
          <div className="text-sm text-white/80">Total Saldo Seluruh Kantong Aktif</div>
          <div className="num mt-1 text-3xl font-bold">{money(summary.data.total)}</div>
          <div className="mt-2 flex gap-4 text-sm text-white/80">
            <span>Masuk total: <b className="num">{money(summary.data.inAll)}</b></span>
            <span>Keluar total: <b className="num">{money(summary.data.outAll)}</b></span>
          </div>
        </Card>
      )}

      <div className="flex items-center justify-between">
        <SectionTitle title="Kantong Aktif" />
        <Button onClick={() => setCreate(true)}><Plus size={16} /> Kantong Baru</Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">{active.map((a: any) => <AcctCard key={a.id} a={a} />)}</div>

      {history.length > 0 && (
        <>
          <SectionTitle title="Riwayat Kantong (Nonaktif)" sub="Program yang sudah selesai / diarsipkan" />
          <div className="grid gap-3 sm:grid-cols-2">{history.map((a: any) => <AcctCard key={a.id} a={a} />)}</div>
        </>
      )}

      <Modal open={create} onClose={() => setCreate(false)} title="Buat Kantong Kas">
        <div className="space-y-3">
          <Field label="Nama Kantong" required><TextInput value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="cth: Iuran HUT RI" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Jenis"><Select value={f.kind} onChange={(e) => set("kind", e.target.value)}><option value="RUTIN">Rutin</option><option value="KHUSUS">Khusus/Insidentil</option><option value="DARURAT">Dana Darurat</option></Select></Field>
            <Field label="Target (Rp)"><TextInput type="number" value={f.target_amount} onChange={(e) => set("target_amount", e.target.value)} className="num" /></Field>
          </div>
          <Field label="No. Rekening"><TextInput value={f.rekening} onChange={(e) => set("rekening", e.target.value)} placeholder="Bank & nomor a.n." /></Field>
          <Field label="Info QRIS"><TextInput value={f.qris} onChange={(e) => set("qris", e.target.value)} /></Field>
        </div>
        <CreatePin onConfirm={doCreate} loading={busy} disabled={!f.name} />
      </Modal>

      <Modal open={!!toggle} onClose={() => setToggle(null)} title={toggle?.active ? "Nonaktifkan Kantong" : "Aktifkan Kantong"}>
        <p className="text-sm text-warmgray">
          {toggle?.active ? <>Kantong <b>{toggle?.name}</b> akan diarsipkan & berhenti menerima transaksi. Saldo tetap tercatat sebagai riwayat.</> : <>Mengaktifkan kembali <b>{toggle?.name}</b>.</>}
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
    </>
  );
}

function CreatePin({ onConfirm, loading, disabled, label = "Simpan" }: any) {
  const [pin, setPin] = useState("");
  return (
    <div className="mt-3">
      <Field label="PIN Otorisasi (6 digit)" required><TextInput type="password" inputMode="numeric" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} className="num tracking-[0.3em]" /></Field>
      <Button className="mt-3 w-full" disabled={disabled || pin.length !== 6} loading={loading} onClick={() => onConfirm(pin)}>{label}</Button>
    </div>
  );
}

function Buku() {
  const [range, setRange] = useState("6");
  const q = range.includes("-") ? `period=${range}` : `months=${range}`;
  const { data, loading, refetch } = useApi<any>(`/dues/cash/ledger?${q}`, [range]);
  const accounts = useApi<any>("/dues/accounts");
  const [add, setAdd] = useState(false);

  if (loading) return <Spinner />;
  const periods: string[] = [];
  for (let i = 0; i < 12; i++) { const d = new Date(2026, 11 - i, 1); periods.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`); }

  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <Card className="!p-4"><div className="flex items-center gap-1.5 text-xs text-warmgray"><ArrowDownLeft size={14} className="text-aman" /> Total Masuk</div><div className="num mt-1 text-lg font-bold text-aman">{money(data.totalIn)}</div></Card>
        <Card className="!p-4"><div className="flex items-center gap-1.5 text-xs text-warmgray"><ArrowUpRight size={14} className="text-bahaya" /> Total Keluar</div><div className="num mt-1 text-lg font-bold text-bahaya">{money(data.totalOut)}</div></Card>
      </div>

      <Card className="flex items-center gap-2 bg-emerald-soft text-xs text-emerald">
        <Lock size={15} className="shrink-0" /> <b>Append-Only</b>: transaksi tidak bisa diedit/dihapus. Tiap baris dirantai SHA-256 (tamper-evident). Pengeluaran &gt; {money(FOUR_EYES)} wajib Four-Eyes. Setiap unggah diberi watermark waktu oleh sistem.
      </Card>

      <div className="flex items-center justify-between gap-2">
        <Select value={range} onChange={(e) => setRange(e.target.value)} className="!w-auto">
          <option value="6">6 bulan terakhir</option>
          <option value="12">12 bulan terakhir</option>
          {periods.map((p) => <option key={p} value={p}>{p}</option>)}
        </Select>
        <Button onClick={() => setAdd(true)}><Plus size={16} /> Catat Transaksi</Button>
      </div>

      <Card className="!p-0 overflow-hidden">
        <div className="divide-y divide-hairline">
          {data.ledger.map((e: any) => (
            <div key={e.seq} className="flex items-center gap-3 p-4">
              <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${e.type === "IN" ? "bg-aman-soft text-aman" : "bg-bahaya-soft text-bahaya"}`}>
                {e.type === "IN" ? <ArrowDownLeft size={18} /> : <ArrowUpRight size={18} />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium text-charcoal">{e.description}</div>
                <div className="flex flex-wrap items-center gap-1 text-xs text-warmgray">
                  <span>#{e.seq}</span> · <Badge tone="neutral">{e.pos}</Badge> {e.account_name} · {fmtDate(e.occurred_on)}
                  {e.four_eyes_by && <Badge tone="waspada">4-Eyes: {e.four_eyes_by}</Badge>}
                </div>
                <div className="text-[10px] text-warmgray/70">diunggah sistem {new Date(e.created_at).toLocaleString("id-ID")}</div>
              </div>
              {typeof e.note_photo === "string" && e.note_photo.startsWith("data:") && <img src={e.note_photo} alt="nota" className="h-10 w-10 shrink-0 rounded-lg object-cover" />}
              <div className={`num text-sm font-semibold ${e.type === "IN" ? "text-aman" : "text-terracotta"}`}>{e.type === "IN" ? "+" : "-"}{money(e.amount)}</div>
            </div>
          ))}
          {data.ledger.length === 0 && <p className="p-6 text-center text-sm text-warmgray">Tidak ada transaksi pada rentang ini.</p>}
        </div>
      </Card>

      {add && <EntryModal accounts={accounts.data?.accounts ?? []} onClose={() => setAdd(false)} onDone={() => { setAdd(false); refetch(); }} />}
    </>
  );
}

function EntryModal({ accounts, onClose, onDone }: { accounts: any[]; onClose: () => void; onDone: () => void }) {
  const activeAccts = accounts.filter((a) => a.active);
  const [f, setF] = useState<any>({
    type: "OUT", pos: "Pembangunan & Fasilitas", account_id: activeAccts[0]?.id ?? 0,
    description: "", amount: 500000, occurred_on: "2026-12-25", note_photo: "", income_source: "", four_eyes_code: "",
  });
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: any) => setF((p: any) => ({ ...p, [k]: v }));
  const needFour = f.type === "OUT" && f.amount > FOUR_EYES;
  const CATS_OUT = ["Pembangunan & Fasilitas", "Kebersihan & Lingkungan", "Keamanan & Penerangan", "Kegiatan & Sosial Warga", "Lainnya"];
  const CATS_IN = ["Iuran Warga", "Iuran Khusus", "Sumbangan/Sponsor", "Bantuan RW/Kelurahan", "Lainnya"];

  async function submit() {
    setBusy(true);
    try {
      await api("/dues/cash/entry", { method: "POST", pin, body: { type: f.type, pos: f.pos, account_id: Number(f.account_id), description: f.description, amount: Number(f.amount), occurred_on: f.occurred_on, note_photo: f.type === "OUT" ? (f.note_photo || "nota.jpg") : (f.note_photo || undefined), income_source: f.type === "IN" ? f.income_source : undefined, four_eyes_code: f.four_eyes_code || undefined } });
      toast.success("Transaksi tercatat (append-only, ber-watermark).");
      onDone();
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }

  return (
    <Modal open onClose={onClose} title="Catat Transaksi Kas" wide>
      <div className="space-y-3">
        <div className="flex gap-2">
          {(["IN", "OUT"] as const).map((t) => (
            <button key={t} onClick={() => set("type", t)} className={cn("flex-1 rounded-xl border py-2.5 text-sm font-semibold", f.type === t ? "border-emerald bg-emerald-soft text-emerald" : "border-hairline text-warmgray")}>{t === "IN" ? "Pemasukan" : "Pengeluaran"}</button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Kantong Tujuan"><Select value={f.account_id} onChange={(e) => set("account_id", e.target.value)}>{activeAccts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></Field>
          <Field label="Kategori"><Select value={f.pos} onChange={(e) => set("pos", e.target.value)}>{(f.type === "IN" ? CATS_IN : CATS_OUT).map((c) => <option key={c}>{c}</option>)}</Select></Field>
        </div>
        {f.type === "IN" && <Field label="Sumber Pemasukan" hint="cth: nama sponsor / donatur"><TextInput value={f.income_source} onChange={(e) => set("income_source", e.target.value)} /></Field>}
        <Field label="Keterangan" required><TextInput value={f.description} onChange={(e) => set("description", e.target.value)} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Jumlah (Rp)" required><TextInput type="number" value={f.amount} onChange={(e) => set("amount", e.target.value)} className="num" /></Field>
          <Field label="Tanggal Transaksi"><TextInput type="date" value={f.occurred_on} onChange={(e) => set("occurred_on", e.target.value)} /></Field>
        </div>
        <Field label={f.type === "OUT" ? "Foto Nota (wajib)" : "Foto Bukti (opsional)"}>
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-hairline p-3 hover:border-emerald/50">
            {f.note_photo ? <img src={f.note_photo} alt="bukti" className="h-14 w-14 rounded-lg object-cover" /> : <Upload className="text-emerald" size={20} />}
            <span className="text-sm text-warmgray">{f.note_photo ? "Ganti foto" : "Ambil/unggah foto nota/bukti"}</span>
            <input type="file" accept="image/*" capture="environment" className="hidden" onChange={async (e) => { const file = e.target.files?.[0]; if (file) set("note_photo", await compressImage(file)); }} />
          </label>
        </Field>
        {needFour && <Field label="Kode Four-Eyes (Sekretaris/Bendahara)" required><TextInput value={f.four_eyes_code} onChange={(e) => set("four_eyes_code", e.target.value)} /></Field>}
        <div className="flex items-center gap-1.5 rounded-lg bg-cream p-2.5 text-[11px] text-warmgray"><ShieldCheck size={13} /> Sistem otomatis membubuhkan watermark waktu unggah pada transaksi ini.</div>
        <Field label="PIN Otorisasi (6 digit)" required><TextInput type="password" inputMode="numeric" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} className="num tracking-[0.3em]" /></Field>
        <Button className="w-full" loading={busy} disabled={pin.length !== 6 || !f.description || (needFour && !f.four_eyes_code)} onClick={submit}>Simpan ke Buku Kas</Button>
      </div>
    </Modal>
  );
}

function Tren() {
  const { data, loading } = useApi<any>("/dues/cash/trend?months=6");
  if (loading) return <Spinner />;
  const trend = data.trend as any[];
  return (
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
  );
}
