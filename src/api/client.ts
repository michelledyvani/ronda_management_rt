// Klien API ringan: menyimpan access token di memori + localStorage,
// otomatis me-refresh saat 401, dan menyisipkan header PIN untuk aksi sensitif.

let accessToken: string | null = localStorage.getItem("rt_access");

export function setAccess(token: string | null) {
  accessToken = token;
  if (token) localStorage.setItem("rt_access", token);
  else localStorage.removeItem("rt_access");
}
export function getAccess() {
  return accessToken;
}

interface Opts {
  method?: string;
  body?: unknown;
  pin?: string;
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
  try {
    const r = await fetch("/api/auth/refresh", { method: "POST", credentials: "include" });
    if (!r.ok) return false;
    const data = await r.json();
    setAccess(data.access);
    return true;
  } catch {
    return false;
  }
}

export async function api<T = any>(path: string, opts: Opts = {}): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  if (opts.pin) headers["x-pin"] = opts.pin;

  const res = await fetch(`/api${path}`, {
    method: opts.method ?? "GET",
    headers,
    credentials: "include",
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });

  if (res.status === 401 && !opts.retry && accessToken) {
    const ok = await refresh();
    if (ok) return api<T>(path, { ...opts, retry: true });
  }

  let data: any = null;
  try {
    data = await res.json();
  } catch {
    /* no body */
  }
  if (!res.ok) {
    throw new ApiError(data?.error ?? data?.message ?? `Error ${res.status}`, res.status, data?.error);
  }
  return data as T;
}
