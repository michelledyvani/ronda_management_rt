/**
 * src/hooks/useDebounce.js — Custom Hook untuk Menunda Eksekusi Pencarian
 * Menghindari filter/fetch berulang pada setiap ketikan tombol (default jeda 350 ms).
 */

import { useEffect, useState } from "react";

export function useDebounce(value, delay = 350) {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(timer); // Bersihkan timer lama bila pengguna masih mengetik
  }, [value, delay]);

  return debouncedValue;
}
