import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ChevronLeft, ChevronRight, CalendarDays, Wallet, LayoutGrid, List,
  Megaphone, CheckCircle2, AlertCircle, MapPin, Clock, QrCode, ArrowRight,
  FileText, ShieldCheck,
} from "lucide-react";
import { useApi, fmtDate } from "../lib/useApi";
import { api } from "../api/client";
import { useAuth } from "../store/auth";
import { Card, Spinner, Badge, InvoiceStatusBadge, Button, Modal, cn } from "./ui";
import { toast } from "../store/toast";

const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const DOW = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

const RSVP_LABEL: Record<string, string> = {
  HADIR: "Hadir",
  MUNGKIN: "Mungkin",
  TIDAK: "Tidak Hadir",
};

export function CalendarView({
  compact = false,
  fullCalendarPath = "/app/kalender",
  onAnnouncementChange,
}: {
  compact?: boolean;
  fullCalendarPath?: string;
  onAnnouncementChange?: () => void;
}) {
  const nav = useNavigate();
  const { user } = useAuth();
  const isWarga = user?.role === "warga";
  const { data, loading, refetch } = useApi<any>("/me/calendar");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [cursor, setCursor] = useState(() => new Date());
  const [selected, setSelected] = useState<string | null>(null);
  const [activeItem, setActiveItem] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  const items: any[] = data?.items ?? [];
  const byDate = useMemo(() => {
    const m: Record<string, any[]> = {};
    for (const it of items) (m[it.date] ??= []).push(it);
    return m;
  }, [items]);

  if (loading) return <Spinner />;

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const monthKey = `${year}-${String(month + 1).padStart(2, "0")}`;
  const firstDow = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(firstDow).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  const key = (d: number) => `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const shift = (n: number) => { setCursor(new Date(year, month + n, 1)); setSelected(null); };

  const monthItems = items.filter((it) => String(it.date).startsWith(monthKey));
  const previewItems = selected ? (byDate[selected] ?? []) : monthItems.slice(0, compact ? 3 : 6);

  async function saveRsvp(eventId: number, status: "HADIR" | "MUNGKIN" | "TIDAK") {
    setBusy(true);
    try {
      await api(`/events/${eventId}/rsvp`, { method: "POST", body: { status } });
      toast.success("Konfirmasi kehadiran tersimpan.");
      setActiveItem((prev: any) => (prev ? { ...prev, myRsvp: status } : prev));
      refetch();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function toggleReadAnnouncement(annId: number, markRead: boolean) {
    setBusy(true);
    try {
      await api(`/me/announcements/${annId}/read`, { method: "POST", body: { read: markRead } });
      toast.success(markRead ? "Pengumuman ditandai sudah dibaca." : "Status baca dibatalkan.");
      setActiveItem((prev: any) => (prev ? { ...prev, is_read: markRead, status: markRead ? "READ" : "UNREAD" } : prev));
      refetch();
      onAnnouncementChange?.();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      {/* Header rapi & lega untuk mobile */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-charcoal">Kalender</h2>
          <p className="text-xs text-warmgray sm:text-sm">
            {compact ? "Ringkasan jadwal bulan ini" : "Kegiatan, jatuh tempo iuran & pengumuman"}
          </p>
        </div>
        {!compact && (
          <div className="flex shrink-0 gap-1 rounded-xl border border-hairline bg-white p-1">
            <button
              onClick={() => setView("grid")}
              aria-label="Tampilan kalender bulanan"
              className={cn("rounded-lg p-2 transition", view === "grid" ? "bg-emerald text-white" : "text-warmgray hover:text-charcoal")}
            >
              <LayoutGrid size={16} />
            </button>
            <button
              onClick={() => setView("list")}
              aria-label="Tampilan daftar"
              className={cn("rounded-lg p-2 transition", view === "list" ? "bg-emerald text-white" : "text-warmgray hover:text-charcoal")}
            >
              <List size={16} />
            </button>
          </div>
        )}
      </div>

      {view === "grid" || compact ? (
        <Card className="!p-4 sm:!p-5">
          <div className="mb-3 flex items-center justify-between">
            <button onClick={() => shift(-1)} aria-label="Bulan sebelumnya" className="rounded-lg p-2 text-warmgray hover:bg-cream"><ChevronLeft size={18} /></button>
            <div className="text-sm font-semibold text-charcoal sm:text-base">{MONTHS[month]} {year}</div>
            <button onClick={() => shift(1)} aria-label="Bulan berikutnya" className="rounded-lg p-2 text-warmgray hover:bg-cream"><ChevronRight size={18} /></button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {DOW.map((d) => <div key={d} className="pb-1 text-[11px] font-semibold text-warmgray">{d}</div>)}
            {cells.map((d, i) => {
              if (!d) return <div key={i} />;
              const k = key(d);
              const dayItems = byDate[k] ?? [];
              const isSel = selected === k;
              return (
                <button
                  key={i}
                  onClick={() => setSelected(dayItems.length ? (isSel ? null : k) : null)}
                  className={cn(
                    "flex aspect-square flex-col items-center justify-start gap-0.5 rounded-lg p-1 text-xs sm:text-sm transition",
                    isSel
                      ? "bg-emerald text-white shadow-sm"
                      : dayItems.length
                        ? "bg-emerald-soft/60 font-semibold text-charcoal hover:bg-emerald-soft"
                        : "text-warmgray hover:bg-cream",
                  )}
                >
                  <span className="num">{d}</span>
                  {dayItems.length > 0 && (
                    <div className="flex gap-0.5">
                      {dayItems.slice(0, 3).map((it, x) => (
                        <span
                          key={x}
                          className={cn(
                            "h-1.5 w-1.5 rounded-full",
                            isSel
                              ? "bg-white"
                              : it.kind === "IURAN"
                                ? "bg-terracotta"
                                : it.kind === "PENGUMUMAN"
                                  ? "bg-waspada"
                                  : "bg-emerald",
                          )}
                        />
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-warmgray">
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald" /> Kegiatan</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-terracotta" /> Iuran</span>
            {isWarga && <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-waspada" /> Pengumuman</span>}
          </div>

          {/* Card daftar item pada tanggal yang dipilih (atau ringkasan terdekat) */}
          <div className="mt-4 space-y-2 border-t border-hairline pt-3">
            <div className="flex items-center justify-between text-xs font-semibold text-warmgray">
              <span>{selected ? `Agenda ${fmtDate(selected)}` : compact ? `Terdekat di ${MONTHS[month]}` : `Agenda ${MONTHS[month]}`}</span>
              {selected && (
                <button type="button" onClick={() => setSelected(null)} className="font-medium text-emerald hover:underline">
                  Tampilkan semua tanggal
                </button>
              )}
            </div>
            {previewItems.length === 0 ? (
              <p className="py-2 text-xs text-warmgray">Tidak ada agenda pada bulan ini.</p>
            ) : (
              previewItems.map((it, i) => (
                <ItemRow key={`${it.kind}-${it.date}-${i}`} it={it} onOpen={() => setActiveItem(it)} />
              ))
            )}
          </div>

          {compact && (
            <div className="mt-4 border-t border-hairline pt-3">
              <Button variant="outline" className="w-full justify-center text-xs sm:text-sm" onClick={() => nav(fullCalendarPath)}>
                Buka Kalender Lengkap <ArrowRight size={14} />
              </Button>
            </div>
          )}
        </Card>
      ) : (
        <ListView items={items} onOpenItem={(it) => setActiveItem(it)} />
      )}

      {/* Modal Detail Interaktif saat item kalender diklik */}
      <Modal open={!!activeItem} onClose={() => setActiveItem(null)} title={activeItem?.title ?? "Detail Agenda"}>
        {activeItem && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-warmgray">
              <Badge tone={activeItem.kind === "IURAN" ? "bahaya" : activeItem.kind === "PENGUMUMAN" ? "waspada" : "emerald"}>
                {activeItem.kind === "IURAN" ? "Iuran" : activeItem.kind === "PENGUMUMAN" ? "Pengumuman" : activeItem.category ?? "Kegiatan"}
              </Badge>
              <span>{fmtDate(activeItem.date)}</span>
            </div>

            {/* Konteks IURAN */}
            {activeItem.kind === "IURAN" && (
              <div className="space-y-3">
                <div className="rounded-xl border border-hairline bg-cream p-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-warmgray">Nominal</span>
                    <span className="num font-bold text-charcoal">{activeItem.meta}</span>
                  </div>
                  {activeItem.status && (
                    <div className="mt-2 flex items-center justify-between">
                      <span className="text-warmgray">Status</span>
                      <InvoiceStatusBadge status={activeItem.status} />
                    </div>
                  )}
                </div>
                {isWarga && (
                  <Button
                    className="w-full"
                    onClick={() => {
                      setActiveItem(null);
                      nav("/app/kas?tab=iuran");
                    }}
                  >
                    <Wallet size={15} /> Bayar Iuran Sekarang
                  </Button>
                )}
              </div>
            )}

            {/* Konteks PENGUMUMAN */}
            {activeItem.kind === "PENGUMUMAN" && (
              <div className="space-y-3">
                <p className="rounded-xl border border-hairline bg-cream p-3 text-sm leading-relaxed text-charcoal">
                  {activeItem.body || "Tidak ada rincian tambahan."}
                </p>
                <div className="flex items-center justify-between rounded-xl border border-hairline px-3 py-2 text-xs">
                  <span className="text-warmgray">Status baca Anda</span>
                  {activeItem.is_read ? (
                    <Badge tone="aman"><CheckCircle2 size={12} className="mr-1" />Sudah dibaca</Badge>
                  ) : (
                    <Badge tone="waspada">Belum dibaca</Badge>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <Button
                    variant={activeItem.is_read ? "outline" : "primary"}
                    loading={busy}
                    onClick={() => toggleReadAnnouncement(activeItem.announcementId, !activeItem.is_read)}
                  >
                    <CheckCircle2 size={15} /> {activeItem.is_read ? "Tandai Belum Dibaca" : "Tandai Sudah Dibaca"}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setActiveItem(null);
                      const el = document.getElementById("pengumuman-rt");
                      if (el) el.scrollIntoView({ behavior: "smooth" });
                      else nav("/app#pengumuman-rt");
                    }}
                  >
                    <Megaphone size={15} /> Ke Bagian Pengumuman
                  </Button>
                </div>
              </div>
            )}

            {/* Konteks KEGIATAN */}
            {activeItem.kind === "KEGIATAN" && (() => {
              const isFinished = activeItem.status === "SELESAI" || activeItem.status === "TERARSIP";
              return (
                <div className="space-y-3">
                  <div className="space-y-1.5 rounded-xl border border-hairline bg-cream p-3 text-xs text-warmgray">
                    {activeItem.start_time && (
                      <div className="flex items-center gap-1.5">
                        <Clock size={13} className="text-emerald" />
                        <span>{activeItem.start_time}{activeItem.end_time ? `–${activeItem.end_time}` : ""} WIB</span>
                      </div>
                    )}
                    {activeItem.location && (
                      <div className="flex items-center gap-1.5">
                        <MapPin size={13} className="text-emerald" />
                        <span>{activeItem.location}</span>
                      </div>
                    )}
                  </div>

                  {/* Kegiatan belum selesai: Konfirmasi kehadiran (RSVP) */}
                  {isWarga && !isFinished && (
                    <div className="space-y-2.5">
                      <div className="text-xs font-semibold text-charcoal">Konfirmasi Kehadiran Anda</div>
                      {activeItem.status === "TERJADWAL" ? (
                        <div className="grid grid-cols-3 gap-2">
                          {(["HADIR", "MUNGKIN", "TIDAK"] as const).map((s) => (
                            <button
                              key={s}
                              type="button"
                              disabled={busy}
                              onClick={() => saveRsvp(activeItem.id, s)}
                              className={cn(
                                "press rounded-xl border px-2 py-2 text-xs font-semibold transition",
                                activeItem.myRsvp === s
                                  ? "border-emerald bg-emerald text-white"
                                  : "border-hairline bg-white text-warmgray hover:border-emerald/40",
                              )}
                            >
                              {RSVP_LABEL[s]}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <Button className="w-full" variant="secondary" onClick={() => { setActiveItem(null); nav("/app/kegiatan"); }}>
                          <QrCode size={15} /> Buka Halaman Presensi QR
                        </Button>
                      )}
                      <Button variant="outline" className="w-full" onClick={() => { setActiveItem(null); nav("/app/kegiatan"); }}>
                        Lihat di Halaman Kegiatan <ArrowRight size={14} />
                      </Button>
                    </div>
                  )}

                  {/* Kegiatan sudah selesai: status konfirmasi kehadiran + bukti presensi + dokumentasi & notulen */}
                  {isWarga && isFinished && (
                    <div className="space-y-2.5">
                      {/* Status konfirmasi kehadiran (RSVP) */}
                      <div className="rounded-xl border border-hairline p-3 text-xs">
                        <div className="font-semibold text-charcoal">Status Konfirmasi Kehadiran</div>
                        {activeItem.myRsvp ? (
                          <p className="mt-1 text-warmgray">
                            Anda mengisi konfirmasi: <b className="text-charcoal">{RSVP_LABEL[activeItem.myRsvp] ?? activeItem.myRsvp}</b>
                          </p>
                        ) : (
                          <p className="mt-1 flex items-center gap-1.5 font-medium text-[#8a560d]">
                            <AlertCircle size={14} className="shrink-0" />
                            Anda belum mengisi konfirmasi kehadiran untuk kegiatan ini.
                          </p>
                        )}
                      </div>

                      {/* Status & Bukti Presensi */}
                      {activeItem.checkedIn ? (
                        <div className="rounded-xl border border-aman/30 bg-aman-soft/60 p-3 text-xs">
                          <div className="flex items-center gap-1.5 font-semibold text-[#0f5e42]">
                            <ShieldCheck size={15} className="shrink-0 text-aman" />
                            Bukti Presensi Hadir Tercatat
                          </div>
                          <div className="mt-2 space-y-1 text-charcoal">
                            <div className="flex justify-between gap-2">
                              <span className="text-warmgray">Kode Bukti</span>
                              <span className="num font-bold">{activeItem.checkinProofCode ?? `PRS-${activeItem.id}`}</span>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span className="text-warmgray">Waktu Presensi</span>
                              <span className="num font-medium">
                                {activeItem.checkedAt
                                  ? new Date(activeItem.checkedAt).toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
                                  : fmtDate(activeItem.date)}
                              </span>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span className="text-warmgray">Metode</span>
                              <span className="font-medium">{activeItem.checkinMethod === "QR" ? "QR Dinamis RT" : "Kode Presensi"}</span>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="rounded-xl border border-hairline bg-cream p-3 text-xs text-warmgray">
                          Status kehadiran: <b className="text-charcoal">Tidak hadir</b> (tidak ada catatan presensi).
                        </div>
                      )}

                      <Button
                        className="w-full"
                        onClick={() => {
                          setActiveItem(null);
                          nav(`/app/kegiatan?event=${activeItem.id}`);
                        }}
                      >
                        <FileText size={15} /> Lihat Dokumentasi & Notulen/Evaluasi
                      </Button>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        )}
      </Modal>
    </div>
  );
}

function ItemRow({ it, onOpen }: { it: any; onOpen: () => void }) {
  const iconBox =
    it.kind === "IURAN"
      ? "bg-terracotta-soft text-terracotta"
      : it.kind === "PENGUMUMAN"
        ? "bg-waspada-soft text-waspada"
        : "bg-emerald-soft text-emerald";
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full items-center gap-3 rounded-xl border border-hairline bg-white p-3 text-left transition hover:border-emerald/40 hover:bg-cream/50"
    >
      <div className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", iconBox)}>
        {it.kind === "IURAN" ? <Wallet size={16} /> : it.kind === "PENGUMUMAN" ? <Megaphone size={16} /> : <CalendarDays size={16} />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold text-charcoal">{it.title}</div>
        <div className="truncate text-xs text-warmgray">{fmtDate(it.date)} · {it.meta}</div>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        {it.kind === "KEGIATAN" && it.checkedIn && <Badge tone="aman">Hadir</Badge>}
        {it.kind === "PENGUMUMAN" && (it.is_read ? <Badge tone="aman">Dibaca</Badge> : <Badge tone="waspada">Baru</Badge>)}
        {it.kind === "IURAN" && <Badge tone="bahaya">Iuran</Badge>}
        <ChevronRight size={15} className="text-warmgray" />
      </div>
    </button>
  );
}

function ListView({ items, onOpenItem }: { items: any[]; onOpenItem: (it: any) => void }) {
  const groups: Record<string, any[]> = {};
  for (const it of items) (groups[it.date.slice(0, 7)] ??= []).push(it);
  return (
    <div className="space-y-4">
      {Object.keys(groups).sort().map((m) => (
        <Card key={m}>
          <div className="mb-3 font-semibold text-charcoal">{MONTHS[Number(m.slice(5)) - 1]} {m.slice(0, 4)}</div>
          <div className="space-y-2">
            {groups[m].map((it, i) => <ItemRow key={i} it={it} onOpen={() => onOpenItem(it)} />)}
          </div>
        </Card>
      ))}
      {items.length === 0 && <Card><p className="text-center text-sm text-warmgray">Belum ada agenda.</p></Card>}
    </div>
  );
}
