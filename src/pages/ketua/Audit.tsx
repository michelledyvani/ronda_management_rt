import { useMemo, useState } from "react";
import { ShieldCheck, ShieldAlert, RefreshCw, Search, ChevronDown } from "lucide-react";
import { useApi } from "../../lib/useApi";
import { api } from "../../api/client";
import { Card, SectionTitle, Spinner, ErrorState, Badge, Button, TextInput, cn } from "../../components/ui";

const LABELS: Record<string, string> = {
  LOGIN_OK: "Berhasil masuk",
  LOGOUT: "Keluar dari sistem",
  LOGIN_OTP_OK: "Verifikasi OTP",
  LOGIN_STEP1: "Masuk langkah 1",
  LOGIN_2FA_SENT: "Kirim OTP masuk",
  LOGIN_FAIL: "Gagal masuk",
  LOGIN_PIN_FAIL: "PIN masuk salah",
  PIN_FAIL: "PIN otorisasi salah",
  REGISTER: "Pendaftaran akun",
  REGISTER_INVITE: "Daftar dengan kode undangan",
  REGISTER_OTP_OK: "Verifikasi OTP pendaftaran",
  PASSWORD_RESET: "Reset kata sandi",
  PASSWORD_RESET_REQ: "Meminta reset kata sandi",
  PASSWORD_CHANGE_OTP: "Meminta OTP ubah kata sandi",
  PASSWORD_CHANGED: "Mengubah kata sandi",
  SESSION_REVOKE: "Memutus sesi perangkat",
  REVOKE_ALL_SESSIONS: "Memutus semua sesi lain",
  PHONE_CHANGE_REQUEST: "Mengajukan ganti nomor HP",
  APPROVE_PHONE_CHANGE: "Menyetujui ganti nomor HP",
  REJECT_PHONE_CHANGE: "Menolak ganti nomor HP",
  APPROVE_RESIDENT: "Menyetujui warga",
  REJECT_RESIDENT: "Menolak pendaftaran",
  SET_STATUS: "Mengubah status warga",
  SET_RESIDENT_STATUS: "Mengubah status akun warga",
  ERASE_RESIDENT_DATA: "Menghapus data warga pindah (UU PDP)",
  REVEAL_NIK: "Membuka data NIK/KK",
  REVEAL_NIK_FAIL: "Gagal verifikasi buka NIK/KK",
  CREATE_TOKEN: "Membuat kode undangan",
  REVOKE_TOKEN: "Mencabut kode undangan",
  UPLOAD_PROOF: "Mengunggah bukti bayar",
  VERIFY_PAYMENT: "Verifikasi pembayaran",
  VERIFY_PAYMENT_BATCH: "Verifikasi pembayaran sekaligus",
  PUBLISH_DUES: "Menerbitkan iuran",
  CASH_ENTRY: "Mencatat transaksi kas",
  CREATE_ACCOUNT: "Membuat kantong kas",
  ACCOUNT_TOGGLE: "Mengubah status kantong kas",
  CREATE_REPORT: "Mengirim aduan",
  READ_REPORT: "Membaca aduan warga",
  ASSIGN_REPORT: "Menetapkan PJ aduan",
  REPORT_PROGRESS: "Perbarui progres aduan",
  CLOSE_REPORT: "Menyelesaikan aduan",
  CREATE_ASPIRATION: "Mengirim aspirasi",
  SUPPORT_ASPIRATION: "Menyetujui aspirasi warga",
  UPDATE_ASPIRATION: "Memperbarui status aspirasi",
  ASPIRATION_TO_AGENDA: "Mengangkat aspirasi ke agenda",
  REQUEST_LETTER: "Mengajukan surat",
  RESUBMIT_LETTER: "Mengirim ulang perbaikan surat",
  REVIEW_LETTER: "Memeriksa berkas surat",
  ISSUE_LETTER: "Menerbitkan surat resmi",
  LETTER_REVISI: "Meminta perbaikan surat",
  REJECT_LETTER: "Menolak pengajuan surat",
  REVOKE_LETTER: "Mencabut surat terbit",
  CREATE_EVENT: "Membuat kegiatan",
  EVENT_START: "Memulai acara",
  EVENT_STOP: "Menyelesaikan acara",
  RSVP_EVENT: "Konfirmasi kehadiran",
  CHECKIN: "Presensi kegiatan",
  FINALIZE_MINUTES: "Mengesahkan notulen",
  ADD_GALLERY: "Menambah dokumentasi",
  ANNOUNCE: "Menerbitkan pengumuman",
  READ_ANNOUNCEMENT: "Membaca pengumuman",
  LOCKDOWN: "Mode kunci darurat",
  DB_BACKUP: "Mengunduh cadangan data",
  UPDATE_RT_SETTINGS: "Mengubah pengaturan RT",
};

const STATUS_LABELS: Record<string, string> = {
  NEED_PIN: "Menunggu PIN",
  MFA_REQUIRED: "Menunggu PIN & OTP",
  OTP_SENT: "OTP dikirim",
  SENT: "Terkirim",
  AUTO_MATCH: "Bukti cocok otomatis",
  NEEDS_CHECK: "Perlu cek manual",
  VERIFIED: "Terverifikasi",
  OK: "Berhasil",
  ACTIVE: "Aktif",
  INACTIVE: "Nonaktif",
  PENDING: "Menunggu",
  MENUNGGU: "Menunggu",
  REJECTED: "Ditolak",
  DITOLAK: "Ditolak",
  REVOKED: "Dicabut",
  ERASED: "Dihapus (UU PDP)",
  LOCKED: "Terkunci",
  COCOK: "Cocok",
  TIDAK_DITEMUKAN: "Tidak ditemukan",
  DIAJUKAN: "Diajukan",
  DIPERIKSA: "Diperiksa",
  PERLU_DIPERBAIKI: "Perlu diperbaiki",
  DIBAHAS: "Dibahas rapat",
  DIADOPSI: "Diadopsi RT",
  DIARSIPKAN: "Diarsipkan",
  SELESAI: "Selesai",
  DIBACA: "Dibaca",
  DIPROSES: "Diproses",
  TERBIT: "Terbit",
  DICABUT: "Dicabut",
  BERLANGSUNG: "Berlangsung",
  READ: "Sudah dibaca",
  SETUJU: "Disetujui",
  HADIR: "Hadir",
  TELAT: "Terlambat",
  TIDAK: "Tidak hadir",
  BELUM_PASTIKAN: "Belum pasti",
  ON: "Aktif",
  OFF: "Nonaktif",
  warga: "Warga",
  ketua: "Ketua RT",
  "401": "Ditolak",
  "403": "Ditolak",
  FAIL: "Gagal",
};

function humanStatus(raw: string | null | undefined): string {
  const s = String(raw ?? "").trim();
  if (!s) return "Tercatat";
  if (STATUS_LABELS[s]) return STATUS_LABELS[s];
  if (s.startsWith("ON (")) return `Aktif ${s.slice(3)}`;
  if (s.startsWith("OFF (")) return `Nonaktif ${s.slice(4)}`;
  return s;
}

function statusTone(raw: string | null | undefined): "aman" | "bahaya" | "waspada" | "neutral" {
  const s = String(raw ?? "").trim();
  if (["OK", "ACTIVE", "AUTO_MATCH", "VERIFIED", "COCOK", "SELESAI", "TERBIT", "SETUJU", "HADIR", "DIADOPSI", "warga", "ketua"].includes(s)) return "aman";
  if (s.startsWith("4") || ["REJECTED", "DITOLAK", "DICABUT", "REVOKED", "ERASED", "TIDAK_DITEMUKAN", "FAIL"].includes(s)) return "bahaya";
  if (["NEED_PIN", "MFA_REQUIRED", "OTP_SENT", "NEEDS_CHECK", "PENDING", "MENUNGGU", "DIPROSES", "PERLU_DIPERBAIKI", "DIBAHAS", "LOCKED", "ON"].includes(s) || s.startsWith("ON (")) return "waspada";
  return "neutral";
}

interface GroupedLog {
  id: string;
  seq: number;
  action: string;
  label: string;
  status: string;
  statusLabel: string;
  target: string | null;
  actorName: string;
  anonymous: boolean;
  createdAt: number;
  details?: any[];
}

const LOGIN_STEP_ACTIONS = new Set(["LOGIN_STEP1", "LOGIN_OTP_OK", "LOGIN_2FA_SENT"]);
const LOGIN_GROUP_WINDOW_MS = 10 * 60 * 1000;

/** Gabungkan rangkaian log login sukses (login -> OTP -> masuk) milik aktor sama menjadi 1 baris "Berhasil masuk", detail tetap tersimpan. */
function groupAuditLogs(rawLogs: any[]): GroupedLog[] {
  const out: GroupedLog[] = [];
  const used = new Set<number>();

  for (let i = 0; i < rawLogs.length; i++) {
    if (used.has(i)) continue;
    const item = rawLogs[i];

    if (item.action === "LOGIN_OK") {
      const steps = [item];
      used.add(i);
      // Cari langkah login sebelumnya (seq lebih kecil = index lebih besar) milik aktor sama dalam jendela 10 menit
      for (let j = i + 1; j < rawLogs.length && j <= i + 6; j++) {
        if (used.has(j)) continue;
        const cand = rawLogs[j];
        if (cand.actor !== item.actor) continue;
        if (item.created_at - cand.created_at > LOGIN_GROUP_WINDOW_MS) break;
        if (LOGIN_STEP_ACTIONS.has(cand.action)) {
          steps.push(cand);
          used.add(j);
          if (cand.action === "LOGIN_STEP1") break;
        } else if (cand.action === "LOGIN_OK") {
          break;
        }
      }
      // Urutkan detail kronologis (lama -> baru)
      const chrono = [...steps].reverse();
      out.push({
        id: `login-${item.seq}`,
        seq: item.seq,
        action: "LOGIN_OK",
        label: "Berhasil masuk",
        status: "OK",
        statusLabel: "Berhasil",
        target: null,
        actorName: item.actor_name ?? "Pengguna",
        anonymous: false,
        createdAt: item.created_at,
        details: chrono.length > 1 ? chrono : undefined,
      });
      continue;
    }

    const isAnon = Boolean(item.anonymous) || item.actor_name === "Warga (anonim)";
    out.push({
      id: `seq-${item.seq}`,
      seq: item.seq,
      action: item.action,
      label: LABELS[item.action] ?? item.action,
      status: item.status,
      statusLabel: humanStatus(item.status),
      target: item.target && item.target !== "auth" && item.target !== "system" ? item.target : null,
      actorName: isAnon ? "Warga (anonim)" : (item.actor_name ?? "Sistem"),
      anonymous: isAnon,
      createdAt: item.created_at,
    });
  }
  return out;
}

export default function KetuaAudit() {
  const logs = useApi<any>("/admin/audit-logs?limit=200");
  const [q, setQ] = useState("");
  const [chain, setChain] = useState<any>(null);
  const [checking, setChecking] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  async function verify() {
    setChecking(true);
    try {
      setChain(await api("/admin/audit-logs/verify-chain"));
    } finally {
      setChecking(false);
    }
  }

  const fmt = (t: number) =>
    new Date(t).toLocaleString("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });

  const grouped = useMemo(() => groupAuditLogs(logs.data?.logs ?? []), [logs.data]);

  const shown = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) return grouped;
    return grouped.filter((g) => {
      const hay = `${g.label} ${g.statusLabel} ${g.actorName} ${g.target ?? ""}`.toLowerCase();
      return hay.includes(query);
    });
  }, [grouped, q]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-charcoal">Riwayat Aktivitas</h1>
        <p className="mt-0.5 text-xs text-warmgray sm:text-sm">
          Catatan aktivitas pengurus dan warga yang tersimpan otomatis dan tidak dapat diubah
        </p>
      </div>

      {/* Keaslian Riwayat (sederhana & lugas: "Aman" atau "Ada catatan yang berubah") */}
      <Card className="!p-4 sm:!p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            <div className="text-sm font-bold text-charcoal">Keaslian Riwayat</div>
            <p className="mt-0.5 text-xs text-warmgray">
              Periksa apakah seluruh catatan riwayat masih utuh dan belum pernah diubah.
            </p>
          </div>
          <Button
            variant="outline"
            className="w-full shrink-0 sm:w-auto"
            loading={checking}
            onClick={verify}
          >
            <RefreshCw size={15} /> Cek keaslian riwayat
          </Button>
        </div>

        {chain && (
          <div className="mt-3">
            {chain.status === "CHAIN_OK" && (!chain.cashChain || chain.cashChain.status === "CHAIN_OK") ? (
              <div className="flex items-center gap-3 rounded-xl bg-aman-soft p-3.5 text-aman">
                <ShieldCheck size={20} className="shrink-0" />
                <div>
                  <div className="text-sm font-bold">Aman</div>
                  <div className="text-xs">
                    Semua {chain.total} catatan riwayat{chain.cashChain ? ` dan ${chain.cashChain.total} catatan buku kas` : ""} utuh dan belum pernah diubah.
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3 rounded-xl bg-bahaya-soft p-3.5 text-bahaya">
                <ShieldAlert size={20} className="shrink-0" />
                <div>
                  <div className="text-sm font-bold">Ada catatan yang berubah</div>
                  <div className="text-xs">
                    {chain.status !== "CHAIN_OK"
                      ? `Ditemukan perubahan tidak sesuai pada catatan riwayat #${chain.brokenAt}.`
                      : `Ditemukan perubahan tidak sesuai pada catatan buku kas #${chain.cashChain?.brokenAt}.`}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Daftar Riwayat Aktivitas */}
      <div className="space-y-3">
        <SectionTitle
          title={`Catatan Aktivitas (${shown.length})`}
          sub="Langkah masuk yang berurutan digabung agar lebih ringkas — detail langkah tetap tersimpan"
        />
        <div className="flex items-center gap-2 rounded-xl border border-hairline bg-white px-3">
          <Search size={16} className="text-warmgray" />
          <TextInput
            aria-label="Cari riwayat aktivitas"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari aktivitas, nama pelaku, status, atau kode..."
            className="!border-0 !px-0 focus:!ring-0"
          />
        </div>

        {logs.loading ? (
          <Spinner />
        ) : logs.error ? (
          <ErrorState message={logs.error} onRetry={logs.refetch} />
        ) : (
          <Card className="!p-0 overflow-hidden">
            <div className="max-h-[38rem] divide-y divide-hairline overflow-y-auto">
              {shown.map((g) => {
                const isOpen = !!expanded[g.id];
                return (
                  <div key={g.id} className="p-3.5 text-sm">
                    <div className="flex items-start gap-3">
                      <span className="num w-10 shrink-0 pt-0.5 text-xs text-warmgray">#{g.seq}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-charcoal">{g.label}</span>
                          <Badge tone={statusTone(g.status)}>{g.statusLabel}</Badge>
                          {g.target && <span className="num text-[11px] text-warmgray">{g.target}</span>}
                        </div>
                        <div className="mt-0.5 text-xs text-charcoal/75">
                          Oleh: <span className="font-medium">{g.actorName}</span>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-warmgray">
                          <span>{fmt(g.createdAt)}</span>
                          {g.details && (
                            <button
                              type="button"
                              onClick={() => setExpanded((prev) => ({ ...prev, [g.id]: !prev[g.id] }))}
                              className="inline-flex items-center gap-1 font-semibold text-emerald hover:underline"
                            >
                              <span>{isOpen ? "Sembunyikan detail" : `Lihat detail (${g.details.length} langkah)`}</span>
                              <ChevronDown size={12} className={cn("transition", isOpen && "rotate-180")} />
                            </button>
                          )}
                        </div>

                        {g.details && isOpen && (
                          <div className="mt-2.5 space-y-1.5 rounded-xl bg-cream/85 p-3 text-xs">
                            {g.details.map((d: any) => (
                              <div key={d.seq} className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="num text-[10px] text-warmgray">#{d.seq}</span>
                                  <span className="font-medium text-charcoal">
                                    {d.action === "LOGIN_OK" ? "Masuk ke sistem" : (LABELS[d.action] ?? d.action)}
                                  </span>
                                  <Badge tone={statusTone(d.status)}>{humanStatus(d.status)}</Badge>
                                </div>
                                <span className="text-[10px] tabular-nums text-warmgray">{fmt(d.created_at)}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
              {shown.length === 0 && (
                <p className="p-6 text-center text-sm text-warmgray">Tidak ada catatan yang cocok.</p>
              )}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
