import { useEffect, useRef } from "react";

/**
 * Auto-logout setelah sekian menit tanpa aktivitas (gerak mouse, ketik, klik, scroll, sentuh).
 * Tujuan KSI (Confidentiality): mencegah orang tak berwenang mengakses akun/membaca data
 * sensitif bila pemilik perangkat pergi tanpa mengunci layar atau menekan keluar.
 */
export function useIdleLogout(minutes: number, onIdle: () => void) {
  const saved = useRef(onIdle);
  saved.current = onIdle;
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(() => saved.current(), minutes * 60 * 1000);
    };
    const events = ["mousemove", "mousedown", "keydown", "scroll", "touchstart", "click"];
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    reset();
    return () => { clearTimeout(timer); events.forEach((e) => window.removeEventListener(e, reset)); };
  }, [minutes]);
}
