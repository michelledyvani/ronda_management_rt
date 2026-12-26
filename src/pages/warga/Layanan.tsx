import { useState } from "react";
import { MessageSquareWarning, Lightbulb, Mail, Search, ThumbsUp, ChevronRight, QrCode } from "lucide-react";
import { useApi, fmtDate } from "../../lib/useApi";
import { api } from "../../api/client";
import { Card, SectionTitle, Spinner, Badge, Button, Field, TextInput, TextArea, Select, Stepper, Modal, cn } from "../../components/ui";
import { toast } from "../../store/toast";
import { ActivityStrip } from "../../components/ActivityStrip";
import { LetterView } from "../../components/LetterView";
import { PhotoInput } from "../../components/PhotoInput";
import { useDraft } from "../../lib/useDraft";
import { DraftRestore, DraftSaved } from "../../components/DraftBar";

const TABS = [
  { k: "laporan", label: "Keluhan/Laporan", icon: <MessageSquareWarning size={16} /> },
  { k: "aspirasi", label: "Aspirasi", icon: <Lightbulb size={16} /> },
  { k: "surat", label: "Surat", icon: <Mail size={16} /> },
  { k: "lacak", label: "Lacak Tiket", icon: <Search size={16} /> },
] as const;

export default function WargaLayanan() {
  const [tab, setTab] = useState<(typeof TABS)[number]["k"]>("laporan");
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-charcoal">Layanan Warga</h1>
      <div className="flex flex-wrap gap-1 rounded-xl bg-white p-1">
        {TABS.map((t) => (
          <button key={t.k} onClick={() => setTab(t.k)} className={cn("flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold sm:text-sm", tab === t.k ? "bg-emerald text-white shadow-sm" : "text-warmgray")}>
            {t.icon}<span className="hidden sm:inline">{t.label}</span>
          </button>
        ))}
      </div>
      {tab === "laporan" && <LaporanForm />}
      {tab === "aspirasi" && <Aspirasi />}
      {tab === "surat" && <Surat />}
      {tab === "lacak" && <Lacak />}
      <ActivityStrip refreshKey={tab} />
    </div>
  );
}

function LaporanForm() {
  const [step, setStep] = useState(0);
  const [f, setF] = useState<any>({ kind: "KELUHAN", category: "Jalan/Infrastruktur", urgency: "SEDANG", title: "", chronology: "", location: "", incident_at: "", wa: "", photo: "", anonymous: false });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const set = (k: string, v: any) => setF((p: any) => ({ ...p, [k]: v }));
  const draft = useDraft("laporan", f, setF, (v) => !v.title && !v.chronology && !v.location);
  const [tried, setTried] = useState(false);
  const errs = {
    title: f.title.trim().length < 5 ? "Judul minimal 5 karakter." : "",
    chronology: f.chronology.trim().length < 10 ? "Uraian kronologi minimal 10 karakter." : "",
    location: f.location.trim().length < 3 ? "Titik lokasi wajib diisi." : "",
    wa: f.wa && !/^0\d{8,14}$/.test(f.wa.replace(/[\s-]/g, "")) ? "Nomor WA tidak valid (mulai 0, 9–15 digit)." : "",
  };
  const hasErr = !!(errs.title || errs.chronology || errs.location || errs.wa);
  function toPreview() { setTried(true); if (!hasErr) setStep(2); }

  async function submit() {
    setBusy(true);
    try {
      const r = await api<any>("/services/reports", { method: "POST", body: f });
      draft.clear();
      setDone(r.ticket_code);
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }

  if (done) return (
    <Card className="text-center">
      <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-aman-soft text-aman"><MessageSquareWarning size={26} /></div>
      <h3 className="font-bold text-charcoal">Laporan Terkirim!</h3>
      <p className="mt-1 text-sm text-warmgray">Kode tiket unik Anda:</p>
      <div className="num mt-2 text-xl font-bold text-emerald">{done}</div>
      <p className="mt-2 text-xs text-warmgray">Simpan kode ini untuk melacak progres di tab "Lacak Tiket".</p>
      <Button className="mt-4" variant="outline" onClick={() => { setDone(null); setStep(0); setF({ ...f, title: "", chronology: "", location: "" }); }}>Buat Lagi</Button>
    </Card>
  );

  return (
    <Card>
      <Stepper step={step} labels={["Jenis", "Detail", "Pratinjau"]} />
      {step === 0 && (
        <div className="space-y-4">
          <DraftRestore show={draft.hasDraft && !f.title && !f.chronology && !f.location} savedAt={draft.savedAt} onRestore={() => { draft.restore(); setStep(1); }} onDiscard={draft.clear} />
          <Field label="Tipe" required>
            <div className="flex gap-2">
              {["KELUHAN", "LAPORAN"].map((k) => (
                <button key={k} onClick={() => set("kind", k)} className={cn("flex-1 rounded-xl border py-2.5 text-sm font-medium", f.kind === k ? "border-emerald bg-emerald-soft text-emerald" : "border-hairline text-warmgray")}>{k}</button>
              ))}
            </div>
          </Field>
          <Field label="Kategori" required>
            <Select value={f.category} onChange={(e) => set("category", e.target.value)}>
              {["Jalan/Infrastruktur", "Kebersihan", "Lampu/Listrik", "Drainase/Banjir", "Keamanan", "Lainnya"].map((c) => <option key={c}>{c}</option>)}
            </Select>
          </Field>
          <Field label="Tingkat Urgensi" required>
            <div className="grid grid-cols-4 gap-2">
              {["RENDAH", "SEDANG", "TINGGI", "DARURAT"].map((u) => (
                <button key={u} onClick={() => set("urgency", u)} className={cn("rounded-xl border py-2 text-xs font-semibold", f.urgency === u ? "border-emerald bg-emerald-soft text-emerald" : "border-hairline text-warmgray")}>{u}</button>
              ))}
            </div>
          </Field>
          <Button className="w-full" onClick={() => setStep(1)}>Lanjut</Button>
        </div>
      )}
      {step === 1 && (
        <div className="space-y-4">
          {tried && hasErr && <div className="rounded-xl border border-terracotta/40 bg-bahaya-soft p-3 text-sm text-bahaya">Beberapa isian perlu diperbaiki — lihat tanda di bawah tiap kolom.</div>}
          <Field label="Judul Permasalahan" required error={tried ? errs.title : ""}><TextInput value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="Ringkas masalahnya" /></Field>
          <Field label="Kronologi / Uraian" required error={tried ? errs.chronology : ""}><TextArea value={f.chronology} onChange={(e) => set("chronology", e.target.value)} placeholder="Jelaskan kejadian..." /></Field>
          <Field label="Titik Lokasi Spesifik" required error={tried ? errs.location : ""}><TextInput value={f.location} onChange={(e) => set("location", e.target.value)} placeholder="Gang/blok/patokan" /></Field>
          <Field label="Foto Bukti" hint="Metadata GPS/EXIF dibersihkan otomatis"><PhotoInput value={f.photo} onChange={(v) => set("photo", v)} label="Unggah foto kejadian" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Tanggal Kejadian"><TextInput type="date" value={f.incident_at} onChange={(e) => set("incident_at", e.target.value)} /></Field>
            <Field label="No. WhatsApp" error={f.wa ? errs.wa : ""}><TextInput value={f.wa} onChange={(e) => set("wa", e.target.value)} placeholder="08..." /></Field>
          </div>
          <label className="flex items-center gap-2 text-sm text-charcoal"><input type="checkbox" checked={f.anonymous} onChange={(e) => set("anonymous", e.target.checked)} className="h-4 w-4 accent-emerald" /> Kirim sebagai Anonim</label>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setStep(0)}>Kembali</Button>
            <Button className="flex-1" onClick={toPreview}>Pratinjau</Button>
          </div>
          <DraftSaved savedAt={draft.savedAt} />
        </div>
      )}
      {step === 2 && (
        <div className="space-y-3">
          <div className="rounded-xl border border-hairline p-4 text-sm">
            <div className="flex justify-between"><span className="text-warmgray">Jenis</span><span className="font-medium">{f.kind} · {f.category}</span></div>
            <div className="mt-1 flex justify-between"><span className="text-warmgray">Urgensi</span><Badge tone={f.urgency === "DARURAT" ? "bahaya" : f.urgency === "TINGGI" ? "waspada" : "neutral"}>{f.urgency}</Badge></div>
            <div className="mt-2 font-semibold text-charcoal">{f.title}</div>
            <p className="mt-1 text-warmgray">{f.chronology}</p>
            <div className="mt-1 text-xs text-warmgray">📍 {f.location}</div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setStep(1)}>Kembali</Button>
            <Button className="flex-1" loading={busy} onClick={submit}>Kirim Tiket Laporan</Button>
          </div>
        </div>
      )}
    </Card>
  );
}

function Aspirasi() {
  const { data, loading, refetch } = useApi<any>("/services/aspirations");
  const [open, setOpen] = useState(false);
  const [f, setF] = useState<any>({ category: "Fasilitas Umum", scope: "RT", title: "", background: "", solution: "", benefit: "", anonymous: false });
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: any) => setF((p: any) => ({ ...p, [k]: v }));
  const draft = useDraft("aspirasi", f, setF, (v) => !v.title && !v.background && !v.solution);
  const [tried, setTried] = useState(false);
  const aerrs = {
    title: f.title.trim().length < 5 ? "Judul minimal 5 karakter." : "",
    background: f.background.trim().length < 10 ? "Latar belakang minimal 10 karakter." : "",
    solution: f.solution.trim().length < 10 ? "Rumusan solusi minimal 10 karakter." : "",
  };
  const aHasErr = !!(aerrs.title || aerrs.background || aerrs.solution);

  async function submit() {
    setTried(true);
    if (aHasErr) return;
    setBusy(true);
    try { await api("/services/aspirations", { method: "POST", body: f }); draft.clear(); setTried(false); toast.success("Aspirasi terbit di papan warga."); setOpen(false); refetch(); }
    catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }
  async function support(id: number) {
    await api(`/services/aspirations/${id}/support`, { method: "POST" }); refetch();
  }

  const STATUS_TONE: any = { DITAMPUNG: "neutral", DIBAHAS: "waspada", DIADOPSI: "aman", DIARSIPKAN: "neutral" };
  return (
    <>
      <div className="flex justify-end"><Button onClick={() => setOpen(true)}><Lightbulb size={16} /> Usulkan Aspirasi</Button></div>
      {loading ? <Spinner /> : (
        <div className="mt-4 space-y-3">
          {data.aspirations.map((a: any) => (
            <Card key={a.id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2"><Badge tone="emerald">{a.category}</Badge><Badge tone={STATUS_TONE[a.status]}>{a.status}</Badge></div>
                  <h3 className="mt-2 font-semibold text-charcoal">{a.title}</h3>
                  <p className="mt-1 text-sm text-warmgray">{a.background}</p>
                </div>
                <button onClick={() => support(a.id)} className="flex flex-col items-center gap-0.5 rounded-xl border border-hairline px-3 py-2 press hover:border-emerald/40">
                  <ThumbsUp size={18} className="text-emerald" />
                  <span className="num text-sm font-bold text-charcoal">{a.supports}</span>
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="Usulan Aspirasi Warga" wide>
        <div className="space-y-3">
          <DraftRestore show={draft.hasDraft && !f.title && !f.background && !f.solution} savedAt={draft.savedAt} onRestore={draft.restore} onDiscard={draft.clear} />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Kategori"><Select value={f.category} onChange={(e) => set("category", e.target.value)}>{["Fasilitas Umum", "Kegiatan Lingkungan", "Penghijauan", "Program Sosial", "Kas/Iuran", "Tata Tertib"].map((c) => <option key={c}>{c}</option>)}</Select></Field>
            <Field label="Cakupan"><Select value={f.scope} onChange={(e) => set("scope", e.target.value)}>{["PRIBADI", "GANG", "RT"].map((c) => <option key={c}>{c}</option>)}</Select></Field>
          </div>
          <Field label="Judul Inisiatif" required error={tried ? aerrs.title : ""}><TextInput value={f.title} onChange={(e) => set("title", e.target.value)} /></Field>
          <Field label="Latar Belakang" required error={tried ? aerrs.background : ""}><TextArea value={f.background} onChange={(e) => set("background", e.target.value)} /></Field>
          <Field label="Rumusan Solusi" required error={tried ? aerrs.solution : ""}><TextArea value={f.solution} onChange={(e) => set("solution", e.target.value)} /></Field>
          <DraftSaved savedAt={draft.savedAt} />
          <Button className="w-full" loading={busy} onClick={submit}>Terbitkan ke Papan Aspirasi</Button>
        </div>
      </Modal>
    </>
  );
}

function Surat() {
  const { data, loading, refetch } = useApi<any>("/services/letters/mine");
  const [open, setOpen] = useState(false);
  const [viewL, setViewL] = useState<any>(null);
  const [f, setF] = useState<any>({ code: "SKet", type: "Surat Keterangan Domisili", applicant_name: "", purpose: "", needed_date: "", format: "PDF" });
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: any) => setF((p: any) => ({ ...p, [k]: v }));
  const draft = useDraft("surat", f, setF, (v) => !v.applicant_name && !v.purpose);
  const TYPES = [
    ["SPeng", "Surat Pengantar KTP/KK"], ["SKet", "Surat Keterangan Domisili"], ["SKet", "Surat Keterangan Usaha (SKU)"],
    ["SR", "SKTM / Rekomendasi Sosial"], ["SPeng", "Izin Keramaian/Acara"], ["SPeng", "Pengantar Nikah/Pindah"],
  ];
  const [tried, setTried] = useState(false);
  const serrs = {
    applicant_name: f.applicant_name.trim().length < 3 ? "Nama pemohon wajib diisi (min 3 karakter)." : "",
    purpose: f.purpose.trim().length < 5 ? "Keperluan wajib dijelaskan (min 5 karakter)." : "",
  };
  const sHasErr = !!(serrs.applicant_name || serrs.purpose);
  async function submit() {
    setTried(true);
    if (sHasErr) return;
    setBusy(true);
    try { await api("/services/letters", { method: "POST", body: f }); draft.clear(); setTried(false); toast.success("Permohonan surat terkirim."); setOpen(false); refetch(); }
    catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }
  const TONE: any = { DIAJUKAN: "waspada", REVISI: "bahaya", TERBIT: "aman" };
  return (
    <>
      <div className="flex justify-end"><Button onClick={() => setOpen(true)}><Mail size={16} /> Ajukan Surat</Button></div>
      {loading ? <Spinner /> : (
        <div className="mt-4 space-y-3">
          {data.letters.length === 0 && <Card><p className="text-center text-sm text-warmgray">Belum ada permohonan surat.</p></Card>}
          {data.letters.map((l: any) => (
            <Card key={l.id}>
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-charcoal">{l.type}</h3>
                  {l.number ? <div className="num text-xs text-warmgray">No. {l.number}</div> : <div className="text-xs text-warmgray">Diajukan {fmtDate(l.created_at)}</div>}
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={TONE[l.status]}>{l.status}</Badge>
                  <Button variant="outline" onClick={() => setViewL(l)}><Mail size={14} /> {l.status === "TERBIT" ? "Lihat & Cetak" : "Lihat"}</Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="Pengajuan Surat Resmi">
        <div className="space-y-3">
          <DraftRestore show={draft.hasDraft && !f.applicant_name && !f.purpose} savedAt={draft.savedAt} onRestore={draft.restore} onDiscard={draft.clear} />
          <Field label="Jenis Dokumen" required>
            <Select value={f.type} onChange={(e) => { const t = TYPES.find((x) => x[1] === e.target.value)!; set("type", t[1]); set("code", t[0]); }}>
              {TYPES.map((t) => <option key={t[1]}>{t[1]}</option>)}
            </Select>
          </Field>
          <Field label="Nama Pemohon (anggota KK)" required error={tried ? serrs.applicant_name : ""}><TextInput value={f.applicant_name} onChange={(e) => set("applicant_name", e.target.value)} placeholder="Nama sesuai KK" /></Field>
          <Field label="Keperluan / Tujuan" required error={tried ? serrs.purpose : ""}><TextArea value={f.purpose} onChange={(e) => set("purpose", e.target.value)} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Tanggal Dibutuhkan"><TextInput type="date" value={f.needed_date} onChange={(e) => set("needed_date", e.target.value)} /></Field>
            <Field label="Format"><Select value={f.format} onChange={(e) => set("format", e.target.value)}><option value="PDF">PDF Digital Ber-QR</option><option value="FISIK">Fisik (Tanda Tangan Basah)</option></Select></Field>
          </div>
          <DraftSaved savedAt={draft.savedAt} />
          <Button className="w-full" loading={busy} onClick={submit}>Kirim Pengajuan</Button>
        </div>
      </Modal>
      {viewL && <LetterView letter={viewL} onClose={() => setViewL(null)} />}
    </>
  );
}

function Lacak() {
  const [code, setCode] = useState("");
  const [data, setData] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState("");
  const mine = useApi<any>("/services/reports/mine");

  async function track(c?: string) {
    const q = c ?? code;
    if (!q) return;
    setBusy(true);
    try { setData(await api(`/services/reports/track/${q}`)); }
    catch (e: any) { toast.error(e.message); setData(null); } finally { setBusy(false); }
  }
  const TONE: any = { TERKIRIM: "neutral", VERIFIKASI: "waspada", DIPROSES: "waspada", SELESAI: "aman" };
  const LABEL: any = { TERKIRIM: "Terkirim", VERIFIKASI: "Diverifikasi", DIPROSES: "Ditindaklanjuti", SELESAI: "Selesai" };
  const reports: any[] = mine.data?.reports ?? [];
  const shown = filter ? reports.filter((r) => r.status === filter) : reports;
  const count = (s: string) => reports.filter((r) => r.status === s).length;

  return (
    <div className="space-y-4">
      {/* Riwayat laporan saya — klik untuk lacak, tanpa hafal kode */}
      <Card className="!p-0 overflow-hidden">
        <div className="p-4 pb-2"><SectionTitle title="Riwayat Laporan Saya" sub="Klik salah satu untuk melihat progres — tak perlu kode" /></div>
        <div className="flex flex-wrap gap-1.5 px-4 pb-3">
          {[["", `Semua (${reports.length})`], ["TERKIRIM", `Terkirim (${count("TERKIRIM")})`], ["VERIFIKASI", `Verifikasi (${count("VERIFIKASI")})`], ["DIPROSES", `Ditindaklanjuti (${count("DIPROSES")})`], ["SELESAI", `Selesai (${count("SELESAI")})`]].map(([k, l]) => (
            <button key={k} onClick={() => setFilter(k)} className={cn("rounded-full border px-2.5 py-1 text-[11px] font-semibold", filter === k ? "border-emerald bg-emerald text-white" : "border-hairline text-warmgray hover:border-emerald/40")}>{l}</button>
          ))}
        </div>
        {mine.loading ? <div className="p-4"><Spinner /></div> : shown.length === 0 ? (
          <p className="px-4 pb-6 pt-2 text-center text-sm text-warmgray">{reports.length === 0 ? "Anda belum pernah membuat laporan." : "Tidak ada laporan pada filter ini."}</p>
        ) : (
          <div className="divide-y divide-hairline border-t border-hairline">
            {shown.map((r) => (
              <button key={r.id} onClick={() => { setCode(r.ticket_code); track(r.ticket_code); }} className={cn("flex w-full items-center gap-3 p-3 text-left hover:bg-cream", data?.report?.ticket_code === r.ticket_code && "bg-emerald-soft/40")}>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2"><span className="num text-[11px] text-warmgray">{r.ticket_code}</span><Badge tone={TONE[r.status]}>{LABEL[r.status] ?? r.status}</Badge>{r.urgency === "DARURAT" && <Badge tone="bahaya">Darurat</Badge>}</div>
                  <div className="mt-0.5 truncate text-sm font-medium text-charcoal">{r.title}</div>
                  <div className="text-xs text-warmgray">{r.category} · {fmtDate(r.created_at)}</div>
                </div>
                <ChevronRight size={16} className="shrink-0 text-warmgray" />
              </button>
            ))}
          </div>
        )}
      </Card>

      {/* Lacak via kode (opsional, mis. tiket yang dibagikan) */}
      <Card>
        <SectionTitle title="Lacak dengan Kode Tiket" sub="Opsional — bila Anda punya kode tiket" />
        <div className="flex gap-2">
          <TextInput value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="TKT-XXXXXXXX" className="num" />
          <Button onClick={() => track()} loading={busy}>Lacak</Button>
        </div>
      </Card>

      {data && (
        <Card className="scale-in">
          <div className="flex items-center justify-between">
            <div>
              <div className="num text-xs text-warmgray">{data.report.ticket_code}</div>
              <h3 className="font-semibold text-charcoal">{data.report.title}</h3>
              {data.report.pj && <div className="mt-0.5 text-xs text-warmgray">PJ: {data.report.pj}</div>}
            </div>
            <Badge tone={TONE[data.report.status]}>{LABEL[data.report.status] ?? data.report.status}</Badge>
          </div>
          <div className="mt-4 space-y-4 border-l-2 border-emerald-soft pl-4">
            {data.timeline.map((t: any, i: number) => (
              <div key={i} className="relative">
                <span className="absolute -left-[22px] top-1 h-3 w-3 rounded-full bg-emerald ring-4 ring-emerald-soft" />
                <div className="text-sm font-semibold text-charcoal">{t.status}</div>
                <div className="text-xs text-warmgray">{t.note}</div>
                {t.photo && String(t.photo).startsWith("data:") && <img src={t.photo} alt="bukti" className="mt-2 h-32 rounded-xl object-cover" />}
                <div className="text-[11px] text-warmgray">{new Date(t.created_at).toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
