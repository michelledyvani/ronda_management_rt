import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, CalendarDays, Wallet, LayoutGrid, List } from "lucide-react";
import { useApi, fmtDate } from "../lib/useApi";
import { Card, SectionTitle, Spinner, Badge, cn } from "./ui";

const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const DOW = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

export function CalendarView({ action }: { action?: React.ReactNode }) {
  const { data, loading } = useApi<any>("/me/calendar");
  const [view, setView] = useState<"grid" | "list">("grid");
  // Default ke bulan dari item pertama (mis. Des 2026), fallback hari ini.
  const [cursor, setCursor] = useState(() => new Date(2026, 11, 1));
  const [selected, setSelected] = useState<string | null>(null);

  const items: any[] = data?.items ?? [];
  const byDate = useMemo(() => {
    const m: Record<string, any[]> = {};
    for (const it of items) (m[it.date] ??= []).push(it);
    return m;
  }, [items]);

  if (loading) return <Spinner />;

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstDow = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(firstDow).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  const key = (d: number) => `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const shift = (n: number) => { setCursor(new Date(year, month + n, 1)); setSelected(null); };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <SectionTitle title="Kalender Lingkungan" sub="Kegiatan, rapat & jatuh tempo iuran" />
        <div className="flex items-center gap-2">
          {action}
          <div className="flex gap-1 rounded-xl bg-white p-1">
            <button onClick={() => setView("grid")} aria-label="Tampilan kalender grid" className={cn("rounded-lg p-2", view === "grid" ? "bg-emerald text-white" : "text-warmgray")}><LayoutGrid size={16} /></button>
            <button onClick={() => setView("list")} aria-label="Tampilan daftar" className={cn("rounded-lg p-2", view === "list" ? "bg-emerald text-white" : "text-warmgray")}><List size={16} /></button>
          </div>
        </div>
      </div>

      {view === "grid" ? (
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <button onClick={() => shift(-1)} aria-label="Bulan sebelumnya" className="rounded-lg p-2 text-warmgray hover:bg-cream"><ChevronLeft size={18} /></button>
            <div className="font-semibold text-charcoal">{MONTHS[month]} {year}</div>
            <button onClick={() => shift(1)} aria-label="Bulan berikutnya" className="rounded-lg p-2 text-warmgray hover:bg-cream"><ChevronRight size={18} /></button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center">
            {DOW.map((d) => <div key={d} className="pb-1 text-[11px] font-semibold text-warmgray">{d}</div>)}
            {cells.map((d, i) => {
              if (!d) return <div key={i} />;
              const k = key(d);
              const dayItems = byDate[k] ?? [];
              const isSel = selected === k;
              return (
                <button key={i} onClick={() => setSelected(dayItems.length ? k : null)}
                  className={cn("flex aspect-square flex-col items-center justify-start gap-0.5 rounded-lg p-1 text-sm", isSel ? "bg-emerald text-white" : dayItems.length ? "bg-emerald-soft/50 hover:bg-emerald-soft" : "hover:bg-cream")}>
                  <span className={cn("num", !dayItems.length && "text-warmgray")}>{d}</span>
                  <div className="flex gap-0.5">
                    {dayItems.slice(0, 3).map((it, x) => <span key={x} className={cn("h-1.5 w-1.5 rounded-full", it.kind === "IURAN" ? "bg-terracotta" : "bg-emerald", isSel && "bg-white")} />)}
                  </div>
                </button>
              );
            })}
          </div>
          {selected && (
            <div className="mt-4 space-y-2 border-t border-hairline pt-3">
              <div className="text-xs font-semibold text-warmgray">{fmtDate(selected)}</div>
              {(byDate[selected] ?? []).map((it, i) => <ItemRow key={i} it={it} />)}
            </div>
          )}
          <div className="mt-4 flex gap-4 text-[11px] text-warmgray">
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald" /> Kegiatan/Rapat</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-terracotta" /> Jatuh tempo iuran</span>
          </div>
        </Card>
      ) : (
        <ListView items={items} />
      )}
    </div>
  );
}

function ItemRow({ it }: { it: any }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-hairline p-3">
      <div className={cn("flex h-9 w-9 items-center justify-center rounded-lg", it.kind === "IURAN" ? "bg-terracotta-soft text-terracotta" : "bg-emerald-soft text-emerald")}>
        {it.kind === "IURAN" ? <Wallet size={16} /> : <CalendarDays size={16} />}
      </div>
      <div className="flex-1"><div className="text-sm font-semibold text-charcoal">{it.title}</div><div className="text-xs text-warmgray">{it.meta}</div></div>
      {it.mandatory && <Badge tone="waspada">Wajib</Badge>}
      {it.kind === "IURAN" && <Badge tone="bahaya">Tempo</Badge>}
    </div>
  );
}

function ListView({ items }: { items: any[] }) {
  const groups: Record<string, any[]> = {};
  for (const it of items) (groups[it.date.slice(0, 7)] ??= []).push(it);
  return (
    <div className="space-y-4">
      {Object.keys(groups).sort().map((m) => (
        <Card key={m}>
          <div className="mb-3 font-semibold text-charcoal">{MONTHS[Number(m.slice(5)) - 1]} {m.slice(0, 4)}</div>
          <div className="space-y-2">{groups[m].map((it, i) => <ItemRow key={i} it={it} />)}</div>
        </Card>
      ))}
      {items.length === 0 && <Card><p className="text-center text-sm text-warmgray">Belum ada agenda.</p></Card>}
    </div>
  );
}
