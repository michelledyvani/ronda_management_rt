import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Eye, EyeOff, Check, CheckCircle2, Clock, AlertCircle, X, CalendarDays,
  MessageSquareWarning, ChevronRight, ShieldCheck, AlertTriangle, KeyRound,
  Smartphone, Users, Search, Sparkles, UserCheck, Trash2,
} from "lucide-react";
import { useApi, fmtDate } from "../../lib/useApi";
import { api } from "../../api/client";
import {
  Card, SectionTitle, Spinner, ErrorState, Badge, InvoiceStatusBadge, Button, Modal,
  Field, TextInput, TextArea, Select, FilterDropdown, money, cn,
} from "../../components/ui";
import { ConfirmPinModal } from "../../components/PinModal";
import { ActivityStrip } from "../../components/ActivityStrip";
import { toast } from "../../store/toast";

interface RevealedData {
  id: number;
  full_name: string;
  nik: string;
  kk: string | null;
  kkWarning?: string;
}

type WargaTab = "antrian" | "warga" | "iam";

const AGE_CAT_TONE: Record<string, "emerald" | "aman" | "waspada" | "neutral" | "bahaya"> = {
  "Bayi / Balita": "waspada",
  "Anak-anak": "emerald",
  Remaja: "emerald",
  Pemuda: "aman",
  Dewasa: "neutral",
  Lansia: "bahaya",
};

export default function KetuaWarga() {
  const [params, setParams] = useSearchParams();
  const validTab = (v: string | null): WargaTab =>
    v === "warga" || v === "iam" ? v : "antrian";
  const [tab, setTab] = useState<WargaTab>(() => (params.get("focus") ? "warga" : validTab(params.get("tab"))));
  const [actTick, setActTick] = useState(0);

  const pending = useApi<any>("/residents/pending", [actTick]);
  const [filter, setFilter] = useState("ACTIVE");
  const [searchQ, setSearchQ] = useState("");
  const all = useApi<any>(`/residents${filter ? `?status=${filter}` : ""}`, [filter, actTick]);
  const inactiveApi = useApi<any>("/residents/inactive", [actTick]);

  // Modal state antrian
  const [approve, setApprove] = useState<any>(null);
  const [approveFamilyId, setApproveFamilyId] = useState<string>("");
  const [reject, setReject] = useState<any>(null);
  const [reason, setReason] = useState("");
  const [reasonErr, setReasonErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Modal state Buka NIK (KHUSUS Warga Aktif)
  const [reveal, setReveal] = useState<{ id: number; full_name: string } | null>(null);
  const [pw, setPw] = useState("");
  const [revealing, setRevealing] = useState(false);
  const [revealErr, setRevealErr] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<RevealedData | null>(null);
  const [revealLeft, setRevealLeft] = useState(0);
  const [detail, setDetail] = useState<number | null>(null);

  useEffect(() => {
    const f = params.get("focus");
    const t = params.get("tab");
    if (f) {
      setTab("warga");
      setDetail(Number(f));
      const p = new URLSearchParams(params);
      p.delete("focus");
      setParams(p, { replace: true });
    } else if (t) {
      setTab(validTab(t));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  useEffect(() => {
    if (!revealed || revealLeft <= 0) return;
    const t = setInterval(() => {
      setRevealLeft((prev) => {
        if (prev <= 1) {
          setRevealed(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [revealed, revealLeft > 0]);

  function switchTab(next: WargaTab) {
    setTab(next);
    const p = new URLSearchParams(params);
    p.set("tab", next);
    setParams(p, { replace: true });
  }

  function openRevealModal(target: { id: number; full_name: string }) {
    setReveal(target);
    setPw("");
    setRevealErr(null);
  }

  function closeRevealModal() {
    setReveal(null);
    setPw("");
    setRevealErr(null);
  }

  function hideRevealed() {
    setRevealed(null);
    setRevealLeft(0);
  }

  function openApproveModal(p: any) {
    setApprove(p);
    const defaultFam = p.matched_family_id ?? p.family_id ?? "";
    setApproveFamilyId(defaultFam ? String(defaultFam) : "");
  }

  function openRejectModal(p: any) {
    setReject(p);
    setReason("");
    setReasonErr(null);
  }

  async function doApprove(pin: string) {
    setBusy(true);
    try {
      const body: Record<string, any> = {};
      if (approveFamilyId) body.family_id = Number(approveFamilyId);
      const r = await api<any>(`/residents/${approve.id}/approve`, { method: "PATCH", pin, body });
      toast.success(
        r.nik_auto_matched
          ? `${approve.full_name} disetujui & NIK otomatis terhubung dari data keluarga.`
          : `${approve.full_name} disetujui & dihubungkan ke data keluarga.`,
      );
      setApprove(null);
      setApproveFamilyId("");
      setActTick((n) => n + 1);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function doReject(pin: string) {
    const trimmed = reason.trim();
    if (!trimmed) {
      setReasonErr("Alasan penolakan wajib diisi.");
      toast.error("Alasan penolakan wajib diisi.");
      return;
    }
    setBusy(true);
    setReasonErr(null);
    try {
      await api(`/residents/${reject.id}/reject`, { method: "PATCH", pin, body: { reason: trimmed } });
      toast.success("Permohonan ditolak.");
      setReject(null);
      setReason("");
      setActTick((n) => n + 1);
    } catch (e: any) {
      setReasonErr(e.message);
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function doReveal() {
    if (!reveal || !pw || revealing) return;
    setRevealing(true);
    setRevealErr(null);
    try {
      const r = await api<any>(`/residents/${reveal.id}/reveal-nik`, { method: "POST", body: { password: pw } });
      if (!r?.nik) {
        throw new Error("Data NIK kosong atau gagal didekripsi oleh server.");
      }
      const ttl = Number(r.ttl ?? 60);
      setRevealed({
        id: reveal.id,
        full_name: reveal.full_name,
        nik: r.nik,
        kk: r.kk ?? null,
        kkWarning: r.kkWarning,
      });
      setRevealLeft(ttl);
      closeRevealModal();
      setActTick((n) => n + 1);
      toast.info(`Data NIK ${reveal.full_name} terbuka ${ttl} detik (tercatat di audit).`);
    } catch (e: any) {
      const msg = e?.message || "Gagal membuka data NIK. Terjadi kesalahan pada server.";
      setRevealErr(msg);
      toast.error(msg);
    } finally {
      setRevealing(false);
    }
  }

  const TONE: Record<string, "aman" | "waspada" | "bahaya" | "neutral"> = {
    ACTIVE: "aman",
    PENDING_ACC: "waspada",
    MENUNGGU: "waspada",
    REJECTED: "bahaya",
    INACTIVE: "neutral",
  };
  const STATUS_LABEL: Record<string, string> = {
    ACTIVE: "Aktif",
    PENDING_ACC: "Menunggu",
    MENUNGGU: "Menunggu",
    REJECTED: "Ditolak",
    INACTIVE: "Nonaktif",
  };

  const pendingCount = pending.data?.pending?.length ?? 0;
  const inactiveCount = inactiveApi.data?.inactive?.length ?? 0;
  const residentList: any[] = (all.data?.residents ?? []).filter((r: any) => {
    const q = searchQ.trim().toLowerCase();
    if (!q) return true;
    return [r.full_name, r.gang, r.email].some((v) => String(v ?? "").toLowerCase().includes(q));
  });

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-charcoal">Verifikasi & Data Warga</h1>

      {/* 3 Menu Navigasi Atas (selaras dengan Kas & Iuran) */}
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-white p-1">
        {([
          ["antrian", `Antrian${pendingCount > 0 ? ` (${pendingCount})` : ""}`],
          ["warga", "Warga Aktif"],
          ["iam", `Kontrol Akses${inactiveCount > 0 ? ` (${inactiveCount})` : ""}`],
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

      {/* Panel hasil unmask NIK/KK aktif (hanya relevan di tab Warga Aktif) */}
      {tab === "warga" && revealed && (
        <Card className="border-waspada/40 bg-waspada-soft">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Eye size={16} className="text-[#8a560d]" />
                <span className="text-sm font-bold text-charcoal">Data Identitas Terbuka — {revealed.full_name}</span>
                <Badge tone="waspada">Terbuka {revealLeft} detik</Badge>
              </div>
              <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-charcoal">
                <div><span className="text-xs text-warmgray">NIK: </span><span className="num font-bold select-all">{revealed.nik}</span></div>
                <div>
                  <span className="text-xs text-warmgray">No. KK: </span>
                  {revealed.kk ? (
                    <span className="num font-bold select-all">{revealed.kk}</span>
                  ) : (
                    <span className="text-xs font-medium text-bahaya">{revealed.kkWarning ?? "Tidak tersedia"}</span>
                  )}
                </div>
              </div>
              <p className="text-xs text-[#8a560d]">Akses tercatat di log audit. Data otomatis tersamar kembali saat hitung mundur selesai.</p>
            </div>
            <Button variant="outline" onClick={hideRevealed}><EyeOff size={14} /> Sembunyikan</Button>
          </div>
        </Card>
      )}

      {/* TAB 1: ANTRIAN VERIFIKASI (tanpa Buka NIK, tombol mobile-friendly, copywriting Setuju) */}
      {tab === "antrian" && (
        <div className="space-y-6">
          <div>
            <SectionTitle
              title="Antrian Verifikasi Pendaftaran"
              sub="Cocokkan nama, tanggal lahir, dan anggota keluarga pendaftar dengan data keluarga RT sebelum disetujui"
            />
            {pending.loading ? (
              <Spinner />
            ) : pending.error ? (
              <ErrorState message={pending.error} onRetry={pending.refetch} />
            ) : (pending.data?.pending?.length ?? 0) === 0 ? (
              <Card><p className="text-center text-sm text-warmgray">Tidak ada pendaftaran warga yang menunggu verifikasi. 🎉</p></Card>
            ) : (
              <div className="space-y-3">
                {pending.data.pending.map((p: any) => {
                  const matched = p.match_status === "COCOK";
                  return (
                    <Card key={p.id} className={cn("!p-4 sm:!p-5", matched ? "border-aman/30" : "border-bahaya/30")}>
                      <div className="space-y-3.5">
                        {/* Header nama + status pencocokan */}
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-base font-bold text-charcoal">{p.full_name}</span>
                              {matched ? (
                                <Badge tone="aman"><CheckCircle2 size={12} className="mr-1 shrink-0" />Cocok</Badge>
                              ) : (
                                <Badge tone="bahaya"><AlertTriangle size={12} className="mr-1 shrink-0" />Tidak Ditemukan</Badge>
                              )}
                            </div>
                            <div className="text-xs text-warmgray">Diajukan {fmtDate(p.created_at)}</div>
                          </div>
                          {p.nik_auto_ready && (
                            <Badge tone="emerald">
                              <Sparkles size={11} className="mr-1 shrink-0" /> NIK siap terhubung otomatis
                            </Badge>
                          )}
                        </div>

                        {/* Perbandingan ringkas: data registrasi warga vs data keluarga RT */}
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          <div className="rounded-xl border border-hairline bg-cream/60 p-3 text-xs space-y-1.5">
                            <div className="font-semibold text-charcoal">Data Pendaftaran Warga</div>
                            <div className="text-warmgray">Nama Lengkap: <b className="text-charcoal">{p.full_name}</b></div>
                            <div className="text-warmgray">
                              Tanggal Lahir: <b className="num text-charcoal">{p.birth_date ?? "-"}</b>
                              {typeof p.age === "number" && (
                                <span className="ml-1 text-emerald font-semibold">({p.age} th · {p.age_category})</span>
                              )}
                            </div>
                            <div className="text-warmgray">Nama Anggota Keluarga: <b className="text-charcoal">{p.family_member_input ?? "-"}</b></div>
                          </div>

                          <div className={cn("rounded-xl border p-3 text-xs space-y-1.5", matched ? "border-aman/25 bg-aman-soft/40" : "border-bahaya/25 bg-bahaya-soft/40")}>
                            <div className="font-semibold text-charcoal">Hasil Pencocokan Data Keluarga RT</div>
                            {matched && p.match_detail ? (
                              <>
                                <div className="text-warmgray">
                                  Keluarga Cocok: <b className="text-charcoal">{p.match_detail.head_name}</b> ({p.match_detail.gang})
                                </div>
                                <div className="text-warmgray">
                                  Anggota tercatat: <b className="text-charcoal">{(p.match_detail.members ?? []).join(", ") || "-"}</b>
                                </div>
                              </>
                            ) : (
                              <p className="leading-relaxed text-[#9a3b2d]">
                                Nama / tanggal lahir / anggota keluarga belum ditemukan di data keluarga RT. Anda dapat menolak dengan alasan, atau memilih keluarga tujuan secara manual saat menyetujui.
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Tombol aksi mobile-friendly (2 kolom penuh di mobile, sejajar kanan di desktop) */}
                        <div className="grid grid-cols-2 gap-2 border-t border-hairline pt-3 sm:flex sm:justify-end">
                          <Button variant="outline" className="min-h-[42px] w-full sm:w-auto" onClick={() => openRejectModal(p)}>
                            <X size={15} /> Tolak
                          </Button>
                          <Button className="min-h-[42px] w-full sm:w-auto" onClick={() => openApproveModal(p)}>
                            <Check size={15} /> Setuju
                          </Button>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>

          <PhoneChangeRequestsPanel onUpdated={() => setActTick((n) => n + 1)} />
        </div>
      )}

      {/* TAB 2: WARGA AKTIF & DAFTAR WARGA */}
      {tab === "warga" && (
        <div className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-1 items-center gap-2 rounded-xl border border-hairline bg-white px-3">
              <Search size={16} className="text-warmgray" />
              <input
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Cari nama warga atau gang..."
                className="w-full py-2.5 text-sm outline-none"
              />
            </div>
            <FilterDropdown
              ariaLabel="Filter status warga"
              value={filter}
              onChange={setFilter}
              active={filter !== "ACTIVE"}
              className="w-full sm:w-auto"
              fullWidth
            >
              <option value="ACTIVE">Filter: Warga Aktif</option>
              <option value="">Filter: Semua Status</option>
              <option value="INACTIVE">Filter: Nonaktif</option>
              <option value="REJECTED">Filter: Ditolak</option>
            </FilterDropdown>
          </div>

          {all.loading ? (
            <Spinner />
          ) : all.error ? (
            <ErrorState message={all.error} onRetry={all.refetch} />
          ) : residentList.length === 0 ? (
            <Card><p className="text-center text-sm text-warmgray">Tidak ada data warga pada filter ini.</p></Card>
          ) : (
            <Card className="!p-0 overflow-hidden">
              <div className="divide-y divide-hairline">
                {residentList.map((r: any) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setDetail(r.id)}
                    className="flex w-full items-center gap-3 p-4 text-left transition hover:bg-cream"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-terracotta text-xs font-bold text-white">
                      {r.full_name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-charcoal">{r.full_name}</div>
                      <div className="num truncate text-xs text-warmgray">
                        {r.status === "ACTIVE"
                          ? (revealed && revealed.id === r.id ? revealed.nik : (r.nik_mask || "NIK belum terhubung"))
                          : "Status non-aktif"}
                        {" · "}
                        {r.gang ?? "-"}
                      </div>
                    </div>
                    <Badge tone={TONE[r.status] ?? "neutral"}>{STATUS_LABEL[r.status] ?? r.status}</Badge>
                    <ChevronRight size={18} className="shrink-0 text-warmgray" />
                  </button>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* TAB 3: KONTROL AKSES AKUN (IAM — tidak login > 1 bulan) */}
      {tab === "iam" && (
        <InactivePanel apiData={inactiveApi} onUpdated={() => setActTick((n) => n + 1)} />
      )}

      {/* Modal Setuju & Hubungkan ke Keluarga */}
      <Modal open={!!approve} onClose={() => { setApprove(null); setApproveFamilyId(""); }} title="Setuju & Hubungkan ke Keluarga">
        {approve && (
          <div className="space-y-3">
            <p className="text-sm text-warmgray">
              Menyetujui <b>{approve.full_name}</b> akan mengaktifkan akun, menghubungkannya ke data keluarga RT, serta menyamakan NIK otomatis bila nama lengkap cocok dengan dataset RT.
            </p>
            <div className="rounded-xl border border-hairline bg-cream p-3 text-xs space-y-1">
              <div>Status pencocokan: <b>{approve.match_status === "COCOK" ? "Cocok" : "Tidak Ditemukan"}</b></div>
              {approve.match_detail && <div>Keluarga terdeteksi: <b>{approve.match_detail.head_name}</b> ({approve.match_detail.gang})</div>}
              {approve.nik_auto_ready && <div className="font-semibold text-emerald">✓ Nama lengkap cocok di dataset — NIK akan otomatis terhubung saat disetujui.</div>}
            </div>
            <Field label="Hubungkan ke Keluarga RT">
              <Select value={approveFamilyId} onChange={(e) => setApproveFamilyId(e.target.value)}>
                <option value="">— Pilih Keluarga (opsional jika belum terdaftar) —</option>
                {(pending.data?.families ?? []).map((f: any) => (
                  <option key={f.id} value={String(f.id)}>{f.head_name} ({f.gang})</option>
                ))}
              </Select>
            </Field>
            <ApprovePinInline onConfirm={doApprove} loading={busy} />
          </div>
        )}
      </Modal>

      {/* Modal Tolak Pendaftaran */}
      <Modal open={!!reject} onClose={() => { setReject(null); setReason(""); setReasonErr(null); }} title="Tolak Pendaftaran Warga">
        <p className="mb-3 text-sm text-warmgray">Alasan penolakan <b>wajib diisi</b> dan akan ditampilkan langsung kepada pemohon <b>{reject?.full_name}</b>.</p>
        <Field label="Alasan Penolakan" required error={reasonErr ?? undefined}>
          <TextArea
            value={reason}
            onChange={(e) => { setReason(e.target.value); if (reasonErr) setReasonErr(null); }}
            placeholder="cth: Data nama/anggota keluarga tidak sesuai catatan RT..."
          />
        </Field>
        <ConfirmPinInline onConfirm={doReject} disabled={reason.trim().length === 0} loading={busy} />
      </Modal>

      {/* Modal Detail Warga */}
      {detail && (
        <WargaDetail
          id={detail}
          onClose={() => { if (!reveal) setDetail(null); }}
          onUpdated={() => setActTick((n) => n + 1)}
          revealed={revealed}
          revealLeft={revealLeft}
          onRequestReveal={openRevealModal}
          onHideReveal={hideRevealed}
        />
      )}

      {/* Modal Verifikasi Sandi untuk Lihat NIK Lengkap (khusus Warga Aktif) */}
      <Modal open={!!reveal} onClose={closeRevealModal} title={`Lihat NIK Lengkap${reveal ? ` — ${reveal.full_name}` : ""}`}>
        <form onSubmit={(e) => { e.preventDefault(); doReveal(); }}>
          <p className="mb-3 text-sm text-warmgray">Masukkan ulang kata sandi pengurus. Data terbuka 60 detik & setiap akses tercatat di log audit.</p>
          {revealErr && (
            <div role="alert" className="mb-3 flex items-start gap-2 rounded-xl border border-bahaya/30 bg-bahaya-soft p-3 text-xs font-medium text-[#9a3b2d]">
              <AlertTriangle size={15} className="mt-0.5 shrink-0" />
              <span>{revealErr}</span>
            </div>
          )}
          <Field label="Kata Sandi Pengurus">
            <TextInput type="password" value={pw} onChange={(e) => { setPw(e.target.value); if (revealErr) setRevealErr(null); }} autoFocus />
          </Field>
          <Button type="submit" className="mt-4 w-full" loading={revealing} disabled={!pw}><KeyRound size={15} /> Buka Data</Button>
        </form>
      </Modal>

      {/* Jejak Audit terfokus hanya pada 3 menu Verifikasi & Data Warga */}
      <ActivityStrip scope="warga" title="Jejak audit Verifikasi & Data Warga" refreshKey={`${tab}-${actTick}`} />
    </div>
  );
}

function WargaDetail({
  id,
  onClose,
  onUpdated,
  revealed,
  revealLeft,
  onRequestReveal,
  onHideReveal,
}: {
  id: number;
  onClose: () => void;
  onUpdated: () => void;
  revealed: RevealedData | null;
  revealLeft: number;
  onRequestReveal: (target: { id: number; full_name: string }) => void;
  onHideReveal: () => void;
}) {
  const { data, loading, error, refetch } = useApi<any>(`/residents/${id}/detail`, [id]);
  const [sec, setSec] = useState<"keluarga" | "iuran" | "kas" | "hadir" | "keluhan">("keluarga");
  const [reactivateOpen, setReactivateOpen] = useState(false);
  const [eraseOpen, setEraseOpen] = useState(false);
  const [eraseReason, setEraseReason] = useState("");
  const [eraseConfirmed, setEraseConfirmed] = useState(false);
  const [erasePin, setErasePin] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const STATUS_TONE: Record<string, "aman" | "bahaya" | "waspada" | "neutral" | "emerald"> = {
    PAID: "aman", UNPAID: "bahaya", LATE: "bahaya", WAITING: "waspada",
    VERIFIED: "aman", SELESAI: "aman", DIPROSES: "waspada", TERKIRIM: "neutral",
    VERIFIKASI: "emerald", DIBACA: "emerald",
  };
  const RES_STATUS_LABEL: Record<string, string> = {
    ACTIVE: "Aktif",
    INACTIVE: "Nonaktif",
    REJECTED: "Ditolak",
    MENUNGGU: "Menunggu",
    PENDING_ACC: "Menunggu",
  };
  const PAY_STATUS_LABEL: Record<string, string> = {
    VERIFIED: "Terverifikasi",
    WAITING: "Menunggu Verifikasi",
    REJECTED: "Ditolak",
  };
  const REP_STATUS_LABEL: Record<string, string> = {
    TERKIRIM: "Terkirim",
    DIBACA: "Dibaca Pak RT",
    VERIFIKASI: "Dibaca Pak RT",
    DIPROSES: "Diproses",
    SELESAI: "Selesai",
  };
  const rev = data?.resident && revealed && revealed.id === data.resident.id ? revealed : null;
  const familyMembers: any[] = data?.family?.members ?? [];
  const isActive = data?.resident?.status === "ACTIVE";
  const isInactive = data?.resident?.status === "INACTIVE";
  const isAlreadyErased = String(data?.resident?.full_name ?? "").startsWith("Warga Pindah #");

  async function doReactivate(pin: string) {
    setActionBusy(true);
    try {
      await api(`/residents/${id}/set-status`, { method: "POST", pin, body: { status: "ACTIVE" } });
      toast.success("Akun warga berhasil diaktifkan kembali.");
      setReactivateOpen(false);
      refetch();
      onUpdated();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setActionBusy(false);
    }
  }

  async function doErase() {
    setActionBusy(true);
    try {
      await api(`/residents/${id}/erase`, {
        method: "POST",
        pin: erasePin,
        body: { reason: eraseReason.trim(), confirmed: true },
      });
      toast.success("Data pribadi warga pindah telah dihapus dan dianonimkan sesuai UU PDP.");
      setEraseOpen(false);
      setEraseReason("");
      setEraseConfirmed(false);
      setErasePin("");
      onUpdated();
      onClose();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setActionBusy(false);
    }
  }

  return (
    <Modal open onClose={onClose} title="Detail Warga" wide>
      {loading ? <Spinner /> : error || !data ? <ErrorState message={error || "Gagal memuat detail warga."} onRetry={refetch} /> : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-terracotta text-base font-bold text-white">
              {data.resident.full_name.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-charcoal">{data.resident.full_name}</span>
                <Badge tone={isActive ? "aman" : data.resident.status === "REJECTED" ? "bahaya" : "neutral"}>
                  {RES_STATUS_LABEL[data.resident.status] ?? data.resident.status}
                </Badge>
                {typeof data.resident.age === "number" && (
                  <Badge tone={AGE_CAT_TONE[data.resident.age_category] ?? "neutral"}>
                    {data.resident.age} th · {data.resident.age_category}
                  </Badge>
                )}
              </div>
              <div className="num mt-0.5 text-xs text-warmgray">
                {isActive && (rev ? <span className="font-semibold text-charcoal select-all">NIK {rev.nik}</span> : (data.resident.nik_mask || "NIK belum terhubung"))}
                {isActive && " · "}
                {data.resident.gang ?? "-"}
                {data.resident.wa ? ` · ${data.resident.wa}` : ""}
              </div>
            </div>
            {isActive && (rev ? (
              <Button variant="outline" onClick={onHideReveal}><EyeOff size={14} /> Sembunyikan ({revealLeft}d)</Button>
            ) : (
              <Button variant="outline" onClick={() => onRequestReveal({ id: data.resident.id, full_name: data.resident.full_name })}>
                <Eye size={14} /> Lihat NIK
              </Button>
            ))}
            {isInactive && !isAlreadyErased && (
              <Button onClick={() => setReactivateOpen(true)}>
                <UserCheck size={14} /> Aktifkan Kembali
              </Button>
            )}
          </div>

          {rev && (
            <div className="rounded-xl border border-waspada/40 bg-waspada-soft p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-charcoal">Identitas Terbuka (Audit Tercatat)</span>
                <Badge tone="waspada">Terbuka {revealLeft} detik</Badge>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-x-6 gap-y-1 text-sm text-charcoal">
                <div><span className="text-xs text-warmgray">NIK: </span><span className="num font-bold select-all">{rev.nik}</span></div>
              </div>
            </div>
          )}

          {/* 3 Ringkasan Utama (tanpa Total Kontribusi) */}
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-emerald-soft p-3 text-center">
              <div className="num text-lg font-bold text-emerald">{familyMembers.length}</div>
              <div className="text-[10px] text-warmgray">Anggota Keluarga</div>
            </div>
            <div className="rounded-xl bg-cream p-3 text-center">
              <div className="num text-lg font-bold text-charcoal">{data.iuran.paidCount}/{data.iuran.total}</div>
              <div className="text-[10px] text-warmgray">
                Iuran Lunas{data.iuran.unpaidCount > 0 ? ` (${data.iuran.unpaidCount} belum bayar)` : ""}
              </div>
            </div>
            <div className="rounded-xl bg-cream p-3 text-center">
              <div className="num text-lg font-bold text-charcoal">{data.attendance.length}</div>
              <div className="text-[10px] text-warmgray">Kegiatan Hadir</div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1 rounded-xl bg-cream p-1 text-xs sm:grid-cols-5">
            {([
              ["keluarga", "Keluarga"],
              ["iuran", "Iuran"],
              ["kas", "Pembayaran"],
              ["hadir", "Kehadiran"],
              ["keluhan", "Keluhan"],
            ] as const).map(([k, l]) => (
              <button
                key={k}
                type="button"
                onClick={() => setSec(k)}
                className={cn("rounded-lg py-1.5 font-semibold", sec === k ? "bg-white text-emerald shadow-sm" : "text-warmgray")}
              >
                {l}
              </button>
            ))}
          </div>

          <div className="max-h-72 space-y-2 overflow-y-auto">
            {/* Detail Anggota Keluarga (Nama, Usia & Kategori Usia — TANPA info No. KK) */}
            {sec === "keluarga" && (
              <div className="space-y-2">
                {data.family?.gang && (
                  <div className="rounded-xl border border-hairline bg-cream/60 px-3 py-2.5 text-xs text-warmgray">
                    Alamat / Gang: <b className="text-charcoal">{data.family.gang}</b>
                    {data.family.head_name && <> · Kepala Keluarga: <b className="text-charcoal">{data.family.head_name}</b></>}
                  </div>
                )}
                {familyMembers.length > 0 ? familyMembers.map((m: any, idx: number) => (
                  <div key={m.id || idx} className="flex items-center justify-between gap-2 rounded-lg border border-hairline p-2.5 text-sm">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-soft text-xs font-bold text-emerald">
                        {String(m.full_name ?? "?").slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate font-semibold text-charcoal">{m.full_name}</span>
                          {m.is_head && <Badge tone="emerald">Kepala Keluarga</Badge>}
                        </div>
                        <div className="text-xs text-warmgray">
                          {typeof m.age === "number" ? `Usia ${m.age} tahun` : "Usia belum tercatat"}
                          {m.relation && !m.is_head ? ` · ${m.relation}` : ""}
                        </div>
                      </div>
                    </div>
                    <Badge tone={AGE_CAT_TONE[m.age_category] ?? "neutral"}>{m.age_category}</Badge>
                  </div>
                )) : (
                  <div className="flex items-center justify-center gap-2 py-6 text-sm text-warmgray">
                    <Users size={16} /> Belum ada data anggota keluarga terhubung.
                  </div>
                )}
              </div>
            )}

            {/* Tab Iuran: tampilkan yang belum bayar di atas + yang sudah lunas */}
            {sec === "iuran" && (
              <>
                {data.iuran.unpaidCount > 0 && (
                  <div className="rounded-xl border border-bahaya/30 bg-bahaya-soft/50 px-3 py-2 text-xs text-bahaya">
                    Terdapat <b>{data.iuran.unpaidCount} tagihan belum bayar</b> senilai <b className="num">{money(data.iuran.outstandingTotal)}</b>.
                  </div>
                )}
                {data.iuran.invoices.length ? data.iuran.invoices.map((i: any, x: number) => (
                  <div
                    key={i.id ?? x}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-lg border p-2.5 text-sm",
                      i.status === "PAID"
                        ? "border-aman/30 bg-aman-soft/40"
                        : i.status === "WAITING"
                          ? "border-waspada/35 bg-waspada-soft/45"
                          : "border-bahaya/30 bg-bahaya-soft/20",
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      {i.status === "PAID" ? (
                        <CheckCircle2 size={16} className="shrink-0 text-aman" />
                      ) : i.status === "WAITING" ? (
                        <Clock size={15} className="shrink-0 text-waspada" />
                      ) : (
                        <AlertCircle size={15} className="shrink-0 text-bahaya" />
                      )}
                      <span className="truncate text-charcoal">{i.period} · {i.name ?? "Iuran"}</span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="num text-warmgray">{money(i.amount)}</span>
                      <InvoiceStatusBadge status={i.status} />
                    </div>
                  </div>
                )) : <Empty label="Belum ada catatan iuran" />}
              </>
            )}

            {/* Tab Pembayaran */}
            {sec === "kas" && (data.payments.length ? data.payments.map((p: any, x: number) => (
              <div key={x} className="flex items-center justify-between gap-2 rounded-lg border border-hairline p-2.5 text-sm">
                <div className="min-w-0">
                  <div className="num truncate font-medium text-charcoal">{p.receipt_code} · {p.method}</div>
                  <div className="text-[11px] text-warmgray">{p.period ? `Periode ${p.period} · ` : ""}{fmtDate(p.created_at)}</div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="num font-semibold text-charcoal">{money(p.amount)}</span>
                  <Badge tone={STATUS_TONE[p.status] ?? "neutral"}>{PAY_STATUS_LABEL[p.status] ?? p.status}</Badge>
                </div>
              </div>
            )) : <Empty label="Belum ada riwayat pembayaran" />)}

            {/* Tab Kehadiran (hanya kegiatan yang hadir) */}
            {sec === "hadir" && (data.attendance.length ? data.attendance.map((e: any, x: number) => (
              <div key={x} className="flex items-center gap-2.5 rounded-lg border border-aman/25 bg-aman-soft/30 p-2.5 text-sm">
                <CalendarDays size={16} className="shrink-0 text-aman" />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium text-charcoal">{e.title}</div>
                  <div className="text-[11px] text-warmgray">{fmtDate(e.date)}{e.category ? ` · ${e.category}` : ""}</div>
                </div>
                <Badge tone="aman">Hadir</Badge>
              </div>
            )) : <Empty label="Belum ada riwayat kehadiran" />)}

            {/* Tab Keluhan / Laporan */}
            {sec === "keluhan" && (data.reports.length ? data.reports.map((r: any, x: number) => (
              <div key={x} className="flex items-center gap-2.5 rounded-lg border border-hairline p-2.5 text-sm">
                <MessageSquareWarning size={16} className="shrink-0 text-terracotta" />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium text-charcoal">{r.title}</div>
                  <div className="num text-[11px] text-warmgray">{r.ticket_code}{r.category ? ` · ${r.category}` : ""}</div>
                </div>
                <Badge tone={STATUS_TONE[r.status] ?? "neutral"}>{REP_STATUS_LABEL[r.status] ?? r.status}</Badge>
              </div>
            )) : <Empty label="Belum ada keluhan / laporan" />)}
          </div>

          {!isAlreadyErased && data.resident.role !== "ketua" && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-3">
              <span className="text-xs text-warmgray">
                Warga sudah pindah permanen? Hapus data pribadi sesuai ketentuan UU PDP (catatan kas tetap terjaga).
              </span>
              <Button variant="danger" className="!px-3 !py-1.5 !text-xs" onClick={() => setEraseOpen(true)}>
                <Trash2 size={13} /> Hapus Data Warga Pindah
              </Button>
            </div>
          )}
        </div>
      )}

      <ConfirmPinModal
        open={reactivateOpen}
        onClose={() => setReactivateOpen(false)}
        onConfirm={doReactivate}
        loading={actionBusy}
        title="Aktifkan Kembali Akun Warga"
        message={<>Akun <b>{data?.resident?.full_name}</b> akan diaktifkan kembali sehingga dapat masuk dan menggunakan layanan RT.</>}
      />

      <Modal open={eraseOpen} onClose={() => setEraseOpen(false)} title="Hapus Data Pribadi Warga Pindah (UU PDP)">
        <div className="space-y-3">
          <div className="rounded-xl border border-bahaya/30 bg-bahaya-soft p-3 text-xs text-bahaya">
            <b>Tindakan permanen.</b> Nama, NIK, nomor HP, email, tanggal lahir, dan lampiran surat milik <b>{data?.resident?.full_name}</b> akan dihapus/dianonimkan. Catatan pembayaran kas tetap disimpan secara anonim demi keutuhan buku kas RT.
          </div>
          <Field label="Alasan Penghapusan Data" required>
            <TextArea
              value={eraseReason}
              onChange={(e) => setEraseReason(e.target.value)}
              placeholder="cth: Warga pindah domisili ke luar kota dan meminta penghapusan data"
            />
          </Field>
          <label className="flex items-start gap-2 rounded-xl border border-hairline bg-cream/60 p-3 text-xs text-charcoal">
            <input
              type="checkbox"
              checked={eraseConfirmed}
              onChange={(e) => setEraseConfirmed(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-terracotta"
            />
            <span>Saya memastikan warga telah pindah dan menyetujui penghapusan data pribadi secara permanen.</span>
          </label>
          <Field label="PIN Otorisasi Ketua RT (6 digit)" required>
            <TextInput
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={erasePin}
              onChange={(e) => setErasePin(e.target.value.replace(/\D/g, ""))}
              className="num tracking-[0.3em]"
            />
          </Field>
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={() => setEraseOpen(false)}>Batal</Button>
            <Button
              variant="danger"
              className="flex-1"
              loading={actionBusy}
              disabled={eraseReason.trim().length < 5 || !eraseConfirmed || erasePin.length !== 6}
              onClick={doErase}
            >
              <Trash2 size={14} /> Hapus Data Permanen
            </Button>
          </div>
        </div>
      </Modal>
    </Modal>
  );
}

function Empty({ label }: { label: string }) {
  return <p className="py-6 text-center text-sm text-warmgray">{label}</p>;
}

/** Permintaan ganti nomor HP warga (wajib verifikasi tatap muka Ketua RT). */
function PhoneChangeRequestsPanel({ onUpdated }: { onUpdated: () => void }) {
  const { data, loading, refetch } = useApi<any>("/residents/phone-change-requests");
  const [approveReq, setApproveReq] = useState<any>(null);
  const [residentId, setResidentId] = useState("");
  const [rejectReq, setRejectReq] = useState<any>(null);
  const [reason, setReason] = useState("");
  const [reasonErr, setReasonErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function doApprove(pin: string) {
    setBusy(true);
    try {
      const body: Record<string, any> = {};
      if (residentId) body.resident_id = Number(residentId);
      await api(`/residents/phone-change-requests/${approveReq.id}/approve`, { method: "PATCH", pin, body });
      toast.success("Nomor HP warga berhasil diperbarui setelah verifikasi tatap muka.");
      setApproveReq(null);
      setResidentId("");
      refetch();
      onUpdated();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function doReject(pin: string) {
    const trimmed = reason.trim();
    if (!trimmed) {
      setReasonErr("Alasan penolakan wajib diisi.");
      toast.error("Alasan penolakan wajib diisi.");
      return;
    }
    setBusy(true);
    setReasonErr(null);
    try {
      await api(`/residents/phone-change-requests/${rejectReq.id}/reject`, { method: "PATCH", pin, body: { reason: trimmed } });
      toast.success("Pengajuan ganti nomor HP ditolak.");
      setRejectReq(null);
      setReason("");
      refetch();
      onUpdated();
    } catch (e: any) {
      setReasonErr(e.message);
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return null;
  const pendingReqs = (data?.requests ?? []).filter((r: any) => r.status === "MENUNGGU_TATAP_MUKA");

  return (
    <div>
      <SectionTitle
        title="Permintaan Ganti Nomor HP (Tatap Muka)"
        sub="Verifikasi identitas asli warga secara tatap muka sebelum memperbarui nomor HP terdaftar"
      />
      {pendingReqs.length === 0 ? (
        <Card>
          <p className="text-center text-sm text-warmgray">Tidak ada permintaan ganti nomor HP menunggu verifikasi tatap muka.</p>
        </Card>
      ) : (
        <div className="space-y-3">
          {pendingReqs.map((r: any) => (
            <Card key={r.id} className="border-waspada/40 !p-4">
              <div className="space-y-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Smartphone size={15} className="text-emerald" />
                    <span className="font-semibold text-charcoal">{r.resident_name ?? r.identifier}</span>
                    <Badge tone="waspada">Verifikasi Tatap Muka</Badge>
                  </div>
                  <div className="num text-xs text-warmgray">
                    Nomor lama: <b className="text-charcoal">{r.current_wa ?? r.old_phone ?? "-"}</b> → Nomor baru: <b className="text-emerald">{r.new_phone}</b>
                  </div>
                  <div className="text-xs text-warmgray">Alasan: {r.reason} · diajukan {fmtDate(r.created_at)}</div>
                </div>
                <div className="grid grid-cols-2 gap-2 border-t border-hairline pt-3 sm:flex sm:justify-end">
                  <Button variant="outline" className="min-h-[42px] w-full sm:w-auto" onClick={() => { setRejectReq(r); setReason(""); setReasonErr(null); }}>
                    <X size={14} /> Tolak
                  </Button>
                  <Button className="min-h-[42px] w-full sm:w-auto" onClick={() => { setApproveReq(r); setResidentId(r.resident_id ? String(r.resident_id) : ""); }}>
                    <Check size={14} /> Setuju
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={!!approveReq} onClose={() => { setApproveReq(null); setResidentId(""); }} title="Setujui Ganti Nomor HP">
        {approveReq && (
          <div className="space-y-3">
            <p className="text-sm text-warmgray">
              Pastikan Anda telah memverifikasi identitas asli <b>{approveReq.resident_name ?? approveReq.identifier}</b> secara tatap muka. Nomor HP akan diperbarui menjadi <b className="num">{approveReq.new_phone}</b>.
            </p>
            <Field label="Akun Warga Terkait" required>
              <Select value={residentId} onChange={(e) => setResidentId(e.target.value)}>
                <option value="">— Pilih akun warga —</option>
                {(data?.residents ?? []).map((res: any) => (
                  <option key={res.id} value={String(res.id)}>{res.full_name} ({res.email})</option>
                ))}
              </Select>
            </Field>
            <ApprovePinInline onConfirm={doApprove} disabled={!residentId} loading={busy} />
          </div>
        )}
      </Modal>

      <Modal open={!!rejectReq} onClose={() => { setRejectReq(null); setReason(""); setReasonErr(null); }} title="Tolak Pengajuan Ganti Nomor HP">
        <p className="mb-3 text-sm text-warmgray">Nomor HP lama tidak akan berubah. Wajib isi alasan penolakan.</p>
        <Field label="Alasan Penolakan" required error={reasonErr ?? undefined}>
          <TextArea
            value={reason}
            onChange={(e) => { setReason(e.target.value); if (reasonErr) setReasonErr(null); }}
            placeholder="cth: Identitas tidak cocok saat verifikasi tatap muka"
          />
        </Field>
        <ConfirmPinInline onConfirm={doReject} disabled={reason.trim().length === 0} loading={busy} />
      </Modal>
    </div>
  );
}

/** Kontrol Akses Akun: akun aktif yang tidak masuk lebih dari 1 bulan (> 30 hari). */
function InactivePanel({ apiData, onUpdated }: { apiData: { data: any; loading: boolean; error?: string | null; refetch: () => void }; onUpdated: () => void }) {
  const { data, loading, error, refetch } = apiData;
  const [confirm, setConfirm] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  async function deactivate(pin: string) {
    setBusy(true);
    try {
      await api(`/residents/${confirm.id}/set-status`, { method: "POST", pin, body: { status: "INACTIVE" } });
      toast.success("Akun dinonaktifkan.");
      setConfirm(null);
      refetch();
      onUpdated();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={refetch} />;
  const list: any[] = data?.inactive ?? [];

  return (
    <div className="space-y-4">
      <SectionTitle
        title="Kontrol Akses Akun"
        sub="Akun warga aktif yang terakhir masuk lebih dari 1 bulan lalu"
      />
      <Card className="flex items-start gap-2.5 bg-emerald-soft text-xs text-emerald">
        <ShieldCheck size={16} className="mt-0.5 shrink-0" />
        <span>
          Hak akses dipisah sesuai peran (warga dan pengurus). Akun yang tidak pernah masuk lebih dari 1 bulan dapat dinonaktifkan sementara untuk mengurangi risiko penyalahgunaan akun.
        </span>
      </Card>
      {list.length === 0 ? (
        <Card><p className="text-center text-sm text-warmgray">Semua akun warga aktif tercatat masuk dalam 1 bulan terakhir. 🎉</p></Card>
      ) : (
        <Card className="!p-0 overflow-hidden">
          <div className="divide-y divide-hairline">
            {list.map((r: any) => (
              <div key={r.id} className="flex flex-col gap-2.5 p-3.5 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cream text-xs font-bold text-warmgray">
                    {r.full_name.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-charcoal">{r.full_name}</div>
                    <div className="text-xs text-warmgray">
                      {r.gang ?? "-"} · terakhir masuk {r.last_login ? fmtDate(r.last_login) : "lebih dari 1 bulan lalu / belum pernah"}
                    </div>
                  </div>
                </div>
                <Button variant="outline" className="w-full sm:w-auto" onClick={() => setConfirm(r)}>Nonaktifkan</Button>
              </div>
            ))}
          </div>
        </Card>
      )}
      <ConfirmPinModal
        open={!!confirm}
        onClose={() => setConfirm(null)}
        onConfirm={deactivate}
        loading={busy}
        title="Nonaktifkan Akun Warga"
        message={<>Menonaktifkan akun <b>{confirm?.full_name}</b> yang tidak aktif lebih dari 1 bulan. Akun bisa diaktifkan kembali kapan saja.</>}
      />
    </div>
  );
}

function ApprovePinInline({ onConfirm, disabled, loading }: { onConfirm: (pin: string) => void; disabled?: boolean; loading?: boolean }) {
  const [pin, setPin] = useState("");
  return (
    <div className="mt-2">
      <Field label="PIN Otorisasi (6 digit)" required>
        <TextInput type="password" inputMode="numeric" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} className="num tracking-[0.3em]" />
      </Field>
      <Button className="mt-3 w-full" disabled={disabled || pin.length !== 6} loading={loading} onClick={() => onConfirm(pin)}>
        Setuju & Aktifkan
      </Button>
    </div>
  );
}

function ConfirmPinInline({ onConfirm, disabled, loading }: { onConfirm: (pin: string) => void; disabled?: boolean; loading?: boolean }) {
  const [pin, setPin] = useState("");
  return (
    <div className="mt-4">
      <Field label="PIN Otorisasi (6 digit)" required>
        <TextInput type="password" inputMode="numeric" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} className="num tracking-[0.3em]" />
      </Field>
      <Button variant="danger" className="mt-3 w-full" disabled={disabled || pin.length !== 6} loading={loading} onClick={() => onConfirm(pin)}>
        Tolak Permohonan
      </Button>
    </div>
  );
}
