import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, CheckCircle2, FlaskConical, ShieldAlert, ShieldCheck } from "lucide-react";
import { api } from "../api/client";
import { Badge, Button, Card, Field, SectionTitle, TextInput } from "../components/ui";
import { toast } from "../store/toast";

/**
 * Halaman sandbox edukasi & pembuktian kriptografi terpisah (/demo-kriptografi).
 * Dipisahkan dari menu operasional Ketua RT agar alur kerja pengurus tetap ringkas,
 * sekaligus memudahkan demonstrasi perbandingan cipher klasik vs AES-256-GCM vs kombinasi.
 */
export default function DemoKriptografi() {
  const [sampleText, setSampleText] = useState("Rapat RT 14 hari Minggu jam 19.30 di Balai Warga");
  const [key, setKey] = useState("RONDA");
  const [shift, setShift] = useState(5);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<any>(null);

  async function runDemo() {
    setBusy(true);
    try {
      const data = await api<any>("/admin/crypto-lab", {
        method: "POST",
        body: { sample_text: sampleText, key, shift: Number(shift) },
      });
      setRes(data);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-cream">
      <header className="sticky top-0 z-20 border-b border-hairline bg-cream/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link
            to="/rt/profil"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-2.5 text-sm font-medium text-warmgray transition hover:bg-white hover:text-charcoal"
          >
            <ArrowLeft size={16} />
            <span>Kembali ke Pengaturan</span>
          </Link>
          <div className="flex items-center gap-2">
            <ShieldCheck size={16} className="text-emerald" />
            <Badge tone="emerald">Sandbox Edukasi Keamanan</Badge>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-5 px-4 py-6 sm:px-6">
        <div>
          <h1 className="text-2xl font-bold text-charcoal">Lab Kriptografi: Klasik vs Modern vs Kombinasi</h1>
          <p className="mt-1 text-sm text-warmgray">
            Halaman simulasi terpisah untuk demonstrasi & audit perbandingan cipher klasik, AES-256-GCM modern, dan kombinasi super-encryption.
          </p>
        </div>

        <Card>
          <SectionTitle
            title="Simulasi Perbandingan Enkripsi"
            sub="Bukan bagian dari operasional harian RT — khusus pembuktian keamanan data"
          />
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-waspada/35 bg-waspada-soft p-3 text-xs text-[#7c4d0b]">
            <ShieldAlert size={16} className="mt-0.5 shrink-0" />
            <span>
              <b>Khusus teks simulasi/edukasi.</b> Jangan masukkan NIK atau No. KK asli (16 digit otomatis ditolak). Data asli warga di sistem ini hanya dilindungi <b>AES-256-GCM + HMAC-SHA256</b>.
            </span>
          </div>

          <div className="space-y-3">
            <Field label="Teks Simulasi" required>
              <TextInput
                value={sampleText}
                onChange={(e) => setSampleText(e.target.value)}
                placeholder="Contoh: Jadwal ronda malam Gang A pukul 22.00"
              />
            </Field>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Kata Kunci Vigenère (huruf A–Z)">
                <TextInput value={key} onChange={(e) => setKey(e.target.value.replace(/[^a-zA-Z]/g, "").toUpperCase())} />
              </Field>
              <Field label="Pergeseran Caesar (1–25)">
                <TextInput type="number" min={1} max={25} value={shift} onChange={(e) => setShift(Number(e.target.value))} className="num" />
              </Field>
            </div>
            <Button loading={busy} disabled={sampleText.trim().length < 3} onClick={runDemo}>
              <FlaskConical size={15} /> Jalankan Perbandingan Kriptografi
            </Button>
          </div>

          {res && (
            <div className="mt-5 space-y-4">
              <div className="grid gap-3 md:grid-cols-3">
                {/* 1. Klasik */}
                <div className="space-y-2 rounded-xl border border-terracotta/30 bg-bahaya-soft/25 p-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-charcoal">1. Kriptografi Klasik</span>
                    <Badge tone="bahaya">Rentan</Badge>
                  </div>
                  <div>
                    <div className="text-[11px] text-warmgray">{res.classic.caesar.name}</div>
                    <div className="mt-0.5 break-all rounded-lg bg-white p-2 font-mono text-[11px] text-charcoal">{res.classic.caesar.ciphertext}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-warmgray">{res.classic.vigenere.name}</div>
                    <div className="mt-0.5 break-all rounded-lg bg-white p-2 font-mono text-[11px] text-charcoal">{res.classic.vigenere.ciphertext}</div>
                  </div>
                  <p className="text-[11px] text-bahaya">{res.classic.caesar.vulnerability}</p>
                </div>

                {/* 2. Modern AES-256-GCM */}
                <div className="space-y-2 rounded-xl border border-aman/35 bg-aman-soft/30 p-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-charcoal">2. Modern (AES-256-GCM)</span>
                    <Badge tone="aman">Standar Data Asli</Badge>
                  </div>
                  <div>
                    <div className="text-[11px] text-warmgray">Hasil Enkripsi #1 (iv:tag:ct)</div>
                    <div className="mt-0.5 break-all rounded-lg bg-white p-2 font-mono text-[11px] text-charcoal">{res.modern.ciphertext}</div>
                  </div>
                  <div className="space-y-1 text-[11px] text-aman">
                    <div className="flex items-center gap-1"><CheckCircle2 size={12} /> IV acak (hasil #2 berbeda): {res.modern.nonDeterministicIv ? "Ya" : "Tidak"}</div>
                    <div className="flex items-center gap-1"><CheckCircle2 size={12} /> Ubah 1 karakter terdeteksi (AuthTag): {res.modern.tamperDetected ? "Ya" : "Tidak"}</div>
                    <div className="flex items-center gap-1"><CheckCircle2 size={12} /> Dekripsi cocok 100% ({res.modern.durationMs} ms)</div>
                  </div>
                </div>

                {/* 3. Kombinasi */}
                <div className="space-y-2 rounded-xl border border-emerald/35 bg-emerald-soft/35 p-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-charcoal">3. Kombinasi (Super-Encryption)</span>
                    <Badge tone="emerald">2 Lapis</Badge>
                  </div>
                  <div>
                    <div className="text-[11px] text-warmgray">Tahap 1 (Vigenère Klasik)</div>
                    <div className="mt-0.5 break-all rounded-lg bg-white p-2 font-mono text-[11px] text-charcoal">{res.hybrid.stage1ClassicCipher}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-warmgray">Tahap 2 (Bungkus AES-256-GCM)</div>
                    <div className="mt-0.5 break-all rounded-lg bg-white p-2 font-mono text-[11px] text-charcoal">{res.hybrid.stage2FinalCipher}</div>
                  </div>
                  <div className="text-[11px] text-emerald">
                    Dekripsi 2 lapis kembali utuh: <b>{res.hybrid.roundtripOk ? "Cocok 100%" : "Gagal"}</b> ({res.hybrid.durationMs} ms)
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-hairline">
                <table className="w-full text-left text-xs">
                  <thead className="bg-cream text-warmgray">
                    <tr>
                      <th className="p-2.5">Metode</th>
                      <th className="p-2.5">Kerahasiaan</th>
                      <th className="p-2.5">Anti-Tamper</th>
                      <th className="p-2.5">Cocok untuk NIK/KK?</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline bg-white">
                    {res.comparison.map((row: any) => (
                      <tr key={row.method}>
                        <td className="p-2.5 font-semibold text-charcoal">{row.method}</td>
                        <td className="p-2.5 text-warmgray">{row.confidentiality}</td>
                        <td className="p-2.5 text-warmgray">{row.integrity}</td>
                        <td className="p-2.5 font-medium text-charcoal">{row.suitableForPii}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </Card>
      </main>
    </div>
  );
}
