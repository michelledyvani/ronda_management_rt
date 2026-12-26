import { create } from "zustand";
import { api, setAccess, getAccess } from "../api/client";

export interface User {
  id: number;
  full_name: string;
  nickname?: string;
  email: string;
  role: "warga" | "ketua";
  status: string;
  wa?: string;
  address_block?: string;
  text_size?: string;
  nik_mask?: string;
  family_id?: number;
}

interface AuthState {
  user: User | null;
  loading: boolean;
  textSize: "normal" | "besar";
  setUser: (u: User | null) => void;
  setTextSize: (s: "normal" | "besar") => void;
  bootstrap: () => Promise<void>;
  logout: () => Promise<void>;
}

export const useAuth = create<AuthState>((set) => ({
  user: null,
  loading: true,
  textSize: (localStorage.getItem("rt_textsize") as any) ?? "normal",
  setUser: (user) => set({ user }),
  setTextSize: (s) => {
    localStorage.setItem("rt_textsize", s);
    document.documentElement.classList.toggle("text-besar", s === "besar");
    set({ textSize: s });
  },
  bootstrap: async () => {
    // Terapkan ukuran teks tersimpan.
    const ts = (localStorage.getItem("rt_textsize") as any) ?? "normal";
    document.documentElement.classList.toggle("text-besar", ts === "besar");
    try {
      if (getAccess()) {
        const { user } = await api<{ user: User }>("/auth/me");
        set({ user, loading: false });
        return;
      }
      // Coba refresh dari cookie.
      const r = await fetch("/api/auth/refresh", { method: "POST", credentials: "include" });
      if (r.ok) {
        const data = await r.json();
        setAccess(data.access);
        set({ user: data.user, loading: false });
        return;
      }
    } catch {
      /* ignore */
    }
    set({ user: null, loading: false });
  },
  logout: async () => {
    try {
      await api("/auth/logout", { method: "POST" });
    } catch {
      /* ignore */
    }
    setAccess(null);
    set({ user: null });
  },
}));
