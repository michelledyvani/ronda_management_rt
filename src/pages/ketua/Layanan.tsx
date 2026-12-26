import { useMemo, useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Lightbulb, Mail, Clock, CheckCircle2, UserPlus, FileCheck2, ChevronRight, History,
  Phone, MapPin, AlertTriangle, ChevronDown, Plus, User,
} from "lucide-react";
import { useApi, fmtDate } from "../../lib/useApi";
import { api } from "../../api/client";
import { Card, SectionTitle, Spinner, Badge, Button, Modal, Field, TextInput, TextArea, Select, ragTone, cn } from "../../components/ui";
import { ConfirmPinModal } from "../../components/PinModal";
import { ActivityStrip } from "../../components/ActivityStrip";
import { LetterView } from "../../components/LetterView";
import { PhotoInput } from "../../components/PhotoInput";
import { toast } from "../../store/toast";

const TONE: any = { TERKIRIM: "neutral", VERIFIKASI: "waspada", DIPROSES: "waspada", SELESAI: "aman" };

export default function KetuaLayanan() {
  const [params, setParams] = useSearchParams();
  const initTab = (params.get("tab") as any) || "reports";
  const [tab, setTab] = useState<"reports" | "aspirasi" | "surat">(["reports", "aspirasi", "surat"].includes(initTab) ? initTab : "reports");
  const [focusTicket, setFocusTicket] = useState<string | null>(params.get("ticket"));
  useEffect(() => {
    if (params.get("tab") || params.get("ticket")) {
      const p = new URLSearchParams(params); p.delete("tab"); p.delete("ticket"); setParams(p, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-charcoal">Tindak Lanjut Layanan</h1>
      <div className="flex gap-1 rounded-xl bg-white p-1">
        {([["reports", "Aduan & SLA"], ["aspirasi", "Aspirasi"], ["surat", "Surat Resmi"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={cn("flex-1 rounded-lg py-2 text-sm font-semibold", tab === k ? "bg-emerald text-white shadow-sm" : "text-warmgray")}>{l}</button>
        ))}
      </div>
      {tab === "reports" && <Reports focusTicket={focusTicket} onFocused={() => setFocusTicket(null)} />}
      {tab === "aspirasi" && <Aspirasi />}
      {tab === "surat" && <Surat />}
      <ActivityStrip refreshKey={tab} />
    </div>
  );
}

function Reports({ focusTicket, onFocused }: { focusTicket?: string | null; onFocused?: () => void } = {}) {
  const { data, loading, refetch } = useApi<any>("/services/reports");
  const [cat, setCat] = useState("");
  const [view, setView] = useState<any>(null);
  const [showHistory, setShowHistory] = useState(false);

  const reports: any[] = data?.reports ?? [];
  useEffect(() => {
    if (focusTicket && reports.length) {
      const r = reports.find((x) => x.ticket_code === focusTicket);
      if (r) { setView(r); onFocused?.(); }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusTicket, data]);
  const cats = useMemo(() => Array.from(new Set(reports.map((r) => r.category))), [reports]);
  const stats = useMemo(() => {
    const by = (ks: string[]) => reports.filter((r) => ks.includes(r.status)).length;
    const total = reports.length || 1;
    return { total: reports.length, menunggu: by(["TERKIRIM", "VERIFIKASI"]), diproses: by(["DIPROSES"]), selesai: by(["SELESAI"]), pct: Math.round((by(["SELESAI"]) / total) * 100) };
  }, [reports]);

  if (loading) return <Spinner />;
  const byCat = (r: any) => !cat || r.category === cat;
  const active = reports.filter((r) => r.status !== "SELESAI" && byCat(r));
  const done = reports.filter((r) => r.status === "SELESAI" && byCat(r));

  const Row = ({ r }: { r: any }) => (
    <Card>
      <button onClick={() => setView(r)} className="flex w-full items-start justify-between gap-3 text-left">
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="num text-xs text-warmgray">{r.ticket_code}</span>
            <Badge tone={TONE[r.status]}>{r.status}</Badge>
            <Badge tone={r.urgency === "DARURAT" ? "bahaya" : r.urgency === "TINGGI" ? "waspada" : "neutral"}>{r.urgency}</Badge>
            {r.status !== "SELESAI" && <Badge tone={ragTone(r.slaState)}><Clock size={10} className="mr-1 inline" />SLA</Badge>}
          </div>
          <h3 className="mt-1.5 font-semibold text-charcoal">{r.title}</h3>
          <div className="text-xs text-warmgray">{r.category} · 📍 {r.location}{r.pj && ` · PJ: ${r.pj}`}</div>
        </div>
        <ChevronRight size={18} className="mt-1 shrink-0 text-warmgray" />
      </button>
    </Card>
  );

  const SB = ({ label, value, pct, tone }: any) => (
    <Card className="!p-4">
      <div className="flex items-center justify-between"><span className="text-xs text-warmgray">{label}</span><span className="num text-lg font-bold text-charcoal">{value}</span></div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-hairline"><div className="h-full rounded-full" style={{ width: `${pct}%`, background: tone }} /></div>
    </Card>
  );

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SB label="Total" value={stats.total} pct={100} tone="#5d6560" />
        <SB label="Menunggu" value={stats.menunggu} pct={stats.total ? (stats.menunggu / stats.total) * 100 : 0} tone="#c47d18" />
        <SB label="Diproses" value={stats.diproses} pct={stats.total ? (stats.diproses / stats.total) * 100 : 0} tone="#175b49" />
        <SB label={`Selesai (${stats.pct}%)`} value={stats.selesai} pct={stats.pct} tone="#1b7a5a" />
      </div>

      <Select aria-label="Filter kategori aduan" value={cat} onChange={(e) => setCat(e.target.value)} className="!w-auto"><option value="">Semua Kategori</option>{cats.map((c) => <option key={c}>{c}</option>)}</Select>

      <SectionTitle title={`Perlu Ditangani (${active.length})`} sub="Belum selesai — prioritas SLA" />
      <div className="space-y-3">
        {active.map((r) => <Row key={r.id} r={r} />)}
        {active.length === 0 && <Card><p className="text-center text-sm text-warmgray">Tidak ada aduan aktif. 🎉</p></Card>}
      </div>

      {done.length > 0 && (
        <div>
          <button onClick={() => setShowHistory((s) => !s)} className="flex w-full items-center gap-2 rounded-xl border border-hairline bg-white px-4 py-3 text-sm font-semibold text-warmgray">
            <History size={16} /> Riwayat Selesai ({done.length}) <ChevronDown size={16} className={cn("ml-auto transition", showHistory && "rotate-180")} />
          </button>
          {showHistory && <div className="mt-3 space-y-3">{done.map((r) => <Row key={r.id} r={r} />)}</div>}
        </div>
      )}

      {view && <ReportDetail report={view} onClose={() => setView(null)} onChanged={refetch} />}
    </>
  );
}

/** Workspace lengkap penanganan satu aduan: info, SLA, PJ, timeline, dan aksi. */
function ReportDetail({ report, onClose, onChanged }: { report: any; onClose: () => void; onChanged: () => void }) {
  const { data, loading, refetch } = useApi<any>(`/services/reports/track/${report.ticket_code}`, [report.ticket_code]);
  const committee = useApi<any>("/services/committee");
  const [mode, setMode] = useState<"" | "assign" | "progress" | "close">("");
  const [busy, setBusy] = useState(false);
  // form states
  const [pjId, setPjId] = useState("");
  const [assignNote, setAssignNote] = useState("");
  const [pNote, setPNote] = useState(""); const [pPhoto, setPPhoto] = useState("");
  const [cDecision, setCDecision] = useState(""); const [cPhoto, setCPhoto] = useState(""); const [cPin, setCPin] = useState("");

  function reload() { refetch(); onChanged(); }

  async function doAssign() {
    const pj = committee.data?.committee.find((c: any) => String(c.id) === pjId);
    if (!pj) { toast.error("Pilih seksi/PJ"); return; }
    setBusy(true);
    try { await api(`/services/reports/${report.id}/assign`, { method: "POST", body: { pj: `${pj.name} (${pj.role})`, pj_wa: pj.wa, note: assignNote } }); toast.success("PJ ditetapkan & warga diberi tahu."); setMode(""); setAssignNote(""); reload(); }
    catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }
  async function doProgress() {
    if (!pPhoto) { toast.error("Foto bukti progres wajib"); return; }
    setBusy(true);
    try { await api(`/services/reports/${report.id}/progress`, { method: "POST", body: { note: pNote, photo: pPhoto } }); toast.success("Progres dipublikasikan ke warga."); setMode(""); setPNote(""); setPPhoto(""); reload(); }
    catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }
  async function doClose() {
    if (!cPhoto) { toast.error("Foto kondisi akhir wajib"); return; }
    setBusy(true);
    try { await api(`/services/reports/${report.id}/close`, { method: "POST", pin: cPin, body: { decision: cDecision, photo: cPhoto } }); toast.success("Tiket selesai."); setMode(""); reload(); }
    catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }

  const r = data?.report;
  const now = Date.now();
  const slaRatio = r && r.sla_due_at ? Math.min(1, (now - r.created_at) / (r.sla_due_at - r.created_at)) : 0;
  const slaState = r?.status === "SELESAI" ? "GREEN" : slaRatio >= 1 ? "RED" : slaRatio >= 0.75 ? "AMBER" : "GREEN";

  return (
    <Modal open onClose={onClose} title="Penanganan Aduan" wide>
      {loading || !r ? <Spinner /> : (
        <div className="space-y-4">
          {/* Header */}
          <div className="rounded-xl bg-cream p-4">
            <div className="flex flex-wrap items-center gap-2"><span className="num text-xs text-warmgray">{r.ticket_code}</span><Badge tone={TONE[r.status]}>{r.status}</Badge><Badge tone={r.urgency === "DARURAT" ? "bahaya" : r.urgency === "TINGGI" ? "waspada" : "neutral"}>{r.urgency}</Badge></div>
            <h3 className="mt-1 text-lg font-bold text-charcoal">{r.title}</h3>
            <p className="mt-1 text-sm text-warmgray">{r.chronology}</p>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-warmgray">
              <span className="flex items-center gap-1"><MapPin size={12} /> {r.location}</span>
              <span className="flex items-center gap-1"><Clock size={12} /> Diajukan {fmtDate(r.created_at)}</span>
              {r.wa && !r.anonymous && <a href={`https://wa.me/${r.wa.replace(/^0/, "62")}`} target="_blank" className="flex items-center gap-1 text-emerald"><Phone size={12} /> Pelapor {r.wa}</a>}
              {r.anonymous ? <Badge tone="neutral">Anonim</Badge> : null}
            </div>
          </div>

          {/* SLA meter */}
          {r.status !== "SELESAI" && (
            <div className="rounded-xl border border-hairline p-3">
              <div className="flex items-center justify-between text-xs"><span className="font-semibold text-charcoal">Batas Waktu (SLA)</span><Badge tone={ragTone(slaState)}>{slaState === "RED" ? "Lewat / Kritis" : slaState === "AMBER" ? "Mendekati batas" : "Aman"}</Badge></div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-hairline"><div className="h-full rounded-full" style={{ width: `${Math.round(slaRatio * 100)}%`, background: slaState === "RED" ? "#b84a39" : slaState === "AMBER" ? "#c47d18" : "#1b7a5a" }} /></div>
              <div className="mt-1 text-[11px] text-warmgray">Target selesai: {new Date(r.sla_due_at).toLocaleString("id-ID")}</div>
            </div>
          )}

          {/* PJ card */}
          {r.pj && (
            <div className="flex items-center gap-3 rounded-xl border border-emerald/30 bg-emerald-soft/40 p-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald text-white"><User size={18} /></div>
              <div className="flex-1"><div className="text-sm font-semibold text-charcoal">{r.pj}</div><div className="text-xs text-warmgray">Penanggung Jawab lapangan</div></div>
              {r.pj_wa && <a href={`https://wa.me/${r.pj_wa.replace(/^0/, "62")}`} target="_blank"><Button variant="outline"><Phone size={14} /> Hubungi PJ</Button></a>}
            </div>
          )}

          {/* Timeline */}
          <div>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-warmgray">Tahapan Penanganan</div>
            <div className="space-y-4 border-l-2 border-emerald-soft pl-4">
              {data.timeline.map((t: any, i: number) => (
                <div key={i} className="relative">
                  <span className="absolute -left-[22px] top-1 h-3 w-3 rounded-full bg-emerald ring-4 ring-emerald-soft" />
                  <div className="flex items-center gap-2"><span className="text-sm font-semibold text-charcoal">{t.status}</span><span className="text-[10px] text-warmgray">tahap {i + 1}</span></div>
                  <div className="text-sm text-warmgray">{t.note}</div>
                  {t.photo && t.photo.startsWith("data:") && <img src={t.photo} alt="bukti" className="mt-2 h-36 rounded-xl object-cover" />}
                  <div className="text-[11px] text-warmgray">{new Date(t.created_at).toLocaleString("id-ID")}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Aksi */}
          {r.status !== "SELESAI" && mode === "" && (
            <div className="flex flex-wrap gap-2 border-t border-hairline pt-4">
              {r.status !== "DIPROSES" ? <Button onClick={() => setMode("assign")}><UserPlus size={14} /> Tetapkan PJ</Button>
                : <>
                    <Button variant="outline" onClick={() => setMode("progress")}>+ Progres Penanganan</Button>
                    <Button onClick={() => setMode("close")}><CheckCircle2 size={14} /> Tutup Tiket</Button>
                  </>}
            </div>
          )}

          {mode === "assign" && (
            <div className="space-y-3 rounded-xl border border-hairline p-4">
              <div className="text-sm font-semibold text-charcoal">Tetapkan Penanggung Jawab</div>
              <Field label="Pilih Seksi / Pengurus" required>
                <Select value={pjId} onChange={(e) => setPjId(e.target.value)}>
                  <option value="">— pilih —</option>
                  {committee.data?.committee.map((c: any) => <option key={c.id} value={c.id}>{c.role} — {c.name}</option>)}
                </Select>
              </Field>
              {pjId && <div className="flex items-center gap-1.5 rounded-lg bg-emerald-soft p-2.5 text-xs text-emerald"><Phone size={12} /> Kontak otomatis: {committee.data.committee.find((c: any) => String(c.id) === pjId)?.wa}</div>}
              <Field label="Instruksi Awal (opsional)"><TextArea value={assignNote} onChange={(e) => setAssignNote(e.target.value)} placeholder="Rencana tindakan untuk PJ..." /></Field>
              <div className="flex gap-2"><Button variant="outline" onClick={() => setMode("")}>Batal</Button><Button className="flex-1" loading={busy} disabled={!pjId} onClick={doAssign}>Tetapkan & Beri Tahu Warga</Button></div>
            </div>
          )}

          {mode === "progress" && (
            <div className="space-y-3 rounded-xl border border-hairline p-4">
              <div className="text-sm font-semibold text-charcoal">Update Progres (dengan foto bukti)</div>
              <Field label="Catatan Progres" required><TextArea value={pNote} onChange={(e) => setPNote(e.target.value)} /></Field>
              <Field label="Foto Bukti Penanganan" required><PhotoInput value={pPhoto} onChange={setPPhoto} label="Unggah foto progres" /></Field>
              <div className="flex gap-2"><Button variant="outline" onClick={() => setMode("")}>Batal</Button><Button className="flex-1" loading={busy} disabled={pNote.length < 2 || !pPhoto} onClick={doProgress}>Publikasikan ke Warga</Button></div>
            </div>
          )}

          {mode === "close" && (
            <div className="space-y-3 rounded-xl border border-hairline p-4">
              <div className="text-sm font-semibold text-charcoal">Tutup Tiket (bukti selesai wajib)</div>
              <Field label="Foto Kondisi Akhir" required><PhotoInput value={cPhoto} onChange={setCPhoto} label="Unggah foto hasil akhir" /></Field>
              <Field label="Pernyataan Keputusan Resmi" required><TextArea value={cDecision} onChange={(e) => setCDecision(e.target.value)} /></Field>
              <Field label="PIN Otorisasi (6 digit)" required><TextInput type="password" inputMode="numeric" maxLength={6} value={cPin} onChange={(e) => setCPin(e.target.value.replace(/\D/g, ""))} className="num tracking-[0.3em]" /></Field>
              <div className="flex gap-2"><Button variant="outline" onClick={() => setMode("")}>Batal</Button><Button className="flex-1" loading={busy} disabled={cDecision.length < 3 || !cPhoto || cPin.length !== 6} onClick={doClose}>Selesaikan Tiket</Button></div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

function Aspirasi() {
  const { data, loading, refetch } = useApi<any>("/services/aspirations");
  const [edit, setEdit] = useState<any>(null);
  const [status, setStatus] = useState("DIBAHAS");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  if (loading) return <Spinner />;
  async function save() {
    setBusy(true);
    try { await api(`/services/aspirations/${edit.id}/status`, { method: "POST", body: { status, note } }); toast.success("Aspirasi diperbarui & warga diberi tahu."); setEdit(null); setNote(""); refetch(); }
    catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }
  const ATONE: any = { DITAMPUNG: "neutral", DIBAHAS: "waspada", DIADOPSI: "aman", DIARSIPKAN: "neutral" };
  return (
    <>
      <div className="space-y-3">
        {data.aspirations.map((a: any) => (
          <Card key={a.id}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex-1">
                <div className="flex items-center gap-2"><Badge tone="emerald">{a.category}</Badge><span className="num text-xs text-warmgray">👍 {a.supports} dukungan</span></div>
                <h3 className="mt-1 font-semibold text-charcoal">{a.title}</h3>
                <p className="text-xs text-warmgray">{a.background}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone={ATONE[a.status]}>{a.status}</Badge>
                <Button variant="outline" onClick={() => { setEdit(a); setStatus(a.status); }}>Tindak Lanjut</Button>
              </div>
            </div>
          </Card>
        ))}
      </div>
      <Modal open={!!edit} onClose={() => setEdit(null)} title="Tindak Lanjut Aspirasi">
        <div className="space-y-3">
          <div className="rounded-xl bg-cream p-3 text-sm"><b className="text-charcoal">{edit?.title}</b><p className="mt-1 text-warmgray">{edit?.solution}</p></div>
          <Field label="Status Pemrosesan"><Select value={status} onChange={(e) => setStatus(e.target.value)}>{["DITAMPUNG", "DIBAHAS", "DIADOPSI", "DIARSIPKAN"].map((s) => <option key={s}>{s}</option>)}</Select></Field>
          <Field label="Catatan untuk Warga" hint="mis. akan dibahas pada rapat RT terdekat"><TextArea value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          <Button className="w-full" loading={busy} onClick={save}>Simpan & Beri Tahu Warga</Button>
        </div>
      </Modal>
    </>
  );
}

function Surat() {
  const { data, loading, refetch } = useApi<any>("/services/letters");
  const [proc, setProc] = useState<any>(null);
  const [viewL, setViewL] = useState<any>(null);
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const [revisi, setRevisi] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  if (loading) return <Spinner />;
  const REQS = ["Foto KTP/KK pemohon sesuai", "Data domisili cocok", "Tujuan permohonan jelas", "Tidak ada tunggakan administratif"];
  async function issue(pin: string) {
    setBusy(true);
    try { const r = await api<any>(`/services/letters/${proc.id}/issue`, { method: "POST", pin }); toast.success(`Surat terbit: ${r.number}`); setProc(null); setChecks({}); refetch(); }
    catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }
  async function askRevisi() {
    setBusy(true);
    try { await api(`/services/letters/${proc.id}/revisi`, { method: "POST", body: { reason } }); toast.success("Permohonan dikembalikan untuk revisi."); setProc(null); setRevisi(false); setReason(""); refetch(); }
    catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }
  const allChecked = REQS.every((r) => checks[r]);
  const LTONE: any = { DIAJUKAN: "waspada", REVISI: "bahaya", TERBIT: "aman" };
  return (
    <>
      <div className="space-y-3">
        {data.letters.map((l: any) => (
          <Card key={l.id}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-semibold text-charcoal">{l.type}</h3>
                <div className="text-xs text-warmgray">{l.applicant_name} · {l.number ? <span className="num">No. {l.number}</span> : `diajukan ${fmtDate(l.created_at)}`}</div>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone={LTONE[l.status]}>{l.status}</Badge>
                <Button variant="outline" onClick={() => setViewL(l)}><Mail size={14} /> Lihat Surat</Button>
                {(l.status === "DIAJUKAN" || l.status === "REVISI") && <Button onClick={() => { setProc(l); setChecks({}); setRevisi(false); }}><FileCheck2 size={14} /> Proses</Button>}
              </div>
            </div>
          </Card>
        ))}
      </div>
      {viewL && <LetterView letter={viewL} onClose={() => setViewL(null)} />}

      <Modal open={!!proc} onClose={() => setProc(null)} title={`Proses: ${proc?.type ?? ""}`} wide>
        {!revisi ? (
          <div className="space-y-3">
            <div className="rounded-xl bg-cream p-3 text-sm"><div className="text-warmgray">Pemohon</div><b className="text-charcoal">{proc?.applicant_name}</b><p className="mt-1 text-warmgray">{proc?.purpose}</p></div>
            <div>
              <div className="mb-1.5 text-xs font-semibold text-charcoal">Validasi Prasyarat Berkas</div>
              <div className="space-y-1.5">
                {REQS.map((req) => (
                  <label key={req} className="flex items-center gap-2 rounded-lg border border-hairline p-2.5 text-sm text-charcoal">
                    <input type="checkbox" checked={!!checks[req]} onChange={(e) => setChecks({ ...checks, [req]: e.target.checked })} className="h-4 w-4 accent-emerald" /> {req}
                  </label>
                ))}
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setRevisi(true)}>Minta Revisi</Button>
              <IssuePin onConfirm={issue} disabled={!allChecked} loading={busy} />
            </div>
            {!allChecked && <p className="text-center text-xs text-warmgray">Centang semua prasyarat untuk menerbitkan surat.</p>}
          </div>
        ) : (
          <div className="space-y-3">
            <Field label="Alasan Revisi (dikirim ke pemohon)" required><TextArea value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setRevisi(false)}>Batal</Button>
              <Button variant="danger" className="flex-1" loading={busy} disabled={reason.length < 3} onClick={askRevisi}>Kirim Permintaan Revisi</Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}

function IssuePin({ onConfirm, disabled, loading }: any) {
  const [pin, setPin] = useState("");
  return (
    <div className="flex-1">
      <TextInput type="password" inputMode="numeric" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} className="num mb-2 tracking-[0.3em]" placeholder="PIN 6 digit" />
      <Button className="w-full" disabled={disabled || pin.length !== 6} loading={loading} onClick={() => onConfirm(pin)}>Terbitkan Surat</Button>
    </div>
  );
}
