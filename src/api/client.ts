// Klien API terpadu: mendukung auto-refresh single-flight saat 401,
// membersihkan sesi saat kedaluwarsa, dan mengembalikan pesan Bahasa Indonesia yang ramah.

let accessToken: string | null = localStorage.getItem("rt_access");
let refreshPromise: Promise<boolean> | null = null;
let sessionExpiredHandler: (() => void) | null = null;

export function setAccess(token: string | null) {
  accessToken = token;
  if (token) localStorage.setItem("rt_access", token);
  else localStorage.removeItem("rt_access");
}
export function getAccess() {
  return accessToken;
}
export function onSessionExpired(fn: () => void) {
  sessionExpiredHandler = fn;
}

interface Opts {
  method?: string;
  body?: unknown;
  pin?: string;
  idempotencyKey?: string;
  retry?: boolean;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function refresh(): Promise<boolean> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const r = await fetch("/api/auth/refresh", { method: "POST", credentials: "include" });
      if (!r.ok) return false;
      const data = await r.json();
      setAccess(data.access);
      return true;
    } catch {
      return false;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

const TOKEN_ERROR_CODES = new Set(["NO_TOKEN", "TOKEN_INVALID", "TOKEN_EXPIRED", "TOKEN_REVOKED"]);

export async function api<T = any>(path: string, opts: Opts = {}): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  if (opts.pin) headers["x-pin"] = opts.pin;
  if (opts.idempotencyKey) headers["Idempotency-Key"] = opts.idempotencyKey;

  const res = await fetch(`/api${path}`, {
    method: opts.method ?? "GET",
    headers,
    credentials: "include",
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });

  let data: any = null;
  try {
    data = await res.json();
  } catch {
    /* no body */
  }

  const isAuthTokenErr =
    res.status === 401 &&
    (TOKEN_ERROR_CODES.has(String(data?.code ?? "")) ||
      (!data?.error && !data?.message) ||
      /token|sesi.*(tidak valid|kedaluwarsa|berakhir)/i.test(String(data?.error ?? "")));

  if (isAuthTokenErr && !opts.retry && accessToken && !path.startsWith("/auth/")) {
    const ok = await refresh();
    if (ok) return api<T>(path, { ...opts, retry: true });
    // Refresh gagal -> sesi benar-benar berakhir, bersihkan state & arahkan ke halaman masuk.
    setAccess(null);
    sessionExpiredHandler?.();
  } else if (res.status === 401 && (data?.code === "ACCOUNT_INACTIVE" || data?.code === "TOKEN_REVOKED")) {
    setAccess(null);
    sessionExpiredHandler?.();
  }

  if (!res.ok) {
    const friendly = data?.message || data?.error || `Terjadi kesalahan (kode ${res.status})`;
    throw new ApiError(friendly, res.status, data?.code ?? data?.error);
  }
  return data as T;
}
