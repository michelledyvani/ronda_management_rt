import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Wallet, MessageSquareWarning, QrCode, Mail, ShieldCheck, Clock,
  MapPin, ArrowRight, Users, FileCheck2, Eye, Lock, Sparkles, UserPlus, KeyRound,
} from "lucide-react";
import { Button, Badge, money } from "../components/ui";

const FEATURES = [
  { icon: <Users />, title: "Data Warga & KK Terverifikasi", desc: "Pendaftaran dengan kode undangan, pencocokan data keluarga aman, dan identitas terlindungi." },
  { icon: <Wallet />, title: "Iuran & Kas Transparan", desc: "Buku kas permanen yang tidak dapat diubah, rincian pos pengeluaran, dan kuitansi digital ber-QR." },
  { icon: <MessageSquareWarning />, title: "Aspirasi & Laporan Warga", desc: "Tiket aduan berkode unik, pelacakan batas waktu penyelesaian, dan papan aspirasi warga." },
  { icon: <QrCode />, title: "Presensi Kegiatan Ber-QR", desc: "QR dinamis anti titip presensi, konfirmasi kehadiran, dan rekap kehadiran secara langsung." },
  { icon: <Mail />, title: "Pengumuman & Surat Resmi", desc: "Surat bernomor otomatis dengan QR keabsahan, kalender, dan pengumuman terpadu." },
];

const BENEFITS = [
  { who: "Warga Lingkungan", color: "emerald" as const, items: ["Bayar iuran & lacak status tanpa antre", "Lapor masalah lingkungan dengan bukti foto", "Ajukan surat resmi dari rumah", "Pantau transparansi kas RT kapan saja"] },
  { who: "Pengurus / Ketua RT", color: "terracotta" as const, items: ["Dasbor kinerja RT & simulasi anggaran", "Verifikasi warga & bukti bayar terpusat", "Buku kas anti manipulasi dengan persetujuan ganda", "Riwayat aktivitas digital yang akuntabel"] },
];

const LAYANAN = ["Surat Pengantar KTP/KK", "Keterangan Domisili", "Keterangan Usaha (SKU)", "SKTM / Rekomendasi Sosial", "Izin Keramaian/Acara", "Pengantar Nikah/Pindah"];

const STEPS = [
  { icon: <UserPlus />, title: "Daftar pakai kode", desc: "Minta kode ke Ketua RT, lalu isi nama, tanggal lahir, dan anggota keluarga." },
  { icon: <ShieldCheck />, title: "Verifikasi", desc: "Masukkan OTP, lalu tunggu persetujuan Ketua RT." },
  { icon: <KeyRound />, title: "Mulai gunakan", desc: "Cek iuran, kirim aduan dan aspirasi, ajukan surat, dan presensi kegiatan." },
];

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-emerald">
      <span className="h-px w-6 bg-emerald/40" /> {children} <span className="h-px w-6 bg-emerald/40" />
    </div>
  );
}

const DOT_GRID = "radial-gradient(circle, rgba(23,91,73,0.10) 1px, transparent 1px)";

export default function Landing() {
  const [gallery, setGallery] = useState<any[]>([]);
  const [stats, setStats] = useState<any>({ kk: 0, events: 0, letters: 0, cashTotal: null, activePockets: [] });
  useEffect(() => {
    fetch("/api/public/gallery").then((r) => r.json()).then((d) => setGallery(d.gallery ?? [])).catch(() => {});
    fetch("/api/public/stats").then((r) => r.json()).then(setStats).catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-cream">
      {/* Nav */}
      <header className="sticky top-0 z-30 border-b border-hairline bg-cream/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <div className="flex items-center gap-2.5">
            <img src="/app-icon.png" alt="RONDA" className="h-9 w-9 rounded-xl" />
            <span className="font-bold text-charcoal">RONDA</span>
          </div>
          <nav className="hidden items-center gap-6 text-sm font-medium text-warmgray md:flex">
            <a href="#fitur" className="hover:text-emerald">Fitur</a>
            <a href="#cara" className="hover:text-emerald">Cara Kerja</a>
            <a href="#tentang" className="hover:text-emerald">Profil Lingkungan</a>
            <a href="#layanan" className="hover:text-emerald">Layanan Warga</a>
            <a href="#galeri" className="hover:text-emerald">Dokumentasi</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link to="/masuk"><Button variant="outline">Masuk</Button></Link>
            <Link to="/daftar" className="hidden sm:block"><Button>Daftar Sekarang</Button></Link>
          </div>
        </div>
      </header>

      <main>

      {/* Hero — berlatar dekoratif */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0" style={{ backgroundImage: DOT_GRID, backgroundSize: "22px 22px" }} />
        <div className="pointer-events-none absolute -left-24 -top-16 h-80 w-80 rounded-full bg-emerald/10 blur-3xl" />
        <div className="pointer-events-none absolute -right-20 top-24 h-72 w-72 rounded-full bg-terracotta/10 blur-3xl" />
        <div className="relative mx-auto max-w-6xl px-5 py-16 sm:py-24">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <div className="fade-up">
              <img src="/logo-ronda.png" alt="RONDA — Manajemen RT" className="mb-4 h-24 w-auto" />
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-soft px-3 py-1 text-xs font-semibold text-emerald"><Sparkles size={13} /> Transparansi · Akuntabel · Ramah Lansia</span>
              <h1 className="mt-4 text-4xl font-bold leading-tight text-charcoal sm:text-5xl">
                Tata kelola lingkungan <span className="relative text-emerald">RT<span className="absolute -bottom-1 left-0 h-1 w-full rounded-full bg-emerald/25" /></span> yang terbuka & terpercaya
              </h1>
              <p className="mt-4 text-lg text-warmgray">
                Satu portal untuk kas & iuran transparan, layanan surat resmi, aspirasi warga, dan presensi kegiatan ber-QR — aman sesuai UU PDP.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link to="/daftar"><Button className="px-6 py-3">Daftar sebagai Warga <ArrowRight size={16} /></Button></Link>
                <Link to="/masuk"><Button variant="outline" className="px-6 py-3">Masuk</Button></Link>
              </div>
              <div className="mt-8 flex flex-wrap gap-8">
                {[["KK Terdaftar", stats.kk], ["Kegiatan", stats.events], ["Surat Terbit", stats.letters]].map(([l, v]) => (
                  <div key={l as string}>
                    <div className="num text-2xl font-bold text-emerald">{v as number}</div>
                    <div className="text-xs text-warmgray">{l as string}</div>
                  </div>
                ))}
              </div>
            </div>
            <div className="fade-up relative">
              <div className="pointer-events-none absolute -right-3 -top-3 h-24 w-24 rounded-2xl border-2 border-emerald/20" />
              <div className="relative rounded-3xl border border-hairline bg-white p-6 shadow-xl">
                <div className="mb-4 flex items-center justify-between">
                  <span className="text-sm font-semibold text-charcoal">Ringkasan Kas RT</span>
                  <Badge tone="aman">Transparan</Badge>
                </div>
                <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald to-emerald-hover p-5 text-white">
                  <div className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/10" />
                  <div className="text-xs opacity-80">Saldo Kas Lingkungan</div>
                  <div className="num mt-1 text-2xl font-bold sm:text-3xl">
                    {typeof stats.cashTotal === "number" ? money(stats.cashTotal) : "Memuat..."}
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  {(stats.activePockets?.length
                    ? stats.activePockets.map((p: any) => [
                        p.name,
                        p.kind === "DARURAT" ? "bahaya" : p.kind === "KHUSUS" ? "waspada" : "aman",
                      ])
                    : [["Kas Operasional", "aman"], ["Dana Darurat", "bahaya"], ["Program Khusus", "waspada"], ["Sosial Warga", "aman"]]
                  ).map(([p, t]: any) => (
                    <div key={p} className="rounded-xl border border-hairline p-3 transition hover:border-emerald/40 hover:shadow-sm">
                      <div className="truncate text-xs text-warmgray">{p}</div>
                      <Badge tone={t as any}>kantong aktif</Badge>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Fitur */}
      <section id="fitur" className="mx-auto max-w-6xl px-5 py-14">
        <Eyebrow>Fitur Utama</Eyebrow>
        <h2 className="mt-3 text-center text-2xl font-bold text-charcoal sm:text-3xl">Satu portal, semua kebutuhan RT</h2>
        <p className="mt-2 text-center text-warmgray">Dirancang untuk kemudahan warga dan ketertiban pengurus.</p>
        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <div key={f.title} className="group rounded-2xl border border-hairline bg-white p-6 transition duration-200 hover:-translate-y-1 hover:border-emerald/30 hover:shadow-lg">
              <div className={`flex h-12 w-12 items-center justify-center rounded-xl transition group-hover:scale-110 ${i % 2 === 0 ? "bg-emerald-soft text-emerald" : "bg-terracotta-soft text-terracotta"}`}>{f.icon}</div>
              <h3 className="mt-4 font-semibold text-charcoal">{f.title}</h3>
              <p className="mt-1.5 text-sm text-warmgray">{f.desc}</p>
            </div>
          ))}
          <div className="relative flex flex-col justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-emerald to-emerald-hover p-6 text-white">
            <div className="pointer-events-none absolute -right-8 -bottom-8 h-28 w-28 rounded-full bg-white/10" />
            <ShieldCheck className="mb-3" />
            <h3 className="font-semibold">Data Warga Terlindungi</h3>
            <p className="mt-1.5 text-sm opacity-90">Data penting dienkripsi, akses dibatasi sesuai peran, dan aktivitas penting tercatat. Dirancang mengacu pada UU PDP.</p>
          </div>
        </div>
      </section>

      {/* Cara Kerja */}
      <section id="cara" className="relative overflow-hidden bg-charcoal py-16 text-white">
        <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{ backgroundImage: DOT_GRID, backgroundSize: "24px 24px" }} />
        <div className="relative mx-auto max-w-6xl px-5">
          <div className="flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-emerald-soft"><span className="h-px w-6 bg-white/25" /> Cara Kerja <span className="h-px w-6 bg-white/25" /></div>
          <h2 className="mt-3 text-center text-2xl font-bold sm:text-3xl">Tiga langkah menuju akses penuh</h2>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <div key={s.title} className="relative rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur">
                <div className="num absolute right-5 top-4 text-4xl font-bold text-white/10">{i + 1}</div>
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald text-white">{s.icon}</div>
                <h3 className="mt-4 font-semibold">{s.title}</h3>
                <p className="mt-1.5 text-sm text-white/70">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Tentang */}
      <section id="tentang" className="bg-emerald-soft/40 py-14">
        <div className="mx-auto max-w-6xl px-5 text-center">
          <Eyebrow>Profil Lingkungan</Eyebrow>
          <h2 className="mt-3 text-2xl font-bold text-charcoal sm:text-3xl">Tentang Lingkungan RT 14 / RW 13</h2>
          <p className="mt-1 text-sm font-medium text-emerald">Kel. Sidotopo Wetan · Kec. Kenjeran · Kota Surabaya</p>
          <p className="mx-auto mt-3 max-w-2xl text-warmgray">
            Komunitas warga RT 14 RW 13 Sidotopo Wetan yang menjunjung kerukunan bertetangga, gotong royong, dan keterbukaan tata kelola dana bersama demi lingkungan yang nyaman dan akuntabel.
          </p>
        </div>
      </section>

      {/* Benefit */}
      <section className="mx-auto max-w-6xl px-5 py-14">
        <Eyebrow>Manfaat</Eyebrow>
        <h2 className="mt-3 text-center text-2xl font-bold text-charcoal sm:text-3xl">Manfaat untuk Semua Pihak</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {BENEFITS.map((b) => (
            <div key={b.who} className="rounded-2xl border border-hairline bg-white p-6 transition hover:shadow-md">
              <Badge tone={b.color === "emerald" ? "emerald" : "bahaya"}>{b.who}</Badge>
              <ul className="mt-4 space-y-3">
                {b.items.map((it) => (
                  <li key={it} className="flex items-start gap-2.5 text-sm text-charcoal">
                    <FileCheck2 size={18} className="mt-0.5 shrink-0 text-emerald" /> {it}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* Layanan */}
      <section id="layanan" className="mx-auto max-w-6xl px-5 py-14">
        <Eyebrow>Layanan Warga</Eyebrow>
        <h2 className="mt-3 text-center text-2xl font-bold text-charcoal sm:text-3xl">Katalog Layanan Administrasi</h2>
        <p className="mt-2 text-center text-warmgray">Surat kependudukan yang dapat diproses daring setelah identitas KK tervalidasi.</p>
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {LAYANAN.map((l) => (
            <div key={l} className="group flex items-center gap-3 rounded-xl border border-hairline bg-white px-4 py-3.5 transition hover:-translate-y-0.5 hover:border-emerald/30 hover:shadow-sm">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-soft text-emerald transition group-hover:scale-110"><Mail size={18} /></span>
              <span className="text-sm font-medium text-charcoal">{l}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Galeri */}
      <section id="galeri" className="mx-auto max-w-6xl px-5 py-14">
        <Eyebrow>Dokumentasi</Eyebrow>
        <h2 className="mt-3 text-center text-2xl font-bold text-charcoal sm:text-3xl">Dokumentasi Kegiatan Terlaksana</h2>
        <p className="mt-2 text-center text-warmgray">Album kegiatan warga lengkap dengan penanda waktu pelaksanaan.</p>
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3">
          {gallery.map((g, i) => (
            <div key={i} className="group relative overflow-hidden rounded-2xl border border-hairline bg-white shadow-sm transition hover:shadow-lg">
              <div className="h-40 overflow-hidden bg-gradient-to-br from-emerald-soft to-cream">
                {g.photo ? <img src={g.photo} alt={g.title} className="h-full w-full object-cover transition duration-300 group-hover:scale-105" /> : <div className="flex h-full items-center justify-center text-5xl">{g.emoji}</div>}
              </div>
              <div className="p-3">
                <div className="text-sm font-semibold text-charcoal">{g.title}</div>
                <div className="mt-0.5 flex items-center gap-1 text-[11px] text-warmgray"><Clock size={11} /> {g.taken_at}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Stop gate note + CTA */}
      <section className="mx-auto max-w-6xl px-5 pb-16">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald to-emerald-hover p-8 text-center text-white sm:p-12">
          <div className="pointer-events-none absolute -left-10 -top-10 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
          <div className="pointer-events-none absolute -right-10 -bottom-10 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
          <div className="relative">
            <Lock className="mx-auto mb-3" />
            <h2 className="text-2xl font-bold sm:text-3xl">Akses layanan penuh butuh akun terverifikasi</h2>
            <p className="mx-auto mt-2 max-w-lg text-sm opacity-90">
              Pelaporan, pelacakan tiket, aspirasi, rincian kas, presensi, dan surat terkunci hingga Anda masuk & disetujui Ketua RT.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link to="/daftar"><Button variant="secondary" className="px-6 py-3">Daftar Sekarang</Button></Link>
              <Link to="/masuk"><Button variant="outline" className="border-white/30 bg-white/10 px-6 py-3 text-white hover:bg-white/20">Masuk</Button></Link>
            </div>
          </div>
        </div>
      </section>

      </main>

      {/* Footer */}
      <footer className="border-t border-hairline bg-white">
        <div className="mx-auto grid max-w-6xl gap-6 px-5 py-10 sm:grid-cols-3">
          <div>
            <div className="flex items-center gap-2 font-bold text-charcoal"><img src="/app-icon.png" alt="RONDA" className="h-6 w-6 rounded-md" /> RONDA</div>
            <p className="mt-2 text-sm text-warmgray">Portal administrasi lingkungan RT terpadu & akuntabel.</p>
          </div>
          <div className="text-sm text-warmgray">
            <div className="font-semibold text-charcoal">Jam Pelayanan Pengurus</div>
            <p className="mt-1 flex items-center gap-1.5"><Clock size={14} /> Senin–Jumat, 19.00–21.00 WIB</p>
            <p className="mt-1 flex items-center gap-1.5"><MapPin size={14} /> Balai Warga RT 14 / RW 13, Sidotopo Wetan, Kenjeran, Surabaya</p>
          </div>
          <div className="text-sm text-warmgray">
            <div className="font-semibold text-charcoal">Kepatuhan Data</div>
            <p className="mt-1 flex items-center gap-1.5"><ShieldCheck size={14} /> Sesuai UU PDP · Data terenkripsi</p>
            <p className="mt-1 flex items-center gap-1.5"><Eye size={14} /> Identitas warga tersamar</p>
          </div>
        </div>
        <div className="border-t border-hairline py-4 text-center text-xs text-warmgray">© 2026 RONDA · Manajemen RT 14 RW 13 Sidotopo Wetan, Surabaya.</div>
      </footer>
    </div>
  );
}
