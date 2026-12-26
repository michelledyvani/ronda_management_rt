import { useState } from "react";
import { FileText, Search, Lock, Download } from "lucide-react";
import { useApi, fmtDate } from "../../lib/useApi";
import { Card, SectionTitle, Spinner, Badge, TextInput, Button } from "../../components/ui";
import { toast } from "../../store/toast";

export default function WargaNotulen() {
  const [q, setQ] = useState("");
  const { data, loading } = useApi<any>(`/events/minutes/archive?q=${encodeURIComponent(q)}`, [q]);
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-charcoal">Arsip Notulen Rapat</h1>
      <Card>
        <div className="flex items-center gap-2 rounded-xl border border-hairline px-3">
          <Search size={16} className="text-warmgray" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari kata kunci notulen..." className="w-full py-2.5 text-sm outline-none" />
        </div>
      </Card>
      {loading ? <Spinner /> : (
        <div className="space-y-3">
          {data.minutes.length === 0 && <Card><p className="text-center text-sm text-warmgray">Tidak ada notulen cocok.</p></Card>}
          {data.minutes.map((m: any) => (
            <Card key={m.id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <FileText size={16} className="text-emerald" />
                    <h3 className="font-semibold text-charcoal">{m.title}</h3>
                    <Badge tone="aman"><Lock size={10} className="mr-1 inline" /> Final</Badge>
                  </div>
                  <p className="mt-1 text-sm text-warmgray">{m.summary}</p>
                  <p className="mt-1 text-xs text-warmgray">{fmtDate(m.finalized_at)} · checksum {m.checksum?.slice(0, 12)}...</p>
                </div>
                <Button variant="outline" onClick={() => toast.info("Unduh PDF resmi bertanda tangan digital (demo).")}><Download size={14} /> PDF</Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
