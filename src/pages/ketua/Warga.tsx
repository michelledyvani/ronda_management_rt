import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { Eye, Check, X, CalendarDays, MessageSquareWarning, ChevronRight, ShieldCheck } from "lucide-react";
import { useApi, fmtDate } from "../../lib/useApi";
import { api } from "../../api/client";
import { Card, SectionTitle, Spinner, Badge, Button, Modal, Field, TextInput, TextArea, money, cn } from "../../components/ui";
import { ConfirmPinModal } from "../../components/PinModal";
import { ActivityStrip } from "../../components/ActivityStrip";
import { toast } from "../../store/toast";

export default function KetuaWarga() {
  const pending = useApi<any>("/residents/pending");
  const [filter, setFilter] = useState("");
  const all = useApi<any>(`/residents${filter ? `?status=${filter}` : ""}`, [filter]);
  const [approve, setApprove] = useState<any>(null);
  const [reject, setReject] = useState<any>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [reveal, setReveal] = useState<any>(null);
  const [pw, setPw] = useState("");
  const [revealed, setRevealed] = useState<any>(null);
  const [detail, setDetail] = useState<number | null>(null);
  const [params, setParams] = useSearchParams();
  useEffect(() => {
    const f = params.get("focus");
    if (f) { setDetail(Number(f)); const p = new URLSearchParams(params); p.delete("focus"); setParams(p, { replace: true }); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function doApprove(pin: string) {
    setBusy(true);
    try { await api(`/residents/${approve.id}/approve`, { method: "PATCH", pin }); toast.success(`${approve.full_name} disetujui.`); setApprove(null); pending.refetch(); all.refetch(); }
    catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }
  async function doReject(pin: string) {
    setBusy(true);
    try { await api(`/residents/${reject.id}/reject`, { method: "PATCH", pin, body: { reason } }); toast.success("Permohonan ditolak."); setReject(null); setReason(""); pending.refetch(); all.refetch(); }
    catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }
  async function doReveal() {
    try {
      const r = await api<any>(`/residents/${reveal.id}/reveal-nik`, { method: "POST", body: { password: pw } });
      setRevealed(r); setReveal(null); setPw("");
      setTimeout(() => setRevealed(null), 60000);
      toast.info("Data terbuka 60 detik (tercatat di audit).");
    } catch (e: any) { toast.error(e.message); }
  }

  const TONE: any = { ACTIVE: "aman", PENDING_ACC: "waspada", REJECTED: "bahaya", INACTIVE: "neutral" };
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-charcoal">Verifikasi & Data Warga</h1>

      {/* Antrian pending */}
      <div>
        <SectionTitle title="Antrian Verifikasi Registrasi" sub="Telaah token & pencocokan NIK→KK" />
        {pending.loading ? <Spinner /> : pending.data.pending.length === 0 ? (
          <Card><p className="text-center text-sm text-warmgray">Tidak ada pendaftaran menunggu. 🎉</p></Card>
        ) : (
          <div className="space-y-3">
            {pending.data.pending.map((p: any) => (
              <Card key={p.id}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-charcoal">{p.full_name}</div>
                    <div className="num text-xs text-warmgray">{p.nik_mask} · KK {p.kk_mask} · {p.gang}</div>
                    <div className="text-xs text-warmgray">{p.email} · daftar {fmtDate(p.created_at)}</div>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={() => setReveal(p)}><Eye size={14} /> Buka NIK</Button>
                    <Button variant="outline" onClick={() => setReject(p)}><X size={14} /> Tolak</Button>
                    <Button onClick={() => setApprove(p)}><Check size={14} /> ACC</Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Semua warga */}
      <div>
        <SectionTitle title="Daftar Warga" action={
          <select aria-label="Filter status warga" value={filter} onChange={(e) => setFilter(e.target.value)} className="rounded-lg border border-hairline bg-white px-3 py-1.5 text-sm">
            <option value="">Semua</option><option value="ACTIVE">Aktif</option><option value="INACTIVE">Nonaktif</option><option value="REJECTED">Ditolak</option>
          </select>
        } />
        {all.loading ? <Spinner /> : (
          <Card className="!p-0 overflow-hidden">
            <div className="divide-y divide-hairline">
              {all.data.residents.map((r: any) => (
                <button key={r.id} onClick={() => setDetail(r.id)} className="flex w-full items-center gap-3 p-4 text-left hover:bg-cream">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-terracotta text-xs font-bold text-white">{r.full_name.slice(0, 2).toUpperCase()}</div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-charcoal">{r.full_name}</div>
                    <div className="num truncate text-xs text-warmgray">{r.nik_mask} · {r.gang ?? "-"}</div>
                  </div>
                  <Badge tone={TONE[r.status]}>{r.status}</Badge>
                  <ChevronRight size={16} className="text-warmgray" />
                </button>
              ))}
            </div>
          </Card>
        )}
      </div>

      <ConfirmPinModal open={!!approve} onClose={() => setApprove(null)} onConfirm={doApprove} loading={busy}
        title="Setujui Pendaftaran Warga" message={<>Menyetujui (ACC) akun <b>{approve?.full_name}</b> akan membuka akses penuh portal warga. Tindakan tercatat di log audit.</>} />

      <Modal open={!!reject} onClose={() => setReject(null)} title="Tolak Pendaftaran">
        <Field label="Alasan Penolakan" required><TextArea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Jelaskan alasan..." /></Field>
        <ConfirmPinInline onConfirm={doReject} disabled={reason.length < 3} loading={busy} />
      </Modal>

      <Modal open={!!reveal} onClose={() => setReveal(null)} title="Buka Masking NIK/KK">
        <p className="text-sm text-warmgray">Masukkan ulang kata sandi pengurus. Data terbuka 60 detik & setiap detik tercatat di audit.</p>
        <Field label="Kata Sandi Pengurus"><TextInput type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus /></Field>
        <Button className="mt-4 w-full" disabled={!pw} onClick={doReveal}>Buka Data</Button>
      </Modal>

      <InactivePanel />

      {detail && <WargaDetail id={detail} onClose={() => setDetail(null)} />}
      <ActivityStrip />
    </div>
  );
}

function WargaDetail({ id, onClose }: { id: number; onClose: () => void }) {
  const { data, loading } = useApi<any>(`/residents/${id}/detail`, [id]);
  const [sec, setSec] = useState<"iuran" | "kas" | "hadir" | "keluhan">("iuran");
  const STATUS_TONE: any = { PAID: "aman", UNPAID: "bahaya", LATE: "bahaya", WAITING: "waspada", VERIFIED: "aman", SELESAI: "aman", DIPROSES: "waspada", TERKIRIM: "neutral", VERIFIKASI: "waspada" };
  return (
    <Modal open onClose={onClose} title="Detail Warga" wide>
      {loading || !data ? <Spinner /> : (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-terracotta text-base font-bold text-white">{data.resident.full_name.slice(0, 2).toUpperCase()}</div>
            <div>
              <div className="font-bold text-charcoal">{data.resident.full_name}</div>
              <div className="num text-xs text-warmgray">{data.resident.nik_mask} · {data.resident.gang} · {data.resident.wa ?? "-"}</div>
            </div>
            <Badge tone={data.resident.status === "ACTIVE" ? "aman" : "neutral"}>{data.resident.status}</Badge>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-emerald-soft p-3 text-center"><div className="num text-lg font-bold text-emerald">{data.iuran.paidCount}/{data.iuran.total}</div><div className="text-[10px] text-warmgray">Iuran lunas</div></div>
            <div className="rounded-xl bg-cream p-3 text-center"><div className="num text-lg font-bold text-charcoal">{data.attendance.length}</div><div className="text-[10px] text-warmgray">Kegiatan hadir</div></div>
            <div className="rounded-xl bg-cream p-3 text-center"><div className="num text-lg font-bold text-charcoal">{money(data.iuran.contributed)}</div><div className="text-[10px] text-warmgray">Total kontribusi</div></div>
          </div>

          <div className="flex gap-1 rounded-xl bg-cream p-1 text-xs">
            {([["iuran", "Iuran"], ["kas", "Pembayaran"], ["hadir", "Kehadiran"], ["keluhan", "Keluhan"]] as const).map(([k, l]) => (
              <button key={k} onClick={() => setSec(k)} className={cn("flex-1 rounded-lg py-1.5 font-semibold", sec === k ? "bg-white text-emerald shadow-sm" : "text-warmgray")}>{l}</button>
            ))}
          </div>

          <div className="max-h-72 space-y-2 overflow-y-auto">
            {sec === "iuran" && data.iuran.invoices.map((i: any, x: number) => (
              <div key={x} className="flex items-center justify-between rounded-lg border border-hairline p-2.5 text-sm"><span className="text-charcoal">{i.period} · {i.name ?? "Iuran"}</span><div className="flex items-center gap-2"><span className="num text-warmgray">{money(i.amount)}</span><Badge tone={STATUS_TONE[i.status]}>{i.status}</Badge></div></div>
            ))}
            {sec === "kas" && (data.payments.length ? data.payments.map((p: any, x: number) => (
              <div key={x} className="flex items-center justify-between rounded-lg border border-hairline p-2.5 text-sm"><span className="num text-charcoal">{p.receipt_code} · {p.method}</span><div className="flex items-center gap-2"><span className="num">{money(p.amount)}</span><Badge tone={STATUS_TONE[p.status]}>{p.status}</Badge></div></div>
            )) : <Empty label="Belum ada pembayaran" />)}
            {sec === "hadir" && (data.attendance.length ? data.attendance.map((e: any, x: number) => (
              <div key={x} className="flex items-center gap-2 rounded-lg border border-hairline p-2.5 text-sm"><CalendarDays size={16} className="text-emerald" /><span className="flex-1 text-charcoal">{e.title}</span><span className="text-xs text-warmgray">{fmtDate(e.date)}</span></div>
            )) : <Empty label="Belum pernah hadir kegiatan" />)}
            {sec === "keluhan" && (data.reports.length ? data.reports.map((r: any, x: number) => (
              <div key={x} className="flex items-center gap-2 rounded-lg border border-hairline p-2.5 text-sm"><MessageSquareWarning size={16} className="text-terracotta" /><div className="flex-1"><div className="text-charcoal">{r.title}</div><div className="num text-[11px] text-warmgray">{r.ticket_code}</div></div><Badge tone={STATUS_TONE[r.status]}>{r.status}</Badge></div>
            )) : <Empty label="Belum ada keluhan" />)}
          </div>
        </div>
      )}
    </Modal>
  );
}

function Empty({ label }: { label: string }) {
  return <p className="py-6 text-center text-sm text-warmgray">{label}</p>;
}

/** Access Control / IAM: akun aktif yang lama tidak login (≥30 hari). */
function InactivePanel() {
  const { data, loading, refetch } = useApi<any>("/residents/inactive");
  const [confirm, setConfirm] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  async function deactivate(pin: string) {
    setBusy(true);
    try { await api(`/residents/${confirm.id}/set-status`, { method: "POST", pin, body: { status: "INACTIVE" } }); toast.success("Akun dinonaktifkan."); setConfirm(null); refetch(); }
    catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }
  if (loading) return null;
  return (
    <div>
      <SectionTitle title="Kontrol Akses Akun (IAM)" sub="Identity & Access Management — akun aktif tanpa login ≥ 30 hari" />
      <Card className="mb-3 flex items-start gap-2 bg-emerald-soft text-xs text-emerald">
        <ShieldCheck size={15} className="mt-0.5 shrink-0" /> Hak akses dipisah per peran (warga vs pengurus), sesi tunggal untuk pengurus, dan akun lama tak aktif dapat dinonaktifkan untuk mengurangi risiko penyalahgunaan.
      </Card>
      {data.inactive.length === 0 ? <Card><p className="text-center text-sm text-warmgray">Semua akun aktif login dalam 30 hari terakhir. 🎉</p></Card> : (
        <Card className="!p-0 overflow-hidden">
          <div className="divide-y divide-hairline">
            {data.inactive.map((r: any) => (
              <div key={r.id} className="flex items-center gap-3 p-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-cream text-xs font-bold text-warmgray">{r.full_name.slice(0, 2).toUpperCase()}</div>
                <div className="flex-1">
                  <div className="text-sm font-semibold text-charcoal">{r.full_name}</div>
                  <div className="text-xs text-warmgray">{r.gang} · login terakhir {r.last_login ? fmtDate(r.last_login) : "belum pernah"}</div>
                </div>
                <Button variant="outline" onClick={() => setConfirm(r)}>Nonaktifkan</Button>
              </div>
            ))}
          </div>
        </Card>
      )}
      <ConfirmPinModal open={!!confirm} onClose={() => setConfirm(null)} onConfirm={deactivate} loading={busy}
        title="Nonaktifkan Akun Warga" message={<>Menonaktifkan akun <b>{confirm?.full_name}</b> yang lama tidak aktif. Akun bisa diaktifkan kembali bila warga kembali.</>} />
    </div>
  );
}

// PIN inline (dalam modal lain) untuk reject
function ConfirmPinInline({ onConfirm, disabled, loading }: { onConfirm: (pin: string) => void; disabled?: boolean; loading?: boolean }) {
  const [pin, setPin] = useState("");
  return (
    <div className="mt-4">
      <Field label="PIN Otorisasi (6 digit)" required>
        <TextInput type="password" inputMode="numeric" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} className="num tracking-[0.3em]" />
      </Field>
      <Button variant="danger" className="mt-3 w-full" disabled={disabled || pin.length !== 6} loading={loading} onClick={() => onConfirm(pin)}>Tolak Permohonan</Button>
    </div>
  );
}
