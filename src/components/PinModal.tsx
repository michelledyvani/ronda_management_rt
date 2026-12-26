import { useState } from "react";
import { Modal, Button, TextInput, Field } from "./ui";
import { ShieldCheck } from "lucide-react";

/**
 * Modal konfirmasi aksi sensitif pengurus: menampilkan implikasi aksi +
 * meminta PIN Otorisasi 6 digit. Tombol tegas sesuai aturan global.
 */
export function ConfirmPinModal({
  open, onClose, onConfirm, title, message, loading, needPin = true,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: (pin: string) => void;
  title: string;
  message: React.ReactNode;
  loading?: boolean;
  needPin?: boolean;
}) {
  const [pin, setPin] = useState("");
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <div className="mb-4 flex items-start gap-3 rounded-xl bg-emerald-soft p-3 text-sm text-emerald">
        <ShieldCheck size={18} className="mt-0.5 shrink-0" />
        <span>{message}</span>
      </div>
      {needPin && (
        <Field label="PIN Otorisasi Pengurus (6 digit)" required>
          <TextInput
            type="password"
            inputMode="numeric"
            maxLength={6}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
            placeholder="••••••"
            className="num tracking-[0.3em]"
            autoFocus
          />
        </Field>
      )}
      <div className="mt-6 flex gap-3">
        <Button variant="outline" className="flex-1" onClick={() => { setPin(""); onClose(); }} disabled={loading}>
          Enggak Jadi
        </Button>
        <Button
          className="flex-1"
          loading={loading}
          disabled={needPin && pin.length !== 6}
          onClick={() => onConfirm(pin)}
        >
          Iya, Saya Setuju
        </Button>
      </div>
    </Modal>
  );
}
