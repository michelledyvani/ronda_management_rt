import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, ShieldCheck, KeyRound, Clock, AlertTriangle } from "lucide-react";
import { api, setAccess } from "../api/client";
import { useAuth } from "../store/auth";
import { Button, Field, TextInput, PasswordInput, Stepper, Badge, cn } from "../components/ui";
import { toast } from "../store/toast";

export default function Register() {
  const nav = useNavigate();
  const setUser = useAuth((s) => s.setUser);
  const [step, setStep] = useState(0); // 0: Form klaim/undangan, 1: Verifikasi OTP
  const [form, setForm] = useState({
    invite_code: "",
    full_name: "",
    birth_date: "",
    family_member_name: "",
    email: "",
    password: "",
  });
  const [challenge, setChallenge] = useState("");
  const [phoneMask, setPhoneMask] = useState("");
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [otpErr, setOtpErr] = useState<string | null>(null);
  const [otpLocked, setOtpLocked] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const set = (k: keyof typeof form, v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (formErr) setFormErr(null);
  };

  const pwValid = !form.password || form.password.length >= 15;
  const emailValid = !form.email.trim() || /\S+@\S+\.\S+/.test(form.email.trim());
  const formValid =
    form.invite_code.trim().length > 0 &&
    form.full_name.trim().length >= 2 &&
    /^\d{4}-\d{2}-\d{2}$/.test(form.birth_date) &&
    form.family_member_name.trim().length >= 2 &&
    pwValid &&
    emailValid;

  const pwStrength = form.password.length >= 15 ? "Kuat" : form.password.length >= 8 ? "Sedang" : "Lemah";
  const pwColor = form.password.length >= 15 ? "aman" : form.password.length >= 8 ? "waspada" : "bahaya";

  async function submitRegister(e: React.FormEvent) {
    e.preventDefault();
    if (!formValid || loading) return;
    setLoading(true);
    setFormErr(null);
    try {
      const payload: Record<string, any> = {
        invite_code: form.invite_code,
        full_name: form.full_name,
        birth_date: form.birth_date,
        family_member_name: form.family_member_name,
      };
      if (form.email.trim()) payload.email = form.email.trim();
      if (form.password) payload.password = form.password;

      const r = await api<{
        challenge: string;
        phone_mask: string;
        otp_dev?: string;
        message: string;
      }>("/auth/register", { method: "POST", body: payload });
      setChallenge(r.challenge);
      setPhoneMask(r.phone_mask);
      setDevOtp(r.otp_dev ?? null);
      setOtp("");
      setOtpErr(null);
      setOtpLocked(false);
      setStep(1);
      toast.info(r.message);
    } catch (err: any) {
      const msg = err?.message || "Pendaftaran gagal";
      setFormErr(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  async function submitOtp(e: React.FormEvent) {
    e.preventDefault();
    if (otp.length !== 6 || loading || otpLocked) return;
    setLoading(true);
    setOtpErr(null);
    try {
      const r = await api<{ access: string; user: any; status: string; message: string }>(
        "/auth/register/verify-otp",
        { method: "POST", body: { challenge, code: otp } },
      );
      setAccess(r.access);
      setUser(r.user);
      toast.success("Verifikasi OTP berhasil. Menunggu persetujuan Ketua RT.");
      nav("/pending", { replace: true });
    } catch (err: any) {
      const msg = err?.message || "Verifikasi OTP gagal";
      setOtpErr(msg);
      if (err?.status === 423 || /dikunci|terkunci/i.test(msg)) {
        setOtpLocked(true);
      }
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-cream">
      <header className="border-b border-hairline bg-white">
        <div className="mx-auto flex h-16 max-w-2xl items-center justify-between px-5">
          <Link to="/" className="flex items-center gap-2.5">
            <img src="/app-icon.png" alt="RONDA" className="h-9 w-9 rounded-xl" />
            <span className="font-bold text-charcoal">RONDA</span>
          </Link>
          <Link to="/masuk" className="text-sm text-warmgray hover:text-emerald">Sudah punya akun?</Link>
        </div>
      </header>

      <div className="mx-auto max-w-2xl px-5 py-8">
        <Link to="/" className="mb-5 inline-flex items-center gap-1.5 text-sm text-warmgray hover:text-emerald">
          <ArrowLeft size={16} /> Beranda
        </Link>
        <div className="rounded-2xl border border-hairline bg-white p-6 sm:p-8">
          <Stepper step={step} labels={["Kode Undangan & Data", "Verifikasi OTP", "Menunggu RT"]} />

          {step === 0 && (
            <form onSubmit={submitRegister} className="fade-up space-y-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-soft text-emerald">
                  <ShieldCheck size={22} />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-charcoal">Pendaftaran & Klaim Akun Warga</h1>
                  <p className="text-xs text-warmgray">Cukup masukkan kode undangan dari Ketua RT dan data diri Anda — tanpa mengetik NIK atau No. KK.</p>
                </div>
              </div>

              {formErr && (
                <div role="alert" className="flex items-start gap-2 rounded-xl border border-bahaya/30 bg-bahaya-soft p-3 text-xs font-medium text-[#9a3b2d]">
                  <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                  <span>{formErr}</span>
                </div>
              )}

              <Field label="Kode Undangan RT" required hint="Dapatkan kode undangan dari Ketua RT">
                <TextInput
                  value={form.invite_code}
                  onChange={(e) => set("invite_code", e.target.value.toUpperCase())}
                  placeholder="cth: RT-XXXXXXXX"
                  className="num uppercase tracking-wider"
                  autoFocus
                />
              </Field>

              <Field label="Nama Lengkap" required>
                <TextInput
                  value={form.full_name}
                  onChange={(e) => set("full_name", e.target.value)}
                  placeholder="Nama lengkap sesuai catatan RT"
                />
              </Field>

              <Field label="Tanggal Lahir" required>
                <TextInput
                  type="date"
                  value={form.birth_date}
                  onChange={(e) => set("birth_date", e.target.value)}
                />
              </Field>

              <Field label="Nama Anggota Keluarga" required hint="Nama kepala keluarga atau anggota lain dalam satu KK">
                <TextInput
                  value={form.family_member_name}
                  onChange={(e) => set("family_member_name", e.target.value)}
                  placeholder="Nama salah satu anggota keluarga di rumah Anda"
                />
              </Field>

              <div className="grid gap-4 border-t border-hairline pt-4 sm:grid-cols-2">
                <Field label="Email (opsional untuk login)" error={!emailValid ? "Format email tidak valid" : undefined}>
                  <TextInput
                    type="email"
                    value={form.email}
                    onChange={(e) => set("email", e.target.value)}
                    placeholder="nama@email.com"
                  />
                </Field>
                <Field
                  label="Kata Sandi (opsional)"
                  hint="Minimal 15 karakter"
                  error={!pwValid ? "Kata sandi minimal 15 karakter" : undefined}
                >
                  <PasswordInput
                    value={form.password}
                    onChange={(e) => set("password", e.target.value)}
                    autoComplete="new-password"
                  />
                  {form.password && (
                    <div className="mt-2 flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-hairline">
                        <div
                          className={cn("h-full rounded-full transition-all", pwColor === "aman" ? "bg-aman" : pwColor === "waspada" ? "bg-waspada" : "bg-bahaya")}
                          style={{ width: `${Math.min(100, (form.password.length / 15) * 100)}%` }}
                        />
                      </div>
                      <Badge tone={pwColor as any}>{pwStrength}</Badge>
                    </div>
                  )}
                </Field>
              </div>

              <div className="rounded-xl bg-emerald-soft p-3 text-xs text-emerald">
                Kode OTP verifikasi akan dikirim otomatis ke nomor HP yang sudah dicatat oleh pengurus RT.
              </div>

              <Button type="submit" className="w-full" disabled={!formValid} loading={loading}>
                Lanjut & Kirim Kode OTP
              </Button>
            </form>
          )}

          {step === 1 && (
            <form onSubmit={submitOtp} className="fade-up space-y-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-soft text-emerald">
                  <KeyRound size={22} />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-charcoal">Verifikasi Kode OTP</h1>
                  <p className="text-xs text-warmgray">
                    OTP 6 digit dikirim ke nomor HP tercatat RT (<span className="num font-semibold text-charcoal">{phoneMask}</span>).
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 rounded-xl bg-cream px-3 py-2 text-xs text-warmgray">
                <Clock size={14} className="shrink-0 text-emerald" />
                <span>Berlaku selama <b>5 menit</b> · maksimal <b>5× percobaan</b> salah.</span>
              </div>

              {devOtp && (
                <div className="rounded-xl border border-waspada/30 bg-waspada-soft px-3 py-2 text-xs text-[#8a560d]">
                  Mode development — Simulasi OTP: <b className="num">{devOtp}</b>
                </div>
              )}

              {otpErr && (
                <div role="alert" className="flex items-start gap-2 rounded-xl border border-bahaya/30 bg-bahaya-soft p-3 text-xs font-medium text-[#9a3b2d]">
                  <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                  <span>{otpErr}</span>
                </div>
              )}

              <Field label="Kode OTP (6 digit)" required>
                <TextInput
                  inputMode="numeric"
                  maxLength={6}
                  value={otp}
                  disabled={otpLocked}
                  onChange={(e) => {
                    setOtp(e.target.value.replace(/\D/g, ""));
                    if (otpErr) setOtpErr(null);
                  }}
                  className="num text-center text-xl tracking-[0.5em]"
                  autoFocus
                />
              </Field>

              <div className="flex gap-3 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setStep(0);
                    setOtpErr(null);
                    setOtpLocked(false);
                  }}
                >
                  <ArrowLeft size={15} /> Kembali
                </Button>
                <Button type="submit" className="flex-1" disabled={otp.length !== 6 || otpLocked} loading={loading}>
                  Verifikasi OTP
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
