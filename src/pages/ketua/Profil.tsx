import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ShieldCheck, Smartphone, Type, KeyRound, Lock, Unlock, ShieldAlert, Sliders, Download, FlaskConical, Star, ExternalLink } from "lucide-react";
import { useApi } from "../../lib/useApi";
import { api } from "../../api/client";
import { useAuth } from "../../store/auth";
import { Card, SectionTitle, Button, Field, TextInput, TextArea, PasswordInput, Badge, Modal, Spinner, cn } from "../../components/ui";
import { ConfirmPinModal } from "../../components/PinModal";
import { toast } from "../../store/toast";

export default function KetuaProfil() {
  const { user, setUser, textSize, setTextSize } = useAuth();
  const [f, setF] = useState<any>({ nickname: user?.nickname ?? "", wa: user?.wa ?? "", current_password: "", password: "" });
  const [busy, setBusy] = useState(false);
  const sessions = useApi<any>("/me/sessions");
  const lock = useApi<any>("/admin/lockdown/status");
  const rtCfg = useApi<any>("/admin/settings");
  const fbApi = useApi<any>("/admin/feedback");

  // Pengaturan RT dinamis (tarif, jatuh tempo, target kinerja)
  const [cfg, setCfg] = useState<any>(null);
  const [cfgPinOpen, setCfgPinOpen] = useState(false);
  const [cfgBusy, setCfgBusy] = useState(false);

  // Backup database (wajib PIN)
  const [backupPinOpen, setBackupPinOpen] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);

  // Modal Mode Kunci Darurat: wajib alasan + konfirmasi + PIN
  const [lockModal, setLockModal] = useState(false);
  const [lockReason, setLockReason] = useState("");
  const [lockConfirm, setLockConfirm] = useState(false);
  const [lockPin, setLockPin] = useState("");
  const [lockBusy, setLockBusy] = useState(false);

  useEffect(() => {
    if (rtCfg.data?.settings && !cfg) {
      setCfg({
        ...rtCfg.data.settings,
        ...(rtCfg.data.profile ?? {}),
        four_eyes_code: "",
      });
    }
  }, [rtCfg.data, cfg]);

  const set = (k: string, v: any) => setF((p: any) => ({ ...p, [k]: v }));

  async function save() {
    if (f.password && !f.current_password) {
      toast.error("Masukkan kata sandi saat ini untuk mengganti kata sandi.");
      return;
    }
    setBusy(true);
    try {
      const body: any = { nickname: f.nickname, wa: f.wa, text_size: textSize };
      if (f.password) {
        body.current_password = f.current_password;
        body.password = f.password;
      }
      await api("/me/profile", { method: "PATCH", body });
      setUser({ ...user!, nickname: f.nickname, wa: f.wa });
      toast.success("Pengaturan profil berhasil disimpan.");
      setF((p: any) => ({ ...p, current_password: "", password: "" }));
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveRtSettings(pin: string) {
    if (!cfg) return;
    setCfgBusy(true);
    try {
      const payload: Record<string, any> = {
        dues_default_amount: Number(cfg.dues_default_amount),
        dues_due_day: Number(cfg.dues_due_day),
        four_eyes_threshold: Number(cfg.four_eyes_threshold),
        kpi_billing_target: Number(cfg.kpi_billing_target),
        kpi_arrears_max: Number(cfg.kpi_arrears_max),
        kpi_liquidity_months: Number(cfg.kpi_liquidity_months),
        kpi_emergency_target: Number(cfg.kpi_emergency_target),
        kpi_service_target: Number(cfg.kpi_service_target),
        kpi_participation_target: Number(cfg.kpi_participation_target),
        report_target_days: Number(cfg.report_target_days),
        letter_target_days: Number(cfg.letter_target_days),
        rt: cfg.rt,
        rw: cfg.rw,
        kelurahan: cfg.kelurahan,
        kecamatan: cfg.kecamatan,
        kota: cfg.kota,
      };
      if (cfg.four_eyes_code && cfg.four_eyes_code.trim().length >= 6) {
        payload.four_eyes_code = cfg.four_eyes_code.trim();
      }
      await api("/admin/settings", { method: "PATCH", pin, body: payload });
      toast.success("Pengaturan tarif, jatuh tempo, dan target kinerja RT disimpan.");
      setCfgPinOpen(false);
      setCfg((p: any) => ({ ...p, four_eyes_code: "" }));
      rtCfg.refetch();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setCfgBusy(false);
    }
  }

  async function downloadBackup(pin: string) {
    setBackupBusy(true);
    try {
      const res = await api<{ filename: string; checksum_sha256: string; data_base64: string }>("/admin/backup", { pin });
      const bin = atob(res.data_base64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const blob = new Blob([bytes], { type: "application/octet-stream" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = res.filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 15_000);
      toast.success(`Cadangan data berhasil diunduh (kode verifikasi: ${res.checksum_sha256.slice(0, 12)}...).`);
      setBackupPinOpen(false);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBackupBusy(false);
    }
  }

  async function submitLockdown() {
    if (lockReason.trim().length < 5) {
      toast.error("Alasan wajib diisi minimal 5 karakter.");
      return;
    }
    if (!lockConfirm) {
      toast.error("Centang kotak konfirmasi terlebih dahulu.");
      return;
    }
    if (lockPin.length !== 6) {
      toast.error("Masukkan PIN otorisasi 6 digit.");
      return;
    }
    setLockBusy(true);
    try {
      const nextEnabled = !lock.data?.locked;
      await api("/admin/lockdown", {
        method: "POST",
        pin: lockPin,
        body: { enabled: nextEnabled, reason: lockReason.trim(), confirmed: true },
      });
      toast.success(nextEnabled ? "Mode Kunci Darurat diaktifkan." : "Mode Kunci Darurat dinonaktifkan.");
      setLockModal(false);
      setLockReason("");
      setLockConfirm(false);
      setLockPin("");
      lock.refetch();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLockBusy(false);
    }
  }

  const isLocked = Boolean(lock.data?.locked);
  const activeSessions = (sessions.data?.sessions ?? []).filter((s: any) => s.active);

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-charcoal">Pengaturan Pengurus</h1>

      <Card>
        <SectionTitle title="Profil & Kata Sandi" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nama Panggilan"><TextInput value={f.nickname} onChange={(e) => set("nickname", e.target.value)} /></Field>
          <Field label="No. WhatsApp"><TextInput value={f.wa} onChange={(e) => set("wa", e.target.value)} /></Field>
          <Field label="Kata Sandi Saat Ini" hint="Wajib diisi jika ingin mengubah kata sandi">
            <PasswordInput value={f.current_password} onChange={(e) => set("current_password", e.target.value)} autoComplete="current-password" />
          </Field>
          <Field label="Kata Sandi Baru" hint="Minimal 15 karakter">
            <PasswordInput value={f.password} onChange={(e) => set("password", e.target.value)} autoComplete="new-password" />
          </Field>
        </div>
        <Button className="mt-4" loading={busy} onClick={save}>Simpan Profil</Button>
      </Card>

      {/* Pengaturan RT Dinamis (tanpa perlu edit kode) */}
      <Card>
        <SectionTitle
          title="Pengaturan Tarif, Jatuh Tempo & Target Kinerja RT"
          sub="Ubah aturan iuran, batas waktu layanan, dan target kinerja RT tanpa mengubah kode"
        />
        {rtCfg.loading || !cfg ? (
          <Spinner />
        ) : (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Tarif Iuran Rutin (Rp)">
                <TextInput type="number" className="num" value={cfg.dues_default_amount} onChange={(e) => setCfg({ ...cfg, dues_default_amount: e.target.value })} />
              </Field>
              <Field label="Tanggal Jatuh Tempo (1–28)">
                <TextInput type="number" min={1} max={28} className="num" value={cfg.dues_due_day} onChange={(e) => setCfg({ ...cfg, dues_due_day: e.target.value })} />
              </Field>
              <Field label="Batas Persetujuan Ganda Kas (Rp)">
                <TextInput type="number" className="num" value={cfg.four_eyes_threshold} onChange={(e) => setCfg({ ...cfg, four_eyes_threshold: e.target.value })} />
              </Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Target Iuran Lunas (%)">
                <TextInput type="number" className="num" value={cfg.kpi_billing_target} onChange={(e) => setCfg({ ...cfg, kpi_billing_target: e.target.value })} />
              </Field>
              <Field label="Batas Maks. KK Menunggak (%)">
                <TextInput type="number" className="num" value={cfg.kpi_arrears_max} onChange={(e) => setCfg({ ...cfg, kpi_arrears_max: e.target.value })} />
              </Field>
              <Field label="Target Kehadiran Warga (%)">
                <TextInput type="number" className="num" value={cfg.kpi_participation_target} onChange={(e) => setCfg({ ...cfg, kpi_participation_target: e.target.value })} />
              </Field>
              <Field label="Target Layanan Tepat Waktu (%)">
                <TextInput type="number" className="num" value={cfg.kpi_service_target} onChange={(e) => setCfg({ ...cfg, kpi_service_target: e.target.value })} />
              </Field>
              <Field label="Batas Selesai Aduan (Hari)">
                <TextInput type="number" className="num" value={cfg.report_target_days} onChange={(e) => setCfg({ ...cfg, report_target_days: e.target.value })} />
              </Field>
              <Field label="Batas Terbit Surat (Hari Kerja)">
                <TextInput type="number" className="num" value={cfg.letter_target_days} onChange={(e) => setCfg({ ...cfg, letter_target_days: e.target.value })} />
              </Field>
            </div>
            <Field label="Ubah Kode Persetujuan Pengurus Kedua (opsional)" hint="Minimal 6 karakter; kosongkan jika tidak ingin mengubah">
              <PasswordInput value={cfg.four_eyes_code} onChange={(e) => setCfg({ ...cfg, four_eyes_code: e.target.value })} />
            </Field>
            <Button onClick={() => setCfgPinOpen(true)}>
              <Sliders size={15} /> Simpan Pengaturan RT
            </Button>
          </div>
        )}
      </Card>

      <Card>
        <SectionTitle title="Pengaturan Keamanan & Cadangan Data" />
        <div className="space-y-2.5 text-sm">
          <div className="flex items-center gap-3 rounded-xl bg-emerald-soft p-3 text-emerald">
            <ShieldCheck size={18} className="shrink-0" />
            <span>Verifikasi 2 langkah (OTP + PIN 6 digit) aktif untuk akun pengurus</span>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-hairline p-3 text-warmgray">
            <KeyRound size={18} className="shrink-0" />
            <span>Satu sesi aktif per perangkat · otomatis keluar jika tidak aktif 15 menit</span>
          </div>

          {/* Cadangan Database Manual */}
          <div className="flex flex-col gap-3 rounded-xl border border-hairline bg-cream/40 p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-charcoal">Cadangan Data RT (Backup)</div>
              <p className="mt-0.5 text-xs text-warmgray">
                Unduh salinan basis data secara berkala untuk pemulihan darurat (wajib PIN pengurus).
              </p>
            </div>
            <Button variant="outline" className="w-full shrink-0 !px-3 !py-2 !text-xs sm:w-auto" onClick={() => setBackupPinOpen(true)}>
              <Download size={14} /> Unduh Cadangan
            </Button>
          </div>

          {/* Kontrol Mode Kunci Darurat */}
          <div className={cn(
            "flex flex-col gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center sm:justify-between",
            isLocked ? "border-terracotta/40 bg-bahaya-soft/50" : "border-hairline bg-cream/40",
          )}>
            <div className="flex items-start gap-2.5">
              {isLocked ? (
                <Lock size={17} className="mt-0.5 shrink-0 text-bahaya" />
              ) : (
                <Unlock size={17} className="mt-0.5 shrink-0 text-warmgray" />
              )}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-sm font-semibold text-charcoal">Mode Kunci Darurat</span>
                  <Badge tone={isLocked ? "bahaya" : "aman"}>{isLocked ? "Aktif" : "Normal"}</Badge>
                </div>
                <p className="mt-0.5 text-xs text-warmgray">
                  {isLocked
                    ? `Penulisan data dibekukan sementara.${lock.data?.reason ? ` Alasan: ${lock.data.reason}` : ""}`
                    : "Gunakan hanya saat kondisi darurat keamanan (wajib alasan, konfirmasi, dan PIN)."}
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              className="w-full shrink-0 !px-3 !py-2 !text-xs sm:w-auto"
              onClick={() => {
                setLockReason("");
                setLockConfirm(false);
                setLockPin("");
                setLockModal(true);
              }}
            >
              {isLocked ? "Nonaktifkan" : "Kelola"}
            </Button>
          </div>

          {/* Tautan kecil ke Sandbox Edukasi Enkripsi terpisah */}
          <div className="flex flex-col gap-2 rounded-xl border border-dashed border-hairline bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5 text-xs text-warmgray">
              <FlaskConical size={15} className="shrink-0 text-emerald" />
              <span>Sandbox Edukasi Enkripsi (khusus audit &amp; demonstrasi perbandingan kriptografi)</span>
            </div>
            <Link
              to="/demo-kriptografi"
              className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-hairline px-3 py-1.5 text-xs font-semibold text-emerald transition hover:bg-emerald-soft"
            >
              <span>Buka Demo</span>
              <ExternalLink size={13} />
            </Link>
          </div>
        </div>
      </Card>

      <Card>
        <SectionTitle title="Aksesibilitas" />
        <div className="flex items-center justify-between rounded-xl border border-hairline p-4">
          <div className="flex items-center gap-3"><Type className="text-emerald" /> <span className="text-sm font-medium text-charcoal">Ukuran Teks Besar</span></div>
          <button
            type="button"
            aria-label={textSize === "besar" ? "Nonaktifkan ukuran teks besar" : "Aktifkan ukuran teks besar"}
            onClick={() => setTextSize(textSize === "normal" ? "besar" : "normal")}
            className="flex min-h-[44px] min-w-[56px] items-center justify-center"
          >
            <span className={cn("relative inline-flex h-7 w-12 items-center rounded-full transition", textSize === "besar" ? "bg-emerald" : "bg-hairline")}>
              <span className={cn("h-5 w-5 rounded-full bg-white shadow transition-all", textSize === "besar" ? "translate-x-6" : "translate-x-1")} />
            </span>
          </button>
        </div>
      </Card>

      <Card>
        <SectionTitle title="Sesi Aktif" />
        {sessions.loading ? (
          <Spinner />
        ) : activeSessions.length === 0 ? (
          <p className="text-sm text-warmgray">Tidak ada sesi aktif yang tercatat.</p>
        ) : (
          <div className="space-y-2">
            {activeSessions.map((s: any) => (
              <div key={s.id} className="flex items-center gap-3 rounded-xl border border-hairline p-3">
                <Smartphone size={18} className="shrink-0 text-warmgray" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-medium text-charcoal">{s.device_label || s.device}</div>
                  {s.location && <div className="text-[11px] text-warmgray">{s.location}</div>}
                </div>
                <Badge tone="aman">Aktif</Badge>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Rekap Masukan Aplikasi dari Warga (UX Feedback) */}
      <Card>
        <SectionTitle
          title="Masukan Aplikasi dari Warga"
          sub={
            fbApi.data?.avgRating
              ? `Rata-rata penilaian ${fbApi.data.avgRating}/5 dari ${fbApi.data.total} masukan`
              : "Saran perbaikan tampilan dan kemudahan penggunaan portal dari warga"
          }
        />
        {fbApi.loading ? (
          <Spinner />
        ) : !(fbApi.data?.feedback?.length) ? (
          <p className="text-sm text-warmgray">Belum ada masukan aplikasi dari warga.</p>
        ) : (
          <div className="space-y-2.5">
            {fbApi.data.feedback.slice(0, 8).map((fb: any) => (
              <div key={fb.id} className="rounded-xl border border-hairline bg-cream/40 p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-charcoal">{fb.user_name || "Warga"}</span>
                    <Badge tone="emerald">{fb.category}</Badge>
                  </div>
                  <span className="inline-flex items-center gap-1 font-bold text-waspada">
                    <Star size={12} className="fill-waspada text-waspada" /> {fb.rating}/5
                  </span>
                </div>
                <p className="mt-1.5 text-charcoal/90">{fb.message}</p>
              </div>
            ))}
          </div>
        )}
      </Card>

      <ConfirmPinModal
        open={cfgPinOpen}
        onClose={() => setCfgPinOpen(false)}
        onConfirm={saveRtSettings}
        loading={cfgBusy}
        title="Simpan Pengaturan RT"
        message="Perubahan tarif iuran, tanggal jatuh tempo, dan target kinerja RT akan langsung berlaku."
      />

      <ConfirmPinModal
        open={backupPinOpen}
        onClose={() => setBackupPinOpen(false)}
        onConfirm={downloadBackup}
        loading={backupBusy}
        title="Unduh Cadangan Data RT"
        message="Masukkan PIN pengurus untuk mengunduh salinan lengkap basis data RT beserta kode verifikasi keasliannya."
      />

      {/* Modal Mode Kunci Darurat: wajib Alasan + Konfirmasi + PIN */}
      <Modal
        open={lockModal}
        onClose={() => setLockModal(false)}
        title={isLocked ? "Nonaktifkan Mode Kunci Darurat" : "Aktifkan Mode Kunci Darurat"}
      >
        <div className="space-y-3.5">
          <div className="flex items-start gap-2 rounded-xl bg-bahaya-soft p-3 text-xs text-bahaya">
            <ShieldAlert size={16} className="mt-0.5 shrink-0" />
            <span>
              {isLocked
                ? "Sistem akan kembali menerima pencatatan dan perubahan data secara normal setelah dinonaktifkan."
                : "Mengaktifkan Mode Kunci Darurat akan membekukan sementara seluruh penulisan data dan memutus sesi pengguna lain."}
            </span>
          </div>

          <Field label="Alasan Tindakan (wajib)" required>
            <TextArea
              value={lockReason}
              onChange={(e) => setLockReason(e.target.value)}
              placeholder={isLocked ? "Contoh: Pemeriksaan selesai, situasi kembali aman" : "Contoh: Terdeteksi upaya akses mencurigakan"}
            />
          </Field>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-hairline p-3 text-xs text-charcoal">
            <input
              type="checkbox"
              checked={lockConfirm}
              onChange={(e) => setLockConfirm(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-emerald"
            />
            <span>
              {isLocked
                ? "Saya mengonfirmasi ingin membuka kembali sistem dan bertanggung jawab atas pencatatan ini."
                : "Saya memahami seluruh operasi tulis akan dibekukan dan sesi pengguna lain diputus sementara."}
            </span>
          </label>

          <Field label="PIN Otorisasi Pengurus (6 digit)" required>
            <TextInput
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={lockPin}
              onChange={(e) => setLockPin(e.target.value.replace(/\D/g, ""))}
              className="num tracking-[0.3em]"
            />
          </Field>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <Button variant="outline" onClick={() => setLockModal(false)}>Batal</Button>
            <Button
              variant={isLocked ? "primary" : "danger"}
              loading={lockBusy}
              disabled={lockReason.trim().length < 5 || !lockConfirm || lockPin.length !== 6}
              onClick={submitLockdown}
            >
              {isLocked ? "Nonaktifkan" : "Aktifkan Kunci Darurat"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
