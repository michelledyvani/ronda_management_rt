import React, { useEffect } from "react";
import { X, CheckCircle2, AlertTriangle, Info, Loader2 } from "lucide-react";
import { useToast } from "../store/toast";

export function cn(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export function money(n: number | null | undefined) {
  return "Rp " + Math.round(n ?? 0).toLocaleString("id-ID");
}

// ---------------- Button ----------------
type BtnVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";
export function Button({
  variant = "primary",
  loading,
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; loading?: boolean }) {
  const base =
    "press inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-emerald/50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors";
  const variants: Record<BtnVariant, string> = {
    primary: "bg-emerald text-white hover:bg-emerald-hover shadow-sm",
    secondary: "bg-terracotta text-white hover:bg-terracotta-hover shadow-sm",
    outline: "border border-hairline bg-white text-charcoal hover:bg-cream",
    ghost: "text-emerald hover:bg-emerald-soft",
    danger: "bg-terracotta text-white hover:bg-terracotta-hover",
  };
  return (
    <button className={cn(base, variants[variant], className)} disabled={loading || props.disabled} {...props}>
      {loading && <Loader2 size={16} className="animate-spin" />}
      {children}
    </button>
  );
}

// ---------------- Card ----------------
export function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  // Jika className sudah menetapkan bg- sendiri, jangan paksa bg-white (agar kartu berwarna tampil).
  const hasBg = /(^|\s)bg-/.test(className ?? "");
  return (
    <div className={cn("rounded-2xl border border-hairline p-5 shadow-[0_1px_3px_rgba(28,33,30,0.05)]", !hasBg && "bg-white", className)}>
      {children}
    </div>
  );
}

export function SectionTitle({ title, sub, action }: { title: string; sub?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <div>
        <h2 className="text-lg font-semibold text-charcoal">{title}</h2>
        {sub && <p className="mt-0.5 text-sm text-warmgray">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

// ---------------- Badge / RAG ----------------
export function Badge({ tone = "neutral", children }: { tone?: "neutral" | "aman" | "waspada" | "bahaya" | "emerald"; children: React.ReactNode }) {
  const tones: Record<string, string> = {
    neutral: "bg-cream text-warmgray border-hairline",
    emerald: "bg-emerald-soft text-emerald border-emerald/20",
    aman: "bg-aman-soft text-[#0f5e42] border-aman/20",
    waspada: "bg-waspada-soft text-[#8a560d] border-waspada/20",
    bahaya: "bg-bahaya-soft text-[#9a3b2d] border-bahaya/20",
  };
  return (
    <span className={cn("inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold", tones[tone])}>
      {children}
    </span>
  );
}

export const ragTone = (s: string) => (s === "GREEN" ? "aman" : s === "AMBER" ? "waspada" : "bahaya") as "aman" | "waspada" | "bahaya";
export const ragLabel = (s: string) => (s === "GREEN" ? "Aman" : s === "AMBER" ? "Waspada" : "Bahaya");
export const ragColor = (s: string) => (s === "GREEN" ? "#1b7a5a" : s === "AMBER" ? "#c47d18" : "#b84a39");

// ---------------- Inputs ----------------
export function Field({ label, hint, error, children, required }: { label: string; hint?: string; error?: string; required?: boolean; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-charcoal">
        {label} {required && <span className="text-terracotta">*</span>}
      </span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-warmgray">{hint}</span>}
      {error && <span className="mt-1 block text-xs font-medium text-terracotta">{error}</span>}
    </label>
  );
}

const inputBase =
  "w-full rounded-xl border border-hairline bg-white px-3.5 py-2.5 text-sm text-charcoal placeholder:text-warmgray/60 focus:border-emerald focus:outline-none focus:ring-2 focus:ring-emerald/30 transition";

export const TextInput = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  function TextInput({ className, ...props }, ref) {
    return <input ref={ref} className={cn(inputBase, className)} {...props} />;
  },
);

export function TextArea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(inputBase, "min-h-[90px] resize-y", className)} {...props} />;
}

export function Select({ className, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(inputBase, "appearance-none bg-[length:1rem] bg-[right_0.75rem_center] bg-no-repeat pr-9", className)} {...props}>
      {children}
    </select>
  );
}

// ---------------- Modal + Confirm ----------------
export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title?: string; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-charcoal/40 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div
        className={cn("scale-in max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl", wide ? "sm:max-w-2xl" : "sm:max-w-md")}
        onClick={(e) => e.stopPropagation()}
      >
        {title && (
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-semibold text-charcoal">{title}</h3>
            <button onClick={onClose} aria-label="Tutup" className="rounded-lg p-1 text-warmgray hover:bg-cream"><X size={18} /></button>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}

export function ConfirmModal({
  open, onClose, onConfirm, title, message, confirmText = "Iya, Saya Setuju", cancelText = "Enggak Jadi", loading, danger,
}: {
  open: boolean; onClose: () => void; onConfirm: () => void; title: string; message: React.ReactNode;
  confirmText?: string; cancelText?: string; loading?: boolean; danger?: boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <div className="text-sm leading-relaxed text-warmgray">{message}</div>
      <div className="mt-6 flex gap-3">
        <Button variant="outline" className="flex-1" onClick={onClose} disabled={loading}>{cancelText}</Button>
        <Button variant={danger ? "danger" : "primary"} className="flex-1" onClick={onConfirm} loading={loading}>{confirmText}</Button>
      </div>
    </Modal>
  );
}

// ---------------- Stepper ----------------
export function Stepper({ step, labels }: { step: number; labels: string[] }) {
  return (
    <div className="mb-6 flex items-center gap-2">
      {labels.map((l, i) => (
        <React.Fragment key={l}>
          <div className="flex flex-1 flex-col items-center gap-1.5">
            <div className={cn("flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold num transition", i <= step ? "bg-emerald text-white" : "bg-emerald-soft text-emerald/50")}>
              {i + 1}
            </div>
            <span className={cn("text-center text-[11px] font-medium leading-tight", i <= step ? "text-charcoal" : "text-warmgray/60")}>{l}</span>
          </div>
          {i < labels.length - 1 && <div className={cn("mb-5 h-0.5 flex-1 rounded", i < step ? "bg-emerald" : "bg-hairline")} />}
        </React.Fragment>
      ))}
    </div>
  );
}

// ---------------- Misc ----------------
export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-warmgray">
      <Loader2 className="animate-spin" size={18} /> {label ?? "Memuat..."}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton h-4 w-full", className)} />;
}

export function EmptyState({ icon, title, sub }: { icon?: React.ReactNode; title: string; sub?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
      {icon && <div className="text-emerald/40">{icon}</div>}
      <p className="font-medium text-charcoal">{title}</p>
      {sub && <p className="max-w-xs text-sm text-warmgray">{sub}</p>}
    </div>
  );
}

// ---------------- Toaster ----------------
export function Toaster() {
  const { toasts, remove } = useToast();
  const icons = { success: <CheckCircle2 size={18} />, error: <AlertTriangle size={18} />, info: <Info size={18} /> };
  const tones = { success: "border-aman/30 bg-aman-soft text-aman", error: "border-bahaya/30 bg-bahaya-soft text-bahaya", info: "border-emerald/30 bg-emerald-soft text-emerald" };
  return (
    <div className="fixed bottom-4 right-4 z-[60] flex w-[min(92vw,22rem)] flex-col gap-2">
      {toasts.map((t) => (
        <div key={t.id} className={cn("scale-in flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium shadow-sm", tones[t.type])} onClick={() => remove(t.id)}>
          <span className="mt-0.5 shrink-0">{icons[t.type]}</span>
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  );
}
