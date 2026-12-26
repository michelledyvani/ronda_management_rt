import { useState } from "react";
import { ShieldCheck, Smartphone, Type, KeyRound } from "lucide-react";
import { useApi } from "../../lib/useApi";
import { api } from "../../api/client";
import { useAuth } from "../../store/auth";
import { Card, SectionTitle, Button, Field, TextInput, Badge, cn } from "../../components/ui";
import { toast } from "../../store/toast";

export default function KetuaProfil() {
  const { user, setUser, textSize, setTextSize } = useAuth();
  const [f, setF] = useState<any>({ nickname: user?.nickname ?? "", wa: user?.wa ?? "", password: "" });
  const [busy, setBusy] = useState(false);
  const sessions = useApi<any>("/me/sessions");
  const set = (k: string, v: any) => setF((p: any) => ({ ...p, [k]: v }));

  async function save() {
    setBusy(true);
    try {
      const body: any = { nickname: f.nickname, wa: f.wa, text_size: textSize };
      if (f.password) body.password = f.password;
      await api("/me/profile", { method: "PATCH", body });
      setUser({ ...user!, nickname: f.nickname, wa: f.wa });
      toast.success("Pengaturan disimpan.");
      set("password", "");
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-charcoal">Pengaturan Pengurus</h1>

      <Card>
        <SectionTitle title="Profil" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nama Panggilan"><TextInput value={f.nickname} onChange={(e) => set("nickname", e.target.value)} /></Field>
          <Field label="No. WhatsApp"><TextInput value={f.wa} onChange={(e) => set("wa", e.target.value)} /></Field>
          <Field label="Kata Sandi Baru" hint="min 15 karakter"><TextInput type="password" value={f.password} onChange={(e) => set("password", e.target.value)} /></Field>
        </div>
        <Button className="mt-4" loading={busy} onClick={save}>Simpan</Button>
      </Card>

      <Card>
        <SectionTitle title="Keamanan Akun Pengurus" />
        <div className="space-y-2 text-sm">
          <div className="flex items-center gap-3 rounded-xl bg-emerald-soft p-3 text-emerald"><ShieldCheck size={18} /> 2FA OTP Email wajib · PIN Otorisasi 6 digit aktif</div>
          <div className="flex items-center gap-3 rounded-xl border border-hairline p-3 text-warmgray"><KeyRound size={18} /> Single Active Session · reset sandi via Master Recovery Code</div>
        </div>
      </Card>

      <Card>
        <SectionTitle title="Aksesibilitas" />
        <div className="flex items-center justify-between rounded-xl border border-hairline p-4">
          <div className="flex items-center gap-3"><Type className="text-emerald" /> <span className="text-sm font-medium text-charcoal">Ukuran Teks Besar</span></div>
          <button onClick={() => setTextSize(textSize === "normal" ? "besar" : "normal")} className={cn("relative h-6 w-11 rounded-full transition", textSize === "besar" ? "bg-emerald" : "bg-hairline")}>
            <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all", textSize === "besar" ? "left-[22px]" : "left-0.5")} />
          </button>
        </div>
      </Card>

      <Card>
        <SectionTitle title="Sesi Aktif (Single Session)" />
        <div className="space-y-2">
          {sessions.data?.sessions.filter((s: any) => s.active).map((s: any) => (
            <div key={s.id} className="flex items-center gap-3 rounded-xl border border-hairline p-3">
              <Smartphone size={18} className="text-warmgray" /><div className="flex-1 truncate text-xs text-warmgray">{s.device}</div><Badge tone="aman">Aktif</Badge>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
