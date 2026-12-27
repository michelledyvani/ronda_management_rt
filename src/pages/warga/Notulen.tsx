import { useState } from "react";
import { FileText, Search, Lock, Download } from "lucide-react";
import { useApi, fmtDate } from "../../lib/useApi";
import { Card, Spinner, ErrorState, Badge, Button } from "../../components/ui";
import { toast } from "../../store/toast";

export default function WargaNotulen() {
  const [q, setQ] = useState("");
  const { data, loading, error, refetch } = useApi<any>(`/events/minutes/archive?q=${encodeURIComponent(q)}`, [q]);
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-charcoal">Arsip Notulen Rapat</h1>
      <Card>
        <div className="flex items-center gap-2 rounded-xl border border-hairline px-3">
          <Search size={16} className="text-warmgray" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari kata kunci notulen..." className="w-full py-2.5 text-sm outline-none" />
        </div>
      </Card>
      {loading ? <Spinner /> : error ? <ErrorState message={error} onRetry={refetch} /> : (
        <div className="space-y-3">
          {(data?.minutes?.length ?? 0) === 0 && <Card><p className="text-center text-sm text-warmgray">Tidak ada notulen yang cocok.</p></Card>}
          {(data?.minutes ?? []).map((m: any) => (
            <Card key={m.id}>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <FileText size={16} className="shrink-0 text-emerald" />
                    <h3 className="font-semibold text-charcoal">{m.title}</h3>
                    <Badge tone="aman"><Lock size={10} className="mr-1 inline" /> Final</Badge>
                  </div>
                  <p className="mt-1 text-sm text-warmgray">{m.summary}</p>
                  <p className="mt-1 text-xs text-warmgray">Disahkan {fmtDate(m.finalized_at)} · Kode verifikasi {m.checksum?.slice(0, 12)}…</p>
                </div>
                <Button variant="outline" className="w-full shrink-0 sm:w-auto" onClick={() => { window.print(); toast.info("Gunakan opsi Simpan sebagai PDF pada dialog cetak."); }}>
                  <Download size={14} /> Cetak / PDF
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
