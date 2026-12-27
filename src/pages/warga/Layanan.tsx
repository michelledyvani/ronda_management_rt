import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  MessageSquareWarning, Lightbulb, Mail, Search, ThumbsUp, ChevronRight,
  Copy, Check, ArrowLeft, ShieldCheck, Lock, Paperclip, Clock, RefreshCw,
  CheckCircle2, MapPin, Calendar, UserCheck, X, Filter,
} from "lucide-react";
import { useApi, fmtDate } from "../../lib/useApi";
import { api } from "../../api/client";
import { Card, SectionTitle, Spinner, ErrorState, Badge, Button, Field, TextInput, TextArea, Select, FilterDropdown, Stepper, Modal, cn } from "../../components/ui";
import { toast } from "../../store/toast";
import { ActivityStrip } from "../../components/ActivityStrip";
import { LetterView } from "../../components/LetterView";
import { PhotoInput } from "../../components/PhotoInput";
import { useDraft } from "../../lib/useDraft";
import { DraftRestore, DraftSaved } from "../../components/DraftBar";

const TABS = [
  { k: "laporan", label: "Laporan", icon: <MessageSquareWarning size={16} /> },
  { k: "aspirasi", label: "Aspirasi", icon: <Lightbulb size={16} /> },
  { k: "surat", label: "Surat", icon: <Mail size={16} /> },
] as const;

type TabKey = (typeof TABS)[number]["k"];

function isImageSrc(val?: string | null) {
  if (!val) return false;
  return val.startsWith("data:") || val.startsWith("/") || val.startsWith("http");
}

function CopyCodeButton({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast.success(`Kode ${code} disalin.`);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Gagal menyalin kode.");
    }
  }
  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-emerald/30 bg-emerald-soft px-2.5 py-1 text-xs font-semibold text-emerald hover:bg-emerald/15 press"
      aria-label="Salin kode tiket"
    >
      {copied ? <Check size={14} /> : <Copy size={14} />}
      <span>{copied ? "Tersalin" : "Salin"}</span>
    </button>
  );
}

function matchesQuery(q: string, fields: Array<string | null | undefined>) {
  if (!q) return true;
  return fields.some((v) => String(v ?? "").toLowerCase().includes(q));
}

export default function WargaLayanan() {
  const [params, setParams] = useSearchParams();
  const resolveTab = (v: string | null): TabKey =>
    v === "aspirasi" || v === "surat" ? v : "laporan";
  const [tab, setTab] = useState<TabKey>(() => resolveTab(params.get("tab")));
  const [scrollHistoryTrigger, setScrollHistoryTrigger] = useState(0);
  const [searchInput, setSearchInput] = useState("");
  const [trackTrigger, setTrackTrigger] = useState<{ code: string; seq: number } | null>(null);
  const [actTick, setActTick] = useState(0);

  // Data bersama agar pencarian lintas layanan (Laporan, Aspirasi, Surat) langsung menampilkan jumlah & hasil di tiap bagian.
  const reportsApi = useApi<any>("/services/reports/mine", [actTick]);
  const aspirationsApi = useApi<any>("/services/aspirations", [actTick]);
  const lettersApi = useApi<any>("/services/letters/mine", [actTick]);

  const query = searchInput.trim().toLowerCase();
  const rawQuery = searchInput.trim();

  const reportMatchCount = (reportsApi.data?.reports ?? []).filter((r: any) =>
    matchesQuery(query, [r.ticket_code, r.title, r.category, r.location, r.pj, r.status, r.urgency]),
  ).length;
  const aspirationMatchCount = (aspirationsApi.data?.aspirations ?? []).filter((a: any) =>
    matchesQuery(query, [a.title, a.background, a.solution, a.category, a.scope, a.status]),
  ).length;
  const letterMatchCount = (lettersApi.data?.letters ?? []).filter((l: any) =>
    matchesQuery(query, [l.number, l.type, l.applicant_name, l.purpose, l.notes, l.status]),
  ).length;

  const matchCounts: Record<TabKey, number> = {
    laporan: reportMatchCount,
    aspirasi: aspirationMatchCount,
    surat: letterMatchCount,
  };

  useEffect(() => {
    const t = params.get("tab");
    if (t === "lacak") {
      setTab("laporan");
      setScrollHistoryTrigger((n) => n + 1);
    } else if (t) {
      setTab(resolveTab(t));
    }
  }, [params]);

  function switchTab(next: TabKey) {
    setTab(next);
    const p = new URLSearchParams(params);
    p.set("tab", next);
    setParams(p, { replace: true });
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!rawQuery) return;
    // Jika format kode tiket (TKT-...), langsung buka tab Laporan & lacak detail tiket.
    if (/^TKT-[A-Z0-9-]+$/i.test(rawQuery)) {
      switchTab("laporan");
      setTrackTrigger((prev) => ({ code: rawQuery.toUpperCase(), seq: (prev?.seq ?? 0) + 1 }));
      return;
    }
    // Jika tab aktif tidak punya hasil, pindah otomatis ke tab yang memiliki hasil pencarian.
    if (matchCounts[tab] === 0) {
      const target = (["laporan", "aspirasi", "surat"] as TabKey[]).find((k) => matchCounts[k] > 0);
      if (target) switchTab(target);
    }
    if (tab === "laporan" && reportMatchCount > 0) {
      setScrollHistoryTrigger((n) => n + 1);
    }
  }

  return (
    <div className="space-y-5">
      {/* Judul + Search Bar terpadu (kode tiket, laporan, aspirasi, surat) */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold text-charcoal shrink-0">Layanan Warga</h1>
        <form onSubmit={handleSearchSubmit} className="relative w-full sm:max-w-sm">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-warmgray" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Cari kode tiket, laporan, aspirasi, surat..."
            aria-label="Cari di Layanan Warga"
            className="w-full min-h-[42px] rounded-xl border border-hairline bg-white py-2 pl-9 pr-9 text-sm text-charcoal placeholder:text-warmgray/80 focus:border-emerald focus:outline-none focus:ring-2 focus:ring-emerald/15"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput("")}
              aria-label="Hapus pencarian"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-warmgray hover:bg-cream hover:text-charcoal"
            >
              <X size={15} />
            </button>
          )}
        </form>
      </div>

      {/* Ringkasan lintas layanan saat sedang mencari */}
      {query && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald/25 bg-emerald-soft/45 px-3.5 py-2.5 text-xs">
          <div className="text-charcoal">
            Hasil untuk <b className="text-emerald">"{rawQuery}"</b>:{" "}
            <button type="button" onClick={() => switchTab("laporan")} className={cn("font-semibold underline-offset-2 hover:underline", tab === "laporan" ? "text-emerald underline" : "text-charcoal")}>
              Laporan ({reportMatchCount})
            </button>
            {" · "}
            <button type="button" onClick={() => switchTab("aspirasi")} className={cn("font-semibold underline-offset-2 hover:underline", tab === "aspirasi" ? "text-emerald underline" : "text-charcoal")}>
              Aspirasi ({aspirationMatchCount})
            </button>
            {" · "}
            <button type="button" onClick={() => switchTab("surat")} className={cn("font-semibold underline-offset-2 hover:underline", tab === "surat" ? "text-emerald underline" : "text-charcoal")}>
              Surat ({letterMatchCount})
            </button>
          </div>
          {/^TKT-[A-Z0-9-]+$/i.test(rawQuery) && (
            <button
              type="button"
              onClick={() => {
                switchTab("laporan");
                setTrackTrigger((prev) => ({ code: rawQuery.toUpperCase(), seq: (prev?.seq ?? 0) + 1 }));
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald/90"
            >
              <Search size={12} /> Buka Tiket {rawQuery.toUpperCase()}
            </button>
          )}
        </div>
      )}

      {/* 3 Menu Utama Layanan Warga */}
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-white p-1">
        {TABS.map((t) => (
          <button
            key={t.k}
            onClick={() => switchTab(t.k)}
            className={cn(
              "flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold sm:text-sm",
              tab === t.k ? "bg-emerald text-white shadow-sm" : "text-warmgray hover:text-charcoal",
            )}
          >
            {t.icon}
            <span>{t.label}</span>
            {query && (
              <span
                className={cn(
                  "num rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none",
                  tab === t.k ? "bg-white/20 text-white" : "bg-cream text-charcoal",
                )}
              >
                {matchCounts[t.k]}
              </span>
            )}
          </button>
        ))}
      </div>

      {tab === "laporan" && (
        <LaporanSection
          mine={reportsApi}
          searchQuery={query}
          scrollHistoryTrigger={scrollHistoryTrigger}
          trackTrigger={trackTrigger}
          actTick={actTick}
          onChanged={() => { setActTick((n) => n + 1); reportsApi.refetch(); }}
        />
      )}
      {tab === "aspirasi" && (
        <AspirasiSection
          aspApi={aspirationsApi}
          searchQuery={query}
          actTick={actTick}
          onChanged={() => { setActTick((n) => n + 1); aspirationsApi.refetch(); }}
        />
      )}
      {tab === "surat" && (
        <SuratSection
          lettersApi={lettersApi}
          searchQuery={query}
          actTick={actTick}
          onChanged={() => { setActTick((n) => n + 1); lettersApi.refetch(); }}
        />
      )}
    </div>
  );
}

// ============================================================================
// 1. TAB LAPORAN (Advanced Form + Riwayat Laporan + Pop-up Detail + Audit Scope)
// ============================================================================

const CASE_FIELDS: Record<string, Array<{ key: string; label: string; type: "select" | "text"; options?: string[]; placeholder?: string }>> = {
  "Jalan/Infrastruktur": [
    { key: "sub_jenis", label: "Jenis Kerusakan", type: "select", options: ["Jalan berlubang / rusak", "Trotoar / paving amblas", "Fasilitas balai / taman", "Pagar / portal gang", "Lainnya"] },
    { key: "skala", label: "Perkiraan Dampak", type: "select", options: ["Kecil (1 titik)", "Sedang (mengganggu lalu lintas)", "Besar (membahayakan pengguna)"] },
  ],
  Kebersihan: [
    { key: "sub_jenis", label: "Jenis Masalah Kebersihan", type: "select", options: ["Tumpukan sampah liar", "Bak/TPS penuh belum diangkut", "Bau menyengat", "Limbah rumah tangga", "Lainnya"] },
    { key: "frekuensi", label: "Seberapa Sering Terjadi?", type: "select", options: ["Baru pertama kali", "Berulang beberapa hari", "Rutin / menahun"] },
  ],
  "Lampu/Listrik": [
    { key: "sub_jenis", label: "Kondisi Lampu / Kabel", type: "select", options: ["Lampu PJU mati total", "Lampu berkedip / redup", "Kabel menjuntai / rawan", "Tiang miring / rusak"] },
    { key: "titik_tiang", label: "Patokan Tiang / Nomor Rumah Terdekat", type: "text", placeholder: "Mis. depan rumah Blok B No. 12" },
  ],
  "Drainase/Banjir": [
    { key: "sub_jenis", label: "Kondisi Saluran / Genangan", type: "select", options: ["Selokan tersumbat sampah/lumpur", "Genangan saat hujan", "Air meluap ke jalan/rumah", "Penutup got rusak/hilang"] },
    { key: "ketinggian", label: "Perkiraan Ketinggian Genangan", type: "select", options: ["Tidak ada genangan", "< 10 cm (mata kaki)", "10–30 cm", "> 30 cm (masuk halaman/rumah)"] },
  ],
  Keamanan: [
    { key: "sub_jenis", label: "Jenis Gangguan Keamanan", type: "select", options: ["Aktivitas mencurigakan", "Area gelap rawan", "Portal/pos ronda bermasalah", "Kebisingan malam hari", "Kehilangan / pencurian"] },
    { key: "waktu_kejadian", label: "Waktu Kejadian", type: "select", options: ["Pagi (06.00–12.00)", "Siang (12.00–18.00)", "Malam (18.00–00.00)", "Dini hari (00.00–06.00)"] },
  ],
  Lainnya: [
    { key: "dampak_ringkas", label: "Dampak terhadap Warga Sekitar", type: "text", placeholder: "Jelaskan siapa/area yang terdampak" },
  ],
};

const REPORT_STATUS_TONE: Record<string, "neutral" | "waspada" | "aman" | "emerald"> = {
  TERKIRIM: "neutral",
  DIBACA: "emerald",
  VERIFIKASI: "emerald",
  DIPROSES: "waspada",
  SELESAI: "aman",
};

const URGENCY_LABEL: Record<string, string> = {
  RENDAH: "Rendah",
  SEDANG: "Sedang",
  TINGGI: "Tinggi",
  DARURAT: "Darurat",
};

const ASPIRATION_STATUS_LABEL: Record<string, string> = {
  DITAMPUNG: "Ditampung",
  DIBAHAS: "Dibahas Rapat",
  DIADOPSI: "Diadopsi RT",
  DIARSIPKAN: "Diarsipkan",
};

const SCOPE_LABEL: Record<string, string> = {
  PRIBADI: "Pribadi",
  GANG: "Lingkup Gang",
  RT: "Seluruh RT",
};

const REPORT_STATUS_LABEL: Record<string, string> = {
  TERKIRIM: "Terkirim",
  DIBACA: "Dibaca Pak RT",
  VERIFIKASI: "Dibaca Pak RT",
  DIPROSES: "Diproses",
  SELESAI: "Selesai",
};

function initialCaseDetails(cat: string): Record<string, string> {
  const fields = CASE_FIELDS[cat] ?? [];
  const out: Record<string, string> = {};
  for (const fld of fields) {
    if (fld.type === "select" && fld.options?.length) out[fld.key] = fld.options[0];
    else out[fld.key] = "";
  }
  return out;
}

function LaporanSection({
  mine,
  searchQuery,
  scrollHistoryTrigger,
  trackTrigger,
  actTick,
  onChanged,
}: {
  mine: { data: any; loading: boolean; refetch: () => void };
  searchQuery: string;
  scrollHistoryTrigger: number;
  trackTrigger: { code: string; seq: number } | null;
  actTick: number;
  onChanged: () => void;
}) {
  const [step, setStep] = useState(0);
  const [f, setF] = useState<any>({
    category: "Jalan/Infrastruktur",
    urgency: "SEDANG",
    case_details: initialCaseDetails("Jalan/Infrastruktur"),
    title: "",
    chronology: "",
    location: "",
    incident_at: new Date().toISOString().slice(0, 10),
    photo: "",
    anonymous: false,
  });
  const [busy, setBusy] = useState(false);
  const [doneCode, setDoneCode] = useState<string | null>(null);
  const [triedStep, setTriedStep] = useState<number>(-1);

  // Riwayat & Detail Pop-up
  const historyRef = useRef<HTMLDivElement | null>(null);
  const [filter, setFilter] = useState("");
  const [detailData, setDetailData] = useState<any>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);

  const set = (k: string, v: any) => setF((p: any) => ({ ...p, [k]: v }));
  const setCase = (k: string, v: string) =>
    setF((p: any) => ({ ...p, case_details: { ...(p.case_details ?? {}), [k]: v } }));

  const draft = useDraft("laporan_v2", f, setF, (v) => !v.title && !v.chronology && !v.location && !v.photo);

  useEffect(() => {
    if (scrollHistoryTrigger > 0) {
      setTimeout(() => historyRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
    }
  }, [scrollHistoryTrigger]);

  useEffect(() => {
    if (trackTrigger?.code) {
      openDetail(trackTrigger.code);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackTrigger?.seq]);

  const errs = {
    title: String(f.title ?? "").trim().length < 5 ? "Judul minimal 5 karakter." : "",
    chronology: String(f.chronology ?? "").trim().length < 10 ? "Uraian kronologi minimal 10 karakter." : "",
    location: String(f.location ?? "").trim().length < 3 ? "Titik lokasi wajib diisi." : "",
  };

  function handleCategoryChange(nextCat: string) {
    setF((p: any) => ({ ...p, category: nextCat, case_details: initialCaseDetails(nextCat) }));
  }

  function nextFromStep1() {
    setTriedStep(1);
    if (!errs.title && !errs.chronology && !errs.location) setStep(2);
  }

  async function submit() {
    setBusy(true);
    try {
      const cleanDetails: Record<string, string> = {};
      for (const [k, v] of Object.entries(f.case_details ?? {})) {
        if (String(v ?? "").trim()) cleanDetails[k] = String(v).trim();
      }
      const r = await api<any>("/services/reports", {
        method: "POST",
        body: {
          kind: "LAPORAN",
          category: f.category,
          urgency: f.urgency,
          title: f.title.trim(),
          chronology: f.chronology.trim(),
          location: f.location.trim(),
          incident_at: f.incident_at || undefined,
          photo: f.photo || undefined,
          anonymous: Boolean(f.anonymous),
          case_details: cleanDetails,
        },
      });
      draft.clear();
      setDoneCode(r.ticket_code);
      onChanged();
      toast.success("Laporan berhasil dikirim!");
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function openDetail(code: string) {
    const q = code.trim().toUpperCase();
    if (!q) return;
    setDetailOpen(true);
    setDetailLoading(true);
    setDetailData(null);
    try {
      const res = await api<any>(`/services/reports/track/${encodeURIComponent(q)}`);
      setDetailData(res);
    } catch (e: any) {
      toast.error(e.message);
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  }

  function resetForm() {
    setDoneCode(null);
    setStep(0);
    setTriedStep(-1);
    setF({
      category: "Jalan/Infrastruktur",
      urgency: "SEDANG",
      case_details: initialCaseDetails("Jalan/Infrastruktur"),
      title: "",
      chronology: "",
      location: "",
      incident_at: new Date().toISOString().slice(0, 10),
      photo: "",
      anonymous: false,
    });
  }

  const caseFields = CASE_FIELDS[f.category] ?? [];
  const allReports: any[] = mine.data?.reports ?? [];
  const reports = allReports.filter((r) =>
    matchesQuery(searchQuery, [r.ticket_code, r.title, r.category, r.location, r.pj, r.status, r.urgency]),
  );
  const normalizeStatus = (s: string) => (s === "VERIFIKASI" ? "DIBACA" : s);
  const shown = filter ? reports.filter((r) => normalizeStatus(r.status) === filter) : reports;
  const countBy = (s: string) => reports.filter((r) => normalizeStatus(r.status) === s).length;

  return (
    <div className="space-y-5">
      {/* Formulir Laporan Terpadu (Advanced Form 3 Tahap + Pratinjau) */}
      {doneCode ? (
        <Card className="text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-aman-soft text-aman">
            <CheckCircle2 size={28} />
          </div>
          <h3 className="text-lg font-bold text-charcoal">Laporan Terkirim!</h3>
          <p className="mt-1 text-sm text-warmgray">Laporan diterima sistem. Kode tiket unik Anda:</p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <span className="num rounded-xl border border-emerald/25 bg-cream px-4 py-2 text-lg font-bold text-emerald">
              {doneCode}
            </span>
            <CopyCodeButton code={doneCode} />
          </div>
          <p className="mt-2.5 text-xs text-warmgray">
            Pantau progres penanganan (Dibaca Pak RT → Diproses PJ → Selesai) pada Riwayat Laporan di bawah.
          </p>
          <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Button
              onClick={() => {
                const c = doneCode;
                resetForm();
                setTimeout(() => {
                  historyRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                  openDetail(c);
                }, 120);
              }}
            >
              Lihat Status
            </Button>
            <Button variant="outline" onClick={resetForm}>
              Buat Lagi
            </Button>
          </div>
        </Card>
      ) : (
        <Card>
          <SectionTitle title="Buat Laporan Warga" sub="Isi informasi sesuai kondisi lapangan agar cepat ditindaklanjuti" />
          <Stepper step={step} labels={["Kasus", "Detail", "Bukti & Privasi", "Pratinjau"]} />

          {/* TAHAP 1: Klasifikasi Kasus */}
          {step === 0 && (
            <div className="space-y-4">
              <DraftRestore
                show={draft.hasDraft && !f.title && !f.chronology && !f.location}
                savedAt={draft.savedAt}
                onRestore={() => { draft.restore(); setStep(1); }}
                onDiscard={draft.clear}
              />
              <Field label="Kategori Masalah" required>
                <Select value={f.category} onChange={(e) => handleCategoryChange(e.target.value)}>
                  {Object.keys(CASE_FIELDS).map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </Select>
              </Field>

              {caseFields.map((fld) => (
                <Field key={fld.key} label={fld.label}>
                  {fld.type === "select" ? (
                    <Select
                      value={f.case_details?.[fld.key] ?? ""}
                      onChange={(e) => setCase(fld.key, e.target.value)}
                    >
                      {fld.options?.map((opt) => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </Select>
                  ) : (
                    <TextInput
                      value={f.case_details?.[fld.key] ?? ""}
                      onChange={(e) => setCase(fld.key, e.target.value)}
                      placeholder={fld.placeholder}
                    />
                  )}
                </Field>
              ))}

              <Field label="Tingkat Urgensi" required hint="Menentukan prioritas penanganan pengurus RT">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {[
                    ["RENDAH", "Rendah"],
                    ["SEDANG", "Sedang"],
                    ["TINGGI", "Tinggi"],
                    ["DARURAT", "Darurat"],
                  ].map(([u, lbl]) => (
                    <button
                      type="button"
                      key={u}
                      onClick={() => set("urgency", u)}
                      className={cn(
                        "min-h-[42px] rounded-xl border py-2 text-xs font-semibold transition",
                        f.urgency === u
                          ? u === "DARURAT"
                            ? "border-terracotta bg-bahaya-soft text-bahaya"
                            : "border-emerald bg-emerald-soft text-emerald"
                          : "border-hairline text-warmgray hover:border-emerald/40",
                      )}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </Field>
              <Button className="w-full" onClick={() => setStep(1)}>Lanjut ke Detail Kejadian</Button>
            </div>
          )}

          {/* TAHAP 2: Detail Kejadian & Lokasi */}
          {step === 1 && (
            <div className="space-y-4">
              {triedStep === 1 && (errs.title || errs.chronology || errs.location) && (
                <div className="rounded-xl border border-terracotta/40 bg-bahaya-soft p-3 text-sm text-bahaya">
                  Mohon lengkapi kolom wajib yang ditandai merah di bawah ini.
                </div>
              )}
              <Field label="Judul Laporan" required error={triedStep === 1 ? errs.title : ""}>
                <TextInput value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="Contoh: Lampu gang depan Blok B padam 3 hari" />
              </Field>
              <Field label="Uraian / Kronologi Singkat" required error={triedStep === 1 ? errs.chronology : ""}>
                <TextArea value={f.chronology} onChange={(e) => set("chronology", e.target.value)} placeholder="Jelaskan kondisi saat ini, sejak kapan terjadi, dan dampaknya..." />
              </Field>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Titik Lokasi Spesifik" required error={triedStep === 1 ? errs.location : ""}>
                  <TextInput value={f.location} onChange={(e) => set("location", e.target.value)} placeholder="Gang / Blok / Patokan terdekat" />
                </Field>
                <Field label="Tanggal Kejadian">
                  <TextInput type="date" value={f.incident_at} onChange={(e) => set("incident_at", e.target.value)} />
                </Field>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setStep(0)}>Kembali</Button>
                <Button className="flex-1" onClick={nextFromStep1}>Lanjut ke Bukti & Privasi</Button>
              </div>
              <DraftSaved savedAt={draft.savedAt} />
            </div>
          )}

          {/* TAHAP 3: Foto Bukti & Privasi Pelapor */}
          {step === 2 && (
            <div className="space-y-4">
              <Field label="Foto Bukti Kondisi Lapangan" hint="Bisa ambil langsung dari kamera atau unggah dari galeri (metadata GPS dibersihkan otomatis)">
                <PhotoInput value={f.photo} onChange={(v) => set("photo", v)} label="Unggah foto kejadian" />
              </Field>

              <div className="rounded-xl border border-hairline bg-cream/60 p-3.5 space-y-2.5">
                <label className="flex cursor-pointer items-start gap-2.5 text-sm text-charcoal">
                  <input
                    type="checkbox"
                    checked={Boolean(f.anonymous)}
                    onChange={(e) => set("anonymous", e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-emerald"
                  />
                  <span>
                    <b className="block">Kirim sebagai Anonim</b>
                    <span className="text-xs text-warmgray">
                      {f.anonymous
                        ? "Identitas dan nomor WhatsApp Anda disembunyikan sepenuhnya, termasuk dari Ketua RT."
                        : "Jika tidak dicentang, nomor WhatsApp yang tercatat di data RT hanya ditampilkan kepada Ketua RT untuk koordinasi tindak lanjut."}
                    </span>
                  </span>
                </label>
              </div>

              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setStep(1)}>Kembali</Button>
                <Button className="flex-1" onClick={() => setStep(3)}>Pratinjau Laporan</Button>
              </div>
              <DraftSaved savedAt={draft.savedAt} />
            </div>
          )}

          {/* TAHAP 4: Pratinjau Mobile-Friendly */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-hairline bg-cream/40 p-4 space-y-3 text-sm">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone="emerald">{f.category}</Badge>
                  <Badge tone={f.urgency === "DARURAT" ? "bahaya" : f.urgency === "TINGGI" ? "waspada" : "neutral"}>
                    Urgensi: {URGENCY_LABEL[f.urgency] ?? f.urgency}
                  </Badge>
                  <Badge tone={f.anonymous ? "neutral" : "aman"}>
                    {f.anonymous ? "Anonim" : "Kontak WA Terlihat di Ketua RT"}
                  </Badge>
                </div>

                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-warmgray">Judul Laporan</div>
                  <div className="mt-0.5 font-bold text-charcoal break-words">{f.title}</div>
                </div>

                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-warmgray">Kronologi</div>
                  <p className="mt-0.5 text-xs leading-relaxed text-charcoal break-words sm:text-sm">{f.chronology}</p>
                </div>

                <div className="grid grid-cols-1 gap-2 rounded-xl bg-white p-3 text-xs sm:grid-cols-2">
                  <div className="flex items-start gap-1.5">
                    <MapPin size={14} className="mt-0.5 shrink-0 text-emerald" />
                    <div className="min-w-0">
                      <div className="text-warmgray">Lokasi</div>
                      <div className="font-medium text-charcoal break-words">{f.location}</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-1.5">
                    <Calendar size={14} className="mt-0.5 shrink-0 text-emerald" />
                    <div className="min-w-0">
                      <div className="text-warmgray">Tanggal Kejadian</div>
                      <div className="font-medium text-charcoal">{f.incident_at || "-"}</div>
                    </div>
                  </div>
                  {caseFields.map((fld) => {
                    const val = f.case_details?.[fld.key];
                    if (!val) return null;
                    return (
                      <div key={fld.key} className="min-w-0">
                        <div className="text-warmgray">{fld.label}</div>
                        <div className="font-medium text-charcoal break-words">{val}</div>
                      </div>
                    );
                  })}
                </div>

                {f.photo && (
                  <div>
                    <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-warmgray">Foto Bukti</div>
                    <img src={f.photo} alt="Bukti laporan" className="max-h-48 w-full rounded-xl border border-hairline object-cover sm:w-auto" />
                  </div>
                )}
              </div>

              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setStep(2)}>Kembali</Button>
                <Button className="flex-1" loading={busy} onClick={submit}>Kirim Laporan</Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Riwayat Laporan Saya — langsung di bawah form */}
      <div ref={historyRef} id="riwayat-laporan" className="space-y-4">
        {mine.data && (
          <Card className="!p-3.5 flex flex-wrap items-center justify-between gap-2 bg-emerald-soft/60 border-emerald/20">
            <div className="text-xs text-charcoal">
              <span className="font-semibold text-emerald">Aduan Selesai Tepat Waktu (≤ 7 hari):</span>{" "}
              {mine.data.onTimePct === null ? (
                <span className="text-warmgray">Belum ada data</span>
              ) : (
                <span className="num font-bold text-emerald">
                  {mine.data.onTimePct}% ({mine.data.onTimeCount}/{mine.data.totalEligible} aduan)
                </span>
              )}
            </div>
            <span className="text-[11px] text-warmgray">Kinerja pengurus atas aduan Anda · target ≥ 90%</span>
          </Card>
        )}

        <Card className="!p-0 overflow-hidden">
          <div className="p-4 pb-2">
            <SectionTitle title="Riwayat Laporan Saya" sub="Ketuk laporan untuk melihat progres lengkap & bukti foto" />
          </div>
          <div className="px-4 pb-3">
            <FilterDropdown
              icon={<Filter size={14} />}
              ariaLabel="Filter status laporan saya"
              value={filter}
              onChange={setFilter}
              className="w-full sm:w-auto"
              fullWidth
            >
              <option value="">Status: Semua ({reports.length})</option>
              <option value="TERKIRIM">Status: Terkirim ({countBy("TERKIRIM")})</option>
              <option value="DIBACA">Status: Dibaca Pak RT ({countBy("DIBACA")})</option>
              <option value="DIPROSES">Status: Diproses ({countBy("DIPROSES")})</option>
              <option value="SELESAI">Status: Selesai ({countBy("SELESAI")})</option>
            </FilterDropdown>
          </div>

          {mine.loading ? (
            <div className="p-4"><Spinner /></div>
          ) : shown.length === 0 ? (
            <p className="px-4 pb-6 pt-2 text-center text-sm text-warmgray">
              {allReports.length === 0
                ? "Anda belum pernah membuat laporan."
                : searchQuery
                  ? "Tidak ada laporan yang cocok dengan pencarian Anda."
                  : "Tidak ada laporan pada filter ini."}
            </p>
          ) : (
            <div className="divide-y divide-hairline border-t border-hairline">
              {shown.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => openDetail(r.ticket_code)}
                  className="flex w-full items-center gap-3 p-3.5 text-left transition hover:bg-cream active:bg-emerald-soft/40"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="num text-[11px] font-semibold text-warmgray">{r.ticket_code}</span>
                      <Badge tone={REPORT_STATUS_TONE[r.status] ?? "neutral"}>{REPORT_STATUS_LABEL[r.status] ?? r.status}</Badge>
                      {r.urgency === "DARURAT" && <Badge tone="bahaya">Darurat</Badge>}
                    </div>
                    <div className="mt-1 truncate text-sm font-semibold text-charcoal">{r.title}</div>
                    <div className="mt-0.5 text-xs text-warmgray">
                      {r.category} · {fmtDate(r.created_at)}
                      {r.pj ? ` · PJ: ${r.pj}` : ""}
                      {r.estimated_done_at && r.status !== "SELESAI" ? ` · Est. ${r.estimated_done_at}` : ""}
                    </div>
                    <div className="mt-0.5 text-[11px]">
                      {r.status === "SELESAI" ? (
                        <span className={cn("font-medium", r.on_time_7d ? "text-aman" : "text-bahaya")}>
                          Selesai dalam {r.duration_days} hari{r.on_time_7d ? " (tepat waktu)" : " (> 7 hari)"}
                        </span>
                      ) : (
                        <span className={cn("text-warmgray", r.duration_days > 7 && "font-medium text-bahaya")}>
                          Berjalan {r.duration_days} hari
                        </span>
                      )}
                    </div>
                  </div>
                  <ChevronRight size={18} className="shrink-0 text-warmgray" />
                </button>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Pop-up Detail Laporan (dengan tombol Kembali yang jelas) */}
      <Modal open={detailOpen} onClose={() => setDetailOpen(false)} title="Detail Laporan" wide>
        {detailLoading || !detailData ? (
          <Spinner label="Memuat detail laporan..." />
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <Button variant="outline" className="!px-3 !py-1.5 !text-xs" onClick={() => setDetailOpen(false)}>
                <ArrowLeft size={14} /> Kembali
              </Button>
              <CopyCodeButton code={detailData.report.ticket_code} />
            </div>

            <div className="rounded-xl bg-cream p-3.5 space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="num text-xs font-bold text-emerald">{detailData.report.ticket_code}</span>
                <Badge tone={REPORT_STATUS_TONE[detailData.report.status] ?? "neutral"}>
                  {REPORT_STATUS_LABEL[detailData.report.status] ?? detailData.report.status}
                </Badge>
                <Badge tone={detailData.report.urgency === "DARURAT" ? "bahaya" : detailData.report.urgency === "TINGGI" ? "waspada" : "neutral"}>
                  {URGENCY_LABEL[detailData.report.urgency] ?? detailData.report.urgency}
                </Badge>
                {detailData.report.anonymous && <Badge tone="neutral">Anonim</Badge>}
              </div>
              <h3 className="text-base font-bold text-charcoal">{detailData.report.title}</h3>
              <p className="text-xs leading-relaxed text-warmgray sm:text-sm">{detailData.report.chronology}</p>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-warmgray">
                <span>📍 {detailData.report.location}</span>
                <span>Kategori: {detailData.report.category}</span>
                {detailData.report.incident_at && <span>Tgl kejadian: {detailData.report.incident_at}</span>}
              </div>
              {detailData.report.case_details && Object.keys(detailData.report.case_details).length > 0 && (
                <div className="grid grid-cols-1 gap-1.5 rounded-lg bg-white p-2.5 text-xs sm:grid-cols-2">
                  {Object.entries(detailData.report.case_details).map(([k, v]) => (
                    <div key={k}>
                      <span className="text-warmgray capitalize">{k.replace(/_/g, " ")}: </span>
                      <span className="font-medium text-charcoal">{String(v)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Info Penanggung Jawab & Estimasi Selesai */}
            {(detailData.report.pj || detailData.report.estimated_done_at) && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald/30 bg-emerald-soft/40 p-3 text-xs">
                <div className="flex items-center gap-2">
                  <UserCheck size={16} className="shrink-0 text-emerald" />
                  <div>
                    <div className="font-semibold text-charcoal">PJ: {detailData.report.pj || "Pengurus RT"}</div>
                    {detailData.report.estimated_done_at && (
                      <div className="text-warmgray">Estimasi selesai: <b>{detailData.report.estimated_done_at}</b></div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Tahapan 4 langkah */}
            <div className="grid grid-cols-4 gap-1.5 text-center text-[10px] font-semibold">
              {[
                { key: "TERKIRIM", label: "Terkirim", done: true },
                { key: "DIBACA", label: "Dibaca Pak RT", done: Boolean(detailData.report.read_at) || ["DIBACA", "VERIFIKASI", "DIPROSES", "SELESAI"].includes(detailData.report.status) },
                { key: "DIPROSES", label: "Diproses PJ", done: ["DIPROSES", "SELESAI"].includes(detailData.report.status) },
                { key: "SELESAI", label: "Selesai", done: detailData.report.status === "SELESAI" },
              ].map((st) => (
                <div
                  key={st.key}
                  className={cn(
                    "rounded-lg border px-1.5 py-2",
                    st.done ? "border-emerald/40 bg-emerald-soft text-emerald" : "border-hairline bg-white text-warmgray",
                  )}
                >
                  {st.label}
                </div>
              ))}
            </div>

            {/* Timeline detail + foto bukti */}
            <div>
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-warmgray">Riwayat Penanganan</div>
              <div className="space-y-4 border-l-2 border-emerald-soft pl-4">
                {detailData.timeline.map((t: any, i: number) => (
                  <div key={i} className="relative">
                    <span className="absolute -left-[22px] top-1 h-3 w-3 rounded-full bg-emerald ring-4 ring-emerald-soft" />
                    <div className="text-sm font-semibold text-charcoal">{REPORT_STATUS_LABEL[t.status] ?? t.status}</div>
                    <div className="text-xs text-warmgray">{t.note}</div>
                    {isImageSrc(t.photo) && (
                      <img
                        src={t.photo}
                        alt={`Bukti ${t.status}`}
                        className="mt-2 max-h-44 rounded-xl border border-hairline object-cover"
                      />
                    )}
                    <div className="mt-0.5 text-[11px] text-warmgray">
                      {new Date(t.created_at).toLocaleString("id-ID", {
                        day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-hairline pt-3">
              <Button variant="outline" className="w-full" onClick={() => setDetailOpen(false)}>
                <ArrowLeft size={15} /> Kembali ke Riwayat Laporan
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <ActivityStrip scope="laporan" title="Jejak audit Laporan" refreshKey={actTick} />
    </div>
  );
}

// ============================================================================
// 2. TAB ASPIRASI (Anonim + Tombol Aspirasi Saya + 1x Setuju Konfirmasi Pop-up)
// ============================================================================

function AspirasiSection({
  aspApi,
  searchQuery,
  actTick,
  onChanged,
}: {
  aspApi: { data: any; loading: boolean; refetch: () => void };
  searchQuery: string;
  actTick: number;
  onChanged: () => void;
}) {
  const { data, loading } = aspApi;
  const [open, setOpen] = useState(false);
  const [confirmAsp, setConfirmAsp] = useState<any>(null);
  const [supporting, setSupporting] = useState(false);
  const [f, setF] = useState<any>({ category: "Fasilitas Umum", scope: "RT", title: "", background: "", solution: "", benefit: "" });
  const [busy, setBusy] = useState(false);
  const mySectionRef = useRef<HTMLDivElement | null>(null);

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
    try {
      await api("/services/aspirations", { method: "POST", body: f });
      draft.clear();
      setTried(false);
      setF({ category: "Fasilitas Umum", scope: "RT", title: "", background: "", solution: "", benefit: "" });
      toast.success("Aspirasi terbit secara anonim di papan warga.");
      setOpen(false);
      onChanged();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function confirmSupport() {
    if (!confirmAsp) return;
    setSupporting(true);
    try {
      await api(`/services/aspirations/${confirmAsp.id}/support`, { method: "POST" });
      toast.success("Terima kasih! Dukungan Anda telah tercatat permanen.");
      setConfirmAsp(null);
      onChanged();
    } catch (e: any) {
      toast.error(e.message);
      setConfirmAsp(null);
    } finally {
      setSupporting(false);
    }
  }

  const STATUS_TONE: Record<string, "neutral" | "waspada" | "aman"> = {
    DITAMPUNG: "neutral",
    DIBAHAS: "waspada",
    DIADOPSI: "aman",
    DIARSIPKAN: "neutral",
  };

  const allAspirations: any[] = data?.aspirations ?? [];
  const aspirations = allAspirations.filter((a) =>
    matchesQuery(searchQuery, [a.title, a.background, a.solution, a.category, a.scope, a.status]),
  );
  const myAspirations = aspirations.filter((a) => a.is_mine);

  return (
    <div className="space-y-5">
      {/* Baris aksi atas: tombol Aspirasi Saya (subtle/non-kontras) di samping Usulkan Aspirasi */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => mySectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-hairline bg-cream/70 px-3.5 py-2 text-xs font-medium text-warmgray transition hover:border-emerald/30 hover:text-charcoal sm:text-sm"
        >
          Aspirasi Saya ({myAspirations.length})
        </button>
        <Button onClick={() => setOpen(true)}>
          <Lightbulb size={16} /> Usulkan Aspirasi
        </Button>
      </div>

      {/* Papan Aspirasi Warga */}
      {loading ? (
        <Spinner />
      ) : (
        <div className="space-y-3">
          {aspirations.length === 0 && (
            <Card>
              <p className="text-center text-sm text-warmgray">
                {searchQuery ? "Tidak ada aspirasi yang cocok dengan pencarian Anda." : "Belum ada aspirasi warga."}
              </p>
            </Card>
          )}
          {aspirations.map((a: any) => {
            const locked = Boolean(a.is_mine || a.has_supported);
            return (
              <Card key={a.id} className={cn(a.is_mine && "border-emerald/30 bg-emerald-soft/15")}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone="emerald">{a.category}</Badge>
                      <Badge tone={STATUS_TONE[a.status] ?? "neutral"}>{ASPIRATION_STATUS_LABEL[a.status] ?? a.status}</Badge>
                      {a.is_mine && <Badge tone="aman">Aspirasi Saya</Badge>}
                    </div>
                    <h3 className="mt-2 font-semibold text-charcoal">{a.title}</h3>
                    <p className="mt-1 text-sm text-warmgray">{a.background}</p>
                    {a.solution && (
                      <p className="mt-1.5 text-xs text-charcoal/80">
                        <span className="font-semibold text-warmgray">Usulan solusi:</span> {a.solution}
                      </p>
                    )}
                    {a.response_note && (
                      <div className="mt-2 rounded-lg bg-cream px-2.5 py-1.5 text-xs text-charcoal">
                        <span className="font-semibold text-emerald">Tanggapan Ketua RT:</span> {a.response_note}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() => { if (!locked) setConfirmAsp(a); }}
                    title={
                      a.is_mine
                        ? "Aspirasi milik Anda sendiri"
                        : a.has_supported
                          ? "Anda sudah menyetujui aspirasi ini"
                          : "Klik untuk menyetujui aspirasi ini"
                    }
                    className={cn(
                      "flex min-w-[64px] flex-col items-center gap-0.5 rounded-xl border px-3 py-2 text-center transition",
                      a.has_supported
                        ? "cursor-not-allowed border-aman bg-aman text-white"
                        : a.is_mine
                          ? "cursor-not-allowed border-hairline bg-cream text-warmgray/60"
                          : "border-hairline bg-white hover:border-emerald/50 hover:bg-emerald-soft/40 press",
                    )}
                  >
                    <ThumbsUp size={18} className={a.has_supported ? "text-white" : a.is_mine ? "text-warmgray/50" : "text-emerald"} />
                    <span className={cn("num text-sm font-bold", a.has_supported ? "text-white" : "text-charcoal")}>{a.supports}</span>
                    <span className={cn("text-[10px] font-medium", a.has_supported ? "text-white/90" : "text-warmgray")}>
                      {a.has_supported ? "Setuju" : a.is_mine ? "Milik Saya" : "Setuju"}
                    </span>
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Riwayat Aspirasi Saya di bagian bawah */}
      <div ref={mySectionRef} id="aspirasi-saya">
        <Card>
          <SectionTitle title="Riwayat Aspirasi Saya" sub="Usulan yang pernah Anda kirimkan (tampil anonim di papan warga)" />
          {myAspirations.length === 0 ? (
            <p className="text-center text-sm text-warmgray py-3">Anda belum pernah mengusulkan aspirasi.</p>
          ) : (
            <div className="divide-y divide-hairline">
              {myAspirations.map((a: any) => (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone="emerald">{a.category}</Badge>
                      <Badge tone={STATUS_TONE[a.status] ?? "neutral"}>{ASPIRATION_STATUS_LABEL[a.status] ?? a.status}</Badge>
                    </div>
                    <div className="mt-1 font-semibold text-sm text-charcoal">{a.title}</div>
                    <div className="text-xs text-warmgray">Dikirim {fmtDate(a.created_at)} · Cakupan {SCOPE_LABEL[a.scope] ?? a.scope}</div>
                    {a.response_note && (
                      <div className="mt-1 text-xs text-emerald">Tanggapan Ketua RT: {a.response_note}</div>
                    )}
                  </div>
                  <div className="inline-flex items-center gap-1 rounded-lg bg-cream px-2.5 py-1 text-xs font-semibold text-charcoal">
                    <ThumbsUp size={13} className="text-emerald" /> {a.supports} setuju
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Modal Form Usulan Aspirasi */}
      <Modal open={open} onClose={() => setOpen(false)} title="Usulan Aspirasi Warga" wide>
        <div className="space-y-3">
          <DraftRestore
            show={draft.hasDraft && !f.title && !f.background && !f.solution}
            savedAt={draft.savedAt}
            onRestore={draft.restore}
            onDiscard={draft.clear}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Kategori">
              <Select value={f.category} onChange={(e) => set("category", e.target.value)}>
                {["Fasilitas Umum", "Kegiatan Lingkungan", "Penghijauan", "Program Sosial", "Kas/Iuran", "Tata Tertib"].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </Select>
            </Field>
            <Field label="Cakupan">
              <Select value={f.scope} onChange={(e) => set("scope", e.target.value)}>
                {(["PRIBADI", "GANG", "RT"] as const).map((c) => (
                  <option key={c} value={c}>{SCOPE_LABEL[c]}</option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Judul Inisiatif" required error={tried ? aerrs.title : ""}>
            <TextInput value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="Contoh: Penambahan lampu penerangan sudut Gang C" />
          </Field>
          <Field label="Latar Belakang" required error={tried ? aerrs.background : ""}>
            <TextArea value={f.background} onChange={(e) => set("background", e.target.value)} placeholder="Mengapa usulan ini penting bagi warga?" />
          </Field>
          <Field label="Rumusan Solusi" required error={tried ? aerrs.solution : ""}>
            <TextArea value={f.solution} onChange={(e) => set("solution", e.target.value)} placeholder="Langkah atau solusi yang diusulkan..." />
          </Field>
          <DraftSaved savedAt={draft.savedAt} />

          {/* Penanda jelas bahwa aspirasi bersifat anonim */}
          <div className="flex items-start gap-2 rounded-xl border border-emerald/25 bg-emerald-soft/60 p-3 text-xs text-emerald">
            <Lock size={15} className="mt-0.5 shrink-0" />
            <span>
              <b>Usulan aspirasi bersifat anonim.</b> Nama dan identitas Anda tidak akan ditampilkan di papan aspirasi warga.
            </span>
          </div>

          <Button className="w-full" loading={busy} onClick={submit}>
            Terbitkan ke Papan Aspirasi
          </Button>
        </div>
      </Modal>

      {/* Pop-up Konfirmasi Sebelum Menyetujui Aspirasi (Sekali Saja) */}
      <Modal open={Boolean(confirmAsp)} onClose={() => setConfirmAsp(null)} title="Konfirmasi Dukungan Aspirasi">
        <div className="space-y-4">
          <p className="text-sm text-charcoal">
            Apakah Anda setuju mendukung aspirasi <b>"{confirmAsp?.title}"</b>?
          </p>
          <div className="rounded-xl bg-waspada-soft p-3 text-xs text-waspada">
            Tanda setuju hanya dapat diberikan <b>1 kali</b> dan tidak dapat diubah atau dibatalkan setelah dikonfirmasi.
          </div>
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" disabled={supporting} onClick={() => setConfirmAsp(null)}>
              Batal
            </Button>
            <Button className="flex-1" loading={supporting} onClick={confirmSupport}>
              <ThumbsUp size={15} /> Ya, Saya Setuju
            </Button>
          </div>
        </div>
      </Modal>

      <ActivityStrip scope="aspirasi" title="Jejak audit Aspirasi" refreshKey={actTick} />
    </div>
  );
}

// ============================================================================
// 3. TAB SURAT RESMI (Warga: Auto-fill DB, KK, Lainnya, Lampiran Privat, Revisi)
// ============================================================================

const LETTER_TYPES = [
  { key: "domisili", code: "SKet", label: "Surat Keterangan Domisili", needsAttachment: false, attachmentHint: "" },
  { key: "ktp_kk", code: "SPeng", label: "Surat Pengantar KTP/KK", needsAttachment: true, attachmentHint: "Lampirkan foto KK / KTP lama (JPG, PNG, WebP, atau PDF maks. 2 MB)" },
  { key: "skck", code: "SPeng", label: "Surat Pengantar SKCK", needsAttachment: true, attachmentHint: "Lampirkan foto KTP / KK (JPG, PNG, WebP, atau PDF maks. 2 MB)" },
  { key: "usaha", code: "SKet", label: "Surat Keterangan Usaha (SKU)", needsAttachment: true, attachmentHint: "Lampirkan foto tempat/bukti usaha (JPG, PNG, WebP, atau PDF maks. 2 MB)" },
  { key: "lainnya", code: "SKet", label: "Lainnya", needsAttachment: false, attachmentHint: "" },
] as const;

const LETTER_TONE: Record<string, "waspada" | "bahaya" | "aman" | "emerald" | "neutral"> = {
  DIAJUKAN: "waspada",
  DIPERIKSA: "emerald",
  PERLU_DIPERBAIKI: "bahaya",
  REVISI: "bahaya",
  DITOLAK: "bahaya",
  TERBIT: "aman",
  DICABUT: "bahaya",
};

const LETTER_LABEL: Record<string, string> = {
  DIAJUKAN: "Diajukan",
  DIPERIKSA: "Diperiksa",
  PERLU_DIPERBAIKI: "Perlu Diperbaiki",
  REVISI: "Perlu Diperbaiki",
  DITOLAK: "Ditolak",
  TERBIT: "Terbit",
  DICABUT: "Dicabut",
};

const ALLOWED_MIMES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
const MAX_ATT_BYTES = 2 * 1024 * 1024;

function SuratSection({
  lettersApi,
  searchQuery,
  actTick,
  onChanged,
}: {
  lettersApi: { data: any; loading: boolean; refetch: () => void };
  searchQuery: string;
  actTick: number;
  onChanged: () => void;
}) {
  const { data, loading } = lettersApi;
  const ctxApi = useApi<any>("/services/letters/form-context");
  const [open, setOpen] = useState(false);
  const [resubmitId, setResubmitId] = useState<number | null>(null);
  const [viewL, setViewL] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);

  const [f, setF] = useState<any>({
    typeKey: "domisili",
    customType: "",
    applicant_name: "",
    purpose: "",
    needed_date: "",
    notes: "",
    attachment_name: "",
    attachment_mime: "",
    attachment_data: "",
    keep_existing_attachment: false,
    data_confirmed: false,
  });

  const set = (k: string, v: any) => setF((p: any) => ({ ...p, [k]: v }));
  const me = ctxApi.data?.me;
  const members: string[] = ctxApi.data?.members ?? (me?.full_name ? [me.full_name] : []);

  useEffect(() => {
    if (me?.full_name && !f.applicant_name && !resubmitId) {
      set("applicant_name", me.full_name);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.full_name]);

  const draft = useDraft("surat_v2", f, setF, (v) => !v.purpose && !v.customType && !v.notes);
  const selectedType = LETTER_TYPES.find((t) => t.key === f.typeKey) ?? LETTER_TYPES[0];
  const resolvedTypeName = f.typeKey === "lainnya" ? String(f.customType ?? "").trim() : selectedType.label;

  const serrs = {
    customType: f.typeKey === "lainnya" && resolvedTypeName.length < 3 ? "Tuliskan jenis surat minimal 3 karakter." : "",
    purpose: String(f.purpose ?? "").trim().length < 5 ? "Keperluan wajib diisi (minimal 5 karakter)." : "",
    data_confirmed: !f.data_confirmed ? "Centang pernyataan kebenaran data terlebih dahulu." : "",
  };
  const sHasErr = !!(serrs.customType || serrs.purpose || serrs.data_confirmed);

  function openNewModal() {
    setResubmitId(null);
    setTried(false);
    setF({
      typeKey: "domisili",
      customType: "",
      applicant_name: me?.full_name ?? "",
      purpose: "",
      needed_date: "",
      notes: "",
      attachment_name: "",
      attachment_mime: "",
      attachment_data: "",
      keep_existing_attachment: false,
      data_confirmed: false,
    });
    setOpen(true);
  }

  function openResubmitModal(l: any) {
    const matched = LETTER_TYPES.find((t) => t.label.toLowerCase() === String(l.type ?? "").toLowerCase());
    setResubmitId(l.id);
    setTried(false);
    setF({
      typeKey: matched ? matched.key : "lainnya",
      customType: matched ? "" : l.type,
      applicant_name: l.applicant_name || me?.full_name || "",
      purpose: l.purpose || "",
      needed_date: l.needed_date || "",
      notes: l.notes || "",
      attachment_name: l.attachment_name || "",
      attachment_mime: l.attachment_mime || "",
      attachment_data: "",
      keep_existing_attachment: Boolean(l.has_attachment),
      data_confirmed: false,
    });
    setOpen(true);
  }

  function handleAttachmentChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!ALLOWED_MIMES.includes(file.type)) {
      toast.error("Format berkas tidak didukung. Hanya JPG, PNG, WebP, atau PDF.");
      return;
    }
    if (file.size > MAX_ATT_BYTES) {
      toast.error("Ukuran berkas melebihi batas maksimal 2 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setF((p: any) => ({
        ...p,
        attachment_name: file.name,
        attachment_mime: file.type,
        attachment_data: String(reader.result ?? ""),
        keep_existing_attachment: false,
      }));
    };
    reader.readAsDataURL(file);
  }

  async function submit() {
    setTried(true);
    if (sHasErr) return;
    setBusy(true);
    try {
      const payload: any = {
        code: selectedType.code,
        type: resolvedTypeName,
        applicant_name: f.applicant_name || me?.full_name,
        purpose: f.purpose.trim(),
        needed_date: f.needed_date || undefined,
        notes: f.notes?.trim() || undefined,
        data_confirmed: true,
      };
      if (selectedType.needsAttachment && f.attachment_data) {
        payload.attachment_name = f.attachment_name;
        payload.attachment_mime = f.attachment_mime;
        payload.attachment_data = f.attachment_data;
      } else if (resubmitId && f.keep_existing_attachment) {
        payload.keep_existing_attachment = true;
      }

      if (resubmitId) {
        await api(`/services/letters/${resubmitId}/resubmit`, { method: "PUT", body: payload });
        toast.success("Perbaikan pengajuan surat berhasil dikirim ulang.");
      } else {
        await api("/services/letters", { method: "POST", body: payload });
        draft.clear();
        toast.success("Permohonan surat terkirim.");
      }
      setTried(false);
      setOpen(false);
      setResubmitId(null);
      onChanged();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  const allLetters: any[] = data?.letters ?? [];
  const letters = allLetters.filter((l) =>
    matchesQuery(searchQuery, [l.number, l.type, l.applicant_name, l.purpose, l.notes, l.status]),
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-warmgray">Target penyelesaian pengajuan surat: maksimal <b>3 hari kerja</b>.</div>
        <Button onClick={openNewModal}><Mail size={16} /> Ajukan Surat</Button>
      </div>

      {/* Riwayat Surat Saya */}
      {loading ? (
        <Spinner />
      ) : (
        <div className="space-y-3">
          {letters.length === 0 && (
            <Card>
              <p className="text-center text-sm text-warmgray">
                {searchQuery ? "Tidak ada pengajuan surat yang cocok dengan pencarian Anda." : "Belum ada permohonan surat."}
              </p>
            </Card>
          )}
          {letters.map((l: any) => {
            const needsFix = l.status === "PERLU_DIPERBAIKI" || l.status === "REVISI";
            return (
              <Card key={l.id}>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={LETTER_TONE[l.status] ?? "neutral"}>{LETTER_LABEL[l.status] ?? l.status}</Badge>
                      {typeof l.working_days === "number" && (
                        <span className={cn("inline-flex items-center gap-1 text-[11px] font-medium", l.within_target ? "text-aman" : "text-bahaya")}>
                          <Clock size={11} /> {l.working_days} hari kerja (maks. 3)
                        </span>
                      )}
                    </div>
                    <h3 className="font-semibold text-charcoal">{l.type}</h3>
                    <div className="text-xs text-warmgray">
                      Untuk: <b className="text-charcoal">{l.applicant_name}</b> ·{" "}
                      {l.number ? <span className="num">No. {l.number}</span> : `Diajukan ${fmtDate(l.created_at)}`}
                    </div>
                    {l.status_reason && (needsFix || l.status === "DITOLAK" || l.status === "DICABUT") && (
                      <div className="rounded-lg bg-bahaya-soft px-2.5 py-1.5 text-xs text-bahaya">
                        <b>{l.status === "DITOLAK" ? "Alasan ditolak:" : l.status === "DICABUT" ? "Alasan dicabut:" : "Catatan perbaikan:"}</b> {l.status_reason}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {needsFix && (
                      <Button className="!px-3 !py-1.5 !text-xs" onClick={() => openResubmitModal(l)}>
                        <RefreshCw size={14} /> Perbaiki & Kirim Ulang
                      </Button>
                    )}
                    <Button variant="outline" className="!px-3 !py-1.5 !text-xs" onClick={() => setViewL(l)}>
                      <Mail size={14} /> Lihat
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Modal Form Pengajuan / Perbaikan Surat */}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={resubmitId ? "Perbaiki & Kirim Ulang Surat" : "Pengajuan Surat Resmi"}
        wide
      >
        <div className="space-y-3.5">
          {!resubmitId && (
            <DraftRestore
              show={draft.hasDraft && !f.purpose && !f.customType}
              savedAt={draft.savedAt}
              onRestore={draft.restore}
              onDiscard={draft.clear}
            />
          )}

          {/* Data otomatis dari database */}
          <div className="rounded-xl border border-hairline bg-cream/70 p-3 text-xs space-y-1">
            <div className="font-semibold text-charcoal">Data Pemohon (terisi otomatis dari database RT)</div>
            <div><span className="text-warmgray">Nama Pemohon:</span> <b className="text-charcoal">{f.applicant_name || me?.full_name || "-"}</b></div>
            <div><span className="text-warmgray">Alamat:</span> <span className="text-charcoal">{me?.address || "-"}</span></div>
          </div>

          <Field label="Jenis Dokumen" required>
            <Select
              value={f.typeKey}
              onChange={(e) => set("typeKey", e.target.value)}
            >
              {LETTER_TYPES.map((t) => (
                <option key={t.key} value={t.key}>{t.label}</option>
              ))}
            </Select>
          </Field>

          {f.typeKey === "lainnya" && (
            <Field label="Sebutkan Jenis Surat Lainnya" required error={tried ? serrs.customType : ""}>
              <TextInput
                value={f.customType}
                onChange={(e) => set("customType", e.target.value)}
                placeholder="Contoh: Surat Keterangan Belum Menikah"
              />
            </Field>
          )}

          <Field label="Nama Pemohon" required hint="Pilih diri sendiri atau anggota keluarga yang tercatat di KK Anda">
            <Select
              value={f.applicant_name}
              onChange={(e) => set("applicant_name", e.target.value)}
            >
              {members.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </Select>
          </Field>

          <Field label="Keperluan / Tujuan" required error={tried ? serrs.purpose : ""}>
            <TextArea
              value={f.purpose}
              onChange={(e) => set("purpose", e.target.value)}
              placeholder="Contoh: Pengurusan pembukaan rekening bank / perpanjangan KTP"
            />
          </Field>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Tanggal Dibutuhkan">
              <TextInput type="date" value={f.needed_date} onChange={(e) => set("needed_date", e.target.value)} />
            </Field>
            <Field label="Catatan Tambahan (opsional)">
              <TextInput value={f.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Keterangan tambahan untuk Ketua RT" />
            </Field>
          </div>

          {/* Lampiran hanya muncul bila jenis surat memerlukannya */}
          {selectedType.needsAttachment && (
            <Field label="Lampiran Berkas Pendukung (Akses Privat)" hint={selectedType.attachmentHint}>
              <div className="space-y-2">
                <label className="flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-hairline bg-white px-3 py-2 text-xs font-semibold text-charcoal hover:border-emerald/50">
                  <Paperclip size={15} className="text-emerald" />
                  <span>{f.attachment_name ? `Berkas terpilih: ${f.attachment_name}` : "Pilih Berkas (JPG/PNG/WebP/PDF, maks. 2 MB)"}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    className="hidden"
                    onChange={handleAttachmentChange}
                  />
                </label>
                {f.attachment_name && (
                  <button
                    type="button"
                    onClick={() => setF((p: any) => ({ ...p, attachment_name: "", attachment_mime: "", attachment_data: "", keep_existing_attachment: false }))}
                    className="text-xs font-semibold text-bahaya hover:underline"
                  >
                    Hapus lampiran
                  </button>
                )}
              </div>
            </Field>
          )}

          {/* Centang pernyataan kebenaran data */}
          <div>
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-hairline bg-cream/50 p-3 text-xs text-charcoal sm:text-sm">
              <input
                type="checkbox"
                checked={Boolean(f.data_confirmed)}
                onChange={(e) => set("data_confirmed", e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-emerald"
              />
              <span><b>Data ini benar.</b> Saya menyatakan informasi pada pengajuan surat ini sesuai kondisi sebenarnya.</span>
            </label>
            {tried && serrs.data_confirmed && <p className="mt-1 text-xs text-bahaya">{serrs.data_confirmed}</p>}
          </div>

          {!resubmitId && <DraftSaved savedAt={draft.savedAt} />}

          <Button className="w-full" loading={busy} onClick={submit}>
            {resubmitId ? "Kirim Ulang Pengajuan" : "Kirim Pengajuan"}
          </Button>

          {/* Keterangan tindak lanjut Ketua RT via WhatsApp */}
          <p className="rounded-xl bg-cream px-3 py-2.5 text-center text-xs leading-relaxed text-warmgray">
            <ShieldCheck size={13} className="mr-1 inline text-emerald" />
            Pengajuan surat akan ditindaklanjuti oleh <b>Ketua RT melalui WhatsApp</b> apabila diperlukan konfirmasi detail tambahan.
          </p>
        </div>
      </Modal>

      {viewL && <LetterView letter={viewL} onClose={() => setViewL(null)} />}

      <ActivityStrip scope="surat" title="Jejak audit Surat" refreshKey={actTick} />
    </div>
  );
}
