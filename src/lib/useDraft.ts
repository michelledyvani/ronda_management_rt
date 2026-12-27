import { useEffect, useRef, useState } from "react";

/**
 * Autosave draf form ke localStorage (per-perangkat, per-pengguna form).
 * - Menyimpan otomatis (debounce) selama form tidak kosong.
 * - Mendeteksi draf lama saat form dibuka, dan membiarkan warga memilih: Pulihkan / Buang.
 * - Panggil clear() setelah submit berhasil.
 */
export function useDraft<T extends object>(
  key: string,
  value: T,
  setValue: (v: T) => void,
  isEmpty: (v: T) => boolean,
) {
  const storageKey = `ronda_draft_${key}`;
  const [hasDraft, setHasDraft] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const loaded = useRef(false);

  // Deteksi draf tersimpan saat mount (tidak langsung diterapkan).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) { const p = JSON.parse(raw); setHasDraft(true); setSavedAt(p._savedAt ?? null); }
    } catch { /* abaikan */ }
    loaded.current = true;
  }, [storageKey]);

  // Autosave saat value berubah.
  useEffect(() => {
    if (!loaded.current) return;
    const t = setTimeout(() => {
      if (isEmpty(value)) { try { localStorage.removeItem(storageKey); } catch { /* */ } setSavedAt(null); return; }
      try { localStorage.setItem(storageKey, JSON.stringify({ ...value, _savedAt: Date.now() })); setSavedAt(Date.now()); } catch { /* */ }
    }, 600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  function restore() {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) { const { _savedAt, ...rest } = JSON.parse(raw); setValue(rest as T); }
    } catch { /* */ }
    setHasDraft(false);
  }
  function clear() {
    try { localStorage.removeItem(storageKey); } catch { /* */ }
    setHasDraft(false); setSavedAt(null);
  }
  return { hasDraft, savedAt, restore, clear };
}

export function draftTime(ts: number | null) {
  if (!ts) return "";
  const d = new Date(ts);
  const datePart = d.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const timePart = d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  return `${datePart} · ${timePart} WIB`;
}
