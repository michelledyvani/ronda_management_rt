import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { X, ArrowRight, ArrowLeft, Sparkles } from "lucide-react";
import { useTour, TOUR_STEPS } from "../store/tour";
import { Button } from "./ui";

/** Product tour: kartu melayang yang memandu warga keliling semua fitur. */
export function Tour() {
  const { active, step, next, prev, stop } = useTour();
  const nav = useNavigate();
  useEffect(() => { if (active) nav(TOUR_STEPS[step].path); }, [active, step]); // eslint-disable-line

  if (!active) return null;
  const s = TOUR_STEPS[step];
  const last = step === TOUR_STEPS.length - 1;
  return (
    <>
      <div className="fixed inset-0 z-40 bg-charcoal/20" onClick={stop} />
      <div className="scale-in fixed inset-x-3 bottom-20 z-50 mx-auto max-w-md rounded-2xl border border-emerald/30 bg-white p-5 shadow-xl lg:bottom-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-emerald"><Sparkles size={16} /> Tur Fitur · {step + 1}/{TOUR_STEPS.length}</div>
          <button onClick={stop} aria-label="Tutup panduan" className="rounded-lg p-1 text-warmgray hover:bg-cream"><X size={16} /></button>
        </div>
        <h3 className="mt-2 text-lg font-bold text-charcoal">{s.title}</h3>
        <p className="mt-1 text-sm text-warmgray">{s.body}</p>
        <div className="mt-2 flex gap-1">
          {TOUR_STEPS.map((_, i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-emerald" : "bg-hairline"}`} />)}
        </div>
        <div className="mt-4 flex gap-2">
          {step > 0 && <Button variant="outline" onClick={prev}><ArrowLeft size={14} /> Kembali</Button>}
          <Button className="flex-1" onClick={next}>{last ? "Selesai" : <>Lanjut <ArrowRight size={14} /></>}</Button>
        </div>
      </div>
    </>
  );
}
