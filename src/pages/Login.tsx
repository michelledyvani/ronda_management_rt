import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ShieldCheck, Lock, KeyRound, ArrowLeft, AlertTriangle, CheckCircle2, Smartphone, Mail,
} from "lucide-react";
import { api, setAccess } from "../api/client";
import { useAuth } from "../store/auth";
import { Button, Field, TextInput, PasswordInput, TextArea, Badge, cn } from "../components/ui";
import { toast } from "../store/toast";

type Stage =
  | "cred"
  | "mfa"
  | "forgot_email"
  | "forgot_reset"
  | "phone_form"
  | "phone_done";

export default function Login() {
  const nav = useNavigate();
  const setUser = useAuth((s) => s.setUser);

  // State login tunggal
  const [stage, setStage] = useState<Stage>("cred");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginErr, setLoginErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // State faktor ke-2 (Ketua RT: PIN + OTP 2FA)
  const [challengeToken, setChallengeToken] = useState("");
  const [mfaPin, setMfaPin] = useState("");
  const [mfaOtp, setMfaOtp] = useState("");
  const [mfaDevOtp, setMfaDevOtp] = useState<string | null>(null);
  const [mfaErr, setMfaErr] = useState<string | null>(null);
  const [mfaLocked, setMfaLocked] = useState(false);

  // State Jalur Cadangan A: Lupa kata sandi?
  const [resetEmail, setResetEmail] = useState("");
  const [resetOtp, setResetOtp] = useState("");
  const [resetNewPw, setResetNewPw] = useState("");
  const [resetConfirmPw, setResetConfirmPw] = useState("");
  const [resetDevOtp, setResetDevOtp] = useState<string | null>(null);
  const [resetNotice, setResetNotice] = useState<string | null>(null);
  const [resetErr, setResetErr] = useState<string | null>(null);
  const [resetLocked, setResetLocked] = useState(false);

  // State Jalur Cadangan B: Ganti nomor HP (verifikasi tatap muka RT)
  const [phoneId, setPhoneId] = useState("");
  const [phoneNew, setPhoneNew] = useState("");
  const [phoneReason, setPhoneReason] = useState("");
  const [phoneErr, setPhoneErr] = useState<string | null>(null);
  const [phoneDoneMsg, setPhoneDoneMsg] = useState("");

  function land(r: { access: string; user: any }) {
    setAccess(r.access);
    setUser(r.user);
    toast.success(`Selamat datang, ${r.user.nickname ?? r.user.full_name}!`);
    if (r.user.role === "ketua") nav("/rt");
    else if (r.user.status === "MENUNGGU" || r.user.status === "REJECTED") nav("/pending");
    else nav("/app");
  }

  async function submitCred(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setLoginErr(null);
    try {
      const r = await api<any>("/auth/login", {
        method: "POST",
        body: { email, password },
      });
      if (r.requiresSecondFactor) {
        setChallengeToken(r.challengeToken);
        setMfaDevOtp(r.otp_dev ?? null);
        setMfaPin("");
        setMfaOtp("");
        setMfaErr(null);
        setMfaLocked(false);
        setStage("mfa");
        toast.info("Masukkan PIN Otorisasi dan kode OTP 2FA.");
      } else {
        land(r);
      }
    } catch (err: any) {
      const msg = err?.message || "Email atau kata sandi salah";
      setLoginErr(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  async function submitMfa(e: React.FormEvent) {
    e.preventDefault();
    if (loading || mfaLocked || mfaPin.length !== 6 || mfaOtp.length !== 6) return;
    setLoading(true);
    setMfaErr(null);
    try {
      const r = await api<any>("/auth/verify-second-factor", {
        method: "POST",
        body: { challengeToken, pin: mfaPin, otp: mfaOtp },
      });
      land(r);
    } catch (err: any) {
      const msg = err?.message || "Verifikasi gagal";
      setMfaErr(msg);
      if (err?.status === 423 || /dikunci|terkunci/i.test(msg)) setMfaLocked(true);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  async function submitForgotEmail(e: React.FormEvent) {
    e.preventDefault();
    if (loading || !resetEmail.trim()) return;
    setLoading(true);
    setResetErr(null);
    try {
      const r = await api<{ message: string; otp_dev?: string }>("/auth/forgot-password", {
        method: "POST",
        body: { email: resetEmail.trim() },
      });
      setResetNotice(r.message);
      setResetDevOtp(r.otp_dev ?? null);
      setResetLocked(false);
      setStage("forgot_reset");
      toast.info(r.message);
    } catch (err: any) {
      const msg = err?.message || "Gagal memproses permintaan reset";
      setResetErr(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  async function submitResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (loading || resetLocked) return;
    if (resetNewPw.length < 15) {
      setResetErr("Kata sandi baru minimal 15 karakter.");
      return;
    }
    if (resetNewPw !== resetConfirmPw) {
      setResetErr("Konfirmasi kata sandi tidak cocok.");
      return;
    }
    setLoading(true);
    setResetErr(null);
    try {
      const r = await api<{ message: string }>("/auth/reset-password", {
        method: "POST",
        body: {
          email: resetEmail.trim(),
          code: resetOtp,
          newPassword: resetNewPw,
          confirmPassword: resetConfirmPw,
        },
      });
      toast.success(r.message);
      setEmail(resetEmail.trim());
      setPassword("");
      setResetOtp("");
      setResetNewPw("");
      setResetConfirmPw("");
      setResetDevOtp(null);
      setResetNotice(null);
      setStage("cred");
    } catch (err: any) {
      const msg = err?.message || "Reset kata sandi gagal";
      setResetErr(msg);
      if (err?.status === 423 || /dikunci|terkunci/i.test(msg)) setResetLocked(true);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  async function submitPhoneChange(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setPhoneErr(null);
    try {
      const r = await api<{ message: string }>("/auth/phone-change-request", {
        method: "POST",
        body: { identifier: phoneId.trim(), new_phone: phoneNew.trim(), reason: phoneReason.trim() },
      });
      setPhoneDoneMsg(r.message);
      setStage("phone_done");
      toast.success("Pengajuan ganti nomor HP tercatat.");
    } catch (err: any) {
      const msg = err?.message || "Pengajuan gagal dikirim";
      setPhoneErr(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  const pwStrength = resetNewPw.length >= 15 ? "Kuat" : resetNewPw.length >= 8 ? "Sedang" : "Lemah";
  const pwColor = resetNewPw.length >= 15 ? "aman" : resetNewPw.length >= 8 ? "waspada" : "bahaya";

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Panel kiri: info keamanan */}
      <div className="relative hidden flex-col justify-between bg-emerald p-10 text-white lg:flex">
        <Link to="/" className="flex items-center gap-2.5">
          <img src="/app-icon.png" alt="RONDA" className="h-9 w-9 rounded-xl" />
          <span className="font-bold">RONDA</span>
        </Link>
        <div>
          <h2 className="text-3xl font-bold leading-tight">Satu portal masuk yang aman untuk lingkungan RT</h2>
          <p className="mt-3 text-emerald-soft/90">Sistem mengenali akun secara otomatis dan menerapkan perlindungan sesuai peran Anda.</p>
          <ul className="mt-8 space-y-4">
            {[
              [<ShieldCheck key="1" />, "Enkripsi sesi aman", "Seluruh komunikasi terlindungi dengan autentikasi token & cookie HttpOnly."],
              [<Lock key="2" />, "Proteksi percobaan gagal", "Verifikasi berlapis dengan batas maksimal 5 kali percobaan salah."],
              [<KeyRound key="3" />, "Pemulihan terkontrol", "Reset sandi via OTP berbatas waktu & ganti nomor HP diverifikasi tatap muka RT."],
            ].map(([ic, t, d], i) => (
              <li key={i} className="flex items-start gap-3">
                <span className="mt-0.5 text-emerald-soft">{ic as any}</span>
                <div>
                  <div className="font-semibold">{t as string}</div>
                  <div className="text-sm text-emerald-soft/80">{d as string}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-emerald-soft/70">© 2026 RONDA · Manajemen RT</p>
      </div>

      {/* Panel kanan: form portal tunggal & jalur pemulihan */}
      <div className="flex items-center justify-center bg-cream p-6">
        <div className="w-full max-w-sm">
          <Link to="/" className="mb-6 inline-flex items-center gap-1.5 text-sm text-warmgray hover:text-emerald lg:hidden">
            <ArrowLeft size={16} /> Beranda
          </Link>

          {/* 1. FORM LOGIN TUNGGAL */}
          {stage === "cred" && (
            <form onSubmit={submitCred} className="fade-up">
              <h1 className="text-2xl font-bold text-charcoal">Masuk</h1>
              <p className="mt-1 text-sm text-warmgray">Masukkan email dan kata sandi akun Anda.</p>

              {loginErr && (
                <div role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-bahaya/30 bg-bahaya-soft p-3 text-xs font-medium text-[#9a3b2d]">
                  <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                  <span>{loginErr}</span>
                </div>
              )}

              <div className="mt-5 space-y-4">
                <Field label="Email">
                  <TextInput
                    type="email"
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); if (loginErr) setLoginErr(null); }}
                    placeholder="nama@email.com"
                    autoComplete="email"
                    required
                  />
                </Field>
                <Field label="Kata Sandi">
                  <PasswordInput
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); if (loginErr) setLoginErr(null); }}
                    autoComplete="current-password"
                    required
                  />
                </Field>
              </div>

              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    if (!resetEmail && email) setResetEmail(email);
                    setResetErr(null);
                    setStage("forgot_email");
                  }}
                  className="text-xs font-medium text-emerald hover:underline"
                >
                  Lupa kata sandi?
                </button>
              </div>

              <Button type="submit" className="mt-5 w-full" loading={loading} disabled={!email.trim() || !password}>
                Masuk
              </Button>

              <p className="mt-4 text-center text-sm text-warmgray">
                <Link to="/daftar" className="font-semibold text-emerald hover:underline">
                  Warga baru? Daftar pakai kode
                </Link>
              </p>

              <div className="mt-4 border-t border-hairline pt-4 text-center">
                <button
                  type="button"
                  onClick={() => {
                    if (!phoneId && email) setPhoneId(email);
                    setPhoneErr(null);
                    setStage("phone_form");
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-warmgray hover:text-emerald"
                >
                  <Smartphone size={14} /> Ganti nomor HP? (Verifikasi tatap muka RT)
                </button>
              </div>
            </form>
          )}

          {/* 2. VERIFIKASI FAKTOR KE-2 (KETUA RT: PIN + OTP 2FA) */}
          {stage === "mfa" && (
            <form onSubmit={submitMfa} className="fade-up space-y-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-soft text-emerald">
                <ShieldCheck />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-charcoal">Verifikasi Pengurus</h1>
                <p className="mt-1 text-sm text-warmgray">Masukkan PIN Otorisasi (6 digit) dan kode OTP 2FA (6 digit) untuk masuk.</p>
              </div>

              {mfaDevOtp && (
                <p className="rounded-xl border border-waspada/30 bg-waspada-soft px-3 py-2 text-xs text-[#8a560d]">
                  Mode development — Simulasi OTP 2FA: <b className="num">{mfaDevOtp}</b>
                </p>
              )}

              {mfaErr && (
                <div role="alert" className="flex items-start gap-2 rounded-xl border border-bahaya/30 bg-bahaya-soft p-3 text-xs font-medium text-[#9a3b2d]">
                  <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                  <span>{mfaErr}</span>
                </div>
              )}

              <Field label="PIN Otorisasi (6 digit)" required>
                <PasswordInput
                  inputMode="numeric"
                  maxLength={6}
                  disabled={mfaLocked}
                  value={mfaPin}
                  onChange={(e) => { setMfaPin(e.target.value.replace(/\D/g, "")); if (mfaErr) setMfaErr(null); }}
                  className="num tracking-[0.3em]"
                  autoFocus
                  required
                />
              </Field>

              <Field label="Kode OTP 2FA (6 digit)" required hint="Berlaku 5 menit · maks 5× salah">
                <TextInput
                  inputMode="numeric"
                  maxLength={6}
                  disabled={mfaLocked}
                  value={mfaOtp}
                  onChange={(e) => { setMfaOtp(e.target.value.replace(/\D/g, "")); if (mfaErr) setMfaErr(null); }}
                  className="num text-center text-lg tracking-[0.4em]"
                  required
                />
              </Field>

              <Button type="submit" className="w-full" loading={loading} disabled={mfaLocked || mfaPin.length !== 6 || mfaOtp.length !== 6}>
                Verifikasi & Masuk
              </Button>

              <button
                type="button"
                onClick={() => { setStage("cred"); setMfaErr(null); }}
                className="flex w-full items-center justify-center gap-1.5 py-2 text-sm text-warmgray hover:text-emerald"
              >
                <ArrowLeft size={15} /> Kembali
              </button>
            </form>
          )}

          {/* 3A. JALUR CADANGAN A — LUPA KATA SANDI (LANGKAH 1: EMAIL) */}
          {stage === "forgot_email" && (
            <form onSubmit={submitForgotEmail} className="fade-up space-y-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-soft text-emerald">
                <Mail />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-charcoal">Lupa kata sandi?</h1>
                <p className="mt-1 text-sm text-warmgray">Masukkan email akun Anda untuk menerima kode OTP reset kata sandi (berlaku 5 menit).</p>
              </div>

              {resetErr && (
                <div role="alert" className="flex items-start gap-2 rounded-xl border border-bahaya/30 bg-bahaya-soft p-3 text-xs font-medium text-[#9a3b2d]">
                  <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                  <span>{resetErr}</span>
                </div>
              )}

              <Field label="Email" required>
                <TextInput
                  type="email"
                  value={resetEmail}
                  onChange={(e) => { setResetEmail(e.target.value); if (resetErr) setResetErr(null); }}
                  placeholder="nama@email.com"
                  autoFocus
                  required
                />
              </Field>

              <Button type="submit" className="w-full" loading={loading} disabled={!resetEmail.trim()}>
                Kirim Kode OTP Reset
              </Button>

              <button
                type="button"
                onClick={() => { setStage("cred"); setResetErr(null); }}
                className="flex w-full items-center justify-center gap-1.5 py-2 text-sm text-warmgray hover:text-emerald"
              >
                <ArrowLeft size={15} /> Kembali
              </button>
            </form>
          )}

          {/* 3B. JALUR CADANGAN A — LUPA KATA SANDI (LANGKAH 2: OTP + SANDI BARU) */}
          {stage === "forgot_reset" && (
            <form onSubmit={submitResetPassword} className="fade-up space-y-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-soft text-emerald">
                <KeyRound />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-charcoal">Atur Kata Sandi Baru</h1>
                <p className="mt-1 text-sm text-warmgray">{resetNotice || "Jika email terdaftar, kode OTP reset telah dikirim."}</p>
              </div>

              {resetDevOtp && (
                <p className="rounded-xl border border-waspada/30 bg-waspada-soft px-3 py-2 text-xs text-[#8a560d]">
                  Mode development — Simulasi OTP Reset: <b className="num">{resetDevOtp}</b>
                </p>
              )}

              {resetErr && (
                <div role="alert" className="flex items-start gap-2 rounded-xl border border-bahaya/30 bg-bahaya-soft p-3 text-xs font-medium text-[#9a3b2d]">
                  <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                  <span>{resetErr}</span>
                </div>
              )}

              <Field label="Kode OTP (6 digit)" required hint="Berlaku 5 menit · maks 5× salah">
                <TextInput
                  inputMode="numeric"
                  maxLength={6}
                  disabled={resetLocked}
                  value={resetOtp}
                  onChange={(e) => { setResetOtp(e.target.value.replace(/\D/g, "")); if (resetErr) setResetErr(null); }}
                  className="num text-center text-lg tracking-[0.4em]"
                  autoFocus
                  required
                />
              </Field>

              <Field label="Kata Sandi Baru" required hint="Minimal 15 karakter">
                <PasswordInput
                  disabled={resetLocked}
                  value={resetNewPw}
                  onChange={(e) => { setResetNewPw(e.target.value); if (resetErr) setResetErr(null); }}
                  autoComplete="new-password"
                  required
                />
                {resetNewPw && (
                  <div className="mt-2 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-hairline">
                      <div
                        className={cn("h-full rounded-full transition-all", pwColor === "aman" ? "bg-aman" : pwColor === "waspada" ? "bg-waspada" : "bg-bahaya")}
                        style={{ width: `${Math.min(100, (resetNewPw.length / 15) * 100)}%` }}
                      />
                    </div>
                    <Badge tone={pwColor as any}>{pwStrength}</Badge>
                  </div>
                )}
              </Field>

              <Field
                label="Konfirmasi Kata Sandi Baru"
                required
                error={resetConfirmPw && resetConfirmPw !== resetNewPw ? "Konfirmasi kata sandi tidak cocok" : undefined}
              >
                <PasswordInput
                  disabled={resetLocked}
                  value={resetConfirmPw}
                  onChange={(e) => { setResetConfirmPw(e.target.value); if (resetErr) setResetErr(null); }}
                  autoComplete="new-password"
                  required
                />
              </Field>

              <Button
                type="submit"
                className="w-full"
                loading={loading}
                disabled={resetLocked || resetOtp.length !== 6 || resetNewPw.length < 15 || resetNewPw !== resetConfirmPw}
              >
                Simpan Kata Sandi Baru
              </Button>

              <button
                type="button"
                onClick={() => { setStage("forgot_email"); setResetErr(null); }}
                className="flex w-full items-center justify-center gap-1.5 py-2 text-sm text-warmgray hover:text-emerald"
              >
                <ArrowLeft size={15} /> Kembali
              </button>
            </form>
          )}

          {/* 4A. JALUR CADANGAN B — GANTI NOMOR HP (FORM PENGAJUAN TATAP MUKA) */}
          {stage === "phone_form" && (
            <form onSubmit={submitPhoneChange} className="fade-up space-y-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-soft text-emerald">
                <Smartphone />
              </div>
              <div>
                <h1 className="text-xl font-bold text-charcoal">Ganti Nomor HP (Verifikasi Tatap Muka RT)</h1>
                <p className="mt-1 text-xs text-warmgray">
                  Demi keamanan OTP, nomor HP tidak berubah otomatis. Ajukan permintaan di sini lalu temui Ketua RT secara tatap muka membawa identitas asli.
                </p>
              </div>

              {phoneErr && (
                <div role="alert" className="flex items-start gap-2 rounded-xl border border-bahaya/30 bg-bahaya-soft p-3 text-xs font-medium text-[#9a3b2d]">
                  <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                  <span>{phoneErr}</span>
                </div>
              )}

              <Field label="Email atau Nama Lengkap" required>
                <TextInput
                  value={phoneId}
                  onChange={(e) => { setPhoneId(e.target.value); if (phoneErr) setPhoneErr(null); }}
                  placeholder="cth: nama@email.com atau Andi Nugraha"
                  autoFocus
                  required
                />
              </Field>

              <Field label="Nomor HP Baru" required hint="Nomor aktif WhatsApp/SMS Anda">
                <TextInput
                  inputMode="tel"
                  value={phoneNew}
                  onChange={(e) => { setPhoneNew(e.target.value); if (phoneErr) setPhoneErr(null); }}
                  placeholder="cth: 081234567890"
                  className="num"
                  required
                />
              </Field>

              <Field label="Alasan Singkat" required>
                <TextArea
                  value={phoneReason}
                  onChange={(e) => { setPhoneReason(e.target.value); if (phoneErr) setPhoneErr(null); }}
                  placeholder="cth: Nomor lama hilang / hangus"
                  required
                />
              </Field>

              <Button type="submit" className="w-full" loading={loading} disabled={!phoneId.trim() || !phoneNew.trim() || phoneReason.trim().length < 3}>
                Kirim Pengajuan Ganti Nomor HP
              </Button>

              <button
                type="button"
                onClick={() => { setStage("cred"); setPhoneErr(null); }}
                className="flex w-full items-center justify-center gap-1.5 py-2 text-sm text-warmgray hover:text-emerald"
              >
                <ArrowLeft size={15} /> Kembali
              </button>
            </form>
          )}

          {/* 4B. JALUR CADANGAN B — PANDUAN TATAP MUKA */}
          {stage === "phone_done" && (
            <div className="fade-up space-y-4 rounded-2xl border border-hairline bg-white p-6 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-aman-soft text-aman">
                <CheckCircle2 size={28} />
              </div>
              <h1 className="text-xl font-bold text-charcoal">Pengajuan Tercatat</h1>
              <Badge tone="waspada">Menunggu Verifikasi Tatap Muka</Badge>
              <p className="text-sm text-warmgray">{phoneDoneMsg}</p>
              <div className="rounded-xl bg-emerald-soft p-3 text-left text-xs text-emerald">
                <b>Langkah selanjutnya:</b>
                <ul className="mt-1 list-disc space-y-1 pl-4">
                  <li>Temui Ketua RT secara tatap muka pada jam pelayanan atau sesuai janji.</li>
                  <li>Bawa <b>identitas asli (KTP/KK)</b> untuk verifikasi kepemilikan akun.</li>
                  <li>Nomor HP lama tetap digunakan sampai Ketua RT menyetujui perubahan.</li>
                </ul>
              </div>
              <Button
                className="w-full"
                onClick={() => {
                  setPhoneId("");
                  setPhoneNew("");
                  setPhoneReason("");
                  setStage("cred");
                }}
              >
                <ArrowLeft size={15} /> Kembali ke Halaman Masuk
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
