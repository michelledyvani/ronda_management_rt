import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  CalendarDays, Plus, QrCode, Square, FileText, Lock, Megaphone, Share2,
  Image as ImageIcon, Users, MapPin, Clock, Eye, ChevronDown, History,
  SlidersHorizontal, CheckCircle2, Circle, ClipboardList,
} from "lucide-react";
import { useApi, fmtDate } from "../../lib/useApi";
import { api } from "../../api/client";
import { Card, SectionTitle, Spinner, ErrorState, Badge, Button, Modal, ConfirmModal, Field, TextInput, TextArea, Select, cn } from "../../components/ui";
import { ConfirmPinModal } from "../../components/PinModal";
import { ActivityStrip } from "../../components/ActivityStrip";
import { PhotoInput } from "../../components/PhotoInput";
import { toast } from "../../store/toast";

const KLASIFIKASI_OPTIONS = [
  "Rapat Kerja RT",
  "Rapat Panitia Khusus",
  "Kerja Bakti Bersama",
  "Posyandu Terpadu",
  "Acara Sosial / Olahraga",
  "Lainnya",
];

function fmtDateTimeId(ms?: number | null) {
  if (!ms) return "-";
  return new Date(ms).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function defaultEventDate() {
  const d = new Date(Date.now() + 3 * 86_400_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function KetuaKegiatan() {
  const [params, setParams] = useSearchParams();
  const validTab = (v: string | null): "kegiatan" | "rekap" | "pengumuman" =>
    v === "rekap" || v === "pengumuman" ? v : "kegiatan";
  const [tab, setTab] = useState<"kegiatan" | "rekap" | "pengumuman">(() => validTab(params.get("tab")));
  const [actTick, setActTick] = useState(0);

  useEffect(() => {
    const t = params.get("tab");
    if (t) setTab(validTab(t));
  }, [params]);

  function switchTab(next: "kegiatan" | "rekap" | "pengumuman") {
    setTab(next);
    const p = new URLSearchParams(params);
    p.set("tab", next);
    setParams(p, { replace: true });
  }

  const auditScope = tab === "pengumuman" ? "pengumuman" : "kegiatan";
  const auditTitle = tab === "pengumuman" ? "Jejak audit Pengumuman" : "Jejak audit Kegiatan";

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-charcoal">Kegiatan & Komunikasi</h1>
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-white p-1 shadow-[0_1px_2px_rgba(28,33,30,0.04)]">
        {([
          ["kegiatan", "Kegiatan"],
          ["rekap", "Rekap Kehadiran"],
          ["pengumuman", "Pengumuman"],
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

      {tab === "kegiatan" && <EventsTab onActivity={() => setActTick((n) => n + 1)} />}
      {tab === "rekap" && <RekapKehadiranRT />}
      {tab === "pengumuman" && <Pengumuman onActivity={() => setActTick((n) => n + 1)} />}

      <ActivityStrip scope={auditScope} title={auditTitle} refreshKey={`${tab}-${actTick}`} />
    </div>
  );
}

// ============================================================================
// 1. TAB KEGIATAN: Sub-tab "Akan Datang" (default) & "Riwayat"
//    + 1 aksi per kartu sesuai kondisi
// ============================================================================

function EventsTab({ onActivity }: { onActivity: () => void }) {
  const { data, loading, error, refetch } = useApi<any>("/events");
  const gallery = useApi<any>("/services/gallery");
  const [subTab, setSubTab] = useState<"upcoming" | "history">("upcoming");
  const [create, setCreate] = useState(false);
  const [live, setLive] = useState<any>(null);
  const [complete, setComplete] = useState<any>(null);
  const [recap, setRecap] = useState<any>(null);
  const [startingId, setStartingId] = useState<number | null>(null);

  if (loading) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={refetch} />;
  const events: any[] = data?.events ?? [];
  const docCountOf = (e: any) =>
    typeof e.docCount === "number"
      ? e.docCount
      : (gallery.data?.gallery ?? []).filter((g: any) => g.event_id === e.id).length;

  const ongoing = events.filter((e) => e.status === "BERLANGSUNG");
  const scheduled = events.filter((e) => e.status === "TERJADWAL").sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const upcomingCount = ongoing.length + scheduled.length;
  const history = events
    .filter((e) => e.status === "SELESAI" || e.status === "TERARSIP")
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));

  async function openQrPresensi(e: any) {
    if (e.status === "BERLANGSUNG") {
      setLive(e);
      return;
    }
    setStartingId(e.id);
    try {
      await api(`/events/${e.id}/start`, { method: "POST" });
      toast.success("Acara dimulai — QR Presensi aktif.");
      refetch();
      onActivity();
      setLive({ ...e, status: "BERLANGSUNG" });
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setStartingId(null);
    }
  }

  async function stopEvent(id: number) {
    try {
      await api(`/events/${id}/stop`, { method: "POST" });
      toast.success("Acara diselesaikan. Silakan lengkapi notulen & dokumentasi.");
      refetch();
      onActivity();
      const ev = events.find((e) => e.id === id);
      if (ev) {
        setSubTab("history");
        setComplete({ ...ev, status: "SELESAI", minutesStatus: "DRAFT" });
      }
    } catch (e: any) {
      toast.error(e?.message || "Gagal menyelesaikan acara.");
    }
  }

  const EventCard = ({ e }: { e: any }) => {
    const isOngoing = e.status === "BERLANGSUNG";
    const isUpcoming = e.status === "TERJADWAL" || isOngoing;
    const isComplete = e.minutesStatus === "FINAL";
    const isRapat = Boolean(e.requires_minutes || /rapat/i.test(e.category ?? ""));
    const docs = docCountOf(e);
    const checkins = e.attendance?.checkins ?? 0;
    const invited = e.invitedKK ?? 0;

    return (
      <Card className={cn("!p-4", isOngoing && "border-emerald/50 bg-emerald-soft/20")}>
        <div className="space-y-3">
          <div className="flex items-start gap-3">
            <div className={cn(
              "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
              isOngoing ? "bg-emerald text-white" : "bg-emerald-soft text-emerald",
            )}>
              <CalendarDays size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge tone="emerald">{e.category}</Badge>
                {isOngoing && <Badge tone="bahaya">Sedang Berlangsung</Badge>}
                {e.status === "TERJADWAL" && <Badge tone="neutral">Belum Mulai</Badge>}
                {!isUpcoming && !isComplete && <Badge tone="waspada">{isRapat ? "Notulen Belum Lengkap" : "Evaluasi Belum Lengkap"}</Badge>}
                {!isUpcoming && isComplete && <Badge tone="aman">Arsip Lengkap</Badge>}
              </div>
              <h3 className="mt-1.5 text-sm font-bold leading-snug text-charcoal sm:text-base">{e.title}</h3>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-warmgray">
                <span className="inline-flex items-center gap-1"><Clock size={12} /> {fmtDate(e.date)} · {e.start_time}–{e.end_time} WIB</span>
                {e.location && <span className="inline-flex items-center gap-1"><MapPin size={12} /> {e.location}</span>}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-warmgray">
                <span>PJ: <b className="text-charcoal">{e.pj_name || "Ketua RT"}</b></span>
                {isUpcoming ? (
                  <span>
                    Konfirmasi hadir: <b className="text-charcoal">{e.attendance?.hadir ?? 0}</b>
                    {isOngoing ? ` · Hadir presensi: ${checkins}` : ""}
                  </span>
                ) : (
                  <span>
                    Hadir: <b className="text-charcoal">{checkins}{invited ? `/${invited} KK` : ""}</b> · Dokumentasi: <b className="text-charcoal">{docs} foto</b>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* 1 Aksi Utama Sesuai Kondisi */}
          <div className="flex justify-end border-t border-hairline/70 pt-3">
            {isUpcoming ? (
              <Button
                className="w-full !py-2 !text-xs sm:w-auto sm:!px-4"
                loading={startingId === e.id}
                onClick={() => openQrPresensi(e)}
              >
                <QrCode size={15} /> Tampilkan QR Presensi
              </Button>
            ) : !isComplete ? (
              <Button
                className="w-full !py-2 !text-xs sm:w-auto sm:!px-4"
                onClick={() => setComplete(e)}
              >
                <FileText size={15} /> Lengkapi Notulen
              </Button>
            ) : (
              <Button
                variant="outline"
                className="w-full !py-2 !text-xs sm:w-auto sm:!px-4"
                onClick={() => setRecap(e)}
              >
                <ClipboardList size={15} /> Lihat Rekap
              </Button>
            )}
          </div>
        </div>
      </Card>
    );
  };

  return (
    <div className="space-y-4">
      {/* Baris Sub-Tab "Akan Datang" / "Riwayat" + Tombol Buat Kegiatan */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="grid grid-cols-2 gap-1 rounded-xl border border-hairline bg-white p-1 sm:inline-grid sm:min-w-[280px]">
          <button
            type="button"
            onClick={() => setSubTab("upcoming")}
            className={cn(
              "min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:text-sm",
              subTab === "upcoming" ? "bg-emerald text-white shadow-sm" : "text-warmgray hover:text-charcoal",
            )}
          >
            Akan Datang ({upcomingCount})
          </button>
          <button
            type="button"
            onClick={() => setSubTab("history")}
            className={cn(
              "min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:text-sm",
              subTab === "history" ? "bg-emerald text-white shadow-sm" : "text-warmgray hover:text-charcoal",
            )}
          >
            Riwayat ({history.length})
          </button>
        </div>

        <Button className="w-full sm:w-auto" onClick={() => setCreate(true)}>
          <Plus size={16} /> Buat Kegiatan
        </Button>
      </div>

      {/* TAMPILAN 1: AKAN DATANG (Sedang Berlangsung + Belum Mulai terpisah jelas) */}
      {subTab === "upcoming" && (
        <div className="space-y-4">
          {ongoing.length > 0 && (
            <div className="space-y-2.5">
              <SectionTitle title={`Sedang Berlangsung (${ongoing.length})`} />
              {ongoing.map((e) => <EventCard key={e.id} e={e} />)}
            </div>
          )}

          <div className="space-y-2.5">
            {ongoing.length > 0 && <SectionTitle title={`Terjadwal / Belum Mulai (${scheduled.length})`} />}
            {scheduled.length === 0 && ongoing.length === 0 ? (
              <Card>
                <p className="py-4 text-center text-sm text-warmgray">
                  Belum ada kegiatan yang akan datang. Klik <b>Buat Kegiatan</b> untuk menjadwalkan.
                </p>
              </Card>
            ) : (
              scheduled.map((e) => <EventCard key={e.id} e={e} />)
            )}
          </div>
        </div>
      )}

      {/* TAMPILAN 2: RIWAYAT (Semua Kegiatan Selesai di tempat tersendiri) */}
      {subTab === "history" && (
        <div className="space-y-3">
          {history.length === 0 ? (
            <Card>
              <p className="py-4 text-center text-sm text-warmgray">Belum ada riwayat kegiatan yang selesai.</p>
            </Card>
          ) : (
            history.map((e) => <EventCard key={e.id} e={e} />)
          )}
        </div>
      )}

      {create && (
        <CreateEvent
          onClose={() => setCreate(false)}
          onDone={() => {
            setCreate(false);
            setSubTab("upcoming");
            refetch();
            onActivity();
          }}
        />
      )}

      {live && (
        <LiveQr
          event={live}
          onClose={() => { setLive(null); refetch(); }}
          onFinish={async () => {
            const targetId = live.id;
            setLive(null);
            await stopEvent(targetId);
          }}
        />
      )}

      {complete && (
        <CompleteEventModal
          event={complete}
          onClose={() => {
            setComplete(null);
            refetch();
            gallery.refetch();
            onActivity();
          }}
        />
      )}

      {recap && (
        <EventRecapModal
          event={recap}
          onClose={() => {
            setRecap(null);
            refetch();
            gallery.refetch();
            onActivity();
          }}
        />
      )}
    </div>
  );
}

// ============================================================================
// 2. REKAP KEHADIRAN PER KEGIATAN
// ============================================================================

function RekapKehadiranRT() {
  const { data, loading, error, refetch } = useApi<any>("/sie/drilldown/participation");
  if (loading) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={refetch} />;
  const events: any[] = data?.events ?? [];
  return (
    <div className="space-y-3">
      <SectionTitle
        title="Rekap Kehadiran per Kegiatan"
        sub={`Target kehadiran aman ≥ 60% dari ${data?.totalKK ?? 0} KK aktif`}
      />
      {events.length === 0 ? (
        <Card><p className="text-center text-sm text-warmgray">Belum ada data kegiatan.</p></Card>
      ) : (
        events.map((e: any) => {
          const tone = e.pct >= 60 ? "aman" : e.pct >= 40 ? "waspada" : "bahaya";
          return (
            <Card key={e.id} className="!p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone="emerald">{e.category}</Badge>
                    <Badge tone={e.status === "TERJADWAL" ? "neutral" : tone}>{e.pct}% hadir</Badge>
                  </div>
                  <h3 className="mt-1.5 font-semibold text-charcoal">{e.title}</h3>
                  <div className="text-xs text-warmgray">{fmtDate(e.date)}{e.location ? ` · ${e.location}` : ""}</div>
                </div>
                <div className="text-right">
                  <div className="num text-lg font-bold text-charcoal">{e.checkins}/{e.invitedKK} KK</div>
                  <div className="text-[11px] text-warmgray">Hadir presensi</div>
                </div>
              </div>
              <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-hairline">
                <div
                  className={cn("h-full rounded-full", tone === "aman" ? "bg-aman" : tone === "waspada" ? "bg-waspada" : "bg-terracotta")}
                  style={{ width: `${Math.min(100, e.pct)}%` }}
                />
              </div>
              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-warmgray">
                <span className="inline-flex items-center gap-1"><Users size={12} className="text-emerald" /> Konfirmasi Hadir: <b className="text-charcoal">{e.rsvpHadir}</b></span>
                <span>Terlambat: <b className="text-charcoal">{e.rsvpTelat ?? 0}</b></span>
                <span>Belum Ditentukan: <b className="text-charcoal">{e.rsvpBelum ?? 0}</b></span>
                <span>Tidak Hadir: <b className="text-charcoal">{e.rsvpTidak ?? 0}</b></span>
              </div>
            </Card>
          );
        })
      )}
    </div>
  );
}

// ============================================================================
// 3. TAB PENGUMUMAN (Tanggal terbit, jumlah warga melihat, & Riwayat habis tayang)
// ============================================================================

function Pengumuman({ onActivity }: { onActivity: () => void }) {
  const { data, loading, error, refetch } = useApi<any>("/me/announcements?include_expired=1");
  const [open, setOpen] = useState(false);
  const [confirmAnn, setConfirmAnn] = useState(false);
  const [showHistory, setShowHistory] = useState(true);
  const [f, setF] = useState<any>({ title: "", body: "", category: "Umum", pinned: false, days: 14 });
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: any) => setF((p: any) => ({ ...p, [k]: v }));

  async function submit() {
    setBusy(true);
    try {
      await api("/services/announcements", { method: "POST", body: { ...f, days: Number(f.days) } });
      toast.success("Pengumuman terbit & warga diberi tahu.");
      setConfirmAnn(false);
      setOpen(false);
      setF({ title: "", body: "", category: "Umum", pinned: false, days: 14 });
      refetch();
      onActivity();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  const share = (a: any) =>
    window.open(
      `https://wa.me/?text=${encodeURIComponent(`*${a.title}*\n${a.body}\n\n— Pengumuman RT 14 RW 13 Sidotopo Wetan`)}`,
      "_blank",
    );

  if (loading) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={refetch} />;
  const all: any[] = data?.announcements ?? [];
  const active = all.filter((a) => !a.is_expired);
  const expired = all.filter((a) => a.is_expired);

  const AnnCard = ({ a }: { a: any }) => (
    <Card className={cn("!p-4", a.is_expired && "bg-cream/40")}>
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {a.pinned ? <Badge tone="bahaya">Penting</Badge> : null}
              <Badge tone="emerald">{a.category}</Badge>
              {a.is_expired && <Badge tone="neutral">Masa Tayang Habis</Badge>}
            </div>
            <h3 className="mt-1.5 text-sm font-bold leading-snug text-charcoal sm:text-base">{a.title}</h3>
          </div>
          <Button variant="outline" className="shrink-0 !px-3 !py-1.5 !text-xs" onClick={() => share(a)}>
            <Share2 size={13} /> Bagikan WA
          </Button>
        </div>

        <p className="text-xs leading-relaxed text-warmgray sm:text-sm">{a.body}</p>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-hairline/70 pt-2.5 text-[11px] text-warmgray">
          <span className="inline-flex items-center gap-1">
            <CalendarDays size={12} className="text-emerald" /> Terbit: <b className="text-charcoal">{fmtDateTimeId(a.created_at)}</b>
          </span>
          {a.expires_at && (
            <span className="inline-flex items-center gap-1">
              <Clock size={12} /> {a.is_expired ? "Berakhir:" : "Tayang s.d."} <b className="text-charcoal">{fmtDateTimeId(a.expires_at)}</b>
            </span>
          )}
          <span className="inline-flex items-center gap-1 font-semibold text-emerald">
            <Eye size={12} /> Dilihat {a.read_count ?? 0} warga
          </span>
        </div>
      </div>
    </Card>
  );

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button className="w-full sm:w-auto" onClick={() => setOpen(true)}>
          <Megaphone size={16} /> Buat Pengumuman
        </Button>
      </div>

      {/* Pengumuman Aktif */}
      <div className="space-y-3">
        <SectionTitle title={`Sedang Tayang (${active.length})`} />
        {active.length === 0 ? (
          <Card><p className="py-4 text-center text-sm text-warmgray">Belum ada pengumuman aktif saat ini.</p></Card>
        ) : (
          active.map((a) => <AnnCard key={a.id} a={a} />)
        )}
      </div>

      {/* Riwayat Pengumuman yang Sudah Habis Masa Tayangnya */}
      {expired.length > 0 && (
        <div className="space-y-3 pt-1">
          <button
            type="button"
            onClick={() => setShowHistory((s) => !s)}
            className="flex w-full items-center gap-2 rounded-xl border border-hairline bg-white px-4 py-3 text-sm font-semibold text-charcoal transition hover:border-emerald/40"
          >
            <History size={16} className="text-emerald" />
            <span>Riwayat Pengumuman ({expired.length})</span>
            <ChevronDown size={16} className={cn("ml-auto text-warmgray transition", showHistory && "rotate-180")} />
          </button>
          {showHistory && (
            <div className="space-y-3">
              {expired.map((a) => <AnnCard key={a.id} a={a} />)}
            </div>
          )}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Buat Pengumuman RT">
        <div className="space-y-3">
          <Field label="Judul" required>
            <TextInput value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="cth: Fogging DBD Minggu Pagi" />
          </Field>
          <Field label="Isi Pengumuman" required>
            <TextArea value={f.body} onChange={(e) => set("body", e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Kategori">
              <Select value={f.category} onChange={(e) => set("category", e.target.value)}>
                {["Umum", "Kesehatan", "Utilitas", "Bansos", "Keamanan", "Duka Cita"].map((c) => <option key={c}>{c}</option>)}
              </Select>
            </Field>
            <Field label="Tayang (hari)">
              <TextInput type="number" min={1} max={90} value={f.days} onChange={(e) => set("days", e.target.value)} className="num" />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm text-charcoal">
            <input type="checkbox" checked={f.pinned} onChange={(e) => set("pinned", e.target.checked)} className="h-4 w-4 accent-emerald" />
            Sematkan sebagai Penting / Darurat
          </label>
          <Button className="w-full" loading={busy} disabled={!f.title.trim() || !f.body.trim()} onClick={() => setConfirmAnn(true)}>
            Terbitkan Pengumuman
          </Button>
        </div>
      </Modal>
      <ConfirmModal
        open={confirmAnn}
        onClose={() => setConfirmAnn(false)}
        onConfirm={submit}
        loading={busy}
        title="Terbitkan Pengumuman?"
        message={<>Pengumuman <b>{f.title}</b> akan langsung ditampilkan ke seluruh warga aktif selama {f.days} hari.</>}
        confirmText="Ya, Terbitkan"
      />
    </div>
  );
}

// ============================================================================
// 4. FORM BUAT KEGIATAN (1 HALAMAN + OPSI TAMBAHAN COLLAPSIBLE)
// ============================================================================

function CreateEvent({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const asp = useApi<any>("/services/aspirations");
  const [showExtra, setShowExtra] = useState(false);
  const [f, setF] = useState<any>({
    title: "",
    category: "Rapat Kerja RT",
    customCategory: "",
    date: defaultEventDate(),
    start_time: "19:30",
    end_time: "21:30",
    location: "Balai Warga RT 14",
    // Opsi tambahan
    agenda: "",
    rsvp_deadline: "",
    participant_group: "Seluruh Warga",
    mandatory: false,
    pj_name: "",
    pj_role: "Panitia",
    pj_wa: "",
    notulis: "",
    qr_enabled: true,
    qr_window: 45,
    requires_minutes: false,
    aspiration_ids: [] as number[],
  });
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: any) => setF((p: any) => ({ ...p, [k]: v }));

  const effectiveCategory = f.category === "Lainnya" ? f.customCategory.trim() : f.category;
  const isRapat = /rapat/i.test(effectiveCategory);
  const openAsp = (asp.data?.aspirations ?? []).filter((a: any) => (a.status === "DITAMPUNG" || a.status === "DIBAHAS") && !a.agenda_event_id);
  const toggleAsp = (id: number) =>
    setF((p: any) => ({
      ...p,
      aspiration_ids: p.aspiration_ids.includes(id)
        ? p.aspiration_ids.filter((x: number) => x !== id)
        : [...p.aspiration_ids, id],
    }));

  const canSubmit = f.title.trim().length >= 3 && Boolean(effectiveCategory) && Boolean(f.date) && Boolean(f.location.trim());

  async function submit(pin: string) {
    setBusy(true);
    const chosen = openAsp.filter((a: any) => f.aspiration_ids.includes(a.id));
    const agendaLines = chosen.map((a: any, i: number) => `${i + 1}. ${a.title} — usulan warga`);
    const agenda = [agendaLines.join("\n"), f.agenda.trim()].filter(Boolean).join("\n\n");
    try {
      await api("/events", {
        method: "POST",
        pin,
        body: {
          title: f.title.trim(),
          category: effectiveCategory,
          date: f.date,
          start_time: f.start_time,
          end_time: f.end_time,
          location: f.location.trim(),
          agenda: agenda || undefined,
          rsvp_deadline: f.rsvp_deadline || undefined,
          participant_group: f.participant_group,
          mandatory: f.mandatory,
          pj_name: f.pj_name.trim() || undefined,
          pj_role: f.pj_role,
          pj_wa: f.pj_wa.trim() || undefined,
          notulis: f.notulis.trim() || undefined,
          qr_enabled: f.qr_enabled,
          qr_window: Number(f.qr_window),
          requires_minutes: isRapat || f.requires_minutes,
          aspiration_ids: f.aspiration_ids,
        },
      });
      toast.success("Kegiatan berhasil diterbitkan.");
      onDone();
    } catch (e: any) {
      toast.error(e.message);
      setConfirm(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open onClose={onClose} title="Buat Kegiatan" wide>
      <div className="space-y-4">
        {/* Bagian Inti (1 halaman, langsung terbit) */}
        <Field label="Nama Kegiatan" required>
          <TextInput
            value={f.title}
            onChange={(e) => set("title", e.target.value)}
            placeholder="cth: Rapat Bulanan RT atau Kerja Bakti Gang 2"
          />
        </Field>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Klasifikasi" required>
            <Select value={f.category} onChange={(e) => set("category", e.target.value)}>
              {KLASIFIKASI_OPTIONS.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
          </Field>
          <Field label="Tanggal" required>
            <TextInput type="date" value={f.date} onChange={(e) => set("date", e.target.value)} />
          </Field>
        </div>

        {f.category === "Lainnya" && (
          <Field label="Tulis Klasifikasi Kegiatan" required>
            <TextInput
              value={f.customCategory}
              onChange={(e) => set("customCategory", e.target.value)}
              placeholder="cth: Pengajian Rutin / Pelatihan UMKM"
            />
          </Field>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Field label="Jam Mulai" required>
            <TextInput type="time" value={f.start_time} onChange={(e) => set("start_time", e.target.value)} />
          </Field>
          <Field label="Jam Selesai" required>
            <TextInput type="time" value={f.end_time} onChange={(e) => set("end_time", e.target.value)} />
          </Field>
        </div>

        <Field label="Tempat / Lokasi" required>
          <TextInput
            value={f.location}
            onChange={(e) => set("location", e.target.value)}
            placeholder="cth: Balai Warga RT 14"
          />
        </Field>

        {/* Opsi Tambahan (Aspirasi, PJ, Konfirmasi Kehadiran, Notulen, QR) */}
        <div className="rounded-xl border border-hairline bg-cream/40">
          <button
            type="button"
            onClick={() => setShowExtra((v) => !v)}
            className="flex w-full items-center justify-between gap-2 px-3.5 py-3 text-left"
          >
            <div className="flex items-center gap-2">
              <SlidersHorizontal size={15} className="text-emerald" />
              <div>
                <div className="text-xs font-semibold text-charcoal sm:text-sm">Opsi tambahan</div>
                <div className="text-[11px] text-warmgray">Aspirasi warga, PJ, notulen, batas konfirmasi kehadiran & QR</div>
              </div>
            </div>
            <ChevronDown size={16} className={cn("shrink-0 text-warmgray transition", showExtra && "rotate-180")} />
          </button>

          {showExtra && (
            <div className="space-y-3.5 border-t border-hairline p-3.5">
              {/* Angkat Aspirasi Warga */}
              <div className="rounded-xl border border-emerald/25 bg-white p-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald sm:text-sm">
                  <Megaphone size={14} /> Angkat dari Aspirasi Warga
                </div>
                <p className="mt-0.5 text-[11px] text-warmgray">
                  Aspirasi yang dicentang otomatis masuk agenda, pengusul diberi tahu, dan statusnya berubah menjadi "Dibahas".
                </p>
                {openAsp.length === 0 ? (
                  <p className="mt-2 text-xs text-warmgray">Belum ada aspirasi yang menunggu dibahas.</p>
                ) : (
                  <div className="mt-2 max-h-44 space-y-1.5 overflow-y-auto">
                    {openAsp.map((a: any) => {
                      const on = f.aspiration_ids.includes(a.id);
                      return (
                        <div key={a.id} className={cn("rounded-lg border p-2", on ? "border-emerald bg-emerald-soft/20" : "border-hairline bg-white")}>
                          <label className="flex items-start gap-2 text-xs">
                            <input type="checkbox" checked={on} onChange={() => toggleAsp(a.id)} className="mt-0.5 h-4 w-4 accent-emerald" />
                            <span className="flex-1">
                              <span className="flex flex-wrap items-center gap-1.5">
                                <Badge tone="emerald">{a.category}</Badge>
                                <span className="num text-[10px] text-warmgray">👍 {a.supports}</span>
                              </span>
                              <span className="mt-0.5 block font-medium text-charcoal">{a.title}</span>
                            </span>
                          </label>
                          <button type="button" onClick={() => set("title", a.title)} className="ml-6 mt-1 text-[11px] font-semibold text-emerald hover:underline">
                            Pakai sebagai nama kegiatan →
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <Field label="Rincian Agenda / Catatan">
                <TextArea value={f.agenda} onChange={(e) => set("agenda", e.target.value)} placeholder="Agenda atau informasi tambahan untuk warga..." />
              </Field>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Nama PJ Kegiatan" hint="Kosongkan untuk memakai nama Ketua RT">
                  <TextInput value={f.pj_name} onChange={(e) => set("pj_name", e.target.value)} placeholder="cth: Pak Hendra" />
                </Field>
                <Field label="No. WA PJ">
                  <TextInput value={f.pj_wa} onChange={(e) => set("pj_wa", e.target.value)} placeholder="08xxxxxxxxxx" />
                </Field>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Kelompok Peserta">
                  <Select value={f.participant_group} onChange={(e) => set("participant_group", e.target.value)}>
                    {["Seluruh Warga", "Khusus Kepala Keluarga", "Warga Blok Tertentu", "Ibu PKK", "Karang Taruna"].map((g) => (
                      <option key={g}>{g}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Batas Konfirmasi Kehadiran">
                  <TextInput type="datetime-local" value={f.rsvp_deadline} onChange={(e) => set("rsvp_deadline", e.target.value)} />
                </Field>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Notulis">
                  <TextInput value={f.notulis} onChange={(e) => set("notulis", e.target.value)} placeholder="Nama pencatat notulen" />
                </Field>
                <Field label="Rotasi QR Presensi">
                  <Select value={f.qr_window} onChange={(e) => set("qr_window", Number(e.target.value))}>
                    <option value={30}>30 detik</option>
                    <option value={45}>45 detik</option>
                    <option value={60}>60 detik</option>
                  </Select>
                </Field>
              </div>

              <div className="space-y-2 rounded-xl border border-hairline bg-white p-3 text-xs sm:text-sm">
                <label className="flex items-center justify-between gap-2 text-charcoal">
                  <span>Wajib Hadir</span>
                  <input type="checkbox" checked={f.mandatory} onChange={(e) => set("mandatory", e.target.checked)} className="h-4 w-4 accent-emerald" />
                </label>
                <label className="flex items-center justify-between gap-2 text-charcoal">
                  <span>Wajib Terbitkan Notulen Resmi</span>
                  <input type="checkbox" checked={isRapat || f.requires_minutes} disabled={isRapat} onChange={(e) => set("requires_minutes", e.target.checked)} className="h-4 w-4 accent-emerald" />
                </label>
                <label className="flex items-center justify-between gap-2 text-charcoal">
                  <span>Aktifkan QR Presensi Dinamis</span>
                  <input type="checkbox" checked={f.qr_enabled} onChange={(e) => set("qr_enabled", e.target.checked)} className="h-4 w-4 accent-emerald" />
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Tombol Bawah Rapi */}
        <div className="grid grid-cols-2 gap-2.5 border-t border-hairline pt-4">
          <Button variant="outline" onClick={onClose}>Batal</Button>
          <Button disabled={!canSubmit} onClick={() => setConfirm(true)}>Terbitkan</Button>
        </div>
      </div>

      <ConfirmPinModal
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={submit}
        loading={busy}
        title="Terbitkan Kegiatan"
        message={<>Kegiatan <b>{f.title}</b> ({effectiveCategory}) akan tampil ke warga beserta konfirmasi kehadiran. Lanjutkan?</>}
      />
    </Modal>
  );
}

// ============================================================================
// 5. MODAL QR PRESENSI LIVE
// ============================================================================

function LiveQr({ event, onClose, onFinish }: { event: any; onClose: () => void; onFinish: () => Promise<void> }) {
  const [qr, setQr] = useState<any>(null);
  const [finishing, setFinishing] = useState(false);
  const [confirmFinish, setConfirmFinish] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try { const r = await api(`/events/${event.id}/qr`); if (active) setQr(r); } catch { /* */ }
    };
    load();
    const t = setInterval(load, 5000);
    return () => { active = false; clearInterval(t); };
  }, [event.id]);

  return (
    <Modal open onClose={onClose} title={`QR Presensi — ${event.title}`} wide>
      <div className="text-center">
        {qr ? (
          <>
            <img src={qr.qrDataUrl} alt="QR" className="mx-auto h-56 w-56 rounded-2xl border border-hairline" />
            <p className="mt-3 text-sm text-warmgray">Kode teks darurat (jika kamera bermasalah):</p>
            <div className="num mt-1 text-2xl font-bold tracking-[0.3em] text-emerald">{qr.token}</div>
            <p className="mt-1 text-xs text-warmgray">Berotasi tiap {qr.window} detik · diperbarui otomatis</p>
            <div className="mt-4 rounded-xl bg-emerald p-4 text-white">
              <div className="num text-3xl font-bold">{qr.checkins}</div>
              <div className="text-sm opacity-85">warga sudah presensi</div>
            </div>
          </>
        ) : <Spinner />}
        <p className="mt-4 flex items-center justify-center gap-1 text-xs text-warmgray">
          <QrCode size={12} /> Proyeksikan layar ini di lokasi acara. 1 keluarga = 1 presensi.
        </p>
        <div className="mt-4 border-t border-hairline pt-4">
          <Button
            className="w-full"
            loading={finishing}
            onClick={() => setConfirmFinish(true)}
          >
            <Square size={14} /> Selesaikan Acara & Lengkapi Notulen
          </Button>
        </div>
      </div>

      <ConfirmModal
        open={confirmFinish}
        onClose={() => setConfirmFinish(false)}
        onConfirm={async () => {
          setFinishing(true);
          try {
            setConfirmFinish(false);
            await onFinish();
          } finally {
            setFinishing(false);
          }
        }}
        loading={finishing}
        title="Selesaikan Acara Sekarang?"
        message={<>QR Presensi untuk <b>{event.title}</b> akan ditutup dan warga tidak dapat melakukan presensi lagi. Anda akan diarahkan untuk melengkapi notulen & dokumentasi.</>}
        confirmText="Ya, Selesaikan Acara"
      />
    </Modal>
  );
}

// ============================================================================
// 6. MODAL LENGKAPI NOTULEN / EVALUASI & DOKUMENTASI
// ============================================================================

function CompleteEventModal({ event, onClose }: { event: any; onClose: () => void }) {
  const gal = useApi<any>("/services/gallery");
  const min = useApi<any>(`/events/${event.id}/minutes`, [event.id]);
  const [caption, setCaption] = useState("");
  const [photo, setPhoto] = useState("");
  const [m, setM] = useState<any>({ summary: "", decisions: "", action_items: "" });
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (min.data?.minutes) {
      setM({
        summary: min.data.minutes.summary ?? "",
        decisions: min.data.minutes.decisions ?? "",
        action_items: min.data.minutes.action_items ?? "",
      });
    }
  }, [min.data]);

  const photos = (gal.data?.gallery ?? []).filter((g: any) => g.event_id === event.id);
  const minFinal = min.data?.minutes?.status === "FINAL";
  const isRapat = Boolean(event.requires_minutes || /rapat/i.test(event.category ?? ""));
  const notesTitle = isRapat ? "Notulen Rapat" : "Evaluasi Kegiatan";

  async function addPhoto() {
    if (!photo) return;
    setBusy(true);
    try {
      await api("/services/gallery", { method: "POST", body: { title: event.title, caption, photo, taken_at: event.date, event_id: event.id } });
      toast.success("Foto dokumentasi tersimpan.");
      setPhoto("");
      setCaption("");
      gal.refetch();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveMinutes() {
    setBusy(true);
    try {
      await api(`/events/${event.id}/minutes`, { method: "POST", body: m });
      toast.success(`Draf ${notesTitle.toLowerCase()} disimpan.`);
      min.refetch();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function finalizeMinutes(pin: string) {
    setBusy(true);
    try {
      if (!min.data?.minutes || (min.data.minutes.summary ?? "") !== m.summary) {
        await api(`/events/${event.id}/minutes`, { method: "POST", body: m });
      }
      const r = await api<any>(`/events/${event.id}/minutes/finalize`, { method: "POST", pin });
      toast.success(`${notesTitle} final & terkunci (${r.checksum.slice(0, 10)}…).`);
      setConfirm(false);
      min.refetch();
    } catch (e: any) {
      toast.error(e.message);
      setConfirm(false);
    } finally {
      setBusy(false);
    }
  }

  const docOk = photos.length > 0;
  const minutesOk = minFinal;

  const Step = ({ ok, label }: { ok: boolean; label: string }) => (
    <div className={cn("flex items-center gap-1.5 text-xs font-semibold", ok ? "text-emerald" : "text-warmgray")}>
      {ok ? <CheckCircle2 size={14} /> : <Circle size={14} />} {label}
    </div>
  );

  return (
    <Modal open onClose={onClose} title={`Lengkapi Arsip: ${event.title}`} wide>
      <div className="space-y-4">
        <div className="rounded-xl bg-emerald-soft p-3">
          <p className="text-sm font-semibold text-emerald">Lengkapi {notesTitle.toLowerCase()} & dokumentasi agar warga bisa mengakses rekap acara.</p>
          <div className="mt-2 flex flex-wrap gap-4">
            <Step ok={minutesOk} label={minFinal ? `${isRapat ? "Notulen" : "Evaluasi"} final` : `${isRapat ? "Notulen" : "Evaluasi"} belum disahkan`} />
            <Step ok={docOk} label={`Dokumentasi (${photos.length} foto)`} />
          </div>
        </div>

        {/* Notulen / Evaluasi */}
        <div className="rounded-xl border border-hairline p-4">
          <div className="flex items-center gap-1.5 text-sm font-semibold text-charcoal"><FileText size={15} /> {notesTitle}</div>
          {minFinal ? (
            <div className="mt-2">
              <Badge tone="aman"><Lock size={10} className="mr-1 inline" /> Final & Terkunci</Badge>
              <div className="mt-2 rounded-lg bg-cream p-3 text-sm text-charcoal">{min.data.minutes.summary}</div>
            </div>
          ) : (
            <div className="mt-2 space-y-2.5">
              <Field label={isRapat ? "Ringkasan Butir Musyawarah" : "Ringkasan & Evaluasi Pelaksanaan"} required>
                <TextArea value={m.summary} onChange={(e) => setM({ ...m, summary: e.target.value })} />
              </Field>
              <Field label={isRapat ? "Keputusan Mufakat" : "Hasil & Capaian"}>
                <TextArea value={m.decisions} onChange={(e) => setM({ ...m, decisions: e.target.value })} />
              </Field>
              <Field label={isRapat ? "Penugasan Tindak Lanjut (PJ + tenggat)" : "Saran & Rencana Berikutnya"}>
                <TextArea value={m.action_items} onChange={(e) => setM({ ...m, action_items: e.target.value })} />
              </Field>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" loading={busy} disabled={m.summary.trim().length < 3} onClick={saveMinutes}>Simpan Draf</Button>
                <Button disabled={m.summary.trim().length < 3} onClick={() => setConfirm(true)}><Lock size={14} /> Sahkan Final</Button>
              </div>
            </div>
          )}
        </div>

        {/* Dokumentasi */}
        <div className="rounded-xl border border-hairline p-4">
          <div className="flex items-center gap-1.5 text-sm font-semibold text-charcoal"><ImageIcon size={15} /> Foto Dokumentasi</div>
          <p className="mt-0.5 text-[11px] text-warmgray">Tampil di kartu riwayat kegiatan warga. Bisa unggah beberapa foto.</p>
          {photos.length > 0 && (
            <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
              {photos.map((g: any) => <img key={g.id} src={g.photo} alt={g.caption || "Dokumentasi"} className="h-16 w-full rounded-lg object-cover" />)}
            </div>
          )}
          <div className="mt-3 space-y-2">
            <TextInput value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Keterangan foto (cth: Warga bergotong royong)" />
            <PhotoInput value={photo} onChange={setPhoto} label="Ambil / unggah foto kegiatan" />
            <Button variant="outline" className="w-full" loading={busy} disabled={!photo} onClick={addPhoto}><Plus size={14} /> Tambah Foto</Button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-hairline pt-3">
          <span className="text-xs text-warmgray">{docOk && minutesOk ? "Arsip lengkap ✓" : "Anda dapat menutup dan melanjutkannya nanti."}</span>
          <Button variant={docOk && minutesOk ? "primary" : "outline"} onClick={onClose}>{docOk && minutesOk ? "Selesai" : "Tutup"}</Button>
        </div>
      </div>

      <ConfirmPinModal
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={finalizeMinutes}
        loading={busy}
        title={`Sahkan ${notesTitle} Final`}
        message={`${notesTitle} akan dikunci permanen dengan kode verifikasi keaslian dan tidak dapat diubah lagi. Lanjutkan?`}
      />
    </Modal>
  );
}

// ============================================================================
// 7. MODAL LIHAT REKAP (Kehadiran + Notulen/Evaluasi Final + Dokumentasi)
// ============================================================================

function EventRecapModal({ event, onClose }: { event: any; onClose: () => void }) {
  const gal = useApi<any>("/services/gallery");
  const min = useApi<any>(`/events/${event.id}/minutes`, [event.id]);
  const att = useApi<any>(`/events/${event.id}/attendance`, [event.id]);
  const [addingDoc, setAddingDoc] = useState(false);
  const [caption, setCaption] = useState("");
  const [photo, setPhoto] = useState("");
  const [busy, setBusy] = useState(false);

  const photos = (gal.data?.gallery ?? []).filter((g: any) => g.event_id === event.id);
  const isRapat = Boolean(event.requires_minutes || /rapat/i.test(event.category ?? ""));
  const notesTitle = isRapat ? "Notulen Rapat" : "Evaluasi Kegiatan";
  const checkins = att.data?.checkins ?? event.attendance?.checkins ?? 0;
  const invited = event.invitedKK ?? 0;
  const pct = invited > 0 ? Math.round((checkins / invited) * 100) : 0;

  async function addPhoto() {
    if (!photo) return;
    setBusy(true);
    try {
      await api("/services/gallery", { method: "POST", body: { title: event.title, caption, photo, taken_at: event.date, event_id: event.id } });
      toast.success("Foto dokumentasi ditambahkan.");
      setPhoto("");
      setCaption("");
      setAddingDoc(false);
      gal.refetch();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open onClose={onClose} title={`Rekap: ${event.title}`} wide>
      <div className="space-y-4">
        {/* Ringkasan Kehadiran */}
        <div className="rounded-xl bg-cream p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-warmgray">Ringkasan Kehadiran</div>
              <div className="mt-1 text-xs text-warmgray">{fmtDate(event.date)} · {event.start_time}–{event.end_time} WIB{event.location ? ` · ${event.location}` : ""}</div>
            </div>
            <div className="text-right">
              <div className="num text-xl font-bold text-emerald">{checkins}{invited ? `/${invited} KK` : " hadir"}</div>
              {invited > 0 && <div className="text-[11px] text-warmgray">{pct}% kehadiran presensi</div>}
            </div>
          </div>
          {att.data && (
            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-hairline/70 pt-3 text-xs sm:grid-cols-4">
              <div className="rounded-lg bg-white px-2.5 py-2"><span className="text-warmgray">Konfirmasi Hadir:</span> <b className="num text-charcoal">{att.data.hadir}</b></div>
              <div className="rounded-lg bg-white px-2.5 py-2"><span className="text-warmgray">Terlambat:</span> <b className="num text-charcoal">{att.data.telat}</b></div>
              <div className="rounded-lg bg-white px-2.5 py-2"><span className="text-warmgray">Belum Pasti:</span> <b className="num text-charcoal">{att.data.belum}</b></div>
              <div className="rounded-lg bg-white px-2.5 py-2"><span className="text-warmgray">Tidak Hadir:</span> <b className="num text-charcoal">{att.data.tidak}</b></div>
            </div>
          )}
        </div>

        {/* Notulen / Evaluasi Final */}
        <div className="rounded-xl border border-hairline p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-sm font-semibold text-charcoal"><FileText size={15} /> {notesTitle}</span>
            <Badge tone="aman"><Lock size={10} className="mr-1 inline" /> Final & Terkunci</Badge>
          </div>
          {min.loading ? (
            <Spinner />
          ) : min.data?.minutes ? (
            <div className="space-y-2 text-xs leading-relaxed text-charcoal sm:text-sm">
              <p>{min.data.minutes.summary}</p>
              {min.data.minutes.decisions && (
                <div className="rounded-lg bg-cream p-2.5">
                  <div className="text-[11px] font-semibold text-warmgray">{isRapat ? "Keputusan Mufakat" : "Hasil & Capaian"}</div>
                  <p className="mt-0.5">{min.data.minutes.decisions}</p>
                </div>
              )}
              {min.data.minutes.action_items && (
                <div className="rounded-lg bg-cream p-2.5">
                  <div className="text-[11px] font-semibold text-warmgray">{isRapat ? "Tindak Lanjut" : "Saran Berikutnya"}</div>
                  <p className="mt-0.5">{min.data.minutes.action_items}</p>
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-warmgray">Belum ada catatan notulen.</p>
          )}
        </div>

        {/* Dokumentasi Foto */}
        <div className="rounded-xl border border-hairline p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-sm font-semibold text-charcoal">
              <ImageIcon size={15} /> Dokumentasi ({photos.length} foto)
            </span>
            <Button variant="outline" className="!px-2.5 !py-1.5 !text-xs" onClick={() => setAddingDoc((v) => !v)}>
              <Plus size={13} /> {addingDoc ? "Tutup" : "Tambah Foto"}
            </Button>
          </div>

          {photos.length === 0 ? (
            <p className="text-xs text-warmgray">Belum ada foto dokumentasi untuk kegiatan ini.</p>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {photos.map((g: any) => (
                <div key={g.id} className="overflow-hidden rounded-xl border border-hairline bg-cream/40">
                  <img src={g.photo} alt={g.caption || event.title} className="h-28 w-full object-cover" />
                  {g.caption && <div className="p-2 text-[11px] text-charcoal">{g.caption}</div>}
                </div>
              ))}
            </div>
          )}

          {addingDoc && (
            <div className="space-y-2 border-t border-hairline pt-3">
              <TextInput value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Keterangan foto" />
              <PhotoInput value={photo} onChange={setPhoto} label="Ambil / unggah foto kegiatan" />
              <Button className="w-full" loading={busy} disabled={!photo} onClick={addPhoto}>Simpan Foto</Button>
            </div>
          )}
        </div>

        <div className="flex justify-end border-t border-hairline pt-3">
          <Button variant="outline" onClick={onClose}>Tutup</Button>
        </div>
      </div>
    </Modal>
  );
}
