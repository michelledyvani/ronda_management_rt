import { Upload } from "lucide-react";
import { compressImage } from "../lib/img";

/** Tombol unggah foto: kompres di peramban → data URL. */
export function PhotoInput({ value, onChange, label = "Unggah foto bukti" }: { value: string; onChange: (v: string) => void; label?: string }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-hairline p-3 hover:border-emerald/50">
      {value ? <img src={value} alt="bukti" className="h-14 w-14 rounded-lg object-cover" /> : <Upload className="text-emerald" size={20} />}
      <span className="text-sm text-warmgray">{value ? "Ganti foto" : label}</span>
      <input type="file" accept="image/*" capture="environment" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) onChange(await compressImage(f)); }} />
    </label>
  );
}
