import { useState } from "react";
import { ShieldCheck, ShieldAlert, Lock, Unlock, RefreshCw, Search } from "lucide-react";
import { useApi } from "../../lib/useApi";
import { api } from "../../api/client";
import { Card, SectionTitle, Spinner, Badge, Button, TextInput, cn } from "../../components/ui";
import { ConfirmPinModal } from "../../components/PinModal";
import { toast } from "../../store/toast";

const LABELS: Record<string, string> = {
  LOGIN_OK: "Masuk ke sistem", LOGIN_OTP_OK: "Verifikasi OTP", LOGIN_STEP1: "Login langkah 1", LOGIN_FAIL: "Gagal masuk", LOGIN_PIN_FAIL: "PIN login salah", PIN_FAIL: "PIN salah",
  REGISTER: "Pendaftaran akun", APPROVE_RESIDENT: "Menyetujui warga", REJECT_RESIDENT: "Menolak pendaftaran", SET_STATUS: "Mengubah status warga", REVEAL_NIK: "Membuka data NIK/KK",
  CREATE_TOKEN: "Membuat token pendaftaran", REVOKE_TOKEN: "Mencabut token", UPLOAD_PROOF: "Mengunggah bukti bayar", VERIFY_PAYMENT: "Verifikasi pembayaran", PUBLISH_DUES: "Menerbitkan iuran",
  CASH_ENTRY: "Mencatat transaksi kas", ACCOUNT_TOGGLE: "Mengubah status kantong kas", CREATE_REPORT: "Mengirim laporan", ASSIGN_REPORT: "Menetapkan PJ laporan", REPORT_PROGRESS: "Update progres laporan", CLOSE_REPORT: "Menutup tiket laporan",
  CREATE_ASPIRATION: "Mengirim aspirasi", UPDATE_ASPIRATION: "Memperbarui aspirasi", ASPIRATION_TO_AGENDA: "Mengangkat aspirasi ke agenda", REQUEST_LETTER: "Mengajukan surat", ISSUE_LETTER: "Menerbitkan surat", LETTER_REVISI: "Meminta revisi surat",
  CREATE_EVENT: "Membuat kegiatan", EVENT_START: "Memulai acara", EVENT_STOP: "Menyelesaikan acara", CHECKIN: "Presensi kegiatan", FINALIZE_MINUTES: "Mengesahkan notulen", ADD_GALLERY: "Menambah dokumentasi", ANNOUNCE: "Menerbitkan pengumuman", LOCKDOWN: "Mode kunci darurat",
};

export default function KetuaAudit() {
  const logs = useApi<any>("/admin/audit-logs?limit=200");
  const [q, setQ] = useState("");
  const lock = useApi<any>("/admin/lockdown/status");
  const [chain, setChain] = useState<any>(null);
  const [checking, setChecking] = useState(false);
  const [confirmLock, setConfirmLock] = useState(false);
  const [busy, setBusy] = useState(false);

  async function verify() {
    setChecking(true);
    try { setChain(await api("/admin/audit-logs/verify-chain")); }
    finally { setChecking(false); }
  }
  async function toggleLock(pin: string) {
    setBusy(true);
    try {
      const enabled = !lock.data.locked;
      await api("/admin/lockdown", { method: "POST", pin, body: { enabled } });
      toast.success(enabled ? "Mode Read-Only Lockdown AKTIF." : "Lockdown dinonaktifkan.");
      setConfirmLock(false); lock.refetch();
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }

  const fmt = (t: number) => new Date(t).toLocaleString("id-ID", { day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const allLogs: any[] = logs.data?.logs ?? [];
  const shown = allLogs.filter((l) => {
    if (!q) return true;
    const hay = `${LABELS[l.action] ?? l.action} ${l.actor_name ?? ""} ${l.target ?? ""} ${l.action}`.toLowerCase();
    return hay.includes(q.toLowerCase());
  });
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-charcoal">Log Audit & Keamanan</h1>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <SectionTitle title="Integritas Rantai Audit" sub="Verifikasi hash SHA-256 berantai" />
          {chain ? (
            chain.status === "CHAIN_OK" ? (
              <div className="flex items-center gap-3 rounded-xl bg-aman-soft p-4 text-aman">
                <ShieldCheck /> <div><div className="font-semibold">CHAIN_OK</div><div className="text-xs">{chain.total} entri terverifikasi utuh.</div></div>
              </div>
            ) : (
              <div className="flex items-center gap-3 rounded-xl bg-bahaya-soft p-4 text-bahaya">
                <ShieldAlert /> <div><div className="font-semibold">INTEGRITY BREACH DETECTED</div><div className="text-xs">Rantai rusak di entri #{chain.brokenAt}.</div></div>
              </div>
            )
          ) : <p className="text-sm text-warmgray">Jalankan verifikasi untuk memeriksa keutuhan log.</p>}
          <Button className="mt-4 w-full" variant="outline" loading={checking} onClick={verify}><RefreshCw size={16} /> Verifikasi Rantai</Button>
        </Card>

        <Card>
          <SectionTitle title="Tanggap Darurat" sub="Saklar pembekuan sistem" />
          {lock.loading ? <Spinner /> : (
            <>
              <div className={`flex items-center gap-3 rounded-xl p-4 ${lock.data.locked ? "bg-bahaya-soft text-bahaya" : "bg-aman-soft text-aman"}`}>
                {lock.data.locked ? <Lock /> : <Unlock />}
                <div><div className="font-semibold">{lock.data.locked ? "READ-ONLY LOCKDOWN AKTIF" : "Sistem Normal"}</div>
                  <div className="text-xs">{lock.data.locked ? "Semua operasi tulis dibekukan." : "Penulisan data berjalan normal."}</div></div>
              </div>
              <Button className="mt-4 w-full" variant={lock.data.locked ? "primary" : "danger"} onClick={() => setConfirmLock(true)}>
                {lock.data.locked ? "Nonaktifkan Lockdown" : "Aktifkan Mode Lockdown"}
              </Button>
            </>
          )}
        </Card>
      </div>

      <div>
        <SectionTitle title="Riwayat Log Audit (Read-Only)" sub="Setiap perubahan data tercatat: pelaku, waktu & hasil — anti-manipulasi (hash berantai)" />
        <div className="mb-3 flex items-center gap-2 rounded-xl border border-hairline bg-white px-3">
          <Search size={16} className="text-warmgray" />
          <TextInput aria-label="Cari log audit" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari aksi, nama pelaku, atau objek…" className="!border-0 !px-0 focus:!ring-0" />
        </div>
        {logs.loading ? <Spinner /> : (
          <Card className="!p-0 overflow-hidden">
            <div className="max-h-[36rem] overflow-y-auto divide-y divide-hairline">
              {shown.map((l: any) => (
                <div key={l.seq} className="flex items-start gap-3 p-3 text-sm">
                  <span className="num w-10 shrink-0 pt-0.5 text-xs text-warmgray">#{l.seq}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-charcoal">{LABELS[l.action] ?? l.action}</span>
                      <Badge tone={l.status === "OK" || l.status === "ACTIVE" ? "aman" : String(l.status).startsWith("4") ? "bahaya" : "neutral"}>{l.status}</Badge>
                      {l.target && l.target !== "auth" && l.target !== "system" ? <span className="num text-[11px] text-warmgray">{l.target}</span> : null}
                    </div>
                    <div className="mt-0.5 text-xs text-charcoal/70">Oleh: <span className="font-medium">{l.actor_name ?? l.actor}</span></div>
                    <div className="text-[11px] text-warmgray">{fmt(l.created_at)}</div>
                  </div>
                </div>
              ))}
              {shown.length === 0 && <p className="p-6 text-center text-sm text-warmgray">Tidak ada entri yang cocok.</p>}
            </div>
          </Card>
        )}
      </div>

      <ConfirmPinModal open={confirmLock} onClose={() => setConfirmLock(false)} onConfirm={toggleLock} loading={busy}
        title={lock.data?.locked ? "Nonaktifkan Lockdown" : "Aktifkan Lockdown"}
        message={lock.data?.locked ? "Sistem kembali menerima penulisan data." : "Semua operasi tulis akan dibekukan & sesi pengguna lain diputus. Gunakan saat deteksi anomali serangan."} />
    </div>
  );
}
