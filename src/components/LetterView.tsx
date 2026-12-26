import { Printer, ShieldCheck } from "lucide-react";
import { useApi, fmtDate } from "../lib/useApi";
import { Modal, Button, Badge, Spinner } from "./ui";

const TYPE_BODY: Record<string, (n: string) => string> = {
  default: (n) => `adalah benar warga yang berdomisili di lingkungan RT 14 RW 13 dan tercatat dalam administrasi kependudukan setempat.`,
};

/** Pratinjau & cetak surat resmi RT (dengan kop, nomor, dan QR verifikasi). */
export function LetterView({ letter, onClose }: { letter: any; onClose: () => void }) {
  const { data } = useApi<any>("/public/profile");
  const p = data?.profile ?? { rt: "14", rw: "13", kelurahan: "Sidotopo Wetan", kecamatan: "Kenjeran", kota: "Surabaya" };
  const issued = letter.status === "TERBIT";

  const letterHtml = () => `
    <html><head><meta charset="utf-8"><title>${letter.number ?? letter.type}</title>
    <style>
      body{font-family:'Times New Roman',serif;color:#1c211e;max-width:720px;margin:40px auto;padding:0 32px;line-height:1.6}
      .kop{text-align:center;border-bottom:3px double #175b49;padding-bottom:10px;margin-bottom:6px}
      .kop h1{margin:0;font-size:20px;letter-spacing:1px}.kop p{margin:2px 0;font-size:13px}
      h2{text-align:center;text-decoration:underline;font-size:16px;margin:24px 0 2px}
      .no{text-align:center;font-size:13px;margin-bottom:24px}
      table{font-size:14px}td{padding:2px 8px 2px 0;vertical-align:top}
      .ttd{margin-top:48px;display:flex;justify-content:flex-end;text-align:center}
      .qr{margin-top:40px;font-size:11px;color:#5d6560;border-top:1px solid #ccc;padding-top:8px}
    </style></head><body>
    <div class="kop">
      <h1>RUKUN TETANGGA 14 / RUKUN WARGA 13</h1>
      <p>Kelurahan ${p.kelurahan} · Kecamatan ${p.kecamatan} · Kota ${p.kota}</p>
    </div>
    <h2>${letter.type.toUpperCase()}</h2>
    <div class="no">Nomor: ${letter.number ?? "(menunggu penerbitan)"}</div>
    <p>Yang bertanda tangan di bawah ini, Ketua RT 14 RW 13 Kelurahan ${p.kelurahan}, dengan ini menerangkan bahwa:</p>
    <table>
      <tr><td>Nama</td><td>: ${letter.applicant_name}</td></tr>
      <tr><td>Keperluan</td><td>: ${letter.purpose ?? "-"}</td></tr>
    </table>
    <p style="margin-top:12px">Orang tersebut ${TYPE_BODY.default("")}</p>
    <p>Demikian surat keterangan ini dibuat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya.</p>
    <div class="ttd"><div>Surabaya, ${letter.issued_at ? new Date(letter.issued_at).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }) : "____________"}<br/><br/><br/><br/><b>Ketua RT 14 / RW 13</b></div></div>
    <div class="qr">Dokumen ini sah dengan kode verifikasi QR: <b>${letter.qr_hash ?? "-"}</b>. Pindai/verifikasi melalui portal RONDA untuk memastikan keasliannya.</div>
    </body></html>`;

  function doPrint() {
    const w = window.open("", "_blank", "width=800,height=900");
    if (!w) { return; }
    w.document.write(letterHtml());
    w.document.close();
    setTimeout(() => w.print(), 300);
  }

  return (
    <Modal open onClose={onClose} title={letter.type} wide>
      {!data ? <Spinner /> : (
        <div className="space-y-4">
          <div className="rounded-xl border border-hairline bg-white p-5 text-sm">
            <div className="border-b-2 border-double border-emerald pb-2 text-center">
              <div className="font-bold text-charcoal">RUKUN TETANGGA 14 / RUKUN WARGA 13</div>
              <div className="text-xs text-warmgray">Kel. {p.kelurahan} · Kec. {p.kecamatan} · {p.kota}</div>
            </div>
            <div className="mt-4 text-center font-semibold uppercase text-charcoal underline">{letter.type}</div>
            <div className="num mb-3 text-center text-xs text-warmgray">Nomor: {letter.number ?? "(menunggu penerbitan)"}</div>
            <p className="text-warmgray">Menerangkan bahwa <b className="text-charcoal">{letter.applicant_name}</b> adalah warga RT 14 RW 13 untuk keperluan: {letter.purpose}.</p>
            <div className="mt-6 flex items-center justify-between">
              <Badge tone={issued ? "aman" : "waspada"}>{letter.status}</Badge>
              {letter.qr_hash && <span className="num text-[10px] text-warmgray">QR: {letter.qr_hash.slice(0, 16)}…</span>}
            </div>
          </div>
          {issued ? (
            <Button className="w-full" onClick={doPrint}><Printer size={16} /> Cetak / Simpan sebagai PDF</Button>
          ) : (
            <div className="flex items-center gap-2 rounded-xl bg-waspada-soft p-3 text-xs text-waspada"><ShieldCheck size={15} /> Surat belum diterbitkan. Nomor & tanda tangan muncul setelah di-ACC pengurus.</div>
          )}
        </div>
      )}
    </Modal>
  );
}
