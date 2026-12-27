import { useEffect, useState } from "react";
import { History, ChevronDown } from "lucide-react";
import { api } from "../api/client";

const LABELS: Record<string, string> = {
  LOGIN_OK: "Masuk ke sistem",
  LOGIN_OTP_OK: "Verifikasi OTP",
  REGISTER: "Pendaftaran akun",
  REGISTER_INVITE: "Mendaftar dengan kode undangan",
  REGISTER_OTP_OK: "Verifikasi OTP pendaftaran",
  PASSWORD_RESET: "Mengatur ulang kata sandi",
  PASSWORD_RESET_REQ: "Meminta reset kata sandi",
  PASSWORD_CHANGE_OTP: "Meminta OTP ubah kata sandi",
  PASSWORD_CHANGED: "Mengubah kata sandi dengan OTP",
  SESSION_REVOKE: "Memutus sesi perangkat",
  PHONE_CHANGE_REQUEST: "Mengajukan ganti nomor HP",
  APPROVE_PHONE_CHANGE: "Menyetujui ganti nomor HP",
  REJECT_PHONE_CHANGE: "Menolak ganti nomor HP",
  APPROVE_RESIDENT: "Menyetujui pendaftaran warga",
  REJECT_RESIDENT: "Menolak pendaftaran warga",
  SET_RESIDENT_STATUS: "Mengubah status akun warga",
  REVEAL_NIK: "Membuka data NIK/KK",
  REVEAL_NIK_FAIL: "Gagal verifikasi buka NIK/KK",
  PIN_FAIL: "Gagal verifikasi PIN pengurus",
  CREATE_TOKEN: "Membuat kode undangan",
  REVOKE_TOKEN: "Mencabut kode undangan",
  UPLOAD_PROOF: "Mengunggah bukti bayar",
  VERIFY_PAYMENT: "Menyetujui bukti bayar",
  VERIFY_PAYMENT_BATCH: "Menyetujui bukti bayar sekaligus",
  PUBLISH_DUES: "Menerbitkan program iuran",
  CASH_ENTRY: "Mencatat transaksi kas",
  CREATE_ACCOUNT: "Membuat kantong kas baru",
  ACCOUNT_TOGGLE: "Mengubah status kantong kas",
  CREATE_REPORT: "Mengirim laporan",
  READ_REPORT: "Ketua RT membaca laporan",
  ASSIGN_REPORT: "Menetapkan PJ & estimasi laporan",
  REPORT_PROGRESS: "Memperbarui progres laporan",
  CLOSE_REPORT: "Menyelesaikan tiket laporan",
  CREATE_ASPIRATION: "Mengirim aspirasi",
  SUPPORT_ASPIRATION: "Menyetujui aspirasi warga",
  UPDATE_ASPIRATION: "Memperbarui status aspirasi",
  ASPIRATION_TO_AGENDA: "Mengangkat aspirasi ke agenda rapat",
  REQUEST_LETTER: "Mengajukan surat",
  RESUBMIT_LETTER: "Mengirim ulang perbaikan surat",
  REVIEW_LETTER: "Memeriksa berkas surat",
  LETTER_REVISI: "Meminta perbaikan surat",
  REJECT_LETTER: "Menolak pengajuan surat",
  ISSUE_LETTER: "Menerbitkan surat resmi",
  REVOKE_LETTER: "Mencabut surat terbit",
  CREATE_EVENT: "Membuat kegiatan",
  EVENT_START: "Memulai acara & QR",
  EVENT_STOP: "Menyelesaikan acara",
  RSVP_EVENT: "Konfirmasi kehadiran kegiatan",
  CHECKIN: "Presensi kegiatan",
  FINALIZE_MINUTES: "Mengesahkan notulen/evaluasi",
  ADD_GALLERY: "Menambah dokumentasi kegiatan",
  ANNOUNCE: "Menerbitkan pengumuman RT",
  READ_ANNOUNCEMENT: "Membaca pengumuman RT",
  LOCKDOWN: "Mode kunci darurat",
  LOGOUT: "Keluar dari sistem",
  DB_BACKUP: "Mengunduh cadangan data",
  UPDATE_RT_SETTINGS: "Mengubah pengaturan RT",
  ERASE_RESIDENT_DATA: "Menghapus data pribadi warga pindah",
};

function fullTs(ms: number) {
  return new Date(ms).toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

const SCOPE_EMPTY_LABEL: Record<string, string> = {
  kas: "kas & iuran",
  iuran_verif: "verifikasi bukti bayar",
  iuran_status: "status bayar warga",
  iuran_program: "program iuran & kas",
  laporan: "aduan warga",
  aspirasi: "aspirasi warga",
  surat: "pengajuan surat",
  kegiatan: "kegiatan & rapat",
  pengumuman: "pengumuman RT",
  profil: "akun & sesi",
  warga: "verifikasi & data warga",
};

/** Jejak Audit sangat samar: hanya baris kecil, bisa dibuka bila diperlukan. */
export function ActivityStrip({
  refreshKey,
  scope,
  target,
  title = "Jejak audit",
  limit = 8,
  defaultOpen = false,
  compact = false,
}: {
  refreshKey?: any;
  scope?: "kas" | "iuran_verif" | "iuran_status" | "iuran_program" | "laporan" | "aspirasi" | "surat" | "kegiatan" | "pengumuman" | "profil" | "warga";
  target?: string;
  title?: string;
  limit?: number;
  defaultOpen?: boolean;
  compact?: boolean;
}) {
  const [items, setItems] = useState<any[]>([]);
  const [open, setOpen] = useState(defaultOpen);
  useEffect(() => {
    const params = new URLSearchParams({ limit: String(limit) });
    if (scope) params.set("scope", scope);
    if (target) params.set("target", target);
    api<{ activity: any[] }>(`/me/activity?${params.toString()}`).then((d) => setItems(d.activity)).catch(() => {});
  }, [refreshKey, scope, target, limit]);
  if (items.length === 0 && !scope) return null;
  return (
    <div className={compact ? "border-t border-hairline/70 pt-3" : "mt-8 border-t border-hairline/60 pt-2"}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={compact
          ? "flex items-center gap-1.5 text-xs font-medium text-warmgray hover:text-charcoal"
          : "flex items-center gap-1 text-[10px] text-warmgray/80 hover:text-warmgray"}
      >
        <History size={compact ? 12 : 10} /> {title} ({items.length})
        <ChevronDown size={compact ? 12 : 10} className={open ? "rotate-180 transition" : "transition"} />
      </button>
      {open && (
        items.length === 0 ? (
          <p className="mt-1.5 text-[11px] text-warmgray/75">Belum ada aktivitas {scope ? SCOPE_EMPTY_LABEL[scope] : ""} yang tercatat.</p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {items.map((a, i) => (
              <li key={i} className="flex items-start gap-2 text-[11px] text-warmgray/85">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald/40" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-charcoal/80">{LABELS[a.action] ?? a.action}{a.target && a.target !== "auth" && a.target !== "system" ? ` · ${a.target}` : ""}</div>
                  <div className="text-[10px] tabular-nums text-warmgray">{a.actor_name ? `${a.actor_name} · ` : ""}{fullTs(a.created_at)}</div>
                </div>
              </li>
            ))}
          </ul>
        )
      )}
    </div>
  );
}
