import { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Home, Wallet, FileText, CalendarDays, Bell, Settings, LogOut, Users, Ticket,
  Search, LayoutDashboard, ClipboardList, ShieldCheck, Megaphone, Receipt, Type, Menu, X,
} from "lucide-react";
import { Sparkles, Info } from "lucide-react";
import { useAuth } from "../store/auth";
import { useTour } from "../store/tour";
import { Tour } from "./Tour";
import { api } from "../api/client";
import { cn, Badge, Button } from "./ui";
import { toast } from "../store/toast";
import { useIdleLogout } from "../lib/useIdleLogout";

interface NavItem { to: string; label: string; icon: React.ReactNode; }

const WARGA_NAV: NavItem[] = [
  { to: "/app", label: "Beranda", icon: <Home size={20} /> },
  { to: "/app/kas", label: "Kas & Iuran", icon: <Wallet size={20} /> },
  { to: "/app/layanan", label: "Layanan", icon: <FileText size={20} /> },
  { to: "/app/kegiatan", label: "Kegiatan", icon: <CalendarDays size={20} /> },
  { to: "/app/profil", label: "Profil", icon: <Settings size={20} /> },
];
const WARGA_EXTRA: NavItem[] = [
  { to: "/app/kalender", label: "Kalender Terpadu", icon: <CalendarDays size={20} /> },
  { to: "/app/profil", label: "Data Keluarga (KK)", icon: <Users size={20} /> },
];

const KETUA_NAV: NavItem[] = [
  { to: "/rt", label: "Dashboard", icon: <LayoutDashboard size={20} /> },
  { to: "/rt/warga", label: "Verifikasi Warga", icon: <Users size={20} /> },
  { to: "/rt/iuran", label: "Kas & Iuran", icon: <Wallet size={20} /> },
  { to: "/rt/layanan", label: "Tindak Lanjut", icon: <ClipboardList size={20} /> },
  { to: "/rt/kegiatan", label: "Kegiatan", icon: <CalendarDays size={20} /> },
];
const KETUA_EXTRA: NavItem[] = [
  { to: "/rt/kalender", label: "Kalender", icon: <CalendarDays size={20} /> },
  { to: "/rt/token", label: "Token Pendaftaran", icon: <Ticket size={20} /> },
  { to: "/rt/kas", label: "Buku Kas & Audit", icon: <Receipt size={20} /> },
  { to: "/rt/audit", label: "Log Audit & Keamanan", icon: <ShieldCheck size={20} /> },
  { to: "/rt/profil", label: "Pengaturan", icon: <Settings size={20} /> },
];

export function Layout() {
  const { user, logout, textSize, setTextSize } = useAuth();
  const navigate = useNavigate();
  const [mobileMenu, setMobileMenu] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const isKetua = user?.role === "ketua";

  // Auto-logout 15 menit idle (berlaku untuk warga & ketua).
  useIdleLogout(15, async () => {
    await logout();
    toast.error("Sesi berakhir otomatis setelah 15 menit tidak aktif, demi keamanan akun Anda.");
    navigate("/masuk");
  });
  const primary = isKetua ? KETUA_NAV : WARGA_NAV;
  const extra = isKetua ? KETUA_EXTRA : WARGA_EXTRA;
  const home = isKetua ? "/rt" : "/app";

  useEffect(() => {
    if (!isKetua) return;
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [isKetua]);

  const SideLink = ({ item }: { item: NavItem }) => (
    <NavLink
      to={item.to}
      end={item.to === home}
      onClick={() => setMobileMenu(false)}
      className={({ isActive }) =>
        cn(
          "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition press",
          isActive ? "bg-emerald text-white shadow-sm" : "text-warmgray hover:bg-emerald-soft hover:text-emerald",
        )
      }
    >
      {item.icon}
      {item.label}
    </NavLink>
  );

  return (
    <div className="min-h-screen bg-cream">
      {/* Sidebar desktop */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-hairline bg-white px-4 py-5 lg:flex">
        <Brand />
        <nav className="mt-6 flex flex-1 flex-col gap-1 overflow-y-auto">
          {primary.map((i) => <SideLink key={i.to} item={i} />)}
          <div className="my-3 h-px bg-hairline" />
          {extra.map((i) => <SideLink key={i.to} item={i} />)}
        </nav>
        <UserChip onLogout={() => { logout(); navigate("/"); }} />
      </aside>

      {/* Mobile drawer */}
      {mobileMenu && (
        <div className="fixed inset-0 z-40 bg-charcoal/40 lg:hidden" onClick={() => setMobileMenu(false)}>
          <div className="h-full w-72 bg-white p-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <Brand />
              <button onClick={() => setMobileMenu(false)} aria-label="Tutup menu" className="p-1 text-warmgray"><X size={20} /></button>
            </div>
            <nav className="mt-6 flex flex-col gap-1">
              {[...primary, ...extra].map((i) => <SideLink key={i.to} item={i} />)}
            </nav>
            <div className="mt-4"><UserChip onLogout={() => { logout(); navigate("/"); }} /></div>
          </div>
        </div>
      )}

      {/* Main */}
      <div className="lg:pl-64">
        {/* Header */}
        <header className="sticky top-0 z-20 border-b border-hairline bg-cream/80 backdrop-blur-md">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
            <button aria-label="Buka menu" className="rounded-lg p-2 text-warmgray hover:bg-white lg:hidden" onClick={() => setMobileMenu(true)}>
              <Menu size={20} />
            </button>
            {isKetua ? (
              <button
                onClick={() => setSearchOpen(true)}
                className="hidden flex-1 items-center gap-2 rounded-xl border border-hairline bg-white px-3.5 py-2 text-sm text-warmgray hover:border-emerald/40 sm:flex"
              >
                <Search size={16} /> Cari warga, tiket, surat, agenda...
                <kbd className="ml-auto rounded bg-cream px-1.5 py-0.5 text-[10px] num">Ctrl K</kbd>
              </button>
            ) : (
              <div className="flex-1 font-semibold text-charcoal sm:text-lg">Portal Warga RT</div>
            )}
            <button
              onClick={() => setTextSize(textSize === "normal" ? "besar" : "normal")}
              title="Ukuran teks"
              aria-label={textSize === "besar" ? "Ubah ke ukuran teks normal" : "Perbesar ukuran teks"}
              className={cn("rounded-lg border border-hairline p-2 hover:bg-white", textSize === "besar" && "bg-emerald-soft text-emerald")}
            >
              <Type size={18} />
            </button>
            <NotifBell open={notifOpen} setOpen={setNotifOpen} />
          </div>
        </header>

        {!isKetua && user?.status !== "ACTIVE" && <PreviewBanner />}
        <main className="mx-auto max-w-6xl px-4 pb-24 pt-5 sm:px-6 lg:pb-10">
          <Outlet />
        </main>
      </div>

      {/* Bottom nav mobile */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-hairline bg-white lg:hidden">
        {primary.map((i) => (
          <NavLink
            key={i.to}
            to={i.to}
            end={i.to === home}
            className={({ isActive }) =>
              cn("flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[10px] font-medium", isActive ? "text-emerald" : "text-warmgray")
            }
            style={{ minHeight: 48 }}
          >
            {i.icon}
            {i.label}
          </NavLink>
        ))}
      </nav>

      {isKetua && <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />}
      {!isKetua && <Tour />}
    </div>
  );
}

function PreviewBanner() {
  const nav = useNavigate();
  const start = useTour((s) => s.start);
  return (
    <div className="mx-auto mt-4 max-w-6xl px-4 sm:px-6">
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-waspada/30 bg-waspada-soft px-4 py-3">
        <Info size={18} className="shrink-0 text-waspada" />
        <span className="flex-1 text-sm text-waspada">Mode pratinjau — akun Anda menunggu persetujuan Ketua RT. Jelajahi semua fitur; progres & data masih kosong hingga disetujui.</span>
        <Button variant="outline" onClick={() => nav("/pending")}>Cek Status</Button>
        <Button onClick={start}><Sparkles size={14} /> Mulai Tur</Button>
      </div>
    </div>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <img src="/app-icon.png" alt="RONDA" className="h-9 w-9 rounded-xl" />
      <div className="leading-tight">
        <div className="text-sm font-bold text-charcoal">RONDA</div>
        <div className="text-[11px] text-warmgray">Manajemen RT</div>
      </div>
    </div>
  );
}

function UserChip({ onLogout }: { onLogout: () => void }) {
  const { user } = useAuth();
  const initials = (user?.nickname ?? user?.full_name ?? "?").slice(0, 2).toUpperCase();
  return (
    <div className="mt-2 flex items-center gap-3 rounded-xl border border-hairline p-2.5">
      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-terracotta text-sm font-bold text-white">{initials}</div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold text-charcoal">{user?.nickname ?? user?.full_name}</div>
        <div className="truncate text-[11px] capitalize text-warmgray">{user?.role === "ketua" ? "Ketua RT" : "Warga"}</div>
      </div>
      <button onClick={onLogout} title="Keluar" aria-label="Keluar / logout" className="rounded-lg p-1.5 text-warmgray hover:bg-cream hover:text-terracotta">
        <LogOut size={18} />
      </button>
    </div>
  );
}

function NotifBell({ open, setOpen }: { open: boolean; setOpen: (b: boolean) => void }) {
  const [items, setItems] = useState<any[]>([]);
  const [tab, setTab] = useState<"ACTION" | "INFO">("ACTION");
  useEffect(() => {
    api<{ notifications: any[] }>("/me/notifications").then((d) => setItems(d.notifications)).catch(() => {});
  }, []);
  // Saat dropdown dibuka: tandai semua yang belum dibaca sebagai terbaca → badge hilang/berkurang.
  useEffect(() => {
    if (!open) return;
    const unreadItems = items.filter((i) => !i.read);
    if (unreadItems.length === 0) return;
    setItems((prev) => prev.map((i) => ({ ...i, read: 1 })));
    unreadItems.forEach((i) => api(`/me/notifications/${i.id}/read`, { method: "POST" }).catch(() => {}));
  }, [open]);
  const unread = items.filter((i) => !i.read).length;
  const shown = items.filter((i) => i.tab === tab);
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} aria-label={unread > 0 ? `Notifikasi, ${unread} belum dibaca` : "Notifikasi"} className="relative rounded-lg border border-hairline p-2 hover:bg-white">
        <Bell size={18} className="text-warmgray" />
        {unread > 0 && <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-terracotta px-1 text-[9px] font-bold text-white num">{unread}</span>}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="scale-in absolute right-0 z-20 mt-2 w-[min(90vw,20rem)] rounded-2xl border border-hairline bg-white p-2 shadow-xl">
            <div className="mb-2 flex gap-1 rounded-xl bg-cream p-1">
              {(["ACTION", "INFO"] as const).map((t) => (
                <button key={t} onClick={() => setTab(t)} className={cn("flex-1 rounded-lg py-1.5 text-xs font-semibold", tab === t ? "bg-white text-emerald shadow-sm" : "text-warmgray")}>
                  {t === "ACTION" ? "Perlu Tindakan" : "Pembaruan Info"}
                </button>
              ))}
            </div>
            <div className="max-h-80 overflow-y-auto">
              {shown.length === 0 && <p className="py-6 text-center text-sm text-warmgray">Belum ada notifikasi.</p>}
              {shown.map((n) => (
                <div key={n.id} className="rounded-xl p-2.5 hover:bg-cream">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-charcoal">{n.title}</span>
                    {!n.read && <span className="h-2 w-2 shrink-0 rounded-full bg-terracotta" />}
                  </div>
                  <p className="mt-0.5 text-xs text-warmgray">{n.body}</p>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function GlobalSearch({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const navigate = useNavigate();
  useEffect(() => {
    if (!q) { setResults([]); return; }
    const t = setTimeout(() => {
      api<{ results: any[] }>(`/admin/search?q=${encodeURIComponent(q)}`).then((d) => setResults(d.results)).catch(() => {});
    }, 200);
    return () => clearTimeout(t);
  }, [q]);
  function go(r: any) {
    if (r.type === "Warga") navigate(`/rt/warga?focus=${r.id}`);
    else if (r.type === "Aduan") navigate(`/rt/layanan?tab=reports&ticket=${encodeURIComponent(r.code)}`);
    else if (r.type === "Surat") navigate(`/rt/layanan?tab=surat`);
    else if (r.type === "Kegiatan") navigate(`/rt/kegiatan?focus=${r.id}`);
    setQ(""); setResults([]); onClose();
  }
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-charcoal/40 p-4 pt-24" onClick={onClose}>
      <div className="scale-in w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 border-b border-hairline px-4">
          <Search size={18} className="text-warmgray" />
          <input autoFocus aria-label="Pencarian lintas modul" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari lintas modul (warga, tiket, surat, agenda)..." className="w-full py-4 text-sm outline-none" />
        </div>
        <div className="max-h-96 overflow-y-auto p-2">
          {results.length === 0 && <p className="py-8 text-center text-sm text-warmgray">{q ? "Tidak ada hasil." : "Ketik untuk mencari..."}</p>}
          {results.map((r, i) => (
            <button key={i} onClick={() => go(r)} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-cream">
              <Badge tone="emerald">{r.type}</Badge>
              <span className="flex-1 truncate text-sm text-charcoal">{r.label}</span>
              <span className="text-xs text-warmgray">{r.meta}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
