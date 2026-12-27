import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ShieldCheck, ShieldX, FileWarning, ArrowLeft, Lock } from "lucide-react";
import { Card, Badge, Spinner, Button } from "../components/ui";

interface VerifyResult {
  found: boolean;
  valid: boolean;
  status: "VALID" | "DICABUT" | "TIDAK_DITEMUKAN";
  number?: string;
  type?: string;
  issued_at?: number;
  revoked_at?: number | null;
  revoked_reason?: string | null;
  applicant_masked?: string;
  issuer?: string;
}

export default function VerifyLetter() {
  const { token } = useParams<{ token: string }>();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<VerifyResult | null>(null);

  useEffect(() => {
    let active = true;
    if (!token) {
      setLoading(false);
      return;
    }
    fetch(`/api/public/letters/verify/${encodeURIComponent(token)}`)
      .then(async (res) => {
        const json = await res.json().catch(() => ({ found: false, valid: false, status: "TIDAK_DITEMUKAN" }));
        if (active) setData(json);
      })
      .catch(() => {
        if (active) setData({ found: false, valid: false, status: "TIDAK_DITEMUKAN" });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [token]);

  return (
    <div className="min-h-screen bg-cream px-4 py-10">
      <div className="mx-auto max-w-lg space-y-5">
        <div className="text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-soft px-3 py-1 text-xs font-semibold text-emerald">
            <Lock size={13} /> Verifikasi Keaslian Dokumen RT
          </div>
          <h1 className="mt-2 text-2xl font-bold text-charcoal">Cek Keabsahan Surat Resmi</h1>
        </div>

        {loading ? (
          <Card><Spinner label="Memeriksa dokumen..." /></Card>
        ) : !data || !data.found ? (
          <Card className="text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-bahaya-soft text-bahaya">
              <FileWarning size={28} />
            </div>
            <h2 className="mt-3 text-lg font-bold text-charcoal">Dokumen Tidak Ditemukan</h2>
            <p className="mt-1 text-sm text-warmgray">
              Kode verifikasi tidak terdaftar atau surat belum diterbitkan secara resmi.
            </p>
          </Card>
        ) : (
          <Card className="space-y-4">
            <div className="flex items-center justify-between gap-3 border-b border-hairline pb-3">
              <div className="flex items-center gap-2.5">
                {data.valid ? (
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-aman-soft text-aman">
                    <ShieldCheck size={22} />
                  </span>
                ) : (
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-bahaya-soft text-bahaya">
                    <ShieldX size={22} />
                  </span>
                )}
                <div>
                  <div className="text-xs text-warmgray">Status Dokumen</div>
                  <div className="font-bold text-charcoal">
                    {data.valid ? "Surat Resmi & Sah" : "Surat Telah Dicabut"}
                  </div>
                </div>
              </div>
              <Badge tone={data.valid ? "aman" : "bahaya"}>
                {data.valid ? "Sah" : "Dicabut"}
              </Badge>
            </div>

            <dl className="space-y-2.5 text-sm">
              <div className="flex flex-col justify-between gap-0.5 sm:flex-row">
                <dt className="text-warmgray">Nomor Surat</dt>
                <dd className="num font-semibold text-charcoal">{data.number}</dd>
              </div>
              <div className="flex flex-col justify-between gap-0.5 sm:flex-row">
                <dt className="text-warmgray">Jenis Surat</dt>
                <dd className="font-semibold text-charcoal">{data.type}</dd>
              </div>
              <div className="flex flex-col justify-between gap-0.5 sm:flex-row">
                <dt className="text-warmgray">Tanggal Terbit</dt>
                <dd className="font-medium text-charcoal">
                  {data.issued_at
                    ? new Date(data.issued_at).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })
                    : "-"}
                </dd>
              </div>
              <div className="flex flex-col justify-between gap-0.5 sm:flex-row">
                <dt className="text-warmgray">Nama Pemohon (Tersamar)</dt>
                <dd className="font-semibold text-charcoal">{data.applicant_masked}</dd>
              </div>
              <div className="flex flex-col justify-between gap-0.5 sm:flex-row">
                <dt className="text-warmgray">Diterbitkan Oleh</dt>
                <dd className="font-medium text-charcoal">{data.issuer}</dd>
              </div>
              {!data.valid && data.revoked_at && (
                <div className="rounded-xl bg-bahaya-soft p-3 text-xs text-bahaya">
                  <div className="font-semibold">
                    Dicabut pada {new Date(data.revoked_at).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}
                  </div>
                  {data.revoked_reason && <div className="mt-0.5">Alasan: {data.revoked_reason}</div>}
                </div>
              )}
            </dl>

            <div className="rounded-xl bg-cream p-3 text-xs text-warmgray">
              Demi perlindungan data pribadi, NIK dan alamat pemohon tidak ditampilkan pada halaman verifikasi publik.
            </div>
          </Card>
        )}

        <div className="text-center">
          <Link to="/">
            <Button variant="outline"><ArrowLeft size={15} /> Kembali ke Beranda Portal</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
