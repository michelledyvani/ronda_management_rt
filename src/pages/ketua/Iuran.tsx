import { useState } from "react";
import { CheckCircle2, Receipt, Plus, Search, AlertTriangle, Sparkles } from "lucide-react";
import { useApi } from "../../lib/useApi";
import { api } from "../../api/client";
import { Card, SectionTitle, Spinner, Badge, Button, Modal, Field, TextInput, TextArea, Select, Stepper, money, cn } from "../../components/ui";
import { ConfirmPinModal } from "../../components/PinModal";
import { ActivityStrip } from "../../components/ActivityStrip";
import { toast } from "../../store/toast";

export default function KetuaIuran() {
  const [tab, setTab] = useState<"verif" | "status" | "campaign">("verif");
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-charcoal">Manajemen Iuran</h1>
      <div className="flex gap-1 rounded-xl bg-white p-1">
        {([["verif", "Verifikasi Bukti"], ["status", "Status Bayar Warga"], ["campaign", "Program Iuran"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={cn("flex-1 rounded-lg py-2 text-xs font-semibold sm:text-sm", tab === k ? "bg-emerald text-white shadow-sm" : "text-warmgray")}>{l}</button>
        ))}
      </div>
      {tab === "verif" && <Verif />}
      {tab === "status" && <Status />}
      {tab === "campaign" && <Campaigns />}
      <ActivityStrip refreshKey={tab} />
    </div>
  );
}

function Verif() {
  const { data, loading, refetch } = useApi<any>("/dues/payments/pending");
  const [confirm, setConfirm] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  async function verify(pin: string) {
    setBusy(true);
    try { await api(`/dues/payments/${confirm.id}/verify`, { method: "POST", pin }); toast.success("Pembayaran terverifikasi, kas tercatat."); setConfirm(null); refetch(); }
    catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }
  if (loading) return <Spinner />;
  return (
    <>
      <Card className="flex items-start gap-2 bg-emerald-soft text-xs text-emerald">
        <Sparkles size={15} className="mt-0.5 shrink-0" /> Sistem mengecek otomatis kecocokan nominal & tanggal transfer. <b>Cocok Otomatis</b> → cukup ACC. <b>Perlu Cek Manual</b> → periksa bukti dulu sebelum ACC.
      </Card>
      {data.payments.length === 0 ? <Card><p className="text-center text-sm text-warmgray">Tidak ada bukti menunggu verifikasi. 🎉</p></Card> : (
        <div className="space-y-3">
          {data.payments.map((p: any) => {
            const auto = p.verify_flag === "AUTO_MATCH";
            return (
              <Card key={p.id} className={cn(!auto && "border-waspada/40")}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-soft text-emerald"><Receipt size={20} /></div>
                    <div>
                      <div className="num font-semibold text-charcoal">{money(p.amount)}</div>
                      <div className="text-xs text-warmgray">{p.full_name ?? "Warga"} · {p.gang} · {p.method}</div>
                      <div className="num text-[11px] text-warmgray">Kuitansi {p.receipt_code}</div>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    {auto ? <Badge tone="aman"><CheckCircle2 size={11} className="mr-1 inline" />Cocok Otomatis</Badge>
                      : <Badge tone="waspada"><AlertTriangle size={11} className="mr-1 inline" />Perlu Cek Manual</Badge>}
                    {!auto && <span className="num text-[11px] text-bahaya">OCR baca {money(p.ocr_amount)} ≠ {money(p.amount)}</span>}
                    <Button onClick={() => setConfirm(p)}>{auto ? "ACC (Cocok)" : "Cek & ACC"}</Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
      <ConfirmPinModal open={!!confirm} onClose={() => setConfirm(null)} onConfirm={verify} loading={busy}
        title="Verifikasi Bukti Bayar"
        message={confirm?.verify_flag === "AUTO_MATCH"
          ? <>Sistem sudah memverifikasi kecocokan. ACC pembayaran <b>{money(confirm?.amount)}</b> → tandai lunas + catat kas + terbitkan kuitansi ber-QR.</>
          : <>Nominal OCR berbeda dari tagihan — pastikan bukti valid. ACC pembayaran <b>{money(confirm?.amount)}</b>?</>} />
    </>
  );
}

function Status() {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("");
  const [sort, setSort] = useState("recent");
  const { data, loading } = useApi<any>(`/dues/warga-status?q=${encodeURIComponent(q)}&filter=${filter}&sort=${sort}`, [q, filter, sort]);
  const TONE: any = { LUNAS: "aman", BELUM: "waspada", TELAT: "bahaya" };
  return (
    <>
      <div className="flex items-center gap-2 rounded-xl border border-hairline bg-white px-3">
        <Search size={16} className="text-warmgray" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama warga..." className="w-full py-2.5 text-sm outline-none" />
      </div>
      <div className="flex flex-wrap gap-2">
        <Select value={filter} onChange={(e) => setFilter(e.target.value)} className="!w-auto"><option value="">Semua Status</option><option value="LUNAS">Lunas</option><option value="BELUM">Belum Bayar</option><option value="TELAT">Telat</option></Select>
        <Select value={sort} onChange={(e) => setSort(e.target.value)} className="!w-auto"><option value="recent">Urut: Terbaru</option><option value="name">Nama</option><option value="unpaid">Belum Bayar</option><option value="arrears">Tunggakan Terbesar</option></Select>
      </div>
      {loading ? <Spinner /> : (
        <>
          <div className="grid grid-cols-3 gap-3">
            <Card className="!p-3 text-center"><div className="num text-xl font-bold text-aman">{data.counts.lunas}</div><div className="text-[11px] text-warmgray">Lunas</div></Card>
            <Card className="!p-3 text-center"><div className="num text-xl font-bold text-waspada">{data.counts.belum}</div><div className="text-[11px] text-warmgray">Belum</div></Card>
            <Card className="!p-3 text-center"><div className="num text-xl font-bold text-bahaya">{data.counts.telat}</div><div className="text-[11px] text-warmgray">Telat</div></Card>
          </div>
          <Card className="!p-0 overflow-hidden">
            <div className="divide-y divide-hairline">
              {data.warga.map((w: any) => (
                <div key={w.family_id} className="flex items-center gap-3 p-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-terracotta text-xs font-bold text-white">{w.name.slice(0, 2).toUpperCase()}</div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-charcoal">{w.name}</div>
                    <div className="text-xs text-warmgray">{w.gang} · lunas {w.paid}/{w.total}{w.overdueMonths > 0 && ` · ${w.overdueMonths} bln telat`}</div>
                  </div>
                  <div className="text-right">
                    <Badge tone={TONE[w.status]}>{w.status}</Badge>
                    {w.outstanding > 0 && <div className="num mt-0.5 text-[11px] text-terracotta">{money(w.outstanding)}</div>}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </>
      )}
    </>
  );
}

function Campaigns() {
  const { data, loading, refetch } = useApi<any>("/dues/campaigns");
  const [wizard, setWizard] = useState(false);
  if (loading) return <Spinner />;
  return (
    <>
      <div className="flex justify-end"><Button onClick={() => setWizard(true)}><Plus size={16} /> Buat Iuran Baru</Button></div>
      <div className="mt-4 space-y-3">
        {data.campaigns.map((c: any) => {
          const pct = c.invoice_count ? Math.round((c.paid_count / c.invoice_count) * 100) : 0;
          return (
            <Card key={c.id}>
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2"><h3 className="font-semibold text-charcoal">{c.name}</h3><Badge tone="emerald">{c.type}</Badge></div>
                  <div className="text-xs text-warmgray">Kantong: {c.account_name ?? c.pos} · per KK {money(c.per_kk_amount)} · tempo {c.due_date}</div>
                </div>
                <div className="text-right"><div className="num text-sm font-bold text-emerald">{money(c.collected)}</div><div className="text-xs text-warmgray">{c.paid_count}/{c.invoice_count} lunas</div></div>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-hairline"><div className="h-full rounded-full bg-emerald" style={{ width: `${pct}%` }} /></div>
            </Card>
          );
        })}
      </div>
      {wizard && <Wizard onClose={() => setWizard(false)} onDone={() => { setWizard(false); refetch(); }} />}
    </>
  );
}

function Wizard({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const accounts = useApi<any>("/dues/accounts");
  const [step, setStep] = useState(0);
  const [f, setF] = useState<any>({
    name: "", type: "INSIDENTIL", description: "", pos: "Iuran Khusus", account_id: 0,
    target_amount: 20000000, subsidy_amount: 4000000, scheme: "RATA", issue_date: "2026-12-01", due_date: "2026-12-20", rab_note: "",
  });
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: any) => setF((p: any) => ({ ...p, [k]: v }));
  const activeKK = 100;
  const perKK = f.type === "RUTIN" ? 50000 : Math.ceil(Math.max(0, f.target_amount - f.subsidy_amount) / activeKK);

  async function publish(pin: string) {
    setBusy(true);
    try {
      const body: any = { ...f, target_amount: Number(f.target_amount), subsidy_amount: Number(f.subsidy_amount) };
      if (f.account_id) body.account_id = Number(f.account_id); else delete body.account_id;
      const r = await api<any>("/dues/campaigns", { method: "POST", pin, body });
      toast.success(`Iuran terbit: ${money(r.perKK)}/KK ke ${r.kkCount} KK.`); onDone();
    } catch (e: any) { toast.error(e.message); setConfirm(false); } finally { setBusy(false); }
  }

  return (
    <Modal open onClose={onClose} title="Wizard Buat Iuran (4 Tahap)" wide>
      <Stepper step={step} labels={["Sasaran", "Anggaran", "Jadwal", "Publikasi"]} />
      {step === 0 && (
        <div className="space-y-3">
          <Field label="Nama Program Iuran" required><TextInput value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="cth: Perbaikan Saluran Gang B" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Klasifikasi"><Select value={f.type} onChange={(e) => set("type", e.target.value)}><option value="RUTIN">Rutin Bulanan</option><option value="INSIDENTIL">Insidentil/Khusus</option><option value="DARURAT">Dana Darurat</option></Select></Field>
            <Field label="Kategori Kas"><Select value={f.pos} onChange={(e) => set("pos", e.target.value)}>{["Iuran Khusus", "Iuran Warga", "Dana Darurat", "Pembangunan & Fasilitas", "Kebersihan & Lingkungan", "Keamanan & Penerangan", "Kegiatan & Sosial Warga"].map((p) => <option key={p}>{p}</option>)}</Select></Field>
          </div>
          <Field label="Kantong Tujuan" hint="Kosongkan untuk buat kantong baru otomatis (khusus/darurat)">
            <Select value={f.account_id} onChange={(e) => set("account_id", e.target.value)}>
              <option value={0}>— Otomatis —</option>
              {accounts.data?.accounts.filter((a: any) => a.active).map((a: any) => <option key={a.id} value={a.id}>{a.name} ({a.kind})</option>)}
            </Select>
          </Field>
          <Field label="Latar Belakang Kebutuhan"><TextArea value={f.description} onChange={(e) => set("description", e.target.value)} /></Field>
          <Button className="w-full" disabled={!f.name} onClick={() => setStep(1)}>Lanjut</Button>
        </div>
      )}
      {step === 1 && (
        <div className="space-y-3">
          <Field label="Target Pagu Pendanaan" required><TextInput type="number" value={f.target_amount} onChange={(e) => set("target_amount", e.target.value)} className="num" /></Field>
          <Field label="Subsidi Kas RT"><TextInput type="number" value={f.subsidy_amount} onChange={(e) => set("subsidy_amount", e.target.value)} className="num" /></Field>
          <Field label="Skema"><Select value={f.scheme} onChange={(e) => set("scheme", e.target.value)}><option value="RATA">Rata per KK</option><option value="SUBSIDI">Subsidi Silang</option><option value="CICILAN">Cicilan 2x/4x</option></Select></Field>
          <div className="rounded-xl bg-emerald-soft p-4 text-sm text-emerald">Perkiraan <b className="num">{money(perKK)}</b> / KK ({activeKK} KK aktif)</div>
          <div className="flex gap-2"><Button variant="outline" onClick={() => setStep(0)}>Kembali</Button><Button className="flex-1" onClick={() => setStep(2)}>Lanjut</Button></div>
        </div>
      )}
      {step === 2 && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Tanggal Terbit"><TextInput type="date" value={f.issue_date} onChange={(e) => set("issue_date", e.target.value)} /></Field>
            <Field label="Jatuh Tempo"><TextInput type="date" value={f.due_date} onChange={(e) => set("due_date", e.target.value)} /></Field>
          </div>
          <div className="rounded-xl border border-hairline p-3 text-sm text-warmgray">Pengingat otomatis: Saat Terbit · H-7 · H-3 · Hari-H · Lewat Tempo</div>
          <div className="flex gap-2"><Button variant="outline" onClick={() => setStep(1)}>Kembali</Button><Button className="flex-1" onClick={() => setStep(3)}>Lanjut</Button></div>
        </div>
      )}
      {step === 3 && (
        <div className="space-y-3">
          <Field label="Catatan RAB (opsional)"><TextArea value={f.rab_note} onChange={(e) => set("rab_note", e.target.value)} /></Field>
          <div className="rounded-xl border border-hairline p-4 text-sm">
            <div className="font-semibold text-charcoal">{f.name}</div>
            <div className="num mt-2 flex justify-between"><span className="text-warmgray">Per KK</span><b>{money(perKK)}</b></div>
            <div className="num flex justify-between"><span className="text-warmgray">Tempo</span><b>{f.due_date}</b></div>
          </div>
          <div className="flex gap-2"><Button variant="outline" onClick={() => setStep(2)}>Kembali</Button><Button className="flex-1" onClick={() => setConfirm(true)}>Publikasikan</Button></div>
        </div>
      )}
      <ConfirmPinModal open={confirm} onClose={() => setConfirm(false)} onConfirm={publish} loading={busy}
        title="Publikasikan Iuran" message={<>Tagihan <b className="num">{money(perKK)}</b>/KK diterbitkan ke seluruh KK aktif + notifikasi. Lanjutkan?</>} />
    </Modal>
  );
}
