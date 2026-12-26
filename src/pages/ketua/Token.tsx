import { useState } from "react";
import { Ticket, Copy, Ban, Plus } from "lucide-react";
import { useApi, fmtDate } from "../../lib/useApi";
import { api } from "../../api/client";
import { Card, SectionTitle, Spinner, Badge, Button, Modal, Field, TextInput } from "../../components/ui";
import { ConfirmPinModal } from "../../components/PinModal";
import { toast } from "../../store/toast";

export default function KetuaToken() {
  const { data, loading, refetch } = useApi<any>("/residents/tokens/list");
  const [create, setCreate] = useState(false);
  const [quota, setQuota] = useState(10);
  const [days, setDays] = useState(30);
  const [revoke, setRevoke] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  async function doCreate(pin: string) {
    setBusy(true);
    try { const r = await api<any>("/residents/tokens", { method: "POST", pin, body: { quota, days } }); toast.success(`Token ${r.code} dibuat.`); setCreate(false); refetch(); }
    catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }
  async function doRevoke(pin: string) {
    setBusy(true);
    try { await api(`/residents/tokens/${revoke.id}/revoke`, { method: "POST", pin }); toast.success("Token dicabut."); setRevoke(null); refetch(); }
    catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-charcoal">Token Pendaftaran RT</h1>
        <Button onClick={() => setCreate(true)}><Plus size={16} /> Buat Token</Button>
      </div>
      {loading ? <Spinner /> : (
        <div className="grid gap-3 sm:grid-cols-2">
          {data.tokens.map((t: any) => {
            const expired = t.expires_at && t.expires_at < Date.now();
            const dead = t.revoked || expired || t.used >= t.quota;
            return (
              <Card key={t.id}>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-soft text-emerald"><Ticket size={18} /></div>
                    <div>
                      <div className="num font-bold text-charcoal">{t.code}</div>
                      <div className="text-xs text-warmgray">Terpakai {t.used}/{t.quota} · s/d {fmtDate(t.expires_at)}</div>
                    </div>
                  </div>
                  <Badge tone={dead ? "bahaya" : "aman"}>{t.revoked ? "Dicabut" : expired ? "Kedaluwarsa" : t.used >= t.quota ? "Penuh" : "Aktif"}</Badge>
                </div>
                <div className="mt-3 flex gap-2">
                  <Button variant="outline" className="flex-1" onClick={() => { navigator.clipboard?.writeText(t.code); toast.success("Token disalin."); }}><Copy size={14} /> Salin</Button>
                  {!dead && <Button variant="outline" onClick={() => setRevoke(t)}><Ban size={14} /> Cabut</Button>}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={create} onClose={() => setCreate(false)} title="Buat Token Pendaftaran">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Kuota Penggunaan"><TextInput type="number" value={quota} onChange={(e) => setQuota(Number(e.target.value))} className="num" /></Field>
          <Field label="Masa Berlaku (hari)"><TextInput type="number" value={days} onChange={(e) => setDays(Number(e.target.value))} className="num" /></Field>
        </div>
        <CreateConfirm onConfirm={doCreate} loading={busy} />
      </Modal>

      <ConfirmPinModal open={!!revoke} onClose={() => setRevoke(null)} onConfirm={doRevoke} loading={busy}
        title="Cabut Token" message={<>Mencabut token <b className="num">{revoke?.code}</b> akan mencegah pendaftaran baru dengannya. Lanjutkan?</>} />
    </div>
  );
}

function CreateConfirm({ onConfirm, loading }: { onConfirm: (pin: string) => void; loading?: boolean }) {
  const [pin, setPin] = useState("");
  return (
    <div className="mt-3">
      <Field label="PIN Otorisasi (6 digit)" required><TextInput type="password" inputMode="numeric" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} className="num tracking-[0.3em]" /></Field>
      <Button className="mt-3 w-full" disabled={pin.length !== 6} loading={loading} onClick={() => onConfirm(pin)}>Buat Token</Button>
    </div>
  );
}
