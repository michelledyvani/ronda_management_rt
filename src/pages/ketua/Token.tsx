import { useState } from "react";
import { Ticket, Copy, Ban, Plus, ShieldCheck, AlertTriangle, Check } from "lucide-react";
import { useApi, fmtDate } from "../../lib/useApi";
import { api } from "../../api/client";
import { Card, Spinner, ErrorState, Badge, Button, Modal, Field, TextInput } from "../../components/ui";
import { ConfirmPinModal } from "../../components/PinModal";
import { toast } from "../../store/toast";

export default function KetuaToken() {
  const { data, loading, error, refetch } = useApi<any>("/residents/tokens/list");
  const [create, setCreate] = useState(false);
  const [quota, setQuota] = useState(10);
  const [days, setDays] = useState(30);
  const [createdOnce, setCreatedOnce] = useState<{ code: string; quota: number; expires_at: number } | null>(null);
  const [copied, setCopied] = useState(false);
  const [revoke, setRevoke] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  async function doCreate(pin: string) {
    setBusy(true);
    try {
      const r = await api<any>("/residents/tokens", { method: "POST", pin, body: { quota, days } });
      setCreate(false);
      setCopied(false);
      setCreatedOnce({ code: r.code, quota: r.quota ?? quota, expires_at: r.expires_at });
      toast.success("Kode undangan berhasil dibuat. Salin sekarang — hanya tampil sekali.");
      refetch();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function doRevoke(pin: string) {
    setBusy(true);
    try {
      await api(`/residents/tokens/${revoke.id}/revoke`, { method: "POST", pin });
      toast.success("Kode undangan dicabut.");
      setRevoke(null);
      refetch();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-charcoal">Kode Undangan RT</h1>
          <p className="text-sm text-warmgray">Kode disimpan secara tersandi dan hanya tampil sekali saat dibuat.</p>
        </div>
        <Button onClick={() => setCreate(true)}><Plus size={16} /> Buat Kode Undangan</Button>
      </div>

      <Card className="flex items-start gap-2.5 bg-emerald-soft text-xs text-emerald">
        <ShieldCheck size={16} className="mt-0.5 shrink-0" />
        <span>Demi keamanan, kode undangan tidak pernah disimpan sebagai teks asli di database. Bagikan kode segera setelah dibuat, atau buat kode baru bila lupa.</span>
      </Card>

      {loading ? <Spinner /> : error ? <ErrorState message={error} onRetry={refetch} /> : (data?.tokens?.length ?? 0) === 0 ? (
        <Card><p className="py-4 text-center text-sm text-warmgray">Belum ada kode undangan. Buat kode baru untuk mengundang warga mendaftar.</p></Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {data.tokens.map((t: any) => {
            const expired = t.expires_at && t.expires_at < Date.now();
            const dead = t.revoked || expired || t.used >= t.quota;
            return (
              <Card key={t.id}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-soft text-emerald"><Ticket size={18} /></div>
                    <div>
                      <div className="num font-bold text-charcoal">{t.code}</div>
                      <div className="text-xs text-warmgray">Terpakai {t.used}/{t.quota} · s/d {fmtDate(t.expires_at)}</div>
                    </div>
                  </div>
                  <Badge tone={dead ? "bahaya" : "aman"}>{t.revoked ? "Dicabut" : expired ? "Kedaluwarsa" : t.used >= t.quota ? "Penuh" : "Aktif"}</Badge>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-warmgray">Tersimpan tersandi</span>
                  {!dead && <Button variant="outline" onClick={() => setRevoke(t)}><Ban size={14} /> Cabut</Button>}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={create} onClose={() => setCreate(false)} title="Buat Kode Undangan RT">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Kuota Penggunaan"><TextInput type="number" min={1} max={500} value={quota} onChange={(e) => setQuota(Number(e.target.value))} className="num" /></Field>
          <Field label="Masa Berlaku (hari)"><TextInput type="number" min={1} max={365} value={days} onChange={(e) => setDays(Number(e.target.value))} className="num" /></Field>
        </div>
        <CreateConfirm onConfirm={doCreate} loading={busy} />
      </Modal>

      {/* Tampil SEKALI setelah kode dibuat */}
      <Modal open={!!createdOnce} onClose={() => setCreatedOnce(null)} title="Kode Undangan Berhasil Dibuat">
        {createdOnce && (
          <div className="space-y-4">
            <div className="flex items-start gap-2 rounded-xl border border-waspada/40 bg-waspada-soft p-3 text-xs text-[#8a560d]">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <span><b>Salin kode ini sekarang!</b> Kode undangan hanya ditampilkan satu kali dan tidak dapat dilihat ulang setelah jendela ini ditutup.</span>
            </div>
            <div className="rounded-xl border border-emerald/30 bg-emerald-soft p-4 text-center">
              <div className="text-xs text-emerald">Kode Undangan RT</div>
              <div className="num mt-1 select-all text-2xl font-bold tracking-widest text-charcoal">{createdOnce.code}</div>
              <div className="mt-1 text-xs text-warmgray">Kuota {createdOnce.quota} warga · berlaku s/d {fmtDate(createdOnce.expires_at)}</div>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => {
                  navigator.clipboard?.writeText(createdOnce.code);
                  setCopied(true);
                  toast.success("Kode undangan disalin.");
                }}
              >
                {copied ? <Check size={15} /> : <Copy size={15} />} {copied ? "Tersalin" : "Salin Kode"}
              </Button>
              <Button className="flex-1" onClick={() => setCreatedOnce(null)}>Sudah Saya Catat</Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmPinModal open={!!revoke} onClose={() => setRevoke(null)} onConfirm={doRevoke} loading={busy}
        title="Cabut Kode Undangan" message={<>Mencabut kode <b className="num">{revoke?.code}</b> akan mencegah pendaftaran baru dengannya. Lanjutkan?</>} />
    </div>
  );
}

function CreateConfirm({ onConfirm, loading }: { onConfirm: (pin: string) => void; loading?: boolean }) {
  const [pin, setPin] = useState("");
  return (
    <div className="mt-3">
      <Field label="PIN Otorisasi (6 digit)" required><TextInput type="password" inputMode="numeric" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} className="num tracking-[0.3em]" /></Field>
      <Button className="mt-3 w-full" disabled={pin.length !== 6} loading={loading} onClick={() => onConfirm(pin)}>Buat Kode</Button>
    </div>
  );
}
