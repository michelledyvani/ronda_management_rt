import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  CalendarDays, MapPin, QrCode, CheckCircle2, Users, Image as ImageIcon,
  FileText, Lock, ClipboardCheck, ShieldCheck, AlertCircle, XCircle,
  Bell, BellRing, ChevronDown, Filter, History, Clock, Keyboard, Camera,
} from "lucide-react";
import { useApi, fmtDate } from "../../lib/useApi";
import { api } from "../../api/client";
import { Card, SectionTitle, Spinner, ErrorState, Badge, Button, Modal, Field, TextInput, TextArea, FilterDropdown, cn } from "../../components/ui";
import { toast } from "../../store/toast";
import { ActivityStrip } from "../../components/ActivityStrip";

function isRapatEvent(e: any) {
  return Boolean(e?.requires_minutes || /rapat/i.test(e?.category ?? "") || /rapat/i.test(e?.title ?? ""));
}

const STATUS_TONE: Record<string, "emerald" | "bahaya" | "neutral"> = {
  TERJADWAL: "emerald",
  BERLANGSUNG: "bahaya",
  SELESAI: "neutral",
  TERARSIP: "neutral",
};

const STATUS_LABEL: Record<string, string> = {
  TERJADWAL: "Belum Mulai",
  BERLANGSUNG: "Sedang Berlangsung",
  SELESAI: "Selesai",
  TERARSIP: "Selesai",
};

const RSVP_OPTIONS = [
  { key: "HADIR", label: "Hadir", needsReason: false, canRemind: true },
  { key: "TELAT", label: "Terlambat", needsReason: false, canRemind: true },
  { key: "BELUM_PASTIKAN", label: "Belum Bisa Ditentukan", needsReason: true, canRemind: true },
  { key: "TIDAK", label: "Tidak Hadir", needsReason: true, canRemind: false },
] as const;

type RsvpChoice = (typeof RSVP_OPTIONS)[number]["key"];

const RSVP_LABEL: Record<string, string> = {
  HADIR: "Hadir",
  TELAT: "Terlambat",
  BELUM_PASTIKAN: "Belum Bisa Ditentukan",
  MUNGKIN: "Belum Bisa Ditentukan",
  TIDAK: "Tidak Hadir",
};

function downloadIcsReminder(ev: any) {
  const cleanDate = String(ev.date ?? "").replace(/-/g, "");
  const start = String(ev.start_time ?? "08:00").replace(":", "") + "00";
  const end = String(ev.end_time ?? "10:00").replace(":", "") + "00";
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//RT Digital//Kegiatan//ID",
    "BEGIN:VEVENT",
    `DTSTART:${cleanDate}T${start}`,
    `DTEND:${cleanDate}T${end}`,
    `SUMMARY:${ev.title}`,
    `LOCATION:${ev.location ?? "Lingkungan RT"}`,
    `DESCRIPTION:${ev.agenda ?? "Kegiatan RT"}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT30M",
    "ACTION:DISPLAY",
    `DESCRIPTION:Pengingat: ${ev.title}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `pengingat-kegiatan-${ev.id}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function WargaKegiatan() {
  const [params, setParams] = useSearchParams();
  const [actTick, setActTick] = useState(0);
  const { data, loading, error, refetch } = useApi<any>("/events", [actTick]);
  const myAtt = useApi<any>("/events/my-attendance", [actTick]);
  const gallery = useApi<any>("/services/gallery");

  // Filter status tampilan (Semua / Belum Selesai / Sudah Selesai) & Kategori
  const [statusFilter, setStatusFilter] = useState<"semua" | "aktif" | "selesai">(() =>
    params.get("tab") === "kehadiran" ? "selesai" : "semua",
  );
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [rekapFilter, setRekapFilter] = useState<"ALL" | "HADIR" | "TIDAK">("ALL");

  // Modals
  const [rsvpModalEv, setRsvpModalEv] = useState<any>(null);
  const [checkinEv, setCheckinEv] = useState<any>(null);
  const [historyModal, setHistoryModal] = useState<{ event: any; tab: "doc" | "notes" } | null>(null);

  const rekapRef = useRef<HTMLDivElement | null>(null);

  // Tautan KPI Beranda (/app/kegiatan?tab=kehadiran) langsung membuka & menyorot Rekap Kehadiran
  useEffect(() => {
    const t = params.get("tab");
    if (t === "kehadiran") {
      setStatusFilter("selesai");
      setTimeout(() => rekapRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
    }
  }, [params]);

  // Buka otomatis modal kegiatan bila diarahkan dari Kalender (?event=<id>)
  useEffect(() => {
    const evId = params.get("event");
    if (!evId || !data?.events) return;
    const found = (data.events as any[]).find((x) => String(x.id) === evId);
    if (found) {
      const isFinished = found.status === "SELESAI" || found.status === "TERARSIP";
      if (isFinished) setHistoryModal({ event: found, tab: "doc" });
      else if (found.status === "BERLANGSUNG") setCheckinEv(found);
      else setRsvpModalEv(found);
      const next = new URLSearchParams(params);
      next.delete("event");
      setParams(next, { replace: true });
    }
  }, [params, data, setParams]);

  const events: any[] = data?.events ?? [];

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const e of events) if (e.category) set.add(String(e.category));
    return Array.from(set);
  }, [events]);

  if (loading || myAtt.loading) return <Spinner />;
  if (error || myAtt.error) return <ErrorState message={error || myAtt.error || "Gagal memuat data kegiatan."} onRetry={refreshAll} />;

  const eventPhotos = (id: number) => (gallery.data?.gallery ?? []).filter((g: any) => g.event_id === id);

  // Pisahkan tegas:
  // - Bagian Atas: HANYA kegiatan belum berlangsung (TERJADWAL) & sedang berlangsung (BERLANGSUNG)
  // - Bagian Bawah (Rekap Kehadiran): seluruh kegiatan selesai (SELESAI / TERARSIP)
  const activeEvents = events.filter((e) => {
    const isActive = e.status === "TERJADWAL" || e.status === "BERLANGSUNG";
    const matchCat = categoryFilter === "ALL" || e.category === categoryFilter;
    return isActive && matchCat;
  });

  // Gabungkan data kegiatan selesai dari sumber tunggal my-attendance (agar KPI & rincian selalu 100% sama)
  const allAttEvents: any[] = myAtt.data?.events ?? [];
  const finishedFromAtt = allAttEvents
    .filter((e) => e.status === "SELESAI" || e.status === "TERARSIP")
    .map((att) => {
      const full = events.find((x) => x.id === att.id) ?? {};
      return {
        ...full,
        ...att,
        myRsvp: att.my_rsvp ?? full.myRsvp ?? null,
        myRsvpReason: att.my_rsvp_reason ?? full.myRsvpReason ?? null,
        checkedIn: Boolean(att.checked_in),
        checkedAt: att.checked_at ?? full.checkedAt ?? null,
        checkinMethod: att.checkin_method ?? full.checkinMethod ?? null,
        checkinProofCode: att.checkin_proof_code ?? full.checkinProofCode ?? null,
        attendance: att.attendance ?? full.attendance ?? { checkins: 0, hadir: 0, telat: 0, belum: 0, tidak: 0, totalRsvp: 0 },
      };
    });

  const finishedFiltered = finishedFromAtt.filter((e) => {
    const matchCat = categoryFilter === "ALL" || e.category === categoryFilter;
    const matchAtt =
      rekapFilter === "ALL" ? true : rekapFilter === "HADIR" ? e.checkedIn : !e.checkedIn;
    return matchCat && matchAtt;
  });

  const totalActiveAll = events.filter((e) => e.status === "TERJADWAL" || e.status === "BERLANGSUNG").length;
  const totalFinishedAll = finishedFromAtt.length;
  const pct = myAtt.data?.percentage ?? null;

  function jumpToRekap() {
    setStatusFilter("selesai");
    const next = new URLSearchParams(params);
    next.set("tab", "kehadiran");
    setParams(next, { replace: true });
    setTimeout(() => rekapRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  }

  function handleStatusSwitch(next: "semua" | "aktif" | "selesai") {
    setStatusFilter(next);
    const p = new URLSearchParams(params);
    if (next === "selesai") p.set("tab", "kehadiran");
    else p.delete("tab");
    setParams(p, { replace: true });
  }

  function refreshAll() {
    setActTick((n) => n + 1);
    refetch();
    myAtt.refetch();
  }

  return (
    <div className="space-y-5">
      {/* Header + pintasan cepat ke Rekap Kehadiran (tanpa perlu scroll panjang) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-charcoal">Kegiatan</h1>
        <button
          type="button"
          onClick={jumpToRekap}
          className={cn(
            "inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition sm:text-sm press",
            statusFilter === "selesai"
              ? "border-emerald bg-emerald text-white shadow-sm"
              : "border-emerald/30 bg-emerald-soft/60 text-emerald hover:bg-emerald-soft",
          )}
        >
          <History size={15} />
          <span>Rekap Kehadiran ({totalFinishedAll})</span>
        </button>
      </div>

      {/* Bar Filter: Status (Semua / Belum Selesai / Sudah Selesai) + Kategori */}
      <Card className="!p-3 space-y-2.5">
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-cream p-1">
          {([
            ["semua", `Semua (${totalActiveAll + totalFinishedAll})`],
            ["aktif", `Belum Selesai (${totalActiveAll})`],
            ["selesai", `Sudah Selesai (${totalFinishedAll})`],
          ] as const).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => handleStatusSwitch(k)}
              className={cn(
                "min-h-[38px] rounded-lg px-2 py-1.5 text-[11px] font-semibold transition sm:text-xs",
                statusFilter === k ? "bg-emerald text-white shadow-sm" : "text-warmgray hover:text-charcoal",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <FilterDropdown
          icon={<Filter size={14} />}
          ariaLabel="Filter kategori kegiatan"
          value={categoryFilter}
          onChange={setCategoryFilter}
          fullWidth
        >
          <option value="ALL">Kategori: Semua Kegiatan</option>
          {categories.map((c) => (
            <option key={c} value={c}>Kategori: {c}</option>
          ))}
        </FilterDropdown>
      </Card>

      {/* BAGIAN ATAS: Kegiatan Belum Mulai & Sedang Berlangsung */}
      {statusFilter !== "selesai" && (
        <section className="space-y-3">
          <SectionTitle
            title={`Kegiatan Aktif (${activeEvents.length})`}
            sub="Kegiatan yang akan datang & sedang berlangsung — ketuk kartu untuk isi kehadiran atau presensi"
          />

          {activeEvents.length === 0 ? (
            <Card>
              <p className="text-center text-sm text-warmgray">
                {categoryFilter !== "ALL"
                  ? "Tidak ada kegiatan aktif pada kategori ini."
                  : "Tidak ada kegiatan yang akan datang atau sedang berlangsung saat ini."}
              </p>
            </Card>
          ) : (
            activeEvents.map((e) => {
              const isLive = e.status === "BERLANGSUNG";
              const isRapat = isRapatEvent(e);
              const att = e.attendance ?? { checkins: 0, totalRsvp: 0, hadir: 0, telat: 0 };

              return (
                <Card
                  key={e.id}
                  className={cn(
                    "!p-4 sm:!p-5 cursor-pointer transition hover:border-emerald/45 hover:shadow-md",
                    isLive && "border-terracotta/40 bg-bahaya-soft/15",
                  )}
                >
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => (isLive ? (!e.checkedIn ? setCheckinEv(e) : undefined) : setRsvpModalEv(e))}
                    onKeyDown={(ev) => {
                      if (ev.key === "Enter" || ev.key === " ") {
                        ev.preventDefault();
                        if (isLive) { if (!e.checkedIn) setCheckinEv(e); }
                        else setRsvpModalEv(e);
                      }
                    }}
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      {e.category && <Badge tone={isRapat ? "emerald" : "neutral"}>{e.category}</Badge>}
                      <Badge tone={STATUS_TONE[e.status] ?? "neutral"}>{STATUS_LABEL[e.status] ?? e.status}</Badge>
                      {e.mandatory ? <Badge tone="waspada">Wajib</Badge> : null}
                      {e.checkedIn && (
                        <Badge tone="aman">
                          <CheckCircle2 size={11} className="mr-1 shrink-0" />
                          Hadir · {e.checkinProofCode}
                        </Badge>
                      )}
                      {!isLive && e.myRsvp && (
                        <Badge tone={e.myRsvp === "TIDAK" ? "bahaya" : "emerald"}>
                          Konfirmasi: {RSVP_LABEL[e.myRsvp] ?? e.myRsvp}
                        </Badge>
                      )}
                      {!isLive && e.myRemindMe && (
                        <Badge tone="aman">
                          <BellRing size={11} className="mr-1 shrink-0" /> Pengingat Aktif
                        </Badge>
                      )}
                    </div>

                    <h3 className="mt-2 text-base font-semibold leading-snug text-charcoal">{e.title}</h3>

                    <div className="mt-2.5 space-y-1.5 text-xs text-warmgray">
                      <div className="flex items-center gap-1.5">
                        <CalendarDays size={13} className="shrink-0 text-emerald" />
                        <span>{fmtDate(e.date)} · {e.start_time}–{e.end_time} WIB</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <MapPin size={13} className="shrink-0 text-emerald" />
                        <span className="truncate">{e.location}</span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        <span className="truncate">PJ: {e.pj_name}{e.pj_role ? ` (${e.pj_role})` : ""}</span>
                        <span className="inline-flex items-center gap-1 font-medium text-warmgray">
                          <Users size={12} className="text-emerald" />
                          {isLive ? `${att.checkins} hadir · ` : ""}{att.totalRsvp} konfirmasi
                        </span>
                      </div>
                    </div>

                    {!isLive && e.myRsvpReason && (
                      <div className="mt-2.5 rounded-xl bg-cream px-3 py-2 text-xs text-warmgray">
                        Alasan Anda: <span className="font-medium text-charcoal">{e.myRsvpReason}</span>
                      </div>
                    )}

                    {/* Bukti presensi bila sedang berlangsung & sudah check-in */}
                    {isLive && e.checkedIn && (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-aman/25 bg-aman-soft/50 px-3 py-2 text-xs text-[#0f5e42]">
                        <span className="flex items-center gap-1.5 font-semibold">
                          <ShieldCheck size={14} className="shrink-0 text-aman" />
                          Presensi tercatat otomatis hadir ({e.checkinMethod ?? "QR"})
                        </span>
                        <span className="num text-[11px] font-semibold">{e.checkinProofCode}</span>
                      </div>
                    )}

                    {/* Footer tombol aksi */}
                    <div className="mt-3.5 border-t border-hairline pt-3">
                      {!isLive ? (
                        <Button
                          variant={e.myRsvp ? "outline" : "primary"}
                          className="w-full sm:w-auto"
                          onClick={(ev) => { ev.stopPropagation(); setRsvpModalEv(e); }}
                        >
                          <CalendarDays size={15} />
                          {e.myRsvp ? "Ubah Konfirmasi Kehadiran" : "Isi Kehadiran"}
                        </Button>
                      ) : !e.checkedIn ? (
                        <Button
                          variant="secondary"
                          className="w-full sm:w-auto"
                          onClick={(ev) => { ev.stopPropagation(); setCheckinEv(e); }}
                        >
                          <QrCode size={16} /> Pindai QR / Masukkan Kode Presensi
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </Card>
              );
            })
          )}
        </section>
      )}

      {/* BAGIAN BAWAH (PENGGANTI DOKUMENTASI KEGIATAN): REKAP KEHADIRAN SAYA */}
      {statusFilter !== "aktif" && (
        <section ref={rekapRef} id="rekap-kehadiran" className="space-y-4">
          <SectionTitle
            title="Rekap Kehadiran Saya"
            sub="Kegiatan yang sudah selesai otomatis masuk ke sini lengkap dengan bukti presensi, dokumentasi & notulen/evaluasi"
          />

          {/* Kartu Ringkasan KPI Kehadiran (sumber data tunggal dengan kartu Beranda Warga) */}
          <Card className="bg-emerald text-white !p-4 sm:!p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs opacity-85 sm:text-sm">Kehadiran Kegiatan Anda</div>
                <div className={cn("mt-1 font-bold", pct === null ? "text-xl" : "num text-3xl")}>
                  {pct === null ? "Belum ada data" : `${pct}%`}
                </div>
                <div className="mt-1 text-xs opacity-85 sm:text-sm">
                  {pct === null
                    ? "Belum ada kegiatan selesai yang mengundang warga"
                    : `${myAtt.data.attendedCount} dari ${myAtt.data.totalFinished} kegiatan selesai dihadiri · target ${myAtt.data.targetPct}%`}
                </div>
              </div>
              {pct !== null && (
                <Badge tone={pct >= 60 ? "aman" : pct >= 40 ? "waspada" : "bahaya"}>
                  {pct >= 60 ? "Memenuhi target" : "Di bawah target"}
                </Badge>
              )}
            </div>
          </Card>

          {/* Filter cepat Hadir / Tidak Hadir */}
          <div className="flex flex-wrap gap-1.5">
            {([
              ["ALL", `Semua (${finishedFromAtt.filter((e) => categoryFilter === "ALL" || e.category === categoryFilter).length})`],
              ["HADIR", `Hadir (${finishedFromAtt.filter((e) => (categoryFilter === "ALL" || e.category === categoryFilter) && e.checkedIn).length})`],
              ["TIDAK", `Tidak Hadir (${finishedFromAtt.filter((e) => (categoryFilter === "ALL" || e.category === categoryFilter) && !e.checkedIn).length})`],
            ] as const).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setRekapFilter(k)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-semibold transition",
                  rekapFilter === k
                    ? "border-emerald bg-emerald text-white"
                    : "border-hairline bg-white text-warmgray hover:border-emerald/40",
                )}
              >
                {lbl}
              </button>
            ))}
          </div>

          {finishedFiltered.length === 0 ? (
            <Card>
              <p className="text-center text-sm text-warmgray">
                Belum ada kegiatan selesai pada filter ini.
              </p>
            </Card>
          ) : (
            <div className="space-y-3">
              {finishedFiltered.map((e) => {
                const isRapat = isRapatEvent(e);
                const photos = eventPhotos(e.id);
                const notesLabel = isRapat ? "Notulen" : "Evaluasi";
                const att = e.attendance ?? { checkins: 0, totalRsvp: 0 };

                return (
                  <Card
                    key={e.id}
                    className={cn(
                      "!p-4 sm:!p-5 transition hover:border-emerald/40",
                      e.checkedIn ? "border-aman/30 bg-aman-soft/15" : "bg-white",
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {e.category && <Badge tone={isRapat ? "emerald" : "neutral"}>{e.category}</Badge>}
                        {e.checkedIn ? (
                          <Badge tone="aman">
                            <CheckCircle2 size={11} className="mr-1 shrink-0" /> Hadir
                          </Badge>
                        ) : (
                          <Badge tone="bahaya">
                            <XCircle size={11} className="mr-1 shrink-0" /> Tidak Hadir
                          </Badge>
                        )}
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-warmgray">
                        <Users size={12} className="text-emerald" />
                        {att.checkins} hadir · {att.totalRsvp} konfirmasi
                      </span>
                    </div>

                    <h3 className="mt-2 text-base font-semibold leading-snug text-charcoal">{e.title}</h3>

                    <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-warmgray">
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays size={13} className="text-emerald" /> {fmtDate(e.date)}
                        {e.start_time ? ` · ${e.start_time}–${e.end_time} WIB` : ""}
                      </span>
                      {e.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={13} className="text-emerald" /> {e.location}
                        </span>
                      )}
                    </div>

                    {/* Bukti presensi jika hadir / keterangan konfirmasi jika tidak hadir */}
                    <div className="mt-3 space-y-1.5">
                      {e.checkedIn ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-aman/25 bg-aman-soft/60 px-3 py-2 text-xs text-[#0f5e42]">
                          <span className="flex items-center gap-1.5 font-semibold">
                            <ShieldCheck size={14} className="shrink-0 text-aman" />
                            Bukti Presensi ({e.checkinMethod === "KODE" ? "Kode" : "QR"})
                          </span>
                          <span className="num text-[11px] font-semibold">
                            {e.checkinProofCode} ·{" "}
                            {e.checkedAt
                              ? new Date(e.checkedAt).toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
                              : fmtDate(e.date)}
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-start gap-1.5 rounded-xl bg-cream px-3 py-2 text-xs text-warmgray">
                          <AlertCircle size={14} className="mt-0.5 shrink-0 text-waspada" />
                          <span>
                            {e.myRsvp
                              ? `Konfirmasi Anda sebelumnya: ${RSVP_LABEL[e.myRsvp] ?? e.myRsvp}${e.myRsvpReason ? ` (${e.myRsvpReason})` : ""}.`
                              : "Anda tidak tercatat hadir dan belum mengisi konfirmasi kehadiran pada kegiatan ini."}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Akses Dokumentasi & Notulen/Evaluasi di setiap card kegiatan selesai */}
                    <div className="mt-3.5 grid grid-cols-2 gap-2 border-t border-hairline pt-3 sm:flex sm:flex-wrap">
                      <Button
                        variant="outline"
                        className="w-full justify-center px-3 py-2 text-xs sm:w-auto sm:text-sm"
                        onClick={() => setHistoryModal({ event: e, tab: "doc" })}
                      >
                        <ImageIcon size={14} className="shrink-0" />
                        <span className="truncate">Dokumentasi{photos.length > 0 ? ` (${photos.length})` : ""}</span>
                      </Button>
                      <Button
                        variant="outline"
                        className="w-full justify-center px-3 py-2 text-xs sm:w-auto sm:text-sm"
                        onClick={() => setHistoryModal({ event: e, tab: "notes" })}
                      >
                        {isRapat ? <FileText size={14} className="shrink-0" /> : <ClipboardCheck size={14} className="shrink-0" />}
                        <span className="truncate">{notesLabel}</span>
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Modal Detail & Konfirmasi Kehadiran (Kegiatan Belum Mulai) */}
      {rsvpModalEv && (
        <EventRsvpModal
          event={rsvpModalEv}
          onClose={() => setRsvpModalEv(null)}
          onSaved={() => {
            setRsvpModalEv(null);
            refreshAll();
          }}
        />
      )}

      {/* Modal Presensi QR / Kode (Kegiatan Sedang Berlangsung) */}
      {checkinEv && (
        <EventCheckinModal
          event={checkinEv}
          onClose={() => setCheckinEv(null)}
          onCheckedIn={() => {
            setCheckinEv(null);
            refreshAll();
          }}
        />
      )}

      {/* Modal Detail Kegiatan Selesai (Status Hadir/Tidak, Statistik Hadir & RSVP, Dokumentasi, Notulen/Evaluasi) */}
      {historyModal && (
        <EventHistoryModal
          event={historyModal.event}
          initialTab={historyModal.tab}
          photos={eventPhotos(historyModal.event.id)}
          onClose={() => setHistoryModal(null)}
        />
      )}

      <ActivityStrip scope="kegiatan" title="Jejak audit Kegiatan" refreshKey={actTick} />
    </div>
  );
}

/** Modal Konfirmasi Kehadiran 4 pilihan + alasan wajib (Tidak Hadir / Belum Bisa Ditentukan) + fitur Ingatkan Saya. */
function EventRsvpModal({
  event,
  onClose,
  onSaved,
}: {
  event: any;
  onClose: () => void;
  onSaved: () => void;
}) {
  const initialChoice = (event.myRsvp === "MUNGKIN" ? "BELUM_PASTIKAN" : event.myRsvp) || "HADIR";
  const [choice, setChoice] = useState<RsvpChoice>(initialChoice as RsvpChoice);
  const [reason, setReason] = useState<string>(event.myRsvpReason ?? "");
  const [remindMe, setRemindMe] = useState<boolean>(Boolean(event.myRemindMe));
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);

  const selectedOpt = RSVP_OPTIONS.find((o) => o.key === choice) ?? RSVP_OPTIONS[0];
  const reasonErr = selectedOpt.needsReason && reason.trim().length < 3
    ? choice === "TIDAK"
      ? "Alasan tidak hadir wajib diisi (minimal 3 karakter)."
      : "Alasan belum bisa menentukan wajib diisi (minimal 3 karakter)."
    : "";

  async function save() {
    setTried(true);
    if (reasonErr) return;
    setBusy(true);
    try {
      await api(`/events/${event.id}/rsvp`, {
        method: "POST",
        body: {
          status: choice,
          reason: selectedOpt.needsReason ? reason.trim() : undefined,
          remind_me: selectedOpt.canRemind ? remindMe : false,
        },
      });
      toast.success(
        selectedOpt.canRemind && remindMe
          ? "Konfirmasi kehadiran tersimpan & pengingat diaktifkan!"
          : "Konfirmasi kehadiran tersimpan.",
      );
      onSaved();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  const att = event.attendance ?? { hadir: 0, telat: 0, belum: 0, tidak: 0, totalRsvp: 0 };

  return (
    <Modal open onClose={onClose} title="Konfirmasi Kehadiran" wide>
      <div className="space-y-4">
        <div className="rounded-xl bg-cream p-3.5 space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {event.category && <Badge tone="emerald">{event.category}</Badge>}
            <Badge tone="neutral">Belum Mulai</Badge>
            {event.mandatory ? <Badge tone="waspada">Wajib</Badge> : null}
          </div>
          <h3 className="text-base font-bold text-charcoal">{event.title}</h3>
          {event.agenda && <p className="text-xs text-warmgray">{event.agenda}</p>}
          <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-xs text-warmgray">
            <span className="inline-flex items-center gap-1"><CalendarDays size={13} className="text-emerald" /> {fmtDate(event.date)} · {event.start_time}–{event.end_time} WIB</span>
            <span className="inline-flex items-center gap-1"><MapPin size={13} className="text-emerald" /> {event.location}</span>
            <span className="inline-flex items-center gap-1"><Users size={13} className="text-emerald" /> {att.totalRsvp} warga sudah konfirmasi</span>
          </div>
        </div>

        <Field label="Pilih Kehadiran Anda" required>
          <div className="grid grid-cols-2 gap-2">
            {RSVP_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => {
                  setChoice(opt.key);
                  if (!opt.canRemind) setRemindMe(false);
                }}
                className={cn(
                  "min-h-[44px] rounded-xl border px-3 py-2 text-xs font-semibold transition text-center sm:text-sm",
                  choice === opt.key
                    ? opt.key === "TIDAK"
                      ? "border-terracotta bg-bahaya-soft text-bahaya"
                      : "border-emerald bg-emerald text-white shadow-sm"
                    : "border-hairline bg-white text-charcoal hover:border-emerald/40",
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </Field>

        {selectedOpt.needsReason && (
          <Field
            label={choice === "TIDAK" ? "Alasan Tidak Hadir" : "Alasan Belum Bisa Ditentukan"}
            required
            error={tried ? reasonErr : ""}
          >
            <TextArea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={
                choice === "TIDAK"
                  ? "Contoh: Sedang ada acara keluarga di luar kota"
                  : "Contoh: Menunggu jadwal shift kerja malam"
              }
            />
          </Field>
        )}

        {/* Fitur Ingatkan Saya: muncul untuk pilihan selain Tidak Hadir */}
        {selectedOpt.canRemind && (
          <div className="rounded-xl border border-emerald/25 bg-emerald-soft/45 p-3.5 space-y-2.5">
            <label className="flex cursor-pointer items-start gap-2.5 text-xs text-charcoal sm:text-sm">
              <input
                type="checkbox"
                checked={remindMe}
                onChange={(e) => setRemindMe(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-emerald"
              />
              <span className="flex-1">
                <b className="inline-flex items-center gap-1 text-emerald">
                  <Bell size={14} /> Ingatkan Saya sebelum kegiatan dimulai
                </b>
                <span className="mt-0.5 block text-xs text-warmgray">
                  Aktifkan pengingat di notifikasi portal RT agar tidak terlewat.
                </span>
              </span>
            </label>
            {remindMe && (
              <button
                type="button"
                onClick={() => {
                  downloadIcsReminder(event);
                  toast.success("File pengingat kalender (.ics) diunduh.");
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald/30 bg-white px-3 py-1.5 text-xs font-semibold text-emerald hover:bg-emerald-soft/40"
              >
                <Clock size={13} /> Simpan Pengingat ke Kalender HP (.ics)
              </button>
            )}
          </div>
        )}

        <div className="flex gap-2">
          <Button variant="outline" className="flex-1" onClick={onClose}>Batal</Button>
          <Button className="flex-1" loading={busy} onClick={save}>Simpan Kehadiran</Button>
        </div>
      </div>
    </Modal>
  );
}

/** Modal Presensi Saat Kegiatan Sedang Berlangsung: Scan QR maupun Masukkan Kode Teks -> Otomatis Hadir. */
function EventCheckinModal({
  event,
  onClose,
  onCheckedIn,
}: {
  event: any;
  onClose: () => void;
  onCheckedIn: () => void;
}) {
  const [mode, setMode] = useState<"qr" | "code">("qr");
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [camActive, setCamActive] = useState(false);
  const [camError, setCamError] = useState("");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  async function submitCheckin(rawToken: string, method: "QR" | "KODE") {
    const clean = rawToken.trim();
    if (!clean) return;
    setBusy(true);
    try {
      const res = await api<any>(`/events/${event.id}/checkin`, {
        method: "POST",
        body: { token: clean, method },
      });
      streamRef.current?.getTracks().forEach((t) => t.stop());
      toast.success(`Presensi berhasil! Status Anda otomatis Hadir (${res.proofCode ?? "Tercatat"}).`);
      onCheckedIn();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function startCameraScan() {
    setCamError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamError("Kamera tidak tersedia di perangkat/peramban ini. Silakan gunakan tab Masukkan Kode.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      streamRef.current = stream;
      setCamActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 80);

      const BD = (window as any).BarcodeDetector;
      if (BD) {
        const detector = new BD({ formats: ["qr_code"] });
        const scanLoop = async () => {
          if (!streamRef.current || !videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes?.length && codes[0].rawValue) {
              submitCheckin(codes[0].rawValue, "QR");
              return;
            }
          } catch { /* ignore */ }
          requestAnimationFrame(scanLoop);
        };
        requestAnimationFrame(scanLoop);
      } else {
        setCamError("Pemindai QR otomatis belum didukung peramban ini — arahkan ke layar pengurus atau pindah ke tab Masukkan Kode.");
      }
    } catch {
      setCamError("Izin kamera ditolak atau kamera tidak ditemukan. Gunakan tab Masukkan Kode.");
    }
  }

  return (
    <Modal open onClose={onClose} title={`Presensi: ${event.title}`}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-cream p-1 text-xs">
          <button
            type="button"
            onClick={() => setMode("qr")}
            className={cn(
              "flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg font-semibold",
              mode === "qr" ? "bg-white text-emerald shadow-sm" : "text-warmgray",
            )}
          >
            <Camera size={14} /> Pindai QR
          </button>
          <button
            type="button"
            onClick={() => {
              streamRef.current?.getTracks().forEach((t) => t.stop());
              setCamActive(false);
              setMode("code");
            }}
            className={cn(
              "flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg font-semibold",
              mode === "code" ? "bg-white text-emerald shadow-sm" : "text-warmgray",
            )}
          >
            <Keyboard size={14} /> Masukkan Kode
          </button>
        </div>

        {mode === "qr" ? (
          <div className="space-y-3">
            {camActive ? (
              <div className="overflow-hidden rounded-xl border border-emerald/30 bg-black">
                <video ref={videoRef} className="h-56 w-full object-cover" muted playsInline />
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-hairline bg-cream/60 p-6 text-center space-y-2">
                <QrCode size={36} className="mx-auto text-emerald" />
                <p className="text-xs text-warmgray">
                  Pindai QR dinamis yang ditampilkan pengurus RT di lokasi kegiatan. Status kehadiran Anda akan otomatis tercatat <b>Hadir</b>.
                </p>
                <Button className="mt-2" onClick={startCameraScan}>
                  <Camera size={15} /> Buka Kamera Pindai QR
                </Button>
              </div>
            )}
            {camError && <p className="rounded-xl bg-waspada-soft p-2.5 text-xs text-waspada">{camError}</p>}
            <button
              type="button"
              onClick={() => {
                streamRef.current?.getTracks().forEach((t) => t.stop());
                setCamActive(false);
                setMode("code");
              }}
              className="w-full text-center text-xs font-semibold text-emerald hover:underline"
            >
              Atau masukkan kode teks presensi secara manual →
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-warmgray">
              Masukkan kode teks presensi yang tampil di layar pengurus RT. Setelah dikirim, status kehadiran Anda otomatis menjadi <b>Hadir</b>.
            </p>
            <Field label="Kode Presensi" required>
              <TextInput
                value={token}
                onChange={(e) => setToken(e.target.value.toUpperCase())}
                placeholder="Contoh: A1B2C3D4E5F6"
                className="num text-center tracking-widest"
              />
            </Field>
            <Button
              className="w-full"
              loading={busy}
              disabled={token.trim().length < 4}
              onClick={() => submitCheckin(token, "KODE")}
            >
              <CheckCircle2 size={15} /> Konfirmasi Presensi (Otomatis Hadir)
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
}

/** Arsip satu kegiatan selesai: status Hadir/Tidak + statistik Hadir & RSVP + Dokumentasi + Notulen/Evaluasi. */
function EventHistoryModal({
  event,
  initialTab,
  photos,
  onClose,
}: {
  event: any;
  initialTab: "doc" | "notes";
  photos: any[];
  onClose: () => void;
}) {
  const [tab, setTab] = useState<"doc" | "notes">(initialTab);
  const min = useApi<any>(`/events/${event.id}/minutes`, [event.id]);
  const attApi = useApi<any>(`/events/${event.id}/attendance`, [event.id]);
  const m = min.data?.minutes;
  const isFinal = m?.status === "FINAL";
  const isRapat = isRapatEvent(event);
  const notesTitle = isRapat ? "Notulen Rapat" : "Evaluasi Kegiatan";
  const att = attApi.data ?? event.attendance ?? { checkins: 0, hadir: 0, telat: 0, belum: 0, tidak: 0, totalRsvp: 0 };

  return (
    <Modal open onClose={onClose} title={event.title} wide>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-xs text-warmgray">
          <span>{fmtDate(event.date)}{event.start_time ? ` · ${event.start_time}–${event.end_time} WIB` : ""}</span>
          {event.location && (
            <>
              <span>·</span>
              <span>{event.location}</span>
            </>
          )}
        </div>

        {/* Status kehadiran pribadi + bukti presensi */}
        {event.checkedIn ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-aman/30 bg-aman-soft/60 p-3 text-xs text-[#0f5e42]">
            <span className="flex items-center gap-1.5 font-semibold">
              <ShieldCheck size={15} className="shrink-0 text-aman" />
              Anda Hadir · Bukti Presensi ({event.checkinMethod === "KODE" ? "Kode" : "QR"})
            </span>
            <span className="num font-bold">{event.checkinProofCode}</span>
          </div>
        ) : (
          <div className="flex items-start gap-2 rounded-xl border border-terracotta/30 bg-bahaya-soft/60 p-3 text-xs text-bahaya">
            <XCircle size={15} className="mt-0.5 shrink-0" />
            <span>
              <b>Anda Tidak Hadir</b> pada kegiatan ini.
              {event.myRsvp ? ` Konfirmasi sebelumnya: ${RSVP_LABEL[event.myRsvp] ?? event.myRsvp}${event.myRsvpReason ? ` (${event.myRsvpReason})` : ""}.` : " Anda belum sempat mengisi konfirmasi kehadiran."}
            </span>
          </div>
        )}

        {/* Hasil kehadiran & RSVP warga */}
        <div className="grid grid-cols-2 gap-2 rounded-xl border border-hairline bg-cream/60 p-3 text-center sm:grid-cols-5">
          <div>
            <div className="num text-base font-bold text-emerald">{att.checkins}</div>
            <div className="text-[10px] font-medium text-warmgray">Hadir (Presensi)</div>
          </div>
          <div>
            <div className="num text-base font-bold text-charcoal">{att.hadir ?? 0}</div>
            <div className="text-[10px] font-medium text-warmgray">Konfirmasi Hadir</div>
          </div>
          <div>
            <div className="num text-base font-bold text-charcoal">{att.telat ?? 0}</div>
            <div className="text-[10px] font-medium text-warmgray">Konfirmasi Terlambat</div>
          </div>
          <div>
            <div className="num text-base font-bold text-charcoal">{att.belum ?? att.mungkin ?? 0}</div>
            <div className="text-[10px] font-medium text-warmgray">Belum Ditentukan</div>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <div className="num text-base font-bold text-charcoal">{att.tidak ?? 0}</div>
            <div className="text-[10px] font-medium text-warmgray">Tidak Hadir</div>
          </div>
        </div>

        {/* Tab Dokumentasi & Notulen/Evaluasi */}
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-cream p-1 text-xs">
          <button
            type="button"
            onClick={() => setTab("doc")}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-lg py-2 font-semibold transition-colors",
              tab === "doc" ? "bg-white text-emerald shadow-sm" : "text-warmgray hover:text-charcoal",
            )}
          >
            <ImageIcon size={14} /> Dokumentasi ({photos.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("notes")}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-lg py-2 font-semibold transition-colors",
              tab === "notes" ? "bg-white text-emerald shadow-sm" : "text-warmgray hover:text-charcoal",
            )}
          >
            {isRapat ? <FileText size={14} /> : <ClipboardCheck size={14} />} {notesTitle}
          </button>
        </div>

        {tab === "doc" && (
          <div>
            {photos.length === 0 ? (
              <div className="rounded-xl border border-dashed border-hairline p-6 text-center text-sm text-warmgray">
                Belum ada foto dokumentasi untuk {isRapat ? "rapat" : "kegiatan"} ini.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {photos.map((g) => (
                  <div key={g.id} className="overflow-hidden rounded-xl border border-hairline bg-white">
                    <img src={g.photo} alt={g.caption || g.title} className="h-44 w-full object-cover" />
                    {(g.caption || g.taken_at) && (
                      <div className="p-2.5">
                        {g.caption && <div className="text-xs font-medium text-charcoal">{g.caption}</div>}
                        {g.taken_at && <div className="mt-0.5 text-[11px] text-warmgray">{g.taken_at}</div>}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === "notes" && (
          <div>
            {min.loading ? (
              <Spinner label={`Memuat ${notesTitle.toLowerCase()}...`} />
            ) : isFinal ? (
              <div className="space-y-3 rounded-xl border border-hairline bg-cream/40 p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge tone="aman"><Lock size={10} className="mr-1 inline" /> Final & Terkunci</Badge>
                  {m.finalized_at && <span className="text-[11px] text-warmgray">Disahkan {fmtDate(m.finalized_at)}</span>}
                </div>
                <div>
                  <div className="text-xs font-semibold text-warmgray">
                    {isRapat ? "Ringkasan Musyawarah" : "Ringkasan & Evaluasi Pelaksanaan"}
                  </div>
                  <p className="mt-0.5 leading-relaxed text-charcoal">{m.summary}</p>
                </div>
                {m.decisions && (
                  <div>
                    <div className="text-xs font-semibold text-warmgray">
                      {isRapat ? "Keputusan Mufakat" : "Hasil & Capaian"}
                    </div>
                    <p className="mt-0.5 leading-relaxed text-charcoal">{m.decisions}</p>
                  </div>
                )}
                {m.action_items && (
                  <div>
                    <div className="text-xs font-semibold text-warmgray">
                      {isRapat ? "Tindak Lanjut" : "Saran & Rencana Berikutnya"}
                    </div>
                    <p className="mt-0.5 leading-relaxed text-charcoal">{m.action_items}</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-hairline p-6 text-center text-sm text-warmgray">
                {isRapat ? "Notulen rapat belum disahkan oleh pengurus." : "Evaluasi kegiatan belum diterbitkan oleh pengurus."}
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
