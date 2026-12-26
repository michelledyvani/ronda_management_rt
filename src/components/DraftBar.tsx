import { FileClock, Check } from "lucide-react";
import { draftTime } from "../lib/useDraft";

/** Banner tawaran pulihkan draf — tampil saat form masih kosong dan ada draf tersimpan. */
export function DraftRestore({ show, savedAt, onRestore, onDiscard }: { show: boolean; savedAt: number | null; onRestore: () => void; onDiscard: () => void }) {
  if (!show) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm">
      <FileClock size={16} className="text-amber-600" />
      <span className="flex-1 text-charcoal">Ada draf tersimpan{savedAt ? ` (${draftTime(savedAt)})` : ""}. Pulihkan isian terakhir Anda?</span>
      <button onClick={onRestore} className="rounded-lg bg-emerald px-3 py-1 text-xs font-semibold text-white">Pulihkan</button>
      <button onClick={onDiscard} className="rounded-lg border border-hairline px-3 py-1 text-xs font-semibold text-warmgray">Buang</button>
    </div>
  );
}

/** Indikator kecil bahwa isian tersimpan otomatis sebagai draf. */
export function DraftSaved({ savedAt }: { savedAt: number | null }) {
  if (!savedAt) return null;
  return (
    <div className="flex items-center gap-1 text-[11px] text-warmgray">
      <Check size={12} className="text-emerald" /> Tersimpan otomatis sebagai draf · {draftTime(savedAt)}
    </div>
  );
}
