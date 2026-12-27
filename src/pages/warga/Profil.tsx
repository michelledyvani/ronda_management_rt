import { useState } from "react";
import {
  Type, Smartphone, Monitor, Users, MapPin, KeyRound, Mail, User,
  Clock, LogOut, ArrowLeft, CheckCircle2, Star, MessageSquarePlus,
} from "lucide-react";
import { useApi } from "../../lib/useApi";
import { api } from "../../api/client";
import { useAuth } from "../../store/auth";
import { Card, SectionTitle, Button, Field, TextInput, TextArea, Select, PasswordInput, Badge, Spinner, ErrorState, ConfirmModal, cn } from "../../components/ui";
import { ActivityStrip } from "../../components/ActivityStrip";
import { toast } from "../../store/toast";

function fmtDateTime(ms?: number | null) {
  if (!ms) return "-";
  return new Date(ms).toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function isMobileLabel(label?: string | null) {
  return /mobile|iphone|android|tablet|ipad/i.test(String(label ?? ""));
}

export default function WargaProfil() {
  const { user, textSize, setTextSize } = useAuth();
  const [actTick, setActTick] = useState(0);
  const sessions = useApi<any>("/me/sessions", [actTick]);
  const family = useApi<any>("/me/family");

  // Fitur Ubah Kata Sandi (Keamanan Ekstra: Kirim OTP -> Verifikasi OTP + Sandi Baru min. 15 karakter)
  const [pwStep, setPwStep] = useState<"idle" | "verify" | "done">("idle");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [devOtpNote, setDevOtpNote] = useState<string | null>(null);
  const [pwBusy, setPwBusy] = useState(false);
  const [pwTried, setPwTried] = useState(false);

  const [revokingId, setRevokingId] = useState<number | null>(null);
  const [confirmRevokeSession, setConfirmRevokeSession] = useState<any>(null);
  const [confirmRevokeOthers, setConfirmRevokeOthers] = useState(false);
  const [revokingOthers, setRevokingOthers] = useState(false);

  const allSessions: any[] = sessions.data?.sessions ?? [];
  const activeSessions = allSessions.filter((s) => s.active);
  const pastSessions = allSessions.filter((s) => !s.active);
  const currentSession = activeSessions.find((s) => s.is_current) ?? activeSessions[0] ?? null;

  async function toggleTextSize() {
    const next = textSize === "normal" ? "besar" : "normal";
    setTextSize(next);
    try {
      await api("/me/profile", { method: "PATCH", body: { text_size: next } });
    } catch {
      /* preferensi lokal tetap tersimpan */
    }
  }

  async function requestPasswordOtp() {
    setPwBusy(true);
    try {
      const res = await api<any>("/me/password/request-otp", { method: "POST" });
      setDevOtpNote(res.otp_dev ?? null);
      setPwStep("verify");
      setPwTried(false);
      setActTick((n) => n + 1);
      toast.success("Kode OTP 6 digit telah dikirim. Berlaku 5 menit.");
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setPwBusy(false);
    }
  }

  const pwErrs = {
    otp: !/^\d{6}$/.test(otp.trim()) ? "Masukkan 6 digit kode OTP." : "",
    newPassword: newPassword.length < 15 ? "Kata sandi baru minimal 15 karakter." : "",
    confirmPassword: confirmPassword !== newPassword ? "Konfirmasi kata sandi tidak cocok." : "",
  };
  const pwHasErr = !!(pwErrs.otp || pwErrs.newPassword || pwErrs.confirmPassword);

  async function confirmPasswordChange() {
    setPwTried(true);
    if (pwHasErr) return;
    setPwBusy(true);
    try {
      const res = await api<any>("/me/password/confirm", {
        method: "POST",
        body: { otp: otp.trim(), newPassword },
      });
      toast.success(res.message ?? "Kata sandi berhasil diperbarui.");
      setOtp("");
      setNewPassword("");
      setConfirmPassword("");
      setDevOtpNote(null);
      setPwTried(false);
      setPwStep("done");
      setActTick((n) => n + 1);
      sessions.refetch();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setPwBusy(false);
    }
  }

  async function revokeOneSession(id: number) {
    setRevokingId(id);
    try {
      await api(`/me/sessions/${id}/revoke`, { method: "POST" });
      toast.success("Sesi perangkat diputus.");
      setActTick((n) => n + 1);
      sessions.refetch();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setRevokingId(null);
    }
  }

  async function logoutOtherSessions() {
    setRevokingOthers(true);
    try {
      await api("/me/sessions/logout-others", { method: "POST" });
      toast.success("Seluruh sesi perangkat lain telah diputus.");
      setActTick((n) => n + 1);
      sessions.refetch();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setRevokingOthers(false);
    }
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-charcoal">Profil</h1>

      {/* 1. Informasi Data Diri (Read-only, tanpa edit data diri, tanpa No. WA, menampilkan perangkat yang login) */}
      <Card>
        <SectionTitle
          title="Informasi Data Diri"
          sub="Data tercatat oleh pengurus RT — hubungi Ketua RT bila terdapat perubahan"
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex items-start gap-3 rounded-xl border border-hairline bg-cream/40 p-3.5">
            <User size={17} className="mt-0.5 shrink-0 text-emerald" />
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-warmgray">Nama Lengkap</div>
              <div className="mt-0.5 text-sm font-semibold text-charcoal break-words">{user?.full_name || "-"}</div>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-hairline bg-cream/40 p-3.5">
            <Mail size={17} className="mt-0.5 shrink-0 text-emerald" />
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-warmgray">Email Akun</div>
              <div className="mt-0.5 text-sm font-semibold text-charcoal break-all">{user?.email || "-"}</div>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-hairline bg-cream/40 p-3.5">
            <MapPin size={17} className="mt-0.5 shrink-0 text-emerald" />
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-warmgray">Alamat Rumah</div>
              <div className="mt-0.5 text-sm font-semibold text-charcoal break-words">
                {family.data?.address || user?.address_block || "-"}
              </div>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-hairline bg-emerald-soft/35 p-3.5">
            {isMobileLabel(currentSession?.device_label) ? (
              <Smartphone size={17} className="mt-0.5 shrink-0 text-emerald" />
            ) : (
              <Monitor size={17} className="mt-0.5 shrink-0 text-emerald" />
            )}
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-warmgray">Perangkat Aktif Saat Ini</div>
              <div className="mt-0.5 text-sm font-semibold text-charcoal break-words">
                {currentSession?.device_label ?? "Perangkat Aktif"}
              </div>
              {currentSession && (
                <div className="mt-0.5 text-[11px] text-warmgray">
                  {currentSession.location} · Masuk {fmtDateTime(currentSession.created_at)}
                </div>
              )}
            </div>
          </div>
        </div>
      </Card>

      {/* 2. Data Keluarga (digabung di Profil: hanya alamat rumah, nama anggota, dan usia — tanpa No. KK & NIK) */}
      <Card>
        <SectionTitle
          title="Data Keluarga"
          sub={family.data?.address ? `Alamat rumah: ${family.data.address}` : "Daftar anggota keluarga satu rumah"}
        />
        {family.loading ? (
          <Spinner />
        ) : (
          <div className="space-y-2">
            {family.data?.members?.map((m: any, i: number) => (
              <div key={m.id ?? i} className="flex items-center justify-between gap-3 rounded-xl border border-hairline p-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-soft text-xs font-bold text-emerald">
                    {String(m.full_name ?? "?").slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-charcoal">{m.full_name}</div>
                    <div className="text-xs text-warmgray">
                      {typeof m.age === "number" ? `Usia ${m.age} tahun` : "Usia belum tercatat"}
                    </div>
                  </div>
                </div>
                {typeof m.age === "number" && (
                  <Badge tone="neutral"><span className="num">{m.age} th</span></Badge>
                )}
              </div>
            ))}
            {!family.data?.members?.length && (
              <div className="flex items-center gap-2 rounded-xl border border-dashed border-hairline p-4 text-sm text-warmgray">
                <Users size={16} className="shrink-0" />
                <span>Belum ada anggota keluarga terdaftar pada akun ini.</span>
              </div>
            )}
          </div>
        )}
      </Card>

      {/* 3. Ubah Kata Sandi (Fitur Terpisah dengan Keamanan Ekstra: Send OTP) */}
      <Card>
        <SectionTitle
          title="Ubah Kata Sandi"
          sub="Dilindungi verifikasi kode OTP 6 digit untuk keamanan ekstra"
        />

        {pwStep === "idle" && (
          <div className="flex flex-col gap-3 rounded-xl border border-hairline bg-cream/40 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <KeyRound size={18} className="mt-0.5 shrink-0 text-emerald" />
              <div className="text-xs text-warmgray sm:text-sm">
                <div className="font-semibold text-charcoal">Verifikasi OTP sebelum mengganti kata sandi</div>
                <p className="mt-0.5">
                  Kode OTP 6 digit akan dikirimkan terlebih dahulu (berlaku 5 menit, maks. 5× percobaan). Kata sandi baru wajib minimal 15 karakter.
                </p>
              </div>
            </div>
            <Button className="shrink-0" loading={pwBusy} onClick={requestPasswordOtp}>
              <KeyRound size={15} /> Kirim Kode OTP
            </Button>
          </div>
        )}

        {pwStep === "verify" && (
          <div className="space-y-3.5 rounded-xl border border-emerald/25 bg-cream/35 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setPwStep("idle")}
                className="inline-flex items-center gap-1 text-xs font-semibold text-warmgray hover:text-charcoal"
              >
                <ArrowLeft size={14} /> Kembali
              </button>
              <button
                type="button"
                disabled={pwBusy}
                onClick={requestPasswordOtp}
                className="text-xs font-semibold text-emerald hover:underline"
              >
                Kirim ulang OTP
              </button>
            </div>

            {devOtpNote && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                Mode pengembangan — kode OTP simulasi Anda: <b className="num tracking-widest">{devOtpNote}</b>
              </div>
            )}

            <Field label="Kode OTP (6 digit)" required error={pwTried ? pwErrs.otp : ""}>
              <TextInput
                inputMode="numeric"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                placeholder="Masukkan 6 digit OTP"
                className="num tracking-[0.25em]"
              />
            </Field>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field
                label="Kata Sandi Baru"
                required
                hint="Minimal 15 karakter"
                error={pwTried ? pwErrs.newPassword : ""}
              >
                <PasswordInput
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  autoComplete="new-password"
                />
              </Field>
              <Field
                label="Konfirmasi Kata Sandi Baru"
                required
                error={pwTried ? pwErrs.confirmPassword : ""}
              >
                <PasswordInput
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                />
              </Field>
            </div>

            <Button className="w-full" loading={pwBusy} onClick={confirmPasswordChange}>
              Verifikasi OTP & Simpan Kata Sandi Baru
            </Button>
          </div>
        )}

        {pwStep === "done" && (
          <div className="flex flex-col gap-3 rounded-xl border border-aman/30 bg-aman-soft/50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5 text-sm text-[#0f5e42]">
              <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-aman" />
              <div>
                <div className="font-semibold">Kata sandi berhasil diperbarui!</div>
                <div className="text-xs opacity-90">Sesi pada perangkat lain otomatis diputus demi keamanan akun Anda.</div>
              </div>
            </div>
            <Button variant="outline" className="shrink-0" onClick={() => setPwStep("idle")}>
              Selesai
            </Button>
          </div>
        )}
      </Card>

      {/* 4. Aksesibilitas */}
      <Card>
        <SectionTitle title="Aksesibilitas" />
        <div className="flex items-center justify-between rounded-xl border border-hairline p-4">
          <div className="flex items-center gap-3">
            <Type className="text-emerald" />
            <span className="text-sm font-medium text-charcoal">Ukuran Teks Besar (ramah lansia)</span>
          </div>
            <button
              type="button"
              role="switch"
              aria-checked={textSize === "besar"}
              aria-label="Ubah ukuran teks"
              onClick={toggleTextSize}
              className="flex min-h-[44px] min-w-[52px] items-center justify-end"
            >
              <span className={cn("relative h-7 w-12 rounded-full transition", textSize === "besar" ? "bg-emerald" : "bg-hairline")}>
                <span className={cn("absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all", textSize === "besar" ? "left-[24px]" : "left-1")} />
              </span>
            </button>
        </div>
      </Card>

      {/* 5. Sesi Perangkat & Riwayat Masuk */}
      <Card>
        <SectionTitle
          title="Sesi Perangkat & Riwayat Masuk"
          sub="Melacak perangkat dan lokasi masuk akun Anda"
          action={
            activeSessions.length > 1 ? (
              <Button variant="outline" loading={revokingOthers} onClick={() => setConfirmRevokeOthers(true)}>
                <LogOut size={14} /> Putus Sesi Lain
              </Button>
            ) : undefined
          }
        />

        {sessions.loading ? (
          <Spinner />
        ) : sessions.error ? (
          <ErrorState message={sessions.error} onRetry={sessions.refetch} />
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-warmgray">Perangkat Aktif ({activeSessions.length})</div>
              {activeSessions.length === 0 ? (
                <p className="text-xs text-warmgray">Belum ada sesi aktif tercatat.</p>
              ) : (
                activeSessions.map((s: any) => (
                  <div
                    key={s.id}
                    className={cn(
                      "flex flex-col gap-2 rounded-xl border p-3.5 sm:flex-row sm:items-center sm:justify-between",
                      s.is_current ? "border-emerald/35 bg-emerald-soft/30" : "border-hairline bg-white",
                    )}
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      {isMobileLabel(s.device_label) ? (
                        <Smartphone size={18} className="mt-0.5 shrink-0 text-emerald" />
                      ) : (
                        <Monitor size={18} className="mt-0.5 shrink-0 text-emerald" />
                      )}
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-semibold text-charcoal">{s.device_label}</span>
                          {s.is_current && <Badge tone="emerald">Perangkat Ini</Badge>}
                          <Badge tone="aman">Aktif</Badge>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-warmgray">
                          <span className="inline-flex items-center gap-1">
                            <MapPin size={12} className="shrink-0 text-emerald" /> {s.location}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock size={12} className="shrink-0" /> Masuk {fmtDateTime(s.created_at)}
                          </span>
                          <span>Aktif terakhir {fmtDateTime(s.last_seen)}</span>
                        </div>
                      </div>
                    </div>

                    {!s.is_current && (
                      <Button
                        variant="outline"
                        className="shrink-0 !px-3 !py-1.5 !text-xs"
                        loading={revokingId === s.id}
                        onClick={() => setConfirmRevokeSession(s)}
                      >
                        <LogOut size={13} /> Keluarkan
                      </Button>
                    )}
                  </div>
                ))
              )}
            </div>

            {pastSessions.length > 0 && (
              <div className="space-y-2 border-t border-hairline pt-3">
                <div className="text-xs font-semibold text-warmgray">Riwayat Masuk Sebelumnya ({pastSessions.length})</div>
                {pastSessions.slice(0, 5).map((s: any) => (
                  <div key={s.id} className="flex items-start justify-between gap-3 rounded-xl border border-hairline/80 bg-cream/40 p-3 text-xs">
                    <div className="min-w-0 space-y-0.5">
                      <div className="font-semibold text-charcoal">{s.device_label}</div>
                      <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-warmgray">
                        <span>{s.location}</span>
                        <span>Masuk {fmtDateTime(s.created_at)}</span>
                      </div>
                    </div>
                    <Badge tone="neutral">Berakhir</Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Card>

      {/* 6. Kanal Masukan Aplikasi (UX Feedback) */}
      <AppFeedbackCard />

      <ActivityStrip scope="profil" title="Jejak audit Akun & Sesi" refreshKey={actTick} />

      <ConfirmModal
        open={!!confirmRevokeSession}
        onClose={() => setConfirmRevokeSession(null)}
        onConfirm={async () => {
          const target = confirmRevokeSession;
          setConfirmRevokeSession(null);
          if (target) await revokeOneSession(target.id);
        }}
        danger
        title="Keluarkan Perangkat Ini?"
        message={<>Sesi pada <b>{confirmRevokeSession?.device_label}</b> akan segera diputus dan harus masuk ulang.</>}
        confirmText="Ya, Keluarkan"
      />

      <ConfirmModal
        open={confirmRevokeOthers}
        onClose={() => setConfirmRevokeOthers(false)}
        onConfirm={async () => {
          setConfirmRevokeOthers(false);
          await logoutOtherSessions();
        }}
        danger
        loading={revokingOthers}
        title="Putus Semua Sesi Perangkat Lain?"
        message="Seluruh perangkat lain selain perangkat ini akan otomatis keluar dari akun Anda."
        confirmText="Ya, Putus Sesi Lain"
      />
    </div>
  );
}

/** Kanal masukan khusus pengalaman penggunaan aplikasi (UX Feedback). */
function AppFeedbackCard() {
  const [rating, setRating] = useState(5);
  const [category, setCategory] = useState("Kemudahan Penggunaan");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const mine = useApi<any>("/me/feedback/mine");

  async function submitFeedback() {
    if (message.trim().length < 5) {
      toast.error("Tuliskan masukan minimal 5 karakter.");
      return;
    }
    setBusy(true);
    try {
      await api("/me/feedback", {
        method: "POST",
        body: { rating, category, message: message.trim() },
      });
      toast.success("Terima kasih! Masukan Anda membantu kami memperbaiki portal RT.");
      setMessage("");
      mine.refetch();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <SectionTitle
        title="Beri Masukan Aplikasi"
        sub="Sampaikan penilaian, kendala teknis, atau saran perbaikan tampilan portal RT"
      />
      <div className="space-y-3">
        <div>
          <span className="mb-1.5 block text-sm font-medium text-charcoal">Penilaian Kemudahan Portal</span>
          <div className="flex items-center gap-1.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                aria-label={`Beri nilai ${n} dari 5`}
                onClick={() => setRating(n)}
                className={cn(
                  "flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border transition",
                  n <= rating ? "border-waspada/40 bg-waspada-soft text-waspada" : "border-hairline bg-white text-warmgray/40",
                )}
              >
                <Star size={18} className={n <= rating ? "fill-waspada text-waspada" : ""} />
              </button>
            ))}
            <span className="ml-2 text-xs font-semibold text-charcoal">{rating}/5</span>
          </div>
        </div>

        <Field label="Kategori Masukan">
          <Select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option>Kemudahan Penggunaan</option>
            <option>Tampilan & Keterbacaan</option>
            <option>Kendala / Bug Aplikasi</option>
            <option>Usulan Fitur Baru</option>
          </Select>
        </Field>

        <Field label="Saran atau Kendala Anda" required>
          <TextArea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Contoh: Tombol bayar iuran sudah mudah dipakai, mohon tambah pengingat otomatis H-3..."
          />
        </Field>

        <Button loading={busy} disabled={message.trim().length < 5} onClick={submitFeedback}>
          <MessageSquarePlus size={15} /> Kirim Masukan Aplikasi
        </Button>

        {mine.data?.feedback?.length > 0 && (
          <div className="space-y-1.5 border-t border-hairline pt-3">
            <div className="text-xs font-semibold text-warmgray">Masukan Terakhir Anda</div>
            {mine.data.feedback.slice(0, 3).map((fb: any) => (
              <div key={fb.id} className="rounded-xl bg-cream/60 px-3 py-2 text-xs text-charcoal">
                <span className="font-semibold text-emerald">{fb.category} ({fb.rating}/5):</span> {fb.message}
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}
