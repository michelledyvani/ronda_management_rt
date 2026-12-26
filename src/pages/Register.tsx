import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Home, ArrowLeft, ShieldCheck, CheckCircle2, Users } from "lucide-react";
import { api } from "../api/client";
import { Button, Field, TextInput, Stepper, cn, Badge } from "../components/ui";
import { toast } from "../store/toast";

export default function Register() {
  const nav = useNavigate();
  const [step, setStep] = useState(0); // 0 consent, 1 identitas, 2 KK, 3 selesai
  const [consent, setConsent] = useState(false);
  const [form, setForm] = useState({ full_name: "", nik: "", email: "", password: "", kk: "", token: "RT-DEMO2026" });
  const [kkPreview, setKkPreview] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const pwStrength = form.password.length >= 15 ? "Kuat" : form.password.length >= 8 ? "Sedang" : "Lemah";
  const pwColor = form.password.length >= 15 ? "aman" : form.password.length >= 8 ? "waspada" : "bahaya";

  async function checkKk() {
    if (!/^\d{16}$/.test(form.kk)) { toast.error("No. KK harus 16 digit"); return; }
    setLoading(true);
    try {
      const r = await api("/auth/kk-preview", { method: "POST", body: { nik: form.nik, kk: form.kk } });
      setKkPreview(r);
    } catch (e: any) { toast.error(e.message); } finally { setLoading(false); }
  }

  async function submit() {
    setLoading(true);
    try {
      await api("/auth/register", { method: "POST", body: { consent, ...form } });
      setStep(3);
    } catch (e: any) { toast.error(e.message); } finally { setLoading(false); }
  }

  const step1Valid = form.full_name.length >= 3 && /^\d{16}$/.test(form.nik) && /\S+@\S+\.\S+/.test(form.email) && form.password.length >= 15 && form.token;

  return (
    <div className="min-h-screen bg-cream">
      <header className="border-b border-hairline bg-white">
        <div className="mx-auto flex h-16 max-w-2xl items-center justify-between px-5">
          <Link to="/" className="flex items-center gap-2.5"><img src="/app-icon.png" alt="RONDA" className="h-9 w-9 rounded-xl" /><span className="font-bold text-charcoal">RONDA</span></Link>
          <Link to="/masuk" className="text-sm text-warmgray hover:text-emerald">Sudah punya akun?</Link>
        </div>
      </header>

      <div className="mx-auto max-w-2xl px-5 py-8">
        <Link to="/" className="mb-5 inline-flex items-center gap-1.5 text-sm text-warmgray hover:text-emerald"><ArrowLeft size={16} /> Beranda</Link>
        <div className="rounded-2xl border border-hairline bg-white p-6 sm:p-8">
          <Stepper step={step} labels={["Persetujuan", "Identitas", "Verifikasi KK", "Selesai"]} />

          {step === 0 && (
            <div className="fade-up">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-soft text-emerald"><ShieldCheck /></div>
              <h1 className="text-xl font-bold text-charcoal">Persetujuan Pemrosesan Data (UU PDP)</h1>
              <p className="mt-1 text-sm text-warmgray">Mohon baca dan setujui sebelum melanjutkan.</p>
              <ul className="mt-5 space-y-3 text-sm text-charcoal">
                {[
                  "NIK & No. KK diproses murni untuk verifikasi demografi internal RT.",
                  "Seluruh data pribadi disamarkan (masking) dan dilindungi enkripsi.",
                  "Komitmen penggunaan fasilitas digital secara bertanggung jawab.",
                ].map((t) => (
                  <li key={t} className="flex gap-2.5"><CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald" /> {t}</li>
                ))}
              </ul>
              <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-xl border border-hairline p-4">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-5 w-5 accent-emerald" />
                <span className="text-sm text-charcoal">Saya menyetujui pemrosesan data pribadi saya sesuai ketentuan di atas. Persetujuan ini tercatat dengan stempel waktu pada log audit.</span>
              </label>
              <Button className="mt-6 w-full" disabled={!consent} onClick={() => setStep(1)}>Lanjut ke Identitas</Button>
            </div>
          )}

          {step === 1 && (
            <div className="fade-up space-y-4">
              <h1 className="text-xl font-bold text-charcoal">Identitas Pribadi & Token RT</h1>
              <Field label="Nama Lengkap (sesuai KTP)" required><TextInput value={form.full_name} onChange={(e) => set("full_name", e.target.value)} placeholder="Nama lengkap" /></Field>
              <Field label="NIK" required hint="16 digit angka" error={form.nik && !/^\d{16}$/.test(form.nik) ? "NIK harus tepat 16 digit" : undefined}>
                <TextInput inputMode="numeric" maxLength={16} value={form.nik} onChange={(e) => set("nik", e.target.value.replace(/\D/g, ""))} className="num" placeholder="3374xxxxxxxxxxxx" />
              </Field>
              <Field label="Email Aktif" required><TextInput type="email" value={form.email} onChange={(e) => set("email", e.target.value)} placeholder="nama@email.com" /></Field>
              <Field label="Kata Sandi" required hint="Minimal 15 karakter">
                <TextInput type="password" value={form.password} onChange={(e) => set("password", e.target.value)} placeholder="••••••••••••••••" />
                {form.password && (
                  <div className="mt-2 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-hairline">
                      <div className={cn("h-full rounded-full transition-all", pwColor === "aman" ? "bg-aman" : pwColor === "waspada" ? "bg-waspada" : "bg-bahaya")} style={{ width: `${Math.min(100, (form.password.length / 15) * 100)}%` }} />
                    </div>
                    <Badge tone={pwColor as any}>{pwStrength}</Badge>
                  </div>
                )}
              </Field>
              <Field label="Token Pendaftaran RT" required hint="Dapatkan dari pengurus RT Anda"><TextInput value={form.token} onChange={(e) => set("token", e.target.value)} className="num" /></Field>
              <div className="flex gap-3 pt-2">
                <Button variant="outline" onClick={() => setStep(0)}>Kembali</Button>
                <Button className="flex-1" disabled={!step1Valid} onClick={() => setStep(2)}>Lanjut ke Verifikasi KK</Button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="fade-up space-y-4">
              <h1 className="text-xl font-bold text-charcoal">Pelacakan NIK → Kartu Keluarga</h1>
              <p className="text-sm text-warmgray">Masukkan No. KK; sistem mencocokkan via blind index dan menampilkan anggota keluarga tersamar.</p>
              <Field label="Nomor Kartu Keluarga" required hint="16 digit angka">
                <div className="flex gap-2">
                  <TextInput inputMode="numeric" maxLength={16} value={form.kk} onChange={(e) => { set("kk", e.target.value.replace(/\D/g, "")); setKkPreview(null); }} className="num" placeholder="3374xxxxxxxxxxxx" />
                  <Button variant="outline" onClick={checkKk} loading={loading}>Cek</Button>
                </div>
              </Field>

              {kkPreview && (
                <div className="scale-in rounded-xl border border-hairline bg-cream p-4">
                  {kkPreview.found ? (
                    <>
                      <div className="flex items-center gap-2 text-sm font-semibold text-emerald"><Users size={16} /> Data KK ditemukan · {kkPreview.gang}</div>
                      <p className="mt-1 text-xs text-warmgray">Kepala Keluarga: <span className="num">{kkPreview.head_name}</span></p>
                      <div className="mt-3 space-y-1.5">
                        {kkPreview.members.map((m: string, i: number) => (
                          <div key={i} className="num rounded-lg bg-white px-3 py-1.5 text-sm text-charcoal">{m}</div>
                        ))}
                      </div>
                      <p className="mt-3 text-sm font-medium text-charcoal">Apakah data Kartu Keluarga ini sesuai dengan Anda?</p>
                    </>
                  ) : (
                    <p className="text-sm text-waspada">{kkPreview.message}</p>
                  )}
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <Button variant="outline" onClick={() => setStep(2 - 1)}>Kembali</Button>
                <Button className="flex-1" disabled={!/^\d{16}$/.test(form.kk)} loading={loading} onClick={submit}>
                  {kkPreview?.found ? "Ya, Data KK Sesuai — Daftar" : "Daftar & Tunggu ACC"}
                </Button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="fade-up text-center">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-aman-soft text-aman"><CheckCircle2 size={32} /></div>
              <h1 className="text-xl font-bold text-charcoal">Pendaftaran Berhasil!</h1>
              <p className="mt-2 text-sm text-warmgray">Akun Anda berstatus <b>Menunggu Persetujuan (ACC)</b> Ketua RT. Silakan masuk untuk memantau status verifikasi.</p>
              <Button className="mt-6 w-full" onClick={() => nav("/masuk")}>Ke Halaman Masuk</Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
