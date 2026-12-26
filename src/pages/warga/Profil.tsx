import { useState } from "react";
import { User, ShieldCheck, Eye, LogOut, Type, KeyRound, Smartphone } from "lucide-react";
import { useApi } from "../../lib/useApi";
import { api } from "../../api/client";
import { useAuth } from "../../store/auth";
import { Card, SectionTitle, Button, Field, TextInput, Select, Modal, Badge, cn } from "../../components/ui";
import { toast } from "../../store/toast";

export default function WargaProfil() {
  const { user, setUser, textSize, setTextSize } = useAuth();
  const [f, setF] = useState<any>({ nickname: user?.nickname ?? "", wa: user?.wa ?? "", address_block: user?.address_block ?? "", password: "" });
  const [busy, setBusy] = useState(false);
  const [reveal, setReveal] = useState(false);
  const [pw, setPw] = useState("");
  const [revealed, setRevealed] = useState<any>(null);
  const sessions = useApi<any>("/me/sessions");
  const family = useApi<any>("/me/family");
  const set = (k: string, v: any) => setF((p: any) => ({ ...p, [k]: v }));

  async function save() {
    setBusy(true);
    try {
      const body: any = { nickname: f.nickname, wa: f.wa, address_block: f.address_block, text_size: textSize };
      if (f.password) body.password = f.password;
      await api("/me/profile", { method: "PATCH", body });
      setUser({ ...user!, nickname: f.nickname, wa: f.wa, address_block: f.address_block });
      toast.success("Profil diperbarui.");
      set("password", "");
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }

  async function doReveal() {
    try {
      const r = await api<any>(`/residents/${user!.id}/reveal-nik`, { method: "POST", body: { password: pw } });
      setRevealed(r); setReveal(false); setPw("");
      setTimeout(() => setRevealed(null), 60000);
    } catch (e: any) { toast.error(e.message); }
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-charcoal">Pengaturan Profil</h1>

      <Card>
        <SectionTitle title="Data Diri" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nama Panggilan"><TextInput value={f.nickname} onChange={(e) => set("nickname", e.target.value)} /></Field>
          <Field label="No. WhatsApp"><TextInput value={f.wa} onChange={(e) => set("wa", e.target.value)} /></Field>
          <Field label="Alamat Blok/Gang"><TextInput value={f.address_block} onChange={(e) => set("address_block", e.target.value)} /></Field>
          <Field label="Kata Sandi Baru" hint="Kosongkan bila tak diubah · min 15 karakter"><TextInput type="password" value={f.password} onChange={(e) => set("password", e.target.value)} /></Field>
        </div>
        <Button className="mt-4" loading={busy} onClick={save}>Simpan Perubahan</Button>
      </Card>

      <Card>
        <SectionTitle title="Aksesibilitas" />
        <div className="flex items-center justify-between rounded-xl border border-hairline p-4">
          <div className="flex items-center gap-3"><Type className="text-emerald" /> <span className="text-sm font-medium text-charcoal">Ukuran Teks Besar (ramah lansia)</span></div>
          <button onClick={() => setTextSize(textSize === "normal" ? "besar" : "normal")} className={cn("relative h-6 w-11 rounded-full transition", textSize === "besar" ? "bg-emerald" : "bg-hairline")}>
            <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all", textSize === "besar" ? "left-[22px]" : "left-0.5")} />
          </button>
        </div>
      </Card>

      <Card>
        <SectionTitle title="Data Kartu Keluarga Saya" sub={family.data?.family ? `No. KK ${family.data.family.kk_mask} · ${family.data.family.gang}` : undefined} />
        <div className="space-y-2">
          {family.data?.members?.map((m: any, i: number) => (
            <div key={i} className="flex items-center gap-3 rounded-xl border border-hairline p-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-soft text-xs font-bold text-emerald">{m.full_name.slice(0, 2).toUpperCase()}</div>
              <div className="flex-1">
                <div className="text-sm font-semibold text-charcoal">{revealed ? "" : ""}{m.full_name}</div>
                <div className="num text-xs text-warmgray">NIK {m.nik_mask}</div>
              </div>
              <Badge tone={m.status === "ACTIVE" ? "aman" : "neutral"}>{m.role === "ketua" ? "Pengurus" : "Warga"}</Badge>
            </div>
          ))}
          {!family.data?.members?.length && <p className="text-sm text-warmgray">Belum ada anggota keluarga terdaftar.</p>}
        </div>
        <p className="mt-3 text-xs text-warmgray">Perubahan susunan KK diajukan melalui pengurus dengan bukti dokumen legal.</p>
      </Card>

      <Card>
        <SectionTitle title="Pusat Keamanan & Token" />
        <div className="space-y-3">
          <div className="flex items-center justify-between rounded-xl border border-hairline p-4">
            <div className="flex items-center gap-3">
              <Eye className="text-emerald" />
              <div>
                <div className="text-sm font-medium text-charcoal">NIK Tersamar</div>
                <div className="num text-xs text-warmgray">{revealed ? revealed.nik : user?.nik_mask}</div>
              </div>
            </div>
            {revealed ? <Badge tone="waspada">Terbuka 60 detik</Badge> : <Button variant="outline" onClick={() => setReveal(true)}>Tampilkan 60 Detik</Button>}
          </div>
          <div className="flex items-start gap-3 rounded-xl bg-emerald-soft p-4 text-sm text-emerald">
            <ShieldCheck size={18} className="mt-0.5 shrink-0" />
            <span>Sesi login Anda aman dan terenkripsi. Sistem menjaga akun dari akses tidak sah dan otomatis keluar bila tidak aktif demi keamanan Anda.</span>
          </div>
        </div>
      </Card>

      <Card>
        <SectionTitle title="Sesi Perangkat Aktif" action={<Button variant="outline" onClick={async () => { await api("/me/sessions/logout-others", { method: "POST" }); sessions.refetch(); toast.success("Sesi lain diputus."); }}>Putus Sesi Lain</Button>} />
        <div className="space-y-2">
          {sessions.data?.sessions.filter((s: any) => s.active).map((s: any) => (
            <div key={s.id} className="flex items-center gap-3 rounded-xl border border-hairline p-3">
              <Smartphone size={18} className="text-warmgray" />
              <div className="flex-1 truncate text-xs text-warmgray">{s.device}</div>
              <Badge tone="aman">Aktif</Badge>
            </div>
          ))}
        </div>
      </Card>

      <Modal open={reveal} onClose={() => setReveal(false)} title="Verifikasi Kata Sandi">
        <p className="text-sm text-warmgray">Masukkan ulang kata sandi untuk membuka NIK selama 60 detik. Tindakan tercatat di log audit.</p>
        <Field label="Kata Sandi"><TextInput type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus /></Field>
        <Button className="mt-4 w-full" onClick={doReveal} disabled={!pw}><KeyRound size={16} /> Buka NIK</Button>
      </Modal>
    </div>
  );
}
