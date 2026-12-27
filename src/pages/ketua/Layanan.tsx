import { useMemo, useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Mail, Clock, CheckCircle2, UserPlus, FileCheck2, ChevronRight, History,
  Phone, MapPin, ChevronDown, User, Eye, Ban, ShieldAlert, Paperclip,
  Filter, Camera, ArrowUpDown, Lock, FileText, Download, ThumbsUp,
} from "lucide-react";
import { useApi, fmtDate } from "../../lib/useApi";
import { api } from "../../api/client";
import {
  Card, SectionTitle, Spinner, ErrorState, Badge, Button, Modal, ConfirmModal, Field,
  TextInput, TextArea, Select, FilterDropdown, cn,
} from "../../components/ui";
import { ActivityStrip } from "../../components/ActivityStrip";
import { LetterView } from "../../components/LetterView";
import { PhotoInput } from "../../components/PhotoInput";
import { toast } from "../../store/toast";

const REPORT_TONE: Record<string, "neutral" | "waspada" | "aman" | "emerald"> = {
  TERKIRIM: "neutral",
  DIBACA: "emerald",
  VERIFIKASI: "emerald",
  DIPROSES: "waspada",
  SELESAI: "aman",
};

const REPORT_LABEL: Record<string, string> = {
  TERKIRIM: "Terkirim",
  DIBACA: "Dibaca Pak RT",
  VERIFIKASI: "Dibaca Pak RT",
  DIPROSES: "Diproses",
  SELESAI: "Selesai",
};

const URGENCY_LABEL: Record<string, string> = {
  RENDAH: "Rendah",
  SEDANG: "Sedang",
  TINGGI: "Tinggi",
  DARURAT: "Darurat",
};

const ASPIRATION_TONE: Record<string, "neutral" | "waspada" | "aman" | "emerald"> = {
  DITAMPUNG: "neutral",
  DIBAHAS: "waspada",
  DIADOPSI: "aman",
  DIARSIPKAN: "neutral",
};

const ASPIRATION_LABEL: Record<string, string> = {
  DITAMPUNG: "Belum Ditindaklanjuti",
  DIBAHAS: "Dibahas Rapat",
  DIADOPSI: "Diadopsi RT",
  DIARSIPKAN: "Diarsipkan",
};

const ASPIRATION_DETAIL: Record<string, string> = {
  DITAMPUNG: "Menunggu tanggapan dan tindak lanjut Ketua RT",
  DIBAHAS: "Masuk agenda pembahasan rapat RT",
  DIADOPSI: "Disetujui untuk direalisasikan dalam program RT",
  DIARSIPKAN: "Sudah ditinjau dan disimpan dalam arsip aspirasi",
};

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

function isImageSrc(val?: string | null) {
  if (!val) return false;
  return val.startsWith("data:") || val.startsWith("/") || val.startsWith("http");
}

function defaultEstimateDate() {
  const d = new Date(Date.now() + 3 * 86400000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function reportStatusSummary(r: any): { headline: string; sub?: string } {
  if (r.status === "SELESAI") {
    const doneDate = r.closed_at ? fmtDate(r.closed_at) : fmtDate(r.latest_at || r.created_at);
    return {
      headline: `Selesai pada ${doneDate}${r.pj ? ` · PJ: ${r.pj}` : ""}`,
      sub: r.latest_note || "Aduan telah diselesaikan oleh pengurus RT.",
    };
  }
  if (r.status === "DIPROSES") {
    return {
      headline: `Diproses oleh ${r.pj || "Pengurus RT"}${r.estimated_done_at ? ` · Estimasi selesai ${r.estimated_done_at}` : ""}`,
      sub: r.latest_note || "Sedang dalam penanganan lapangan.",
    };
  }
  if (r.status === "DIBACA" || r.status === "VERIFIKASI") {
    const readStr = r.read_at ? fmtDate(r.read_at) : fmtDate(r.latest_at || r.created_at);
    return {
      headline: `Sudah dibaca Pak RT (${readStr})`,
      sub: "Tahap berikutnya: tetapkan Penanggung Jawab (PJ) & estimasi selesai.",
    };
  }
  return {
    headline: `Menunggu dibaca Ketua RT · Masuk ${fmtDate(r.created_at)}`,
    sub: "Ketuk kartu untuk membaca detail aduan dan memulai tindak lanjut.",
  };
}

export default function KetuaLayanan() {
  const [params, setParams] = useSearchParams();
  const validTab = (v: string | null): "reports" | "aspirasi" | "surat" =>
    v === "aspirasi" || v === "surat" ? v : "reports";
  const [tab, setTab] = useState<"reports" | "aspirasi" | "surat">(() => validTab(params.get("tab")));
  const [focusTicket, setFocusTicket] = useState<string | null>(params.get("ticket"));
  const [lateFirst, setLateFirst] = useState<boolean>(params.get("sort") === "late");
  const [actTick, setActTick] = useState(0);

  useEffect(() => {
    const t = params.get("tab");
    const tk = params.get("ticket");
    const srt = params.get("sort");
    if (t) setTab(validTab(t));
    if (tk) setFocusTicket(tk);
    if (srt === "late") setLateFirst(true);
  }, [params]);

  function switchTab(next: "reports" | "aspirasi" | "surat") {
    setTab(next);
    const p = new URLSearchParams(params);
    p.set("tab", next);
    p.delete("ticket");
    if (next !== "reports") p.delete("sort");
    setParams(p, { replace: true });
  }

  const auditScope = tab === "reports" ? "laporan" : tab === "aspirasi" ? "aspirasi" : "surat";
  const auditTitle =
    tab === "reports"
      ? "Jejak audit Aduan"
      : tab === "aspirasi"
        ? "Jejak audit Aspirasi"
        : "Jejak audit Surat Resmi";

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-charcoal">Tindak Lanjut Layanan</h1>

      <div className="grid grid-cols-3 gap-1 rounded-xl bg-white p-1 shadow-[0_1px_2px_rgba(28,33,30,0.04)]">
        {([
          ["reports", "Aduan"],
          ["aspirasi", "Aspirasi"],
          ["surat", "Surat Resmi"],
        ] as const).map(([k, l]) => (
          <button
            key={k}
            type="button"
            onClick={() => switchTab(k)}
            className={cn(
              "min-h-[40px] rounded-lg px-2 py-2 text-xs font-semibold transition sm:text-sm",
              tab === k ? "bg-emerald text-white shadow-sm" : "text-warmgray hover:text-charcoal",
            )}
          >
            {l}
          </button>
        ))}
      </div>

      {tab === "reports" && (
        <Reports
          focusTicket={focusTicket}
          lateFirst={lateFirst}
          onToggleLateFirst={() => setLateFirst((v) => !v)}
          onFocused={() => setFocusTicket(null)}
          onActivity={() => setActTick((n) => n + 1)}
        />
      )}
      {tab === "aspirasi" && <Aspirasi onActivity={() => setActTick((n) => n + 1)} />}
      {tab === "surat" && <Surat onActivity={() => setActTick((n) => n + 1)} />}

      <ActivityStrip scope={auditScope} title={auditTitle} refreshKey={`${tab}-${actTick}`} />
    </div>
  );
}

// ============================================================================
// 1. TAB ADUAN (Selaras 4 tahap Warga + Detail Status di setiap kartu)
// ============================================================================

function Reports({
  focusTicket,
  lateFirst = false,
  onToggleLateFirst,
  onFocused,
  onActivity,
}: {
  focusTicket?: string | null;
  lateFirst?: boolean;
  onToggleLateFirst?: () => void;
  onFocused?: () => void;
  onActivity: () => void;
}) {
  const { data, loading, error, refetch } = useApi<any>("/services/reports");
  const [cat, setCat] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [view, setView] = useState<any>(null);
  const [showHistory, setShowHistory] = useState(true);

  const reports: any[] = data?.reports ?? [];
  useEffect(() => {
    if (focusTicket && reports.length) {
      const r = reports.find((x) => x.ticket_code === focusTicket);
      if (r) {
        setView(r);
        onFocused?.();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusTicket, data]);

  const cats = useMemo(() => Array.from(new Set(reports.map((r) => r.category))), [reports]);
  const stats = useMemo(() => {
    const by = (ks: string[]) => reports.filter((r) => ks.includes(r.status)).length;
    const total = reports.length || 1;
    return {
      total: reports.length,
      menunggu: by(["TERKIRIM", "DIBACA", "VERIFIKASI"]),
      diproses: by(["DIPROSES"]),
      selesai: by(["SELESAI"]),
      pct: Math.round((by(["SELESAI"]) / total) * 100),
    };
  }, [reports]);

  if (loading) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={refetch} />;

  const matchFilters = (r: any) => {
    if (cat && r.category !== cat) return false;
    if (statusFilter === "MENUNGGU" && !["TERKIRIM", "DIBACA", "VERIFIKASI"].includes(r.status)) return false;
    if (statusFilter && statusFilter !== "MENUNGGU" && r.status !== statusFilter) return false;
    return true;
  };

  const lateRank = (r: any) => (r.is_late_7d || r.slaState === "RED" ? 0 : r.slaState === "AMBER" ? 1 : 2);
  const active = reports
    .filter((r) => r.status !== "SELESAI" && matchFilters(r))
    .sort((a, b) => (lateFirst ? lateRank(a) - lateRank(b) || a.created_at - b.created_at : b.created_at - a.created_at));
  const done = reports
    .filter((r) => r.status === "SELESAI" && matchFilters(r))
    .sort((a, b) => (b.closed_at ?? b.created_at) - (a.closed_at ?? a.created_at));

  const Row = ({ r }: { r: any }) => {
    const summary = reportStatusSummary(r);
    const isDone = r.status === "SELESAI";
    const days = typeof r.duration_days === "number" ? r.duration_days : 0;
    return (
      <Card className="!p-4 transition hover:border-emerald/40">
        <button type="button" onClick={() => setView(r)} className="flex w-full items-start justify-between gap-3 text-left">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="num text-xs font-semibold text-warmgray">{r.ticket_code}</span>
              <Badge tone={REPORT_TONE[r.status] ?? "neutral"}>{REPORT_LABEL[r.status] ?? r.status}</Badge>
              <Badge tone={r.urgency === "DARURAT" ? "bahaya" : r.urgency === "TINGGI" ? "waspada" : "neutral"}>
                {URGENCY_LABEL[r.urgency] ?? r.urgency}
              </Badge>
              {isDone ? (
                <span className={cn("inline-flex items-center gap-1 text-[11px] font-semibold", r.on_time_7d ? "text-aman" : "text-bahaya")}>
                  <CheckCircle2 size={12} /> Selesai {days} hari{r.on_time_7d ? " (tepat waktu)" : " (> 7 hari)"}
                </span>
              ) : (
                <span className={cn("inline-flex items-center gap-1 text-[11px] font-semibold", days > 7 ? "text-bahaya" : "text-warmgray")}>
                  <Clock size={12} /> {days > 7 ? `Lewat 7 hari (${days} hari)` : `Berjalan ${days} hari`}
                </span>
              )}
            </div>

            <div>
              <h3 className="text-sm font-bold leading-snug text-charcoal sm:text-base">{r.title}</h3>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-warmgray">
                <span>{r.category}</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1"><MapPin size={11} /> {r.location}</span>
                <span>·</span>
                <span>{r.anonymous ? "Pelapor Anonim" : r.reporter_name ? `Pelapor: ${r.reporter_name}` : fmtDate(r.created_at)}</span>
              </div>
            </div>

            {/* Kotak Detail Status — selalu tampil pada setiap kartu aktif & riwayat */}
            <div className="rounded-xl bg-cream/85 px-3 py-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-1.5 font-semibold text-charcoal">
                <span>{summary.headline}</span>
                {isDone && r.has_final_photo && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-aman">
                    <Camera size={11} /> Foto bukti terlampir
                  </span>
                )}
              </div>
              {summary.sub && <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-warmgray">{summary.sub}</p>}
            </div>
          </div>
          <ChevronRight size={18} className="mt-1 shrink-0 text-warmgray" />
        </button>
      </Card>
    );
  };

  const SB = ({ label, value, pct, tone }: any) => (
    <Card className="!p-3.5 sm:!p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs text-warmgray">{label}</span>
        <span className="num text-lg font-bold text-charcoal">{value}</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-hairline">
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: tone }} />
      </div>
    </Card>
  );

  return (
    <>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
        <SB label="Total" value={stats.total} pct={100} tone="#5d6560" />
        <SB label="Menunggu" value={stats.menunggu} pct={stats.total ? (stats.menunggu / stats.total) * 100 : 0} tone="#c47d18" />
        <SB label="Diproses" value={stats.diproses} pct={stats.total ? (stats.diproses / stats.total) * 100 : 0} tone="#175b49" />
        <SB label={`Selesai (${stats.pct}%)`} value={stats.selesai} pct={stats.pct} tone="#1b7a5a" />
      </div>

      {/* Filter Dropdown Visual Jelas */}
      <div className="flex flex-wrap items-center gap-2">
        <FilterDropdown
          icon={<Filter size={14} />}
          ariaLabel="Filter kategori aduan"
          value={cat}
          onChange={setCat}
        >
          <option value="">Kategori: Semua</option>
          {cats.map((c) => <option key={c} value={c}>Kategori: {c}</option>)}
        </FilterDropdown>

        <FilterDropdown
          icon={<Filter size={14} />}
          ariaLabel="Filter status aduan"
          value={statusFilter}
          onChange={setStatusFilter}
        >
          <option value="">Status: Semua</option>
          <option value="TERKIRIM">Status: Terkirim</option>
          <option value="DIBACA">Status: Dibaca Pak RT</option>
          <option value="DIPROSES">Status: Diproses</option>
          <option value="SELESAI">Status: Selesai</option>
        </FilterDropdown>

        {onToggleLateFirst && (
          <button
            type="button"
            onClick={onToggleLateFirst}
            className={cn(
              "inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold shadow-[0_1px_2px_rgba(23,91,73,0.06)] transition",
              lateFirst
                ? "border-terracotta bg-bahaya-soft text-bahaya"
                : "border-emerald/25 bg-white text-charcoal hover:border-emerald/60 hover:bg-emerald-soft/15",
            )}
          >
            <ArrowUpDown size={13} />
            {lateFirst ? "Aduan Terlambat di Atas (Aktif)" : "Urutkan Terlambat di Atas"}
          </button>
        )}
      </div>

      {/* Bagian Aktif: HANYA judul Perlu Ditangani (jumlah) tanpa subjudul prioritas SLA */}
      {statusFilter !== "SELESAI" && (
        <div className="space-y-3">
          <SectionTitle title={`Perlu Ditangani (${active.length})`} />
          {active.map((r) => <Row key={r.id} r={r} />)}
          {active.length === 0 && (
            <Card>
              <p className="text-center text-sm text-warmgray">Tidak ada aduan aktif pada filter ini.</p>
            </Card>
          )}
        </div>
      )}

      {/* Bagian Bawah: Riwayat Selesai */}
      {done.length > 0 && (
        <div className="space-y-3 pt-1">
          <button
            type="button"
            onClick={() => setShowHistory((s) => !s)}
            className="flex w-full items-center gap-2 rounded-xl border border-hairline bg-white px-4 py-3 text-sm font-semibold text-charcoal transition hover:border-emerald/40"
          >
            <History size={16} className="text-emerald" />
            <span>Riwayat Selesai ({done.length})</span>
            <ChevronDown size={16} className={cn("ml-auto text-warmgray transition", showHistory && "rotate-180")} />
          </button>
          {showHistory && <div className="space-y-3">{done.map((r) => <Row key={r.id} r={r} />)}</div>}
        </div>
      )}

      {view && (
        <ReportDetail
          report={view}
          onClose={() => setView(null)}
          onChanged={() => {
            refetch();
            onActivity();
          }}
        />
      )}
    </>
  );
}

/** Workspace lengkap penanganan satu aduan: Terkirim -> Dibaca Pak RT -> Diproses (PJ & Estimasi) -> Selesai + Foto. */
function ReportDetail({ report, onClose, onChanged }: { report: any; onClose: () => void; onChanged: () => void }) {
  const { data, loading, refetch } = useApi<any>(`/services/reports/track/${report.ticket_code}`, [report.ticket_code]);
  const committee = useApi<any>("/services/committee");
  const [mode, setMode] = useState<"" | "assign" | "progress" | "close">("");
  const [busy, setBusy] = useState(false);
  const [localAuditTick, setLocalAuditTick] = useState(0);

  const [pjId, setPjId] = useState("");
  const [estDate, setEstDate] = useState(defaultEstimateDate);
  const [assignNote, setAssignNote] = useState("");
  const [pNote, setPNote] = useState("");
  const [pPhoto, setPPhoto] = useState("");
  const [cDecision, setCDecision] = useState("");
  const [cPhoto, setCPhoto] = useState("");
  const [cPin, setCPin] = useState("");

  function reload() {
    refetch();
    setLocalAuditTick((n) => n + 1);
    onChanged();
  }

  async function doMarkRead() {
    setBusy(true);
    try {
      await api(`/services/reports/${report.id}/read`, { method: "POST" });
      toast.success("Aduan ditandai sudah dibaca Ketua RT.");
      reload();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function doAssign() {
    const pj = committee.data?.committee.find((c: any) => String(c.id) === pjId);
    if (!pj) { toast.error("Pilih seksi/PJ"); return; }
    if (!estDate) { toast.error("Estimasi tanggal selesai wajib diisi"); return; }
    setBusy(true);
    try {
      await api(`/services/reports/${report.id}/assign`, {
        method: "POST",
        body: { pj: `${pj.name} (${pj.role})`, pj_wa: pj.wa, estimated_done_at: estDate, note: assignNote },
      });
      toast.success("PJ & estimasi selesai ditetapkan.");
      setMode("");
      setAssignNote("");
      reload();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function doProgress() {
    if (!pPhoto) { toast.error("Foto bukti progres wajib"); return; }
    setBusy(true);
    try {
      await api(`/services/reports/${report.id}/progress`, { method: "POST", body: { note: pNote, photo: pPhoto } });
      toast.success("Progres dipublikasikan ke warga.");
      setMode("");
      setPNote("");
      setPPhoto("");
      reload();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function doClose() {
    if (!cPhoto) { toast.error("Foto kondisi akhir wajib"); return; }
    setBusy(true);
    try {
      await api(`/services/reports/${report.id}/close`, { method: "POST", pin: cPin, body: { decision: cDecision, photo: cPhoto } });
      toast.success("Aduan selesai & bukti foto tersimpan.");
      setMode("");
      setCPin("");
      reload();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  const r = data?.report;
  const elapsedDays = r
    ? Math.max(0, Math.ceil((((r.status === "SELESAI" && r.closed_at ? r.closed_at : Date.now()) - r.created_at) / 86_400_000)))
    : 0;
  const targetRatio = Math.min(1, elapsedDays / 7);
  const targetState = r?.status === "SELESAI"
    ? (elapsedDays <= 7 ? "GREEN" : "RED")
    : elapsedDays > 7
      ? "RED"
      : elapsedDays >= 5
        ? "AMBER"
        : "GREEN";

  return (
    <Modal open onClose={onClose} title="Penanganan Aduan" wide>
      {loading || !r ? (
        <Spinner />
      ) : (
        <div className="space-y-4">
          {/* Header Aduan */}
          <div className="rounded-xl bg-cream p-4 space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="num text-xs font-bold text-emerald">{r.ticket_code}</span>
              <Badge tone={REPORT_TONE[r.status] ?? "neutral"}>{REPORT_LABEL[r.status] ?? r.status}</Badge>
              <Badge tone={r.urgency === "DARURAT" ? "bahaya" : r.urgency === "TINGGI" ? "waspada" : "neutral"}>{URGENCY_LABEL[r.urgency] ?? r.urgency}</Badge>
              {r.anonymous ? <Badge tone="neutral">Anonim</Badge> : null}
            </div>
            <h3 className="text-base font-bold text-charcoal sm:text-lg">{r.title}</h3>
            <p className="text-xs leading-relaxed text-warmgray sm:text-sm">{r.chronology}</p>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-warmgray">
              <span className="flex items-center gap-1"><MapPin size={12} /> {r.location}</span>
              <span className="flex items-center gap-1"><Clock size={12} /> Diajukan {fmtDate(r.created_at)}</span>
              {!r.anonymous && r.reporter_name && (
                <span className="flex items-center gap-1"><User size={12} /> Pelapor: {r.reporter_name}</span>
              )}
              {!r.anonymous && r.wa && (
                <a href={`https://wa.me/${r.wa.replace(/^0/, "62")}`} target="_blank" rel="noreferrer" className="flex items-center gap-1 font-medium text-emerald hover:underline">
                  <Phone size={12} /> WA {r.wa}
                </a>
              )}
            </div>
            {r.case_details && Object.keys(r.case_details).length > 0 && (
              <div className="grid grid-cols-1 gap-1.5 rounded-lg bg-white p-2.5 text-xs sm:grid-cols-2">
                {Object.entries(r.case_details).map(([k, v]) => (
                  <div key={k}>
                    <span className="capitalize text-warmgray">{k.replace(/_/g, " ")}: </span>
                    <span className="font-medium text-charcoal">{String(v)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 4 Tahap Penanganan (100% selaras sisi Warga) */}
          <div className="grid grid-cols-4 gap-1.5 text-center text-[10px] font-semibold">
            {[
              { key: "TERKIRIM", label: "Terkirim", done: true },
              {
                key: "DIBACA",
                label: "Dibaca Pak RT",
                done: Boolean(r.read_at) || ["DIBACA", "VERIFIKASI", "DIPROSES", "SELESAI"].includes(r.status),
              },
              { key: "DIPROSES", label: "Diproses PJ", done: ["DIPROSES", "SELESAI"].includes(r.status) },
              { key: "SELESAI", label: "Selesai", done: r.status === "SELESAI" },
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

          {/* Target Penyelesaian 7 Hari */}
          <div className="rounded-xl border border-hairline p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-charcoal">Target Penyelesaian (Maks. 7 Hari)</span>
              <Badge tone={targetState === "RED" ? "bahaya" : targetState === "AMBER" ? "waspada" : "aman"}>
                {r.status === "SELESAI"
                  ? elapsedDays <= 7
                    ? `Selesai ${elapsedDays} hari (Tepat Waktu)`
                    : `Selesai ${elapsedDays} hari (> 7 hari)`
                  : elapsedDays > 7
                    ? `Lewat batas (${elapsedDays} hari)`
                    : `Berjalan ${elapsedDays} dari 7 hari`}
              </Badge>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-hairline">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.max(8, Math.round(targetRatio * 100))}%`,
                  background: targetState === "RED" ? "#b84a39" : targetState === "AMBER" ? "#c47d18" : "#1b7a5a",
                }}
              />
            </div>
          </div>

          {/* PJ card + Estimasi selesai */}
          {(r.pj || r.estimated_done_at) && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-emerald/30 bg-emerald-soft/40 p-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald text-white"><User size={18} /></div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-charcoal">{r.pj || "Pengurus RT"}</div>
                <div className="text-xs text-warmgray">
                  Penanggung Jawab lapangan{r.estimated_done_at ? ` · Estimasi selesai: ${r.estimated_done_at}` : ""}
                </div>
              </div>
              {r.pj_wa && (
                <a href={`https://wa.me/${r.pj_wa.replace(/^0/, "62")}`} target="_blank" rel="noreferrer">
                  <Button variant="outline" className="!px-3 !py-1.5 !text-xs"><Phone size={13} /> Hubungi PJ</Button>
                </a>
              )}
            </div>
          )}

          {/* Timeline Penanganan */}
          <div>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-warmgray">Tahapan Penanganan</div>
            <div className="space-y-4 border-l-2 border-emerald-soft pl-4">
              {data.timeline.map((t: any, i: number) => (
                <div key={i} className="relative">
                  <span className="absolute -left-[22px] top-1 h-3 w-3 rounded-full bg-emerald ring-4 ring-emerald-soft" />
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-charcoal">{REPORT_LABEL[t.status] ?? t.status}</span>
                    <span className="text-[10px] text-warmgray">tahap {i + 1}</span>
                  </div>
                  <div className="text-xs text-warmgray sm:text-sm">{t.note}</div>
                  {isImageSrc(t.photo) && (
                    <img src={t.photo} alt="bukti" className="mt-2 h-36 rounded-xl border border-hairline object-cover" />
                  )}
                  <div className="text-[11px] text-warmgray">{new Date(t.created_at).toLocaleString("id-ID")}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Aksi Pak RT */}
          {r.status !== "SELESAI" && mode === "" && (
            <div className="flex flex-wrap gap-2 border-t border-hairline pt-4">
              {r.status === "TERKIRIM" && (
                <Button loading={busy} onClick={doMarkRead}>
                  <Eye size={14} /> Tandai Dibaca Pak RT
                </Button>
              )}
              {r.status !== "DIPROSES" ? (
                <Button variant={r.status === "TERKIRIM" ? "outline" : "primary"} onClick={() => setMode("assign")}>
                  <UserPlus size={14} /> Tetapkan PJ & Estimasi
                </Button>
              ) : (
                <>
                  <Button variant="outline" onClick={() => setMode("progress")}>+ Perbarui Progres</Button>
                  <Button onClick={() => setMode("close")}><CheckCircle2 size={14} /> Selesaikan Aduan</Button>
                </>
              )}
            </div>
          )}

          {mode === "assign" && (
            <div className="space-y-3 rounded-xl border border-hairline p-4">
              <div className="text-sm font-semibold text-charcoal">Tetapkan Penanggung Jawab & Estimasi Selesai</div>
              <Field label="Pilih Seksi / Pengurus" required>
                <Select value={pjId} onChange={(e) => setPjId(e.target.value)}>
                  <option value="">— pilih —</option>
                  {committee.data?.committee.map((c: any) => <option key={c.id} value={c.id}>{c.role} — {c.name}</option>)}
                </Select>
              </Field>
              {pjId && (
                <div className="flex items-center gap-1.5 rounded-lg bg-emerald-soft p-2.5 text-xs text-emerald">
                  <Phone size={12} /> Kontak otomatis: {committee.data.committee.find((c: any) => String(c.id) === pjId)?.wa}
                </div>
              )}
              <Field label="Estimasi Tanggal Selesai" required>
                <TextInput type="date" value={estDate} onChange={(e) => setEstDate(e.target.value)} />
              </Field>
              <Field label="Instruksi Awal (opsional)">
                <TextArea value={assignNote} onChange={(e) => setAssignNote(e.target.value)} placeholder="Rencana tindakan untuk PJ..." />
              </Field>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setMode("")}>Batal</Button>
                <Button className="flex-1" loading={busy} disabled={!pjId || !estDate} onClick={doAssign}>Tetapkan & Beri Tahu Warga</Button>
              </div>
            </div>
          )}

          {mode === "progress" && (
            <div className="space-y-3 rounded-xl border border-hairline p-4">
              <div className="text-sm font-semibold text-charcoal">Perbarui Progres (dengan foto bukti)</div>
              <Field label="Catatan Progres" required><TextArea value={pNote} onChange={(e) => setPNote(e.target.value)} /></Field>
              <Field label="Foto Bukti Penanganan" required><PhotoInput value={pPhoto} onChange={setPPhoto} label="Unggah foto progres" /></Field>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setMode("")}>Batal</Button>
                <Button className="flex-1" loading={busy} disabled={pNote.length < 2 || !pPhoto} onClick={doProgress}>Publikasikan ke Warga</Button>
              </div>
            </div>
          )}

          {mode === "close" && (
            <div className="space-y-3 rounded-xl border border-hairline p-4">
              <div className="text-sm font-semibold text-charcoal">Selesaikan Aduan (bukti foto wajib)</div>
              <Field label="Foto Kondisi Akhir" required><PhotoInput value={cPhoto} onChange={setCPhoto} label="Unggah foto hasil akhir" /></Field>
              <Field label="Pernyataan Keputusan Resmi" required><TextArea value={cDecision} onChange={(e) => setCDecision(e.target.value)} /></Field>
              <Field label="PIN Otorisasi Ketua RT (6 digit)" required>
                <TextInput
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={cPin}
                  onChange={(e) => setCPin(e.target.value.replace(/\D/g, ""))}
                  className="num tracking-[0.3em]"
                />
              </Field>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setMode("")}>Batal</Button>
                <Button className="flex-1" loading={busy} disabled={cDecision.length < 3 || !cPhoto || cPin.length !== 6} onClick={doClose}>Selesaikan Aduan</Button>
              </div>
            </div>
          )}

          {/* Jejak Audit khusus tiket aduan ini langsung di dalam form tindak lanjut */}
          <ActivityStrip
            scope="laporan"
            target={r.ticket_code}
            title="Jejak audit tindak lanjut aduan ini"
            refreshKey={`${r.ticket_code}-${localAuditTick}`}
            defaultOpen
            compact
          />
        </div>
      )}
    </Modal>
  );
}

// ============================================================================
// 2. TAB ASPIRASI (Belum Ditindaklanjuti di atas, Riwayat di bagian bawah)
// ============================================================================

function Aspirasi({ onActivity }: { onActivity: () => void }) {
  const { data, loading, error, refetch } = useApi<any>("/services/aspirations");
  const [cat, setCat] = useState("");
  const [edit, setEdit] = useState<any>(null);
  const [confirmSave, setConfirmSave] = useState(false);
  const [status, setStatus] = useState("DIBAHAS");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [showHistory, setShowHistory] = useState(true);

  const allAspirations: any[] = data?.aspirations ?? [];
  const cats = useMemo(() => Array.from(new Set(allAspirations.map((a) => a.category))), [allAspirations]);

  if (loading) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={refetch} />;

  const filtered = allAspirations.filter((a) => !cat || a.category === cat);
  const pending = filtered.filter((a) => a.status === "DITAMPUNG");
  const handled = filtered.filter((a) => a.status !== "DITAMPUNG");

  async function save() {
    setBusy(true);
    try {
      await api(`/services/aspirations/${edit.id}/status`, { method: "POST", body: { status, note } });
      toast.success("Aspirasi diperbarui & warga diberi tahu.");
      setConfirmSave(false);
      setEdit(null);
      setNote("");
      refetch();
      onActivity();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  const AspirationCard = ({ a, isHistory }: { a: any; isHistory?: boolean }) => (
    <Card className="!p-4">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone="emerald">{a.category}</Badge>
            <Badge tone={ASPIRATION_TONE[a.status] ?? "neutral"}>{ASPIRATION_LABEL[a.status] ?? a.status}</Badge>
            <span className="inline-flex items-center gap-1 rounded-full bg-cream px-2 py-0.5 text-[11px] font-semibold text-charcoal">
              <ThumbsUp size={11} className="text-emerald" /> {a.supports} setuju
            </span>
          </div>
          <span className="text-[11px] text-warmgray">{fmtDate(a.created_at)}</span>
        </div>

        <div>
          <h3 className="text-sm font-bold leading-snug text-charcoal sm:text-base">{a.title}</h3>
          <p className="mt-1 text-xs leading-relaxed text-warmgray">{a.background}</p>
          {a.solution && (
            <p className="mt-1 text-xs text-charcoal/85">
              <span className="font-semibold text-warmgray">Usulan solusi:</span> {a.solution}
            </p>
          )}
        </div>

        {/* Detail Status Aspirasi */}
        <div className="rounded-xl bg-cream/85 px-3 py-2 text-xs">
          <div className="font-semibold text-charcoal">
            {ASPIRATION_DETAIL[a.status] ?? a.status}
            {a.updated_at ? ` · Diperbarui ${fmtDate(a.updated_at)}` : ""}
          </div>
          {a.response_note && (
            <p className="mt-0.5 text-[11px] text-warmgray">Catatan Ketua RT: {a.response_note}</p>
          )}
        </div>

        <div className="flex justify-end border-t border-hairline/70 pt-2.5">
          <Button
            variant={isHistory ? "outline" : "primary"}
            className="w-full !px-3.5 !py-2 !text-xs sm:w-auto"
            onClick={() => {
              setEdit(a);
              setStatus(a.status === "DITAMPUNG" ? "DIBAHAS" : a.status);
              setNote(a.response_note ?? "");
            }}
          >
            {isHistory ? "Ubah Tindak Lanjut" : "Tindak Lanjut"}
          </Button>
        </div>
      </div>
    </Card>
  );

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <FilterDropdown
          icon={<Filter size={14} />}
          ariaLabel="Filter kategori aspirasi"
          value={cat}
          onChange={setCat}
        >
          <option value="">Kategori: Semua</option>
          {cats.map((c) => <option key={c} value={c}>Kategori: {c}</option>)}
        </FilterDropdown>
      </div>

      {/* Bagian Atas: Belum Ditindaklanjuti */}
      <div className="space-y-3">
        <SectionTitle title={`Belum Ditindaklanjuti (${pending.length})`} />
        {pending.length === 0 ? (
          <Card>
            <p className="text-center text-sm text-warmgray">Semua aspirasi pada kategori ini sudah ditindaklanjuti.</p>
          </Card>
        ) : (
          pending.map((a) => <AspirationCard key={a.id} a={a} />)
        )}
      </div>

      {/* Bagian Bawah: Riwayat Aspirasi Ditindaklanjuti */}
      {handled.length > 0 && (
        <div className="space-y-3 pt-1">
          <button
            type="button"
            onClick={() => setShowHistory((s) => !s)}
            className="flex w-full items-center gap-2 rounded-xl border border-hairline bg-white px-4 py-3 text-sm font-semibold text-charcoal transition hover:border-emerald/40"
          >
            <History size={16} className="text-emerald" />
            <span>Riwayat Ditindaklanjuti ({handled.length})</span>
            <ChevronDown size={16} className={cn("ml-auto text-warmgray transition", showHistory && "rotate-180")} />
          </button>
          {showHistory && (
            <div className="space-y-3">
              {handled.map((a) => <AspirationCard key={a.id} a={a} isHistory />)}
            </div>
          )}
        </div>
      )}

      <Modal open={!!edit} onClose={() => setEdit(null)} title="Tindak Lanjut Aspirasi">
        <div className="space-y-3">
          <div className="rounded-xl bg-cream p-3 text-sm">
            <b className="text-charcoal">{edit?.title}</b>
            <p className="mt-1 text-xs text-warmgray">{edit?.solution}</p>
          </div>
          <Field label="Status Pemrosesan">
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="DITAMPUNG">Belum Ditindaklanjuti</option>
              <option value="DIBAHAS">Dibahas Rapat</option>
              <option value="DIADOPSI">Diadopsi RT</option>
              <option value="DIARSIPKAN">Diarsipkan</option>
            </Select>
          </Field>
          <Field label="Catatan untuk Warga" hint="mis. akan dibahas pada rapat RT terdekat">
            <TextArea value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
          <Button className="w-full" loading={busy} onClick={() => setConfirmSave(true)}>Simpan & Beri Tahu Warga</Button>
        </div>
      </Modal>
      <ConfirmModal
        open={confirmSave}
        onClose={() => setConfirmSave(false)}
        onConfirm={save}
        loading={busy}
        title="Simpan Status Aspirasi?"
        message={<>Status aspirasi <b>{edit?.title}</b> akan diubah menjadi <b>{ASPIRATION_LABEL[status] ?? status}</b> dan pengusul akan diberi tahu.</>}
        confirmText="Ya, Simpan"
      />
    </>
  );
}

// ============================================================================
// 3. TAB SURAT RESMI (Selaras Aturan Warga + Kartu & Tombol Rapi)
// ============================================================================

function Surat({ onActivity }: { onActivity: () => void }) {
  const { data, loading, error, refetch } = useApi<any>("/services/letters");
  const [statusFilter, setStatusFilter] = useState("");
  const [showHistory, setShowHistory] = useState(true);
  const [proc, setProc] = useState<any>(null);
  const [procMode, setProcMode] = useState<"review" | "revisi" | "reject">("review");
  const [confirmReject, setConfirmReject] = useState(false);
  const [revokeL, setRevokeL] = useState<any>(null);
  const [revokeReason, setRevokeReason] = useState("");
  const [revokePin, setRevokePin] = useState("");
  const [createReplacement, setCreateReplacement] = useState(true);
  const [viewL, setViewL] = useState<any>(null);
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const [reason, setReason] = useState("");
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [attBusy, setAttBusy] = useState(false);

  if (loading) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={refetch} />;
  const REQS = [
    "Data pemohon sesuai database warga RT",
    "Keperluan permohonan jelas & wajar",
    "Lampiran / persyaratan pendukung lengkap",
  ];

  async function openAttachment(letterId: number) {
    setAttBusy(true);
    try {
      const res = await api<{ name: string; mime: string; data: string }>(`/services/letters/${letterId}/attachment`);
      // Konversi Data URL ke Blob aman (hindari document.write & Stored XSS)
      const commaIdx = res.data.indexOf(",");
      const b64 = commaIdx >= 0 ? res.data.slice(commaIdx + 1) : res.data;
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const safeMime = ["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(res.mime)
        ? res.mime
        : "application/octet-stream";
      const blob = new Blob([bytes], { type: safeMime });
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = (res.name || "lampiran").replace(/[<>"'`/\\]/g, "_");
      a.rel = "noopener noreferrer";
      a.click();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
      toast.success("Lampiran diunduh dengan aman.");
    } catch (e: any) {
      toast.error(e.message || "Gagal membuka lampiran");
    } finally {
      setAttBusy(false);
    }
  }

  async function markReviewed(l: any) {
    setBusy(true);
    try {
      await api(`/services/letters/${l.id}/review`, { method: "POST" });
      toast.success("Status diubah menjadi Diperiksa.");
      refetch();
      onActivity();
      setProc((p: any) => (p && p.id === l.id ? { ...p, status: "DIPERIKSA" } : p));
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function issue() {
    setBusy(true);
    try {
      const r = await api<any>(`/services/letters/${proc.id}/issue`, { method: "POST", pin });
      toast.success(`Surat terbit: ${r.number}`);
      setProc(null);
      setChecks({});
      setPin("");
      refetch();
      onActivity();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function askRevisi() {
    setBusy(true);
    try {
      await api(`/services/letters/${proc.id}/revisi`, { method: "POST", body: { reason } });
      toast.success("Permohonan dikembalikan untuk diperbaiki.");
      setProc(null);
      setProcMode("review");
      setReason("");
      refetch();
      onActivity();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function rejectLetter() {
    setBusy(true);
    try {
      await api(`/services/letters/${proc.id}/reject`, { method: "POST", body: { reason } });
      toast.success("Permohonan surat ditolak.");
      setProc(null);
      setProcMode("review");
      setReason("");
      refetch();
      onActivity();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function revokeLetter() {
    if (!revokeL) return;
    setBusy(true);
    try {
      const res = await api<any>(`/services/letters/${revokeL.id}/revoke`, {
        method: "POST",
        pin: revokePin,
        body: { reason: revokeReason, create_replacement: createReplacement },
      });
      toast.success(res.replacement_id ? "Surat dicabut & draf pengganti siap diterbitkan." : "Surat resmi telah dicabut.");
      setRevokeL(null);
      setRevokeReason("");
      setRevokePin("");
      refetch();
      onActivity();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  const allChecked = REQS.every((r) => checks[r]);
  const letters: any[] = data?.letters ?? [];
  const filteredLetters = letters.filter((l) => {
    if (!statusFilter) return true;
    if (statusFilter === "PERLU_DIPERBAIKI") return l.status === "PERLU_DIPERBAIKI" || l.status === "REVISI";
    return l.status === statusFilter;
  });

  const activeLetters = filteredLetters.filter((l) =>
    ["DIAJUKAN", "DIPERIKSA", "PERLU_DIPERBAIKI", "REVISI"].includes(l.status),
  );
  const historyLetters = filteredLetters.filter(
    (l) => !["DIAJUKAN", "DIPERIKSA", "PERLU_DIPERBAIKI", "REVISI"].includes(l.status),
  );

  const LetterCard = ({ l }: { l: any }) => {
    const canProcess = ["DIAJUKAN", "DIPERIKSA", "PERLU_DIPERBAIKI", "REVISI"].includes(l.status);
    const hasSecondaryAction = canProcess || l.status === "TERBIT";
    return (
      <Card className="!p-4">
        <div className="space-y-3">
          {/* Baris 1: Status, Target 3 Hari Kerja, Lampiran */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone={LETTER_TONE[l.status] ?? "neutral"}>{LETTER_LABEL[l.status] ?? l.status}</Badge>
              {typeof l.working_days === "number" && (
                <span className={cn("inline-flex items-center gap-1 text-[11px] font-semibold", l.within_target ? "text-aman" : "text-bahaya")}>
                  <Clock size={11} /> {l.working_days} hari kerja (maks. 3)
                </span>
              )}
              {l.has_attachment && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-soft px-2 py-0.5 text-[11px] font-medium text-emerald">
                  <Paperclip size={11} /> Lampiran
                </span>
              )}
            </div>
            <span className="text-[11px] text-warmgray">{fmtDate(l.issued_at || l.created_at)}</span>
          </div>

          {/* Baris 2: Judul & Info Pemohon */}
          <div>
            <h3 className="text-sm font-bold leading-snug text-charcoal sm:text-base">{l.type}</h3>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-warmgray">
              <span>Pemohon: <b className="text-charcoal">{l.applicant_name}</b></span>
              {l.number && (
                <>
                  <span>·</span>
                  <span className="num font-medium text-emerald">No. {l.number}</span>
                </>
              )}
            </div>
          </div>

          {/* Baris 3: Detail Keperluan & Status */}
          <div className="rounded-xl bg-cream/85 px-3 py-2 text-xs space-y-1">
            <div className="text-charcoal">
              <span className="font-semibold text-warmgray">Keperluan:</span> {l.purpose || "-"}
            </div>
            {l.needed_date && (
              <div className="text-[11px] text-warmgray">Dibutuhkan tanggal: <b className="text-charcoal">{l.needed_date}</b></div>
            )}
            {l.status === "TERBIT" && (
              <div className="flex items-center gap-1 text-[11px] font-medium text-aman">
                <Lock size={11} /> Surat terbit terkunci · QR verifikasi aktif · Unduh/cetak PDF tersedia
              </div>
            )}
            {(l.status === "PERLU_DIPERBAIKI" || l.status === "REVISI") && l.status_reason && (
              <div className="text-[11px] font-medium text-bahaya">Catatan perbaikan: {l.status_reason}</div>
            )}
            {l.status === "DITOLAK" && l.status_reason && (
              <div className="text-[11px] font-medium text-bahaya">Alasan ditolak: {l.status_reason}</div>
            )}
            {l.status === "DICABUT" && (
              <div className="text-[11px] font-medium text-bahaya">
                Dicabut{l.revoked_reason ? `: ${l.revoked_reason}` : ""} · QR menampilkan status Dicabut
              </div>
            )}
          </div>

          {/* Baris 4: Tombol Aksi Rapi (proporsional mobile & desktop) */}
          <div className={cn(
            "border-t border-hairline/70 pt-3",
            hasSecondaryAction ? "grid grid-cols-2 gap-2 sm:flex sm:items-center sm:justify-end" : "flex justify-end",
          )}>
            <Button
              variant="outline"
              className="w-full !px-3.5 !py-2 !text-xs sm:w-auto"
              onClick={() => setViewL(l)}
            >
              <Mail size={14} /> Lihat
            </Button>
            {canProcess && (
              <Button
                className="w-full !px-3.5 !py-2 !text-xs sm:w-auto"
                onClick={() => {
                  setProc(l);
                  setProcMode("review");
                  setChecks({});
                  setReason("");
                  setPin("");
                }}
              >
                <FileCheck2 size={14} /> Proses
              </Button>
            )}
            {l.status === "TERBIT" && (
              <Button
                variant="danger"
                className="w-full !px-3.5 !py-2 !text-xs sm:w-auto"
                onClick={() => {
                  setRevokeL(l);
                  setRevokeReason("");
                  setRevokePin("");
                  setCreateReplacement(true);
                }}
              >
                <Ban size={14} /> Cabut
              </Button>
            )}
          </div>
        </div>
      </Card>
    );
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <FilterDropdown
          icon={<Filter size={14} />}
          ariaLabel="Filter status surat"
          value={statusFilter}
          onChange={setStatusFilter}
        >
          <option value="">Status: Semua Surat</option>
          <option value="DIAJUKAN">Status: Diajukan</option>
          <option value="DIPERIKSA">Status: Diperiksa</option>
          <option value="PERLU_DIPERBAIKI">Status: Perlu Diperbaiki</option>
          <option value="TERBIT">Status: Terbit</option>
          <option value="DITOLAK">Status: Ditolak</option>
          <option value="DICABUT">Status: Dicabut</option>
        </FilterDropdown>
      </div>

      {/* Bagian Atas: Pengajuan Perlu Diproses */}
      {(!statusFilter || ["DIAJUKAN", "DIPERIKSA", "PERLU_DIPERBAIKI"].includes(statusFilter)) && (
        <div className="space-y-3">
          <SectionTitle title={`Perlu Diproses (${activeLetters.length})`} />
          {activeLetters.length === 0 ? (
            <Card>
              <p className="text-center text-sm text-warmgray">Tidak ada pengajuan surat yang menunggu diproses.</p>
            </Card>
          ) : (
            activeLetters.map((l) => <LetterCard key={l.id} l={l} />)
          )}
        </div>
      )}

      {/* Bagian Bawah: Riwayat Surat */}
      {historyLetters.length > 0 && (
        <div className="space-y-3 pt-1">
          <button
            type="button"
            onClick={() => setShowHistory((s) => !s)}
            className="flex w-full items-center gap-2 rounded-xl border border-hairline bg-white px-4 py-3 text-sm font-semibold text-charcoal transition hover:border-emerald/40"
          >
            <History size={16} className="text-emerald" />
            <span>Riwayat Surat ({historyLetters.length})</span>
            <ChevronDown size={16} className={cn("ml-auto text-warmgray transition", showHistory && "rotate-180")} />
          </button>
          {showHistory && (
            <div className="space-y-3">
              {historyLetters.map((l) => <LetterCard key={l.id} l={l} />)}
            </div>
          )}
        </div>
      )}

      {viewL && <LetterView letter={viewL} onClose={() => setViewL(null)} />}

      {/* Modal Proses Surat: Periksa / Minta Perbaikan / Tolak / Terbitkan dengan PIN */}
      <Modal open={!!proc} onClose={() => setProc(null)} title={`Proses: ${proc?.type ?? ""}`} wide>
        {proc && procMode === "review" && (
          <div className="space-y-4">
            <div className="rounded-xl bg-cream p-3.5 text-xs space-y-1.5 sm:text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-warmgray">Pemohon</span>
                <Badge tone={LETTER_TONE[proc.status] ?? "neutral"}>{LETTER_LABEL[proc.status] ?? proc.status}</Badge>
              </div>
              <div className="font-bold text-charcoal">{proc.applicant_name}</div>
              {proc.applicant_address && <div className="text-xs text-warmgray">{proc.applicant_address}</div>}
              <div className="pt-1 text-charcoal"><b>Keperluan:</b> {proc.purpose || "-"}</div>
              {proc.needed_date && <div className="text-xs text-warmgray">Dibutuhkan: {proc.needed_date}</div>}
              {proc.notes && <div className="text-xs text-warmgray">Catatan warga: {proc.notes}</div>}
              {typeof proc.working_days === "number" && (
                <div className={cn("text-xs font-medium", proc.within_target ? "text-aman" : "text-bahaya")}>
                  Lama proses: {proc.working_days} hari kerja (target maks. 3 hari kerja)
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <Button variant="outline" className="!px-3 !py-1.5 !text-xs" onClick={() => setViewL(proc)}>
                <Eye size={14} /> Pratinjau Surat
              </Button>
              {proc.has_attachment && (
                <Button variant="outline" className="!px-3 !py-1.5 !text-xs" loading={attBusy} onClick={() => openAttachment(proc.id)}>
                  <Download size={14} /> Lihat Lampiran
                </Button>
              )}
              {proc.status === "DIAJUKAN" && (
                <Button variant="outline" className="!px-3 !py-1.5 !text-xs" loading={busy} onClick={() => markReviewed(proc)}>
                  <FileText size={14} /> Tandai Diperiksa
                </Button>
              )}
            </div>

            {Array.isArray(proc.logs) && proc.logs.length > 0 && (
              <div className="rounded-xl border border-hairline/80 p-3">
                <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-warmgray">Riwayat Status Pengajuan</div>
                <div className="space-y-1.5">
                  {proc.logs.map((lg: any) => (
                    <div key={lg.id} className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                      <span className="text-charcoal">
                        <b>{LETTER_LABEL[lg.status] ?? lg.status}</b>{lg.note ? ` — ${lg.note}` : ""}
                      </span>
                      <span className="text-[11px] text-warmgray">{fmtDate(lg.created_at)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <div className="mb-1.5 text-xs font-semibold text-charcoal">Validasi Prasyarat Penerbitan</div>
              <div className="space-y-1.5">
                {REQS.map((req) => (
                  <label key={req} className="flex items-center gap-2 rounded-lg border border-hairline p-2.5 text-xs text-charcoal sm:text-sm">
                    <input
                      type="checkbox"
                      checked={!!checks[req]}
                      onChange={(e) => setChecks({ ...checks, [req]: e.target.checked })}
                      className="h-4 w-4 accent-emerald"
                    />
                    {req}
                  </label>
                ))}
              </div>
            </div>

            <Field label="PIN Otorisasi Ketua RT (6 digit)" required>
              <TextInput
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
                className="num tracking-[0.3em]"
              />
            </Field>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <Button variant="outline" onClick={() => { setProcMode("revisi"); setReason(""); }}>
                Perlu Diperbaiki
              </Button>
              <Button variant="danger" onClick={() => { setProcMode("reject"); setReason(""); }}>
                Tolak
              </Button>
              <Button disabled={!allChecked || pin.length !== 6} loading={busy} onClick={issue}>
                Setujui & Terbitkan
              </Button>
            </div>
            {!allChecked && (
              <p className="text-center text-xs text-warmgray">
                Centang seluruh prasyarat dan masukkan PIN 6 digit untuk menerbitkan surat.
              </p>
            )}
          </div>
        )}

        {proc && (procMode === "revisi" || procMode === "reject") && (
          <div className="space-y-3">
            <Field
              label={procMode === "revisi" ? "Alasan Perbaikan (wajib, dikirim ke warga)" : "Alasan Penolakan (wajib, dikirim ke warga)"}
              required
            >
              <TextArea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={procMode === "revisi" ? "Jelaskan bagian yang perlu dilengkapi warga..." : "Jelaskan alasan penolakan pengajuan surat..."}
              />
            </Field>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setProcMode("review")}>Kembali</Button>
              <Button
                variant="danger"
                className="flex-1"
                loading={busy}
                disabled={reason.trim().length < 3}
                onClick={procMode === "revisi" ? askRevisi : () => setConfirmReject(true)}
              >
                {procMode === "revisi" ? "Kembalikan ke Warga" : "Tolak Pengajuan"}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmModal
        open={confirmReject}
        onClose={() => setConfirmReject(false)}
        onConfirm={async () => {
          setConfirmReject(false);
          await rejectLetter();
        }}
        loading={busy}
        danger
        title="Tolak Pengajuan Surat?"
        message={<>Pengajuan <b>{proc?.type}</b> milik <b>{proc?.applicant_name}</b> akan ditolak permanen dan alasan penolakan dikirim ke warga.</>}
        confirmText="Ya, Tolak Pengajuan"
      />

      {/* Modal Cabut Surat Terbit (terkunci -> koreksi lewat cabut & terbitkan baru) */}
      <Modal open={!!revokeL} onClose={() => setRevokeL(null)} title="Cabut Surat Resmi">
        <div className="space-y-3.5">
          <div className="flex items-start gap-2 rounded-xl bg-bahaya-soft p-3 text-xs text-bahaya">
            <ShieldAlert size={16} className="mt-0.5 shrink-0" />
            <span>
              Surat terbit <b>No. {revokeL?.number}</b> terkunci dan tidak dapat diubah langsung. Jika ada koreksi, cabut surat ini lalu terbitkan surat pengganti dengan nomor baru.
            </span>
          </div>
          <Field label="Alasan Pencabutan" required hint="Hindari mencantumkan NIK atau data pribadi sensitif karena alasan tampil di halaman verifikasi QR.">
            <TextArea value={revokeReason} onChange={(e) => setRevokeReason(e.target.value)} placeholder="Contoh: Koreksi ejaan keperluan pemohon" />
          </Field>
          <label className="flex items-center gap-2 text-xs text-charcoal">
            <input
              type="checkbox"
              checked={createReplacement}
              onChange={(e) => setCreateReplacement(e.target.checked)}
              className="h-4 w-4 accent-emerald"
            />
            Siapkan otomatis pengajuan pengganti (berstatus Diperiksa) untuk diterbitkan ulang
          </label>
          <Field label="PIN Otorisasi Ketua RT (6 digit)" required>
            <TextInput
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={revokePin}
              onChange={(e) => setRevokePin(e.target.value.replace(/\D/g, ""))}
              className="num tracking-[0.3em]"
            />
          </Field>
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={() => setRevokeL(null)}>Batal</Button>
            <Button
              variant="danger"
              className="flex-1"
              loading={busy}
              disabled={revokeReason.trim().length < 3 || revokePin.length !== 6}
              onClick={revokeLetter}
            >
              Cabut Surat
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
