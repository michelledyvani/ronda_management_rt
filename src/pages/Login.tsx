import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Home, ShieldCheck, Lock, Fingerprint, KeyRound, ArrowLeft } from "lucide-react";
import { api, setAccess } from "../api/client";
import { useAuth } from "../store/auth";
import { Button, Field, TextInput, cn } from "../components/ui";
import { toast } from "../store/toast";

export default function Login() {
  const nav = useNavigate();
  const setUser = useAuth((s) => s.setUser);
  const [role, setRole] = useState<"warga" | "ketua">("warga");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [stage, setStage] = useState<"cred" | "otp" | "pin">("cred");
  const [challenge, setChallenge] = useState("");
  const [otp, setOtp] = useState("");
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [pinChallenge, setPinChallenge] = useState("");
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);

  async function submitCred(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const r = await api<{ challenge: string; otp_dev?: string }>("/auth/login", {
        method: "POST",
        body: { email, password, role },
      });
      setChallenge(r.challenge);
      setStage("otp");
      if (r.otp_dev) { setDevOtp(r.otp_dev); setOtp(r.otp_dev); }
      toast.info("Kode OTP dikirim ke email terdaftar.");
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  function land(r: { access: string; user: any }) {
    setAccess(r.access);
    setUser(r.user);
    toast.success(`Selamat datang, ${r.user.nickname ?? r.user.full_name}!`);
    if (r.user.role === "ketua") nav("/rt");
    else nav("/app");
  }

  async function submitOtp(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const r = await api<any>("/auth/verify-otp", { method: "POST", body: { challenge, code: otp } });
      if (r.pinRequired) {
        setPinChallenge(r.pinChallenge);
        setStage("pin");
        toast.info("Masukkan PIN Otorisasi pengurus.");
      } else {
        land(r);
      }
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function submitPin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const r = await api<any>("/auth/verify-login-pin", { method: "POST", body: { pinChallenge, pin } });
      land(r);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Panel kiri: info keamanan */}
      <div className="relative hidden flex-col justify-between bg-emerald p-10 text-white lg:flex">
        <Link to="/" className="flex items-center gap-2.5">
          <img src="/app-icon.png" alt="RONDA" className="h-9 w-9 rounded-xl" />
          <span className="font-bold">RONDA</span>
        </Link>
        <div>
          <h2 className="text-3xl font-bold leading-tight">Masuk dengan aman ke portal lingkungan Anda</h2>
          <p className="mt-3 text-emerald-soft/90">Sesi Anda dilindungi berlapis sesuai standar keamanan informasi.</p>
          <ul className="mt-8 space-y-4">
            {[
              [<ShieldCheck key="1" />, "Enkripsi sesi TLS 1.3", "Seluruh komunikasi terenkripsi end-to-end."],
              [<Lock key="2" />, "Proteksi brute-force", "Pembatasan 5 percobaan/menit + kunci otomatis 15 menit."],
              [<Fingerprint key="3" />, "Masking identitas UU PDP", "NIK & No. KK selalu tersamar secara baku."],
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

      {/* Panel kanan: form */}
      <div className="flex items-center justify-center bg-cream p-6">
        <div className="w-full max-w-sm">
          <Link to="/" className="mb-6 inline-flex items-center gap-1.5 text-sm text-warmgray hover:text-emerald lg:hidden">
            <ArrowLeft size={16} /> Beranda
          </Link>
          {stage === "cred" ? (
            <form onSubmit={submitCred} className="fade-up">
              <h1 className="text-2xl font-bold text-charcoal">Masuk</h1>
              <p className="mt-1 text-sm text-warmgray">Pilih peran dan masukkan kredensial Anda.</p>

              <div className="mt-6 flex gap-1 rounded-xl bg-white p-1">
                {(["warga", "ketua"] as const).map((r) => (
                  <button
                    type="button"
                    key={r}
                    onClick={() => setRole(r)}
                    className={cn("flex-1 rounded-lg py-2 text-sm font-semibold transition", role === r ? "bg-emerald text-white shadow-sm" : "text-warmgray")}
                  >
                    {r === "warga" ? "Warga" : "Ketua RT"}
                  </button>
                ))}
              </div>

              <div className="mt-5 space-y-4">
                <Field label="Email">
                  <TextInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@email.com" required />
                </Field>
                <Field label="Kata Sandi" hint="Minimal 15 karakter">
                  <TextInput type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••••••••••" required />
                </Field>
              </div>

              <Button type="submit" className="mt-6 w-full" loading={loading}>Lanjutkan</Button>

              <div className="mt-4 flex items-center justify-between text-xs text-warmgray">
                <button type="button" className="inline-flex items-center gap-1 hover:text-emerald"><Fingerprint size={14} /> Passkey</button>
                <button type="button" className="hover:text-emerald">Lupa Password?</button>
              </div>

              {role === "warga" && (
                <p className="mt-6 text-center text-sm text-warmgray">
                  Belum punya akun? <Link to="/daftar" className="font-semibold text-emerald">Daftar Sekarang</Link>
                </p>
              )}

              <div className="mt-6 rounded-xl border border-hairline bg-white p-3 text-xs text-warmgray">
                <div className="font-semibold text-charcoal">Akun demo:</div>
                Ketua: <span className="num">ketua@rt.local / KetuaRT#2026!Aman</span> (PIN 135790)<br />
                Warga aktif: <span className="num">warga@rt.local / WargaAktif#2026!</span><br />
                Warga pending (tur): <span className="num">pending@rt.local / WargaPending#2026!</span>
              </div>
            </form>
          ) : stage === "otp" ? (
            <form onSubmit={submitOtp} className="fade-up">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-soft text-emerald"><KeyRound /></div>
              <h1 className="text-2xl font-bold text-charcoal">Verifikasi OTP</h1>
              <p className="mt-1 text-sm text-warmgray">Masukkan kode 6 digit yang dikirim ke email Anda.</p>
              {devOtp && <p className="mt-2 rounded-lg bg-waspada-soft px-3 py-2 text-xs text-waspada">Mode demo — OTP: <b className="num">{devOtp}</b></p>}
              <Field label="Kode OTP">
                <TextInput inputMode="numeric" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} className="num text-center text-xl tracking-[0.5em]" placeholder="••••••" required />
              </Field>
              <Button type="submit" className="mt-6 w-full" loading={loading} disabled={otp.length !== 6}>Masuk</Button>
              <button type="button" onClick={() => setStage("cred")} className="mt-4 w-full text-center text-sm text-warmgray hover:text-emerald">Kembali</button>
            </form>
          ) : (
            <form onSubmit={submitPin} className="fade-up">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-soft text-emerald"><ShieldCheck /></div>
              <h1 className="text-2xl font-bold text-charcoal">PIN Otorisasi Pengurus</h1>
              <p className="mt-1 text-sm text-warmgray">Lapis keamanan ke-3 khusus Ketua RT. Masukkan PIN 6 digit.</p>
              <p className="mt-2 rounded-lg bg-waspada-soft px-3 py-2 text-xs text-waspada">Akun demo — PIN: <b className="num">135790</b></p>
              <Field label="PIN Otorisasi">
                <TextInput inputMode="numeric" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} className="num text-center text-xl tracking-[0.5em]" placeholder="••••••" required />
              </Field>
              <Button type="submit" className="mt-6 w-full" loading={loading} disabled={pin.length !== 6}>Masuk ke Dashboard</Button>
              <button type="button" onClick={() => setStage("cred")} className="mt-4 w-full text-center text-sm text-warmgray hover:text-emerald">Kembali</button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
