import { Camera, Upload, Trash2 } from "lucide-react";
import { compressImage } from "../lib/img";

/** Unggah foto bukti: mendukung kamera langsung maupun unggah file dari galeri perangkat. */
export function PhotoInput({
  value,
  onChange,
  label = "Unggah foto bukti",
}: {
  value: string;
  onChange: (v: string) => void;
  label?: string;
}) {
  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (f) onChange(await compressImage(f));
    e.target.value = "";
  }

  return (
    <div className="space-y-2.5">
      {value && (
        <div className="flex items-center gap-3 rounded-xl border border-hairline bg-cream/60 p-2.5">
          <img src={value} alt="Pratinjau foto" className="h-16 w-16 shrink-0 rounded-lg object-cover border border-hairline" />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-charcoal">Foto bukti terlampir</div>
            <div className="text-[11px] text-warmgray">Terkompresi otomatis & bebas metadata GPS</div>
          </div>
          <button
            type="button"
            onClick={() => onChange("")}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-hairline bg-white px-2.5 py-1.5 text-xs font-semibold text-bahaya hover:bg-bahaya-soft"
          >
            <Trash2 size={13} /> Hapus
          </button>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <label className="flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-hairline bg-white px-3 py-2.5 text-xs font-semibold text-charcoal hover:border-emerald/50 hover:bg-emerald-soft/30">
          <Camera className="shrink-0 text-emerald" size={16} />
          <span>{value ? "Foto Ulang" : "Ambil Kamera"}</span>
          <input type="file" accept="image/*" capture="environment" className="hidden" onChange={handleFile} />
        </label>
        <label className="flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-hairline bg-white px-3 py-2.5 text-xs font-semibold text-charcoal hover:border-emerald/50 hover:bg-emerald-soft/30">
          <Upload className="shrink-0 text-emerald" size={16} />
          <span>{value ? "Ganti dari Galeri" : label === "Unggah foto bukti" ? "Unggah Foto" : "Pilih dari Galeri"}</span>
          <input type="file" accept="image/*" className="hidden" onChange={handleFile} />
        </label>
      </div>
    </div>
  );
}
