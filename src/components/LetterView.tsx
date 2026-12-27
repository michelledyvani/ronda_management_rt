import { useEffect, useState } from "react";
import { Printer, ShieldCheck, ShieldAlert, ExternalLink, Paperclip, Clock, Lock } from "lucide-react";
import QRCode from "qrcode";
import { useApi } from "../lib/useApi";
import { api } from "../api/client";
import { Modal, Button, Badge, Spinner } from "./ui";
import { toast } from "../store/toast";

const LETTER_STATUS_LABEL: Record<string, string> = {
  DIAJUKAN: "Diajukan",
  DIPERIKSA: "Diperiksa",
  PERLU_DIPERBAIKI: "Perlu Diperbaiki",
  REVISI: "Perlu Diperbaiki",
  DITOLAK: "Ditolak",
  TERBIT: "Terbit",
  DICABUT: "Dicabut",
};

const LETTER_STATUS_TONE: Record<string, "aman" | "waspada" | "bahaya" | "neutral" | "emerald"> = {
  DIAJUKAN: "waspada",
  DIPERIKSA: "emerald",
  PERLU_DIPERBAIKI: "bahaya",
  REVISI: "bahaya",
  DITOLAK: "bahaya",
  TERBIT: "aman",
  DICABUT: "bahaya",
};

function escapeHtml(s: string) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Pratinjau & cetak/PDF surat resmi RT (nama Ketua RT tanpa gambar tanda tangan, QR verifikasi asli). */
export function LetterView({ letter, onClose }: { letter: any; onClose: () => void }) {
  const { data } = useApi<any>("/public/profile");
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [attBusy, setAttBusy] = useState(false);
  const [attPreview, setAttPreview] = useState<{ name: string; mime: string; data: string } | null>(null);

  const p = data?.profile ?? {
    rt: "14",
    rw: "13",
    kelurahan: "Sidotopo Wetan",
    kecamatan: "Kenjeran",
    kota: "Surabaya",
    ketua_name: "Ketua RT",
  };
  const issued = letter.status === "TERBIT";
  const revoked = letter.status === "DICABUT";
  const ketuaName = letter.issued_by_name || p.ketua_name || "Ketua RT";
  const verifyUrl = letter.qr_hash ? `${window.location.origin}/verifikasi-surat/${letter.qr_hash}` : "";

  useEffect(() => {
    let active = true;
    if (verifyUrl) {
      QRCode.toDataURL(verifyUrl, { width: 180, margin: 1, errorCorrectionLevel: "M" })
        .then((url) => { if (active) setQrDataUrl(url); })
        .catch(() => {});
    } else {
      setQrDataUrl("");
    }
    return () => { active = false; };
  }, [verifyUrl]);

  async function openAttachment() {
    if (!letter.id) return;
    setAttBusy(true);
    try {
      const res = await api<{ name: string; mime: string; data: string }>(`/services/letters/${letter.id}/attachment`);
      setAttPreview(res);
    } catch (e: any) {
      toast.error(e.message ?? "Gagal memuat lampiran");
    } finally {
      setAttBusy(false);
    }
  }

  const issuedDateStr = letter.issued_at
    ? new Date(letter.issued_at).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })
    : "____________";

  const letterHtml = () => `<!DOCTYPE html>
    <html lang="id"><head><meta charset="utf-8"><title>${escapeHtml(letter.number ?? letter.type)}</title>
    <style>
      body{font-family:'Times New Roman',serif;color:#1c211e;max-width:720px;margin:32px auto;padding:0 32px;line-height:1.6}
      .kop{text-align:center;border-bottom:3px double #175b49;padding-bottom:10px;margin-bottom:6px}
      .kop h1{margin:0;font-size:19px;letter-spacing:0.8px}.kop p{margin:2px 0;font-size:13px}
      h2{text-align:center;text-decoration:underline;font-size:16px;margin:22px 0 2px}
      .no{text-align:center;font-size:13px;margin-bottom:22px}
      table{font-size:14px;width:100%;border-collapse:collapse}td{padding:3px 8px 3px 0;vertical-align:top}
      .footer{margin-top:40px;display:flex;justify-content:space-between;align-items:flex-end;gap:24px}
      .qrbox{display:flex;align-items:center;gap:10px;max-width:340px;font-size:11px;color:#444}
      .qrbox img{width:96px;height:96px;border:1px solid #d4d4d4;padding:3px;background:#fff}
      .ttd{text-align:center;min-width:210px}
      .ttd-space{height:68px}
      @media print{body{margin:16px auto}}
    </style></head><body>
    <div class="kop">
      <h1>RUKUN TETANGGA ${escapeHtml(p.rt)} / RUKUN WARGA ${escapeHtml(p.rw)}</h1>
      <p>Kelurahan ${escapeHtml(p.kelurahan)} · Kecamatan ${escapeHtml(p.kecamatan)} · Kota ${escapeHtml(p.kota)}</p>
    </div>
    <h2>${escapeHtml(String(letter.type ?? "").toUpperCase())}</h2>
    <div class="no">Nomor: ${escapeHtml(letter.number ?? "(menunggu penerbitan)")}</div>
    <p>Yang bertanda tangan di bawah ini, Ketua RT ${escapeHtml(p.rt)} RW ${escapeHtml(p.rw)} Kelurahan ${escapeHtml(p.kelurahan)}, menerangkan bahwa:</p>
    <table>
      <tr><td style="width:140px">Nama</td><td>: <b>${escapeHtml(letter.applicant_name)}</b></td></tr>
      ${letter.applicant_address ? `<tr><td>Alamat</td><td>: ${escapeHtml(letter.applicant_address)}</td></tr>` : ""}
      <tr><td>Keperluan</td><td>: ${escapeHtml(letter.purpose ?? "-")}</td></tr>
      ${letter.needed_date ? `<tr><td>Tgl. Dibutuhkan</td><td>: ${escapeHtml(letter.needed_date)}</td></tr>` : ""}
    </table>
    <p style="margin-top:14px">Yang bersangkutan adalah benar warga yang tercatat pada administrasi lingkungan RT ${escapeHtml(p.rt)} RW ${escapeHtml(p.rw)} Kelurahan ${escapeHtml(p.kelurahan)}.</p>
    <p>Demikian surat ini dibuat dengan sebenarnya agar dapat dipergunakan sebagaimana mestinya.</p>
    <div class="footer">
      <div class="qrbox">
        ${qrDataUrl ? `<img src="${qrDataUrl}" alt="QR Verifikasi Surat" />` : ""}
        <div>
          <b>Verifikasi Keaslian</b><br/>
          Pindai QR untuk cek status resmi surat (nomor, jenis, tanggal, nama tersamar & status Sah/Dicabut).<br/>
          <span style="font-size:10px;word-break:break-all">${escapeHtml(verifyUrl)}</span>
        </div>
      </div>
      <div class="ttd">
        <div>${escapeHtml(p.kota)}, ${escapeHtml(issuedDateStr)}</div>
        <div>Ketua RT ${escapeHtml(p.rt)} / RW ${escapeHtml(p.rw)}</div>
        <div class="ttd-space"></div>
        <div><b><u>${escapeHtml(ketuaName)}</u></b></div>
      </div>
    </div>
    </body></html>`;

  function doPrint() {
    const w = window.open("", "_blank", "width=820,height=920");
    if (!w) {
      toast.error("Pop-up diblokir peramban. Izinkan pop-up untuk mencetak atau simpan PDF.");
      return;
    }
    w.document.write(letterHtml());
    w.document.close();
    setTimeout(() => w.print(), 350);
  }

  return (
    <Modal open onClose={onClose} title={letter.type} wide>
      {!data ? (
        <Spinner />
      ) : (
        <div className="space-y-4">
          {/* Ringkasan status & target lama proses */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-cream px-3.5 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={LETTER_STATUS_TONE[letter.status] ?? "neutral"}>
                {LETTER_STATUS_LABEL[letter.status] ?? letter.status}
              </Badge>
              {issued && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-warmgray">
                  <Lock size={12} /> Terkunci
                </span>
              )}
            </div>
            {typeof letter.working_days === "number" && (
              <span className={`inline-flex items-center gap-1 font-medium ${letter.within_target ? "text-aman" : "text-bahaya"}`}>
                <Clock size={12} />
                Lama proses: {letter.working_days} hari kerja (target maks. {letter.target_working_days ?? 3} hari kerja)
              </span>
            )}
          </div>

          {revoked && (
            <div className="flex items-start gap-2 rounded-xl border border-terracotta/40 bg-bahaya-soft p-3 text-xs text-bahaya">
              <ShieldAlert size={16} className="mt-0.5 shrink-0" />
              <div>
                <div className="font-semibold">Surat ini telah dicabut dan tidak berlaku lagi.</div>
                {letter.revoked_reason && <div className="mt-0.5">Alasan: {letter.revoked_reason}</div>}
              </div>
            </div>
          )}

          {(letter.status === "PERLU_DIPERBAIKI" || letter.status === "REVISI" || letter.status === "DITOLAK") && letter.status_reason && (
            <div className="rounded-xl border border-terracotta/40 bg-bahaya-soft p-3 text-xs text-bahaya">
              <b>{letter.status === "DITOLAK" ? "Alasan penolakan:" : "Catatan perbaikan:"}</b> {letter.status_reason}
            </div>
          )}

          {/* Pratinjau lembar surat */}
          <div className="rounded-xl border border-hairline bg-white p-4 text-sm sm:p-5">
            <div className="border-b-2 border-double border-emerald pb-2 text-center">
              <div className="font-bold text-charcoal">RUKUN TETANGGA {p.rt} / RUKUN WARGA {p.rw}</div>
              <div className="text-xs text-warmgray">Kel. {p.kelurahan} · Kec. {p.kecamatan} · {p.kota}</div>
            </div>
            <div className="mt-4 text-center font-semibold uppercase text-charcoal underline">{letter.type}</div>
            <div className="num mb-4 text-center text-xs text-warmgray">
              Nomor: {letter.number ?? "(menunggu penerbitan)"}
            </div>

            <dl className="space-y-1.5 text-xs sm:text-sm">
              <div className="grid grid-cols-[108px_1fr] gap-2">
                <dt className="text-warmgray">Nama</dt>
                <dd className="font-semibold text-charcoal">: {letter.applicant_name}</dd>
              </div>
              {letter.applicant_address && (
                <div className="grid grid-cols-[108px_1fr] gap-2">
                  <dt className="text-warmgray">Alamat</dt>
                  <dd className="text-charcoal">: {letter.applicant_address}</dd>
                </div>
              )}
              <div className="grid grid-cols-[108px_1fr] gap-2">
                <dt className="text-warmgray">Keperluan</dt>
                <dd className="text-charcoal">: {letter.purpose || "-"}</dd>
              </div>
              {letter.needed_date && (
                <div className="grid grid-cols-[108px_1fr] gap-2">
                  <dt className="text-warmgray">Dibutuhkan</dt>
                  <dd className="text-charcoal">: {letter.needed_date}</dd>
                </div>
              )}
              {letter.notes && (
                <div className="grid grid-cols-[108px_1fr] gap-2">
                  <dt className="text-warmgray">Catatan</dt>
                  <dd className="text-charcoal">: {letter.notes}</dd>
                </div>
              )}
            </dl>

            {/* Footer surat: QR asli + blok nama Ketua RT (tanpa gambar tanda tangan) */}
            <div className="mt-6 flex flex-col justify-between gap-4 border-t border-hairline pt-4 sm:flex-row sm:items-end">
              {letter.qr_hash && qrDataUrl ? (
                <div className="flex items-center gap-3">
                  <img
                    src={qrDataUrl}
                    alt="QR Verifikasi Surat"
                    className="h-24 w-24 shrink-0 rounded-lg border border-hairline bg-white p-1"
                  />
                  <div className="min-w-0 text-[11px] text-warmgray">
                    <div className="font-semibold text-charcoal">QR Verifikasi Resmi</div>
                    <p className="mt-0.5 leading-snug">Pindai untuk cek keaslian dokumen (tanpa NIK & alamat).</p>
                    <a
                      href={verifyUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-flex items-center gap-1 font-semibold text-emerald hover:underline"
                    >
                      Buka Halaman Verifikasi <ExternalLink size={11} />
                    </a>
                  </div>
                </div>
              ) : (
                <div className="text-xs text-warmgray">QR verifikasi muncul otomatis setelah surat terbit.</div>
              )}

              <div className="text-left text-xs sm:text-right">
                <div className="text-warmgray">{p.kota}, {issuedDateStr}</div>
                <div className="text-warmgray">Ketua RT {p.rt} / RW {p.rw}</div>
                <div className="mt-8 font-bold text-charcoal underline">{ketuaName}</div>
              </div>
            </div>
          </div>

          {/* Lampiran privat (jika ada) */}
          {letter.has_attachment && (
            <div className="rounded-xl border border-hairline bg-cream/60 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-charcoal">
                  <Paperclip size={14} className="text-emerald" />
                  <span className="font-medium">Lampiran Privat: {letter.attachment_name || "berkas"}</span>
                </div>
                <Button variant="outline" className="!px-3 !py-1.5 !text-xs" loading={attBusy} onClick={openAttachment}>
                  {attPreview ? "Muat Ulang" : "Buka Lampiran"}
                </Button>
              </div>
              {attPreview && (
                <div className="mt-3">
                  {attPreview.mime.startsWith("image/") ? (
                    <img src={attPreview.data} alt={attPreview.name} className="max-h-60 rounded-lg border border-hairline object-contain" />
                  ) : (
                    <a
                      href={attPreview.data}
                      download={attPreview.name}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Unduh {attPreview.name}
                    </a>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Riwayat alur surat */}
          {Array.isArray(letter.logs) && letter.logs.length > 0 && (
            <div className="rounded-xl border border-hairline p-3.5">
              <div className="mb-2 text-xs font-semibold text-charcoal">Riwayat Status Pengajuan</div>
              <div className="space-y-2.5 border-l-2 border-emerald-soft pl-3.5">
                {letter.logs.map((lg: any, idx: number) => (
                  <div key={lg.id ?? idx} className="relative text-xs">
                    <span className="absolute -left-[20px] top-1 h-2.5 w-2.5 rounded-full bg-emerald ring-4 ring-emerald-soft" />
                    <div className="font-semibold text-charcoal">{LETTER_STATUS_LABEL[lg.status] ?? lg.status}</div>
                    {lg.note && <div className="text-warmgray">{lg.note}</div>}
                    <div className="text-[11px] text-warmgray">
                      {lg.actor_name ? `${lg.actor_name} · ` : ""}
                      {new Date(lg.created_at).toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Aksi cetak / unduh PDF */}
          {issued ? (
            <Button className="w-full" onClick={doPrint}>
              <Printer size={16} /> Cetak / Simpan sebagai PDF
            </Button>
          ) : !revoked ? (
            <div className="flex items-center gap-2 rounded-xl bg-waspada-soft p-3 text-xs text-waspada">
              <ShieldCheck size={15} className="shrink-0" />
              Surat belum diterbitkan. Nomor resmi, QR verifikasi, dan tombol unduh PDF aktif setelah disetujui Ketua RT.
            </div>
          ) : null}
        </div>
      )}
    </Modal>
  );
}
