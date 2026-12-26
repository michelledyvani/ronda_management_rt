import { useEffect, useState } from "react";
import { History, ChevronDown } from "lucide-react";
import { api } from "../api/client";

const LABELS: Record<string, string> = {
  LOGIN_OK: "Masuk ke sistem",
  LOGIN_OTP_OK: "Verifikasi OTP",
  REGISTER: "Pendaftaran akun",
  APPROVE_RESIDENT: "Menyetujui warga",
  REJECT_RESIDENT: "Menolak pendaftaran",
  REVEAL_NIK: "Membuka data NIK/KK",
  CREATE_TOKEN: "Membuat token pendaftaran",
  REVOKE_TOKEN: "Mencabut token",
  UPLOAD_PROOF: "Mengunggah bukti bayar",
  VERIFY_PAYMENT: "Verifikasi pembayaran",
  PUBLISH_DUES: "Menerbitkan iuran",
  CASH_ENTRY: "Mencatat transaksi kas",
  CREATE_REPORT: "Mengirim laporan",
  ASSIGN_REPORT: "Menetapkan PJ laporan",
  CLOSE_REPORT: "Menutup tiket laporan",
  CREATE_ASPIRATION: "Mengirim aspirasi",
  UPDATE_ASPIRATION: "Memperbarui aspirasi",
  REQUEST_LETTER: "Mengajukan surat",
  ISSUE_LETTER: "Menerbitkan surat",
  CREATE_EVENT: "Membuat kegiatan",
  EVENT_START: "Memulai acara",
  EVENT_STOP: "Menyelesaikan acara",
  CHECKIN: "Presensi kegiatan",
  FINALIZE_MINUTES: "Mengesahkan notulen",
  LOCKDOWN: "Mode kunci darurat",
  ACCOUNT_TOGGLE: "Mengubah status kantong kas",
};

function fullTs(ms: number) {
  return new Date(ms).toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

/** Jejak Audit sangat samar: hanya baris kecil, bisa dibuka bila diperlukan. */
export function ActivityStrip({ refreshKey }: { refreshKey?: any }) {
  const [items, setItems] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    api<{ activity: any[] }>("/me/activity?limit=5").then((d) => setItems(d.activity)).catch(() => {});
  }, [refreshKey]);
  if (items.length === 0) return null;
  return (
    <div className="mt-8 border-t border-hairline/60 pt-2">
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-1 text-[10px] text-warmgray/80 hover:text-warmgray">
        <History size={10} /> Jejak audit
        <ChevronDown size={10} className={open ? "rotate-180 transition" : "transition"} />
      </button>
      {open && (
        <ul className="mt-1.5 space-y-1.5">
          {items.map((a, i) => (
            <li key={i} className="flex items-start gap-2 text-[10px] text-warmgray/80">
              <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-warmgray/30" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-charcoal/70">{LABELS[a.action] ?? a.action}{a.target && a.target !== "auth" && a.target !== "system" ? ` · ${a.target}` : ""}</div>
                <div className="tabular-nums">{a.actor_name ? `${a.actor_name} · ` : ""}{fullTs(a.created_at)}</div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
