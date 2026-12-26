import { useState } from "react";
import { CalendarDays, MapPin, QrCode, CheckCircle2, Users, Clock, Image as ImageIcon, FileText, Lock } from "lucide-react";
import { useApi, fmtDate } from "../../lib/useApi";
import { SectionTitle } from "../../components/ui";
import { api } from "../../api/client";
import { Card, Spinner, Badge, Button, Modal, Field, TextInput, cn } from "../../components/ui";
import { toast } from "../../store/toast";
import { ActivityStrip } from "../../components/ActivityStrip";

export default function WargaKegiatan() {
  const { data, loading, refetch } = useApi<any>("/events");
  const gallery = useApi<any>("/services/gallery");
  const [checkin, setCheckin] = useState<any>(null);
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [docEvent, setDocEvent] = useState<any>(null);

  if (loading) return <Spinner />;
  const events = data.events as any[];
  const eventPhotos = (id: number) => (gallery.data?.gallery ?? []).filter((g: any) => g.event_id === id);

  async function rsvp(id: number, status: string) {
    try { await api(`/events/${id}/rsvp`, { method: "POST", body: { status } }); toast.success("RSVP tersimpan."); refetch(); }
    catch (e: any) { toast.error(e.message); }
  }
  async function doCheckin() {
    setBusy(true);
    try { await api(`/events/${checkin.id}/checkin`, { method: "POST", body: { token } }); toast.success("Presensi berhasil tercatat!"); setCheckin(null); setToken(""); refetch(); }
    catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }

  const STATUS: any = { TERJADWAL: "emerald", BERLANGSUNG: "bahaya", SELESAI: "neutral", TERARSIP: "neutral" };
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-charcoal">Kegiatan Lingkungan</h1>
      <div className="space-y-3">
        {events.map((e) => (
          <Card key={e.id}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex gap-3">
                <div className="flex h-12 w-12 flex-col items-center justify-center rounded-xl bg-emerald-soft text-emerald">
                  <CalendarDays size={20} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-charcoal">{e.title}</h3>
                    <Badge tone={STATUS[e.status]}>{e.status === "BERLANGSUNG" ? "Berlangsung" : e.status}</Badge>
                    {e.mandatory ? <Badge tone="waspada">Wajib</Badge> : null}
                  </div>
                  <div className="mt-1 text-xs text-warmgray">{fmtDate(e.date)} · {e.start_time}–{e.end_time} WIB</div>
                  <div className="mt-0.5 flex items-center gap-1 text-xs text-warmgray"><MapPin size={12} /> {e.location}</div>
                  <div className="mt-0.5 text-xs text-warmgray">PJ: {e.pj_name} ({e.pj_role}) · {e.pj_wa}</div>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {e.status === "TERJADWAL" && (
                <>
                  <span className="text-xs text-warmgray">RSVP:</span>
                  {["HADIR", "MUNGKIN", "TIDAK"].map((s) => (
                    <button key={s} onClick={() => rsvp(e.id, s)} className={cn("rounded-full border px-3 py-1 text-xs font-medium", e.myRsvp === s ? "border-emerald bg-emerald text-white" : "border-hairline text-warmgray hover:border-emerald/40")}>{s}</button>
                  ))}
                </>
              )}
              {e.status === "BERLANGSUNG" && !e.checkedIn && (
                <Button variant="secondary" onClick={() => setCheckin(e)}><QrCode size={16} /> Scan QR Presensi</Button>
              )}
              {e.checkedIn && <Badge tone="aman"><CheckCircle2 size={12} className="mr-1 inline" /> Sudah Presensi</Badge>}
              <Attendance id={e.id} />
              {eventPhotos(e.id).length > 0 && (
                <Button variant="outline" onClick={() => setDocEvent(e)}><ImageIcon size={14} /> Dokumentasi ({eventPhotos(e.id).length})</Button>
              )}
            </div>
          </Card>
        ))}
      </div>

      {docEvent && <EventHistoryModal event={docEvent} photos={eventPhotos(docEvent.id)} onClose={() => setDocEvent(null)} />}

      <Modal open={!!checkin} onClose={() => setCheckin(null)} title="Presensi QR Dinamis">
        <p className="text-sm text-warmgray">Pindai QR di lokasi, atau masukkan kode teks 12 karakter darurat yang ditampilkan pengurus.</p>
        <div className="mt-4">
          <Field label="Kode Presensi">
            <TextInput value={token} onChange={(e) => setToken(e.target.value.toUpperCase())} placeholder="Kode dari layar pengurus" className="num text-center tracking-widest" />
          </Field>
        </div>
        <Button className="mt-4 w-full" loading={busy} disabled={!token} onClick={doCheckin}>Check-in Sekarang</Button>
      </Modal>
      {gallery.data?.gallery?.length > 0 && (
        <div>
          <SectionTitle title="Dokumentasi Kegiatan" sub="Galeri foto kegiatan lingkungan" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {gallery.data.gallery.map((g: any) => (
              <div key={g.id} className="overflow-hidden rounded-2xl border border-hairline bg-white">
                <div className="h-28 bg-gradient-to-br from-emerald-soft to-cream">
                  {g.photo ? <img src={g.photo} alt={g.title} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-4xl">{g.emoji}</div>}
                </div>
                <div className="p-2.5"><div className="truncate text-sm font-semibold text-charcoal">{g.title}</div><div className="flex items-center gap-1 text-[11px] text-warmgray"><Clock size={10} /> {g.taken_at}</div></div>
              </div>
            ))}
          </div>
        </div>
      )}

      <ActivityStrip />
    </div>
  );
}

function Attendance({ id }: { id: number }) {
  const { data } = useApi<any>(`/events/${id}/attendance`, [id]);
  if (!data) return null;
  return (
    <span className="ml-auto flex items-center gap-1 text-xs text-warmgray"><Users size={12} /> {data.checkins} hadir · {data.hadir} RSVP</span>
  );
}

/** Riwayat satu kegiatan: dokumentasi foto + notulen resmi (bila sudah disahkan). */
function EventHistoryModal({ event, photos, onClose }: { event: any; photos: any[]; onClose: () => void }) {
  const min = useApi<any>(`/events/${event.id}/minutes`, [event.id]);
  const m = min.data?.minutes;
  const isFinal = m?.status === "FINAL";
  return (
    <Modal open onClose={onClose} title={`Riwayat: ${event.title}`} wide>
      <div className="space-y-4">
        <p className="text-xs text-warmgray">{fmtDate(event.date)} · {event.location}</p>

        <div>
          <div className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-charcoal"><ImageIcon size={15} /> Dokumentasi Foto</div>
          {photos.length === 0 ? <p className="text-sm text-warmgray">Belum ada foto.</p> : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {photos.map((g) => (
                <div key={g.id} className="overflow-hidden rounded-xl border border-hairline">
                  <img src={g.photo} alt={g.caption || g.title} className="h-32 w-full object-cover" />
                  {g.caption && <div className="p-2 text-[11px] text-warmgray">{g.caption}</div>}
                </div>
              ))}
            </div>
          )}
        </div>

        {event.requires_minutes && (
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-charcoal"><FileText size={15} /> Notulen Rapat</div>
            {isFinal ? (
              <div className="space-y-2 rounded-xl border border-hairline p-4 text-sm">
                <Badge tone="aman"><Lock size={10} className="mr-1 inline" /> Final & Terkunci</Badge>
                <div><div className="text-xs font-semibold text-warmgray">Ringkasan Musyawarah</div><p className="text-charcoal">{m.summary}</p></div>
                {m.decisions && <div><div className="text-xs font-semibold text-warmgray">Keputusan Mufakat</div><p className="text-charcoal">{m.decisions}</p></div>}
                {m.action_items && <div><div className="text-xs font-semibold text-warmgray">Tindak Lanjut</div><p className="text-charcoal">{m.action_items}</p></div>}
              </div>
            ) : (
              <p className="text-sm text-warmgray">Notulen belum disahkan oleh pengurus.</p>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
