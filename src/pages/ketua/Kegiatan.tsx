import { useEffect, useState } from "react";
import { CalendarDays, Plus, QrCode, Play, Square, FileText, Lock, Megaphone, Share2, Upload, Image as ImageIcon, Clock } from "lucide-react";
import { useApi, fmtDate } from "../../lib/useApi";
import { api } from "../../api/client";
import { Card, SectionTitle, Spinner, Badge, Button, Modal, Field, TextInput, TextArea, Select, Stepper, cn } from "../../components/ui";
import { ConfirmPinModal } from "../../components/PinModal";
import { ActivityStrip } from "../../components/ActivityStrip";
import { compressImage } from "../../lib/img";
import { PhotoInput } from "../../components/PhotoInput";
import { CheckCircle2, Circle } from "lucide-react";
import { toast } from "../../store/toast";

export default function KetuaKegiatan() {
  const [tab, setTab] = useState<"kegiatan" | "pengumuman">("kegiatan");
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-charcoal">Kegiatan & Komunikasi</h1>
      <div className="flex gap-1 rounded-xl bg-white p-1">
        {([["kegiatan", "Kegiatan & Rapat"], ["pengumuman", "Pengumuman"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={cn("flex-1 rounded-lg py-2 text-xs font-semibold sm:text-sm", tab === k ? "bg-emerald text-white shadow-sm" : "text-warmgray")}>{l}</button>
        ))}
      </div>
      {tab === "kegiatan" && <EventsTab />}
      {tab === "pengumuman" && <Pengumuman />}
      <ActivityStrip refreshKey={tab} />
    </div>
  );
}

function EventsTab() {
  const { data, loading, refetch } = useApi<any>("/events");
  const gallery = useApi<any>("/services/gallery");
  const [create, setCreate] = useState(false);
  const [live, setLive] = useState<any>(null);
  const [minutes, setMinutes] = useState<any>(null);
  const [doc, setDoc] = useState<any>(null);
  const [complete, setComplete] = useState<any>(null);
  if (loading) return <Spinner />;
  const events = data.events as any[];
  const docCount = (id: number) => (gallery.data?.gallery ?? []).filter((g: any) => g.event_id === id).length;
  const STATUS: any = { TERJADWAL: "emerald", BERLANGSUNG: "bahaya", SELESAI: "waspada", TERARSIP: "neutral" };
  async function start(id: number) { await api(`/events/${id}/start`, { method: "POST" }); toast.success("Acara dimulai — QR aktif."); refetch(); }
  async function stop(id: number) {
    await api(`/events/${id}/stop`, { method: "POST" });
    toast.success("Acara diselesaikan.");
    refetch();
    const ev = events.find((e) => e.id === id);
    if (ev) setComplete({ ...ev, status: "SELESAI" }); // langsung minta notulen + dokumentasi
  }
  return (
    <>
      <div className="flex justify-end"><Button onClick={() => setCreate(true)}><Plus size={16} /> Buat Kegiatan</Button></div>
      <div className="mt-3 space-y-3">
        {events.map((e) => (
          <Card key={e.id}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-soft text-emerald"><CalendarDays size={20} /></div>
                <div>
                  <div className="flex items-center gap-2"><h3 className="font-semibold text-charcoal">{e.title}</h3><Badge tone={STATUS[e.status]}>{e.status}</Badge></div>
                  <div className="text-xs text-warmgray">{fmtDate(e.date)} · {e.start_time}–{e.end_time} · PJ {e.pj_name}</div>
                  {e.requires_minutes ? <Badge tone="waspada">Wajib Notulen</Badge> : null}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {e.status === "TERJADWAL" && <Button onClick={() => start(e.id)}><Play size={14} /> Mulai & QR</Button>}
                {e.status === "BERLANGSUNG" && <>
                  <Button variant="secondary" onClick={() => setLive(e)}><QrCode size={14} /> Tampilkan QR</Button>
                  <Button variant="outline" onClick={() => stop(e.id)}><Square size={14} /> Selesai</Button>
                </>}
                {(e.status === "SELESAI" || e.status === "TERARSIP") && e.requires_minutes ? <Button variant="outline" onClick={() => setMinutes(e)}><FileText size={14} /> Notulen</Button> : null}
                {(e.status === "SELESAI" || e.status === "TERARSIP") && (
                  <Button variant="outline" onClick={() => setDoc(e)}>
                    <ImageIcon size={14} /> {docCount(e.id) > 0 ? `Dokumentasi (${docCount(e.id)})` : "Tambah Dokumentasi"}
                  </Button>
                )}
              </div>
            </div>
          </Card>
        ))}
      </div>
      {create && <CreateEvent onClose={() => setCreate(false)} onDone={() => { setCreate(false); refetch(); }} />}
      {live && <LiveQr event={live} onClose={() => { setLive(null); refetch(); }} />}
      {minutes && <MinutesEditor event={minutes} onClose={() => { setMinutes(null); refetch(); }} />}
      {doc && <EventDocModal event={doc} onClose={() => { setDoc(null); gallery.refetch(); }} />}
      {complete && <CompleteEventModal event={complete} onClose={() => { setComplete(null); refetch(); gallery.refetch(); }} />}
    </>
  );
}

/** Unggah foto dokumentasi untuk kegiatan yang sudah selesai. */
function EventDocModal({ event, onClose }: { event: any; onClose: () => void }) {
  const { data, loading, refetch } = useApi<any>("/services/gallery");
  const [f, setF] = useState<any>({ title: event.title, caption: "", photo: "", taken_at: event.date });
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: any) => setF((p: any) => ({ ...p, [k]: v }));
  const existing = (data?.gallery ?? []).filter((g: any) => g.title === event.title || g.event_id === event.id);
  async function submit() {
    setBusy(true);
    try { await api("/services/gallery", { method: "POST", body: { ...f, event_id: event.id } }); toast.success("Foto dokumentasi tersimpan."); setF({ ...f, photo: "" }); refetch(); }
    catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title={`Dokumentasi: ${event.title}`} wide>
      <div className="space-y-3">
        <p className="text-sm text-warmgray">Unggah foto bukti kegiatan sebagai dokumentasi lingkungan. Foto akan tampil di galeri warga & landing page.</p>
        {existing.length > 0 && (
          <div className="grid grid-cols-3 gap-2">
            {existing.map((g: any) => <img key={g.id} src={g.photo} alt="" className="h-20 w-full rounded-lg object-cover" />)}
          </div>
        )}
        <Field label="Keterangan foto"><TextInput value={f.caption} onChange={(e) => set("caption", e.target.value)} placeholder="cth: Warga bergotong royong" /></Field>
        <Field label="Foto Kegiatan" required>
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-hairline p-3 hover:border-emerald/50">
            {f.photo ? <img src={f.photo} alt="foto" className="h-16 w-16 rounded-lg object-cover" /> : <ImageIcon className="text-emerald" size={22} />}
            <span className="text-sm text-warmgray">{f.photo ? "Ganti foto" : "Ambil/unggah foto"}</span>
            <input type="file" accept="image/*" capture="environment" className="hidden" onChange={async (e) => { const file = e.target.files?.[0]; if (file) set("photo", await compressImage(file)); }} />
          </label>
        </Field>
        <Button className="w-full" loading={busy || loading} disabled={!f.photo} onClick={submit}>Simpan Foto Dokumentasi</Button>
      </div>
    </Modal>
  );
}

function Pengumuman() {
  const { data, loading, refetch } = useApi<any>("/me/announcements");
  const [open, setOpen] = useState(false);
  const [f, setF] = useState<any>({ title: "", body: "", category: "Umum", pinned: false, days: 14 });
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: any) => setF((p: any) => ({ ...p, [k]: v }));
  async function submit() {
    setBusy(true);
    try { await api("/services/announcements", { method: "POST", body: { ...f, days: Number(f.days) } }); toast.success("Pengumuman terbit & warga diberi tahu."); setOpen(false); setF({ title: "", body: "", category: "Umum", pinned: false, days: 14 }); refetch(); }
    catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }
  const share = (a: any) => window.open(`https://wa.me/?text=${encodeURIComponent(`*${a.title}*\n${a.body}\n\n— Pengumuman RT 14 RW 13 Sidotopo Wetan`)}`, "_blank");
  if (loading) return <Spinner />;
  return (
    <>
      <div className="flex justify-end"><Button onClick={() => setOpen(true)}><Megaphone size={16} /> Buat Pengumuman</Button></div>
      <div className="mt-3 space-y-3">
        {data.announcements.map((a: any) => (
          <Card key={a.id}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2"><h3 className="font-semibold text-charcoal">{a.title}</h3>{a.pinned ? <Badge tone="bahaya">Penting</Badge> : null}<Badge tone="neutral">{a.category}</Badge></div>
                <p className="mt-1 text-sm text-warmgray">{a.body}</p>
              </div>
              <Button variant="outline" onClick={() => share(a)}><Share2 size={14} /> WA</Button>
            </div>
          </Card>
        ))}
        {data.announcements.length === 0 && <p className="py-6 text-center text-sm text-warmgray">Belum ada pengumuman.</p>}
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="Buat Pengumuman RT">
        <div className="space-y-3">
          <Field label="Judul" required><TextInput value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="cth: Fogging DBD Sabtu Pagi" /></Field>
          <Field label="Isi Pengumuman" required><TextArea value={f.body} onChange={(e) => set("body", e.target.value)} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Kategori"><Select value={f.category} onChange={(e) => set("category", e.target.value)}>{["Umum", "Kesehatan", "Utilitas", "Bansos", "Keamanan", "Duka Cita"].map((c) => <option key={c}>{c}</option>)}</Select></Field>
            <Field label="Tayang (hari)"><TextInput type="number" value={f.days} onChange={(e) => set("days", e.target.value)} className="num" /></Field>
          </div>
          <label className="flex items-center gap-2 text-sm text-charcoal"><input type="checkbox" checked={f.pinned} onChange={(e) => set("pinned", e.target.checked)} className="h-4 w-4 accent-emerald" /> Sematkan sebagai Penting/Darurat</label>
          <Button className="w-full" loading={busy} disabled={!f.title || !f.body} onClick={submit}>Terbitkan Pengumuman</Button>
        </div>
      </Modal>
    </>
  );
}

function CreateEvent({ onClose, onDone }: any) {
  const [step, setStep] = useState(0);
  const asp = useApi<any>("/services/aspirations");
  const [f, setF] = useState<any>({
    title: "", category: "Rapat Kerja RT", agenda: "", date: "2026-12-30", start_time: "19:30", end_time: "21:30",
    rsvp_deadline: "2026-12-29T17:00", location: "Balai Warga RT 14", participant_group: "Seluruh Warga", mandatory: false,
    pj_name: "", pj_role: "Panitia", pj_wa: "", notulis: "", qr_enabled: true, qr_window: 45, requires_minutes: false,
    aspiration_ids: [] as number[],
  });
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: any) => setF((p: any) => ({ ...p, [k]: v }));
  const isRapat = f.category.includes("Rapat");
  const openAsp = (asp.data?.aspirations ?? []).filter((a: any) => (a.status === "DITAMPUNG" || a.status === "DIBAHAS") && !a.agenda_event_id);
  const toggleAsp = (id: number) => setF((p: any) => ({ ...p, aspiration_ids: p.aspiration_ids.includes(id) ? p.aspiration_ids.filter((x: number) => x !== id) : [...p.aspiration_ids, id] }));

  async function submit(pin: string) {
    setBusy(true);
    const chosen = openAsp.filter((a: any) => f.aspiration_ids.includes(a.id));
    const agendaLines = chosen.map((a: any, i: number) => `${i + 1}. ${a.title} — usulan warga`);
    const agenda = [agendaLines.join("\n"), f.agenda].filter(Boolean).join("\n\n");
    try { await api("/events", { method: "POST", pin, body: { ...f, agenda, requires_minutes: isRapat || f.requires_minutes } }); toast.success("Kegiatan dipublikasikan."); onDone(); }
    catch (e: any) { toast.error(e.message); setConfirm(false); } finally { setBusy(false); }
  }

  return (
    <Modal open onClose={onClose} title="Buat Kegiatan / Rapat" wide>
      <Stepper step={step} labels={["Agenda", "Waktu & Tempat", "PJ & Peserta", "QR & Publikasi"]} />
      {step === 0 && (
        <div className="space-y-3">
          <Field label="Judul Agenda" required><TextInput value={f.title} onChange={(e) => set("title", e.target.value)} /></Field>
          <Field label="Klasifikasi"><Select value={f.category} onChange={(e) => set("category", e.target.value)}>{["Rapat Kerja RT", "Rapat Panitia Khusus", "Kerja Bakti Bersama", "Posyandu Terpadu", "Acara Sosial / Olahraga"].map((c) => <option key={c}>{c}</option>)}</Select></Field>

          {isRapat && (
            <div className="rounded-xl border border-emerald/30 bg-emerald-soft/30 p-3">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-emerald"><Megaphone size={14} /> Angkat dari Aspirasi Warga</div>
              <p className="mt-0.5 text-[11px] text-warmgray">Pilih aspirasi untuk dijadikan agenda. Yang dipilih otomatis masuk ke rincian agenda, pengusul diberi tahu, dan statusnya menjadi "Dibahas".</p>
              {openAsp.length === 0 ? (
                <p className="mt-2 text-xs text-warmgray">Belum ada aspirasi yang menunggu dibahas.</p>
              ) : (
                <div className="mt-2 max-h-52 space-y-1.5 overflow-y-auto">
                  {openAsp.map((a: any) => {
                    const on = f.aspiration_ids.includes(a.id);
                    return (
                      <div key={a.id} className={cn("rounded-lg border p-2.5", on ? "border-emerald bg-white" : "border-hairline bg-white/60")}>
                        <label className="flex items-start gap-2 text-sm">
                          <input type="checkbox" checked={on} onChange={() => toggleAsp(a.id)} className="mt-0.5 h-4 w-4 accent-emerald" />
                          <span className="flex-1">
                            <span className="flex flex-wrap items-center gap-1.5"><Badge tone="emerald">{a.category}</Badge><span className="num text-[10px] text-warmgray">👍 {a.supports}</span>{a.status === "DIBAHAS" && <Badge tone="waspada">sudah dibahas</Badge>}</span>
                            <span className="mt-0.5 block font-medium text-charcoal">{a.title}</span>
                          </span>
                        </label>
                        <button type="button" onClick={() => set("title", a.title)} className="mt-1.5 ml-6 text-[11px] font-semibold text-emerald hover:underline">Jadikan judul rapat →</button>
                      </div>
                    );
                  })}
                </div>
              )}
              {f.aspiration_ids.length > 0 && <div className="mt-2 text-[11px] font-medium text-emerald">{f.aspiration_ids.length} aspirasi akan ditambahkan ke agenda.</div>}
            </div>
          )}

          <Field label="Rincian Agenda" hint={isRapat ? "Aspirasi terpilih ditambahkan otomatis di atas catatan ini" : undefined}><TextArea value={f.agenda} onChange={(e) => set("agenda", e.target.value)} placeholder="Catatan agenda tambahan…" /></Field>
          <Button className="w-full" disabled={!f.title} onClick={() => setStep(1)}>Lanjut</Button>
        </div>
      )}
      {step === 1 && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Tanggal"><TextInput type="date" value={f.date} onChange={(e) => set("date", e.target.value)} /></Field>
            <Field label="Batas RSVP"><TextInput type="datetime-local" value={f.rsvp_deadline} onChange={(e) => set("rsvp_deadline", e.target.value)} /></Field>
            <Field label="Jam Mulai"><TextInput type="time" value={f.start_time} onChange={(e) => set("start_time", e.target.value)} /></Field>
            <Field label="Jam Selesai"><TextInput type="time" value={f.end_time} onChange={(e) => set("end_time", e.target.value)} /></Field>
          </div>
          <Field label="Lokasi"><TextInput value={f.location} onChange={(e) => set("location", e.target.value)} /></Field>
          <div className="flex gap-2"><Button variant="outline" onClick={() => setStep(0)}>Kembali</Button><Button className="flex-1" onClick={() => setStep(2)}>Lanjut</Button></div>
        </div>
      )}
      {step === 2 && (
        <div className="space-y-3">
          <Field label="Kelompok Peserta"><Select value={f.participant_group} onChange={(e) => set("participant_group", e.target.value)}>{["Seluruh Warga", "Khusus Kepala Keluarga", "Warga Blok Tertentu", "Ibu PKK", "Karang Taruna"].map((g) => <option key={g}>{g}</option>)}</Select></Field>
          <label className="flex items-center gap-2 text-sm text-charcoal"><input type="checkbox" checked={f.mandatory} onChange={(e) => set("mandatory", e.target.checked)} className="h-4 w-4 accent-emerald" /> Wajib Hadir</label>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Nama PJ Utama" required><TextInput value={f.pj_name} onChange={(e) => set("pj_name", e.target.value)} placeholder="boleh non-Ketua RT" /></Field>
            <Field label="No. WA PJ"><TextInput value={f.pj_wa} onChange={(e) => set("pj_wa", e.target.value)} /></Field>
          </div>
          {isRapat && <Field label="Notulis Rapat" required><TextInput value={f.notulis} onChange={(e) => set("notulis", e.target.value)} /></Field>}
          <div className="flex gap-2"><Button variant="outline" onClick={() => setStep(1)}>Kembali</Button><Button className="flex-1" disabled={!f.pj_name || (isRapat && !f.notulis)} onClick={() => setStep(3)}>Lanjut</Button></div>
        </div>
      )}
      {step === 3 && (
        <div className="space-y-3">
          <label className="flex items-center justify-between rounded-xl border border-hairline p-3 text-sm"><span>QR Presensi Dinamis</span>
            <input type="checkbox" checked={f.qr_enabled} onChange={(e) => set("qr_enabled", e.target.checked)} className="h-4 w-4 accent-emerald" /></label>
          <Field label="Rotasi QR"><Select value={f.qr_window} onChange={(e) => set("qr_window", Number(e.target.value))}><option value={30}>30 detik</option><option value={45}>45 detik</option><option value={60}>60 detik</option></Select></Field>
          {isRapat && <div className="rounded-xl bg-emerald-soft p-3 text-xs text-emerald">Kategori Rapat → penerbitan notulen resmi otomatis wajib.</div>}
          <div className="flex gap-2"><Button variant="outline" onClick={() => setStep(2)}>Kembali</Button><Button className="flex-1" onClick={() => setConfirm(true)}>Publikasikan</Button></div>
        </div>
      )}
      <ConfirmPinModal open={confirm} onClose={() => setConfirm(false)} onConfirm={submit} loading={busy}
        title="Publikasikan Kegiatan" message={<>Kegiatan <b>{f.title}</b> akan tampil ke warga beserta kanal RSVP. Lanjutkan?</>} />
    </Modal>
  );
}

function LiveQr({ event, onClose }: any) {
  const [qr, setQr] = useState<any>(null);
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
    <Modal open onClose={onClose} title="QR Presensi Dinamis (Live)" wide>
      <div className="text-center">
        {qr ? (
          <>
            <img src={qr.qrDataUrl} alt="QR" className="mx-auto h-56 w-56 rounded-2xl border border-hairline" />
            <p className="mt-3 text-sm text-warmgray">Kode teks darurat (jika kamera bermasalah):</p>
            <div className="num mt-1 text-2xl font-bold tracking-[0.3em] text-emerald">{qr.token}</div>
            <p className="mt-1 text-xs text-warmgray">Berotasi tiap {qr.window} detik · diperbarui otomatis</p>
            <div className="mt-4 rounded-xl bg-emerald p-4 text-white">
              <div className="num text-3xl font-bold">{qr.checkins}</div>
              <div className="text-sm opacity-80">warga sudah check-in</div>
            </div>
          </>
        ) : <Spinner />}
        <p className="mt-4 flex items-center justify-center gap-1 text-xs text-warmgray"><QrCode size={12} /> Proyeksikan layar ini di lokasi acara. 1 akun = 1 check-in.</p>
      </div>
    </Modal>
  );
}

/** Muncul otomatis begitu acara diselesaikan: dokumentasi + (bila rapat) notulen, agar tak terlewat. */
function CompleteEventModal({ event, onClose }: { event: any; onClose: () => void }) {
  const gal = useApi<any>("/services/gallery");
  const min = useApi<any>(event.requires_minutes ? `/events/${event.id}/minutes` : "", [event.id]);
  const [caption, setCaption] = useState("");
  const [photo, setPhoto] = useState("");
  const [m, setM] = useState<any>({ summary: "", decisions: "", action_items: "" });
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (min.data?.minutes) setM({ summary: min.data.minutes.summary ?? "", decisions: min.data.minutes.decisions ?? "", action_items: min.data.minutes.action_items ?? "" }); }, [min.data]);

  const photos = (gal.data?.gallery ?? []).filter((g: any) => g.event_id === event.id);
  const minFinal = min.data?.minutes?.status === "FINAL";
  const needMinutes = !!event.requires_minutes;

  async function addPhoto() {
    if (!photo) return;
    setBusy(true);
    try { await api("/services/gallery", { method: "POST", body: { title: event.title, caption, photo, taken_at: event.date, event_id: event.id } }); toast.success("Foto dokumentasi tersimpan."); setPhoto(""); setCaption(""); gal.refetch(); }
    catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }
  async function saveMinutes() {
    setBusy(true);
    try { await api(`/events/${event.id}/minutes`, { method: "POST", body: m }); toast.success("Draf notulen disimpan."); min.refetch(); }
    catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }
  async function finalizeMinutes(pin: string) {
    setBusy(true);
    try { const r = await api<any>(`/events/${event.id}/minutes/finalize`, { method: "POST", pin }); toast.success(`Notulen final & terkunci (${r.checksum.slice(0, 10)}…).`); setConfirm(false); min.refetch(); }
    catch (e: any) { toast.error(e.message); setConfirm(false); } finally { setBusy(false); }
  }

  const docOk = photos.length > 0;
  const minutesOk = !needMinutes || minFinal;

  const Step = ({ ok, label }: { ok: boolean; label: string }) => (
    <div className={cn("flex items-center gap-1.5 text-xs font-semibold", ok ? "text-emerald" : "text-warmgray")}>
      {ok ? <CheckCircle2 size={14} /> : <Circle size={14} />} {label}
    </div>
  );

  return (
    <Modal open onClose={onClose} title={`Selesaikan: ${event.title}`} wide>
      <div className="space-y-4">
        <div className="rounded-xl bg-emerald-soft p-3">
          <p className="text-sm font-semibold text-emerald">Acara selesai 🎉 Lengkapi arsip RT sekarang agar tidak terlewat.</p>
          <div className="mt-2 flex gap-4">
            <Step ok={docOk} label={`Dokumentasi (${photos.length})`} />
            {needMinutes && <Step ok={minutesOk} label={minFinal ? "Notulen final" : "Notulen belum disahkan"} />}
          </div>
        </div>

        {/* Dokumentasi */}
        <div className="rounded-xl border border-hairline p-4">
          <div className="flex items-center gap-1.5 text-sm font-semibold text-charcoal"><ImageIcon size={15} /> Foto Dokumentasi</div>
          <p className="mt-0.5 text-[11px] text-warmgray">Tampil di galeri warga & landing page. Bisa unggah beberapa foto.</p>
          {photos.length > 0 && (
            <div className="mt-2 grid grid-cols-4 gap-2">
              {photos.map((g: any) => <img key={g.id} src={g.photo} alt="" className="h-16 w-full rounded-lg object-cover" />)}
            </div>
          )}
          <div className="mt-3 space-y-2">
            <TextInput value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Keterangan foto (cth: Warga gotong royong)" />
            <PhotoInput value={photo} onChange={setPhoto} label="Ambil / unggah foto kegiatan" />
            <Button variant="outline" className="w-full" loading={busy} disabled={!photo} onClick={addPhoto}><Plus size={14} /> Tambah Foto</Button>
          </div>
        </div>

        {/* Notulen (khusus rapat) */}
        {needMinutes && (
          <div className="rounded-xl border border-hairline p-4">
            <div className="flex items-center gap-1.5 text-sm font-semibold text-charcoal"><FileText size={15} /> Notulen Rapat</div>
            {minFinal ? (
              <div className="mt-2"><Badge tone="aman"><Lock size={10} className="mr-1 inline" /> Final & Terkunci</Badge><div className="mt-2 rounded-lg bg-cream p-3 text-sm text-charcoal">{min.data.minutes.summary}</div></div>
            ) : (
              <div className="mt-2 space-y-2">
                <Field label="Ringkasan Butir Musyawarah" required><TextArea value={m.summary} onChange={(e) => setM({ ...m, summary: e.target.value })} /></Field>
                <Field label="Keputusan Mufakat"><TextArea value={m.decisions} onChange={(e) => setM({ ...m, decisions: e.target.value })} /></Field>
                <Field label="Penugasan Tindak Lanjut (PJ + tenggat)"><TextArea value={m.action_items} onChange={(e) => setM({ ...m, action_items: e.target.value })} /></Field>
                <div className="flex gap-2">
                  <Button variant="outline" className="flex-1" loading={busy} onClick={saveMinutes}>Simpan Draf</Button>
                  <Button className="flex-1" disabled={!m.summary} onClick={() => setConfirm(true)}><Lock size={14} /> Sahkan Final</Button>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-between border-t border-hairline pt-3">
          <span className="text-xs text-warmgray">{docOk && minutesOk ? "Arsip lengkap ✓" : "Bisa dilengkapi nanti lewat tombol Notulen / Dokumentasi."}</span>
          <Button variant={docOk && minutesOk ? "primary" : "outline"} onClick={onClose}>{docOk && minutesOk ? "Selesai" : "Tutup dulu"}</Button>
        </div>
      </div>
      <ConfirmPinModal open={confirm} onClose={() => setConfirm(false)} onConfirm={finalizeMinutes} loading={busy}
        title="Sahkan Notulen Final" message="Notulen akan dikunci permanen (checksum SHA-256) dan tidak dapat diubah lagi. Lanjutkan?" />
    </Modal>
  );
}

function MinutesEditor({ event, onClose }: any) {
  const { data, loading } = useApi<any>(`/events/${event.id}/minutes`, [event.id]);
  const [f, setF] = useState<any>({ summary: "", decisions: "", action_items: "" });
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const isFinal = data?.minutes?.status === "FINAL";

  useEffect(() => { if (data?.minutes) setF({ summary: data.minutes.summary ?? "", decisions: data.minutes.decisions ?? "", action_items: data.minutes.action_items ?? "" }); }, [data]);
  const set = (k: string, v: any) => setF((p: any) => ({ ...p, [k]: v }));

  async function save() {
    setBusy(true);
    try { await api(`/events/${event.id}/minutes`, { method: "POST", body: f }); toast.success("Draf notulen disimpan."); }
    catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }
  async function finalize(pin: string) {
    setBusy(true);
    try { const r = await api<any>(`/events/${event.id}/minutes/finalize`, { method: "POST", pin }); toast.success(`Notulen final & terkunci (checksum ${r.checksum.slice(0, 10)}...).`); onClose(); }
    catch (e: any) { toast.error(e.message); setConfirm(false); } finally { setBusy(false); }
  }

  if (loading) return <Modal open onClose={onClose} title="Notulen"><Spinner /></Modal>;
  return (
    <Modal open onClose={onClose} title={`Notulen: ${event.title}`} wide>
      {isFinal ? (
        <div className="space-y-3">
          <Badge tone="aman"><Lock size={10} className="mr-1 inline" /> Final & Terkunci</Badge>
          <div className="rounded-xl border border-hairline p-4 text-sm text-charcoal">{data.minutes.summary}</div>
        </div>
      ) : (
        <div className="space-y-3">
          <Field label="Ringkasan Butir Musyawarah" required><TextArea value={f.summary} onChange={(e) => set("summary", e.target.value)} /></Field>
          <Field label="Keputusan Mufakat"><TextArea value={f.decisions} onChange={(e) => set("decisions", e.target.value)} /></Field>
          <Field label="Penugasan Tindak Lanjut (PJ + tenggat)"><TextArea value={f.action_items} onChange={(e) => set("action_items", e.target.value)} /></Field>
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" loading={busy} onClick={save}>Simpan Draf</Button>
            <Button className="flex-1" disabled={!f.summary} onClick={() => setConfirm(true)}><Lock size={14} /> Sahkan Final</Button>
          </div>
        </div>
      )}
      <ConfirmPinModal open={confirm} onClose={() => setConfirm(false)} onConfirm={finalize} loading={busy}
        title="Sahkan Notulen Final" message="Notulen akan dikunci permanen (checksum SHA-256) dan tidak dapat diubah lagi. Lanjutkan?" />
    </Modal>
  );
}
