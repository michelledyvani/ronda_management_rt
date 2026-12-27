import { Router } from "express";
import { z } from "zod";
import { db } from "../db.ts";
import { decrypt, randomToken, hashInviteCode, maskInviteCode } from "../crypto.ts";
import { checkPassword } from "../auth.ts";
import { appendAudit } from "../chain.ts";
import { authenticate, requireRole, type AuthedRequest } from "../middleware.ts";
import { requirePin } from "../pin.ts";

export const residentsRouter = Router();
residentsRouter.use(authenticate);

function getKetuaRt(uid: number): string {
  const row = db.prepare("SELECT rt_code FROM residents WHERE id=?").get(uid) as { rt_code?: string | null } | undefined;
  return row?.rt_code?.trim() || "RT.14-RW.13";
}

/** Ringkasan fokus hari ini (terisolasi per RT). */
residentsRouter.get("/summary", requireRole("ketua"), (req: AuthedRequest, res) => {
  const rtCode = getKetuaRt(req.user!.uid);
  const count = (status: string) =>
    (db.prepare("SELECT COUNT(*) c FROM residents WHERE status = ? AND COALESCE(rt_code,'RT.14-RW.13')=?").get(status, rtCode) as any).c;
  const pendingCount = (
    db.prepare("SELECT COUNT(*) c FROM residents WHERE status IN ('MENUNGGU','PENDING_ACC') AND COALESCE(rt_code,'RT.14-RW.13')=?").get(rtCode) as any
  ).c;
  res.json({
    active: count("ACTIVE"),
    pending: pendingCount,
    inactive: count("INACTIVE") + count("REJECTED"),
    waitingPayments: (db.prepare("SELECT COUNT(*) c FROM payments p LEFT JOIN families f ON f.id=p.family_id WHERE p.status='WAITING' AND COALESCE(f.rt_code,'RT.14-RW.13')=?").get(rtCode) as any).c,
    openReports: (db.prepare("SELECT COUNT(*) c FROM reports WHERE status IN ('TERKIRIM','DIBACA','VERIFIKASI','DIPROSES') AND COALESCE(rt_code,'RT.14-RW.13')=?").get(rtCode) as any).c,
    minutesPending: (db.prepare("SELECT COUNT(*) c FROM events WHERE status='SELESAI' AND requires_minutes=1 AND COALESCE(rt_code,'RT.14-RW.13')=? AND id NOT IN (SELECT event_id FROM meeting_minutes WHERE status='FINAL')").get(rtCode) as any).c,
  });
});

/** Daftar warga ter-ACC (terisolasi per RT). */
residentsRouter.get("/", requireRole("ketua"), (req: AuthedRequest, res) => {
  const rtCode = getKetuaRt(req.user!.uid);
  const status = String(req.query.status ?? "");
  const where = status
    ? "WHERE r.status = ? AND COALESCE(r.rt_code,'RT.14-RW.13') = ?"
    : "WHERE r.status NOT IN ('MENUNGGU','PENDING_ACC','OTP_PENDING') AND COALESCE(r.rt_code,'RT.14-RW.13') = ?";
  const args = status ? [status, rtCode] : [rtCode];
  const rows = db
    .prepare(
      `SELECT r.id, r.full_name, r.nik_mask, r.email, r.wa, r.status, r.last_login, r.created_at,
              f.gang, f.kk_mask
       FROM residents r LEFT JOIN families f ON f.id = r.family_id
       ${where} ORDER BY r.created_at DESC`,
    )
    .all(...args) as any[];
  res.json({ residents: rows });
});

/** Kontrol Akses Akun: akun aktif yang tidak masuk lebih dari 1 bulan (> 30 hari, terisolasi per RT). */
residentsRouter.get("/inactive", requireRole("ketua"), (req: AuthedRequest, res) => {
  const rtCode = getKetuaRt(req.user!.uid);
  const cutoffDays = 31;
  const cutoff = Date.now() - cutoffDays * 86400000;
  const rows = db
    .prepare(
      `SELECT r.id, r.full_name, r.nik_mask, r.last_login, r.created_at, f.gang
       FROM residents r LEFT JOIN families f ON f.id=r.family_id
       WHERE r.role='warga' AND r.status='ACTIVE' AND COALESCE(r.rt_code,'RT.14-RW.13')=? AND (r.last_login IS NULL OR r.last_login < ?)
       ORDER BY COALESCE(r.last_login, 0) ASC`,
    )
    .all(rtCode, cutoff) as any[];
  res.json({ inactive: rows, cutoffDays });
});

function normalizeName(s: string | null | undefined): string {
  return String(s ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

function calcAge(birthDate?: string | null): number | null {
  if (!birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return null;
  const [y, m, d] = birthDate.split("-").map(Number);
  const now = new Date();
  let age = now.getFullYear() - y;
  const md = now.getMonth() + 1 - m;
  if (md < 0 || (md === 0 && now.getDate() < d)) age--;
  return age >= 0 && age <= 130 ? age : null;
}

/** Kategori usia standar demografi yang konsisten & masuk akal. */
function ageCategory(age: number | null): string {
  if (age === null) return "Belum tercatat";
  if (age <= 4) return "Bayi / Balita";
  if (age <= 11) return "Anak-anak";
  if (age <= 17) return "Remaja";
  if (age <= 30) return "Pemuda";
  if (age <= 59) return "Dewasa";
  return "Lansia";
}

/**
 * Automasi pencocokan nama lengkap pendaftar ke dataset keluarga RT (family_members & residents).
 * Mengembalikan NIK terenkripsi & family_id jika nama lengkap cocok.
 */
function autoMatchNikFromDataset(fullName: string, preferredFamilyId: number | null, excludeResidentId: number) {
  const targetNorm = normalizeName(fullName);
  if (!targetNorm) return null;

  // 1. Cari di tabel family_members (prioritaskan keluarga tujuan, lalu seluruh keluarga RT)
  const fmRows = db
    .prepare("SELECT family_id, full_name, birth_date, nik_enc, nik_blind, nik_mask FROM family_members WHERE nik_enc IS NOT NULL AND nik_enc != ''")
    .all() as any[];
  const fmMatches = fmRows.filter((m) => normalizeName(m.full_name) === targetNorm);
  const fmBest = (preferredFamilyId ? fmMatches.find((m) => m.family_id === preferredFamilyId) : null) ?? fmMatches[0];
  if (fmBest) {
    return {
      family_id: fmBest.family_id as number,
      nik_enc: fmBest.nik_enc as string,
      nik_blind: fmBest.nik_blind as string,
      nik_mask: fmBest.nik_mask as string,
      birth_date: (fmBest.birth_date as string | null) ?? null,
    };
  }

  // 2. Cari di tabel residents yang sudah memiliki NIK valid
  const resRows = db
    .prepare("SELECT id, family_id, full_name, birth_date, nik_enc, nik_blind, nik_mask FROM residents WHERE id != ? AND nik_enc IS NOT NULL AND nik_enc != ''")
    .all(excludeResidentId) as any[];
  const resMatches = resRows.filter((r) => normalizeName(r.full_name) === targetNorm);
  const resBest = (preferredFamilyId ? resMatches.find((r) => r.family_id === preferredFamilyId) : null) ?? resMatches[0];
  if (resBest) {
    return {
      family_id: (resBest.family_id as number | null) ?? preferredFamilyId,
      nik_enc: resBest.nik_enc as string,
      nik_blind: resBest.nik_blind as string,
      nik_mask: resBest.nik_mask as string,
      birth_date: (resBest.birth_date as string | null) ?? null,
    };
  }

  return null;
}

residentsRouter.get("/pending", requireRole("ketua"), (req: AuthedRequest, res) => {
  const rtCode = getKetuaRt(req.user!.uid);
  const rows = db
    .prepare(
      `SELECT r.id, r.full_name, r.email, r.status, r.birth_date, r.family_member_input,
              r.match_status, r.matched_family_id, r.family_id, r.reject_reason, r.created_at,
              f.gang, f.head_name
       FROM residents r
       LEFT JOIN families f ON f.id = COALESCE(r.matched_family_id, r.family_id)
       WHERE r.status IN ('MENUNGGU','PENDING_ACC') AND COALESCE(r.rt_code,'RT.14-RW.13')=?
       ORDER BY r.created_at DESC`,
    )
    .all(rtCode) as any[];

  const pending = rows.map((r) => {
    const targetFamId = r.matched_family_id ?? r.family_id ?? null;
    const matchStatus = r.match_status ?? (targetFamId ? "COCOK" : "TIDAK_DITEMUKAN");
    const age = calcAge(r.birth_date);
    let match_detail: any = null;
    if (targetFamId) {
      const fam = db.prepare("SELECT id, gang, head_name, status FROM families WHERE id=?").get(targetFamId) as any;
      const resMembers = db
        .prepare("SELECT full_name FROM residents WHERE family_id=? AND status='ACTIVE' ORDER BY id ASC")
        .all(targetFamId) as Array<{ full_name: string }>;
      const regMembers = db
        .prepare("SELECT full_name FROM family_members WHERE family_id=? ORDER BY id ASC")
        .all(targetFamId) as Array<{ full_name: string }>;
      const memberNames = Array.from(
        new Set([fam?.head_name, ...resMembers.map((m) => m.full_name), ...regMembers.map((m) => m.full_name)].filter(Boolean)),
      );
      match_detail = {
        family_id: targetFamId,
        gang: fam?.gang ?? r.gang ?? "-",
        head_name: fam?.head_name ?? r.head_name ?? "-",
        members: memberNames,
      };
    }
    const nikMatch = autoMatchNikFromDataset(r.full_name, targetFamId, r.id);
    return {
      id: r.id,
      full_name: r.full_name,
      email: r.email,
      status: r.status,
      birth_date: r.birth_date,
      age,
      age_category: ageCategory(age),
      family_member_input: r.family_member_input,
      match_status: matchStatus,
      matched_family_id: r.matched_family_id,
      family_id: r.family_id,
      reject_reason: r.reject_reason,
      created_at: r.created_at,
      match_detail,
      nik_auto_ready: Boolean(nikMatch),
    };
  });

  const families = db
    .prepare("SELECT id, head_name, gang FROM families WHERE status='ACTIVE' ORDER BY gang ASC, head_name ASC")
    .all();

  res.json({ pending, families });
});

residentsRouter.patch("/:id/approve", requireRole("ketua"), requirePin, (req: AuthedRequest, res) => {
  const schema = z.object({ family_id: z.number().int().positive().optional() });
  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) return res.status(400).json({ error: "Data keluarga tujuan tidak valid." });

  const rtCode = getKetuaRt(req.user!.uid);
  const id = Number(req.params.id);
  const u = db.prepare("SELECT * FROM residents WHERE id=?").get(id) as any;
  if (!u) return res.status(404).json({ error: "Warga tidak ditemukan." });
  if ((u.rt_code || "RT.14-RW.13") !== rtCode) return res.status(403).json({ error: "Akses ditolak: warga bukan berasal dari RT Anda." });
  if (!["MENUNGGU", "PENDING_ACC", "PENDING"].includes(u.status)) {
    return res.status(409).json({ error: "Pengajuan warga ini sudah diproses sebelumnya." });
  }

  let targetFamilyId = parsed.data.family_id ?? u.matched_family_id ?? u.family_id ?? null;
  if (targetFamilyId) {
    const fam = db.prepare("SELECT id FROM families WHERE id=?").get(targetFamilyId);
    if (!fam) return res.status(404).json({ error: "Data KK tujuan tidak ditemukan" });
  }

  // Automasi pencocokan nama lengkap di database keluarga -> jika sama, isi NIK otomatis saat disetujui!
  const matchedNik = autoMatchNikFromDataset(u.full_name, targetFamilyId, id);
  if (!targetFamilyId && matchedNik?.family_id) {
    targetFamilyId = matchedNik.family_id;
  }

  const hasExistingNik = Boolean(u.nik_enc && String(u.nik_enc).trim());
  const finalNikEnc = hasExistingNik ? u.nik_enc : (matchedNik?.nik_enc ?? u.nik_enc ?? "");
  const finalNikBlind = hasExistingNik ? u.nik_blind : (matchedNik?.nik_blind ?? u.nik_blind ?? "");
  const finalNikMask = hasExistingNik ? u.nik_mask : (matchedNik?.nik_mask ?? u.nik_mask ?? "");
  const finalBirthDate = u.birth_date || matchedNik?.birth_date || null;
  const nikAutoMatched = !hasExistingNik && Boolean(matchedNik?.nik_enc);

  db.prepare(
    `UPDATE residents
     SET status='ACTIVE', family_id=?, nik_enc=?, nik_blind=?, nik_mask=?, birth_date=?, reject_reason=NULL
     WHERE id=?`,
  ).run(targetFamilyId, finalNikEnc, finalNikBlind, finalNikMask, finalBirthDate, id);

  if (targetFamilyId) {
    db.prepare("UPDATE families SET status='ACTIVE' WHERE id=?").run(targetFamilyId);
  }
  db.prepare("INSERT INTO notifications (user_id, tab, title, body, created_at) VALUES (?,?,?,?,?)").run(
    id, "INFO", "Akun disetujui", "Akun Anda telah disetujui Ketua RT dan terhubung ke data keluarga. Akses penuh portal kini terbuka.", Date.now(),
  );
  appendAudit(
    String(req.user!.uid),
    "APPROVE_RESIDENT",
    `resident#${id}`,
    targetFamilyId
      ? `ACTIVE:family#${targetFamilyId}${nikAutoMatched ? ":NIK_MATCHED" : ""}`
      : "ACTIVE",
  );
  res.json({ ok: true, status: "ACTIVE", family_id: targetFamilyId, nik_auto_matched: nikAutoMatched });
});

residentsRouter.patch("/:id/reject", requireRole("ketua"), requirePin, (req: AuthedRequest, res) => {
  const schema = z.object({ reason: z.string().trim().min(1, "Alasan penolakan wajib diisi.") });
  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) return res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Alasan penolakan wajib diisi." });
  const rtCode = getKetuaRt(req.user!.uid);
  const id = Number(req.params.id);
  const u = db.prepare("SELECT id, role, status, rt_code FROM residents WHERE id=?").get(id) as any;
  if (!u) return res.status(404).json({ error: "Warga tidak ditemukan." });
  if ((u.rt_code || "RT.14-RW.13") !== rtCode) return res.status(403).json({ error: "Akses ditolak: warga bukan berasal dari RT Anda." });
  if (u.role === "ketua" || !["MENUNGGU", "PENDING_ACC", "PENDING"].includes(u.status)) {
    return res.status(409).json({ error: "Hanya pengajuan warga yang sedang menunggu yang dapat ditolak." });
  }

  db.transaction(() => {
    db.prepare("UPDATE residents SET status='REJECTED', reject_reason=? WHERE id=?").run(parsed.data.reason, id);
    db.prepare("INSERT INTO notifications (user_id, tab, title, body, created_at) VALUES (?,?,?,?,?)").run(
      id, "ACTION", "Pendaftaran ditolak", `Pengajuan akun Anda ditolak Ketua RT. Alasan: ${parsed.data.reason}`, Date.now(),
    );
    appendAudit(String(req.user!.uid), "REJECT_RESIDENT", `resident#${id}`, "REJECTED");
  })();
  res.json({ ok: true, status: "REJECTED", reject_reason: parsed.data.reason });
});

/** Buka masking NIK/KK: khusus Ketua RT (sisi warga tidak boleh membuka NIK/KK). */
residentsRouter.post("/:id/reveal-nik", requireRole("ketua"), (req: AuthedRequest, res) => {
  const targetId = Number(req.params.id);
  if (!Number.isInteger(targetId) || targetId <= 0) {
    return res.status(400).json({ error: "ID warga tidak valid" });
  }
  const me = db.prepare("SELECT password_hash, email FROM residents WHERE id=?").get(req.user!.uid) as any;
  if (!me) return res.status(401).json({ error: "Pengguna tidak ditemukan" });

  const schema = z.object({ password: z.string().min(1) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Kata sandi wajib diisi" });

  if (!checkPassword(parsed.data.password, me.password_hash)) {
    appendAudit(me.email, "REVEAL_NIK_FAIL", `resident#${targetId}`, "401");
    return res.status(401).json({ error: "Kata sandi salah" });
  }
  // Deteksi pembukaan massal (>5 dalam 2 menit) -> blokir sementara.
  const recent = (db
    .prepare("SELECT COUNT(*) c FROM audit_logs WHERE action='REVEAL_NIK' AND actor=? AND created_at > ?")
    .get(me.email, Date.now() - 2 * 60 * 1000) as any).c;
  if (recent >= 5) {
    appendAudit(me.email, "REVEAL_NIK_BLOCKED", "mass-reveal", "429");
    return res.status(429).json({ error: "Deteksi pembukaan data massal. Jeda sementara + OTP ulang diperlukan." });
  }
  const rtCode = getKetuaRt(req.user!.uid);
  const r = db.prepare("SELECT nik_enc, family_id, status, rt_code FROM residents WHERE id=?").get(targetId) as any;
  if (!r) return res.status(404).json({ error: "Warga tidak ditemukan." });
  if ((r.rt_code || "RT.14-RW.13") !== rtCode) {
    return res.status(403).json({ error: "Akses ditolak: Anda hanya dapat melihat NIK warga RT Anda sendiri." });
  }
  if (r.status !== "ACTIVE") {
    return res.status(400).json({ error: "Fitur Lihat NIK hanya tersedia untuk warga aktif yang telah disetujui." });
  }
  if (!r.nik_enc) {
    appendAudit(me.email, "REVEAL_NIK_ERR", `resident#${targetId}`, "500");
    return res.status(500).json({ error: "Data NIK terenkripsi tidak tersedia pada akun ini." });
  }

  let nik: string;
  try {
    nik = decrypt(r.nik_enc);
  } catch (err) {
    console.error(`[REVEAL_NIK] Gagal mendekripsi NIK resident#${targetId}:`, err);
    appendAudit(me.email, "REVEAL_NIK_ERR", `resident#${targetId}`, "500");
    return res.status(500).json({ error: "Gagal mendekripsi data NIK. Periksa kunci enkripsi server atau integritas data." });
  }
  if (!nik) {
    appendAudit(me.email, "REVEAL_NIK_ERR", `resident#${targetId}`, "500");
    return res.status(500).json({ error: "Hasil dekripsi NIK kosong. Data identitas kemungkinan rusak." });
  }

  const fam = r.family_id ? (db.prepare("SELECT kk_enc FROM families WHERE id=?").get(r.family_id) as any) : null;
  let kk: string | null = null;
  let kkWarning: string | undefined;
  if (fam?.kk_enc) {
    try {
      kk = decrypt(fam.kk_enc);
    } catch (err) {
      console.error(`[REVEAL_NIK] Gagal mendekripsi KK family#${r.family_id}:`, err);
      kkWarning = "No. KK gagal didekripsi";
    }
  }

  appendAudit(me.email, "REVEAL_NIK", `resident#${targetId}`, "OK");
  res.json({ nik, kk, ...(kkWarning ? { kkWarning } : {}), ttl: 60 });
});

/** Detail lengkap seorang warga: anggota keluarga (usia + kategori, tanpa KK), iuran (lunas & belum bayar), pembayaran, kehadiran (hadir saja), & keluhan. */
residentsRouter.get("/:id/detail", requireRole("ketua"), (req: AuthedRequest, res) => {
  const rtCode = getKetuaRt(req.user!.uid);
  const r = db.prepare("SELECT r.*, f.gang, f.head_name FROM residents r LEFT JOIN families f ON f.id=r.family_id WHERE r.id=?").get(Number(req.params.id)) as any;
  if (!r) return res.status(404).json({ error: "Warga tidak ditemukan." });
  if ((r.rt_code || "RT.14-RW.13") !== rtCode) return res.status(403).json({ error: "Akses ditolak: warga bukan berasal dari RT Anda." });
  const fid = r.family_id;
  const allInvoices = fid
    ? (db.prepare("SELECT i.id,i.period,i.amount,i.status,c.name FROM invoices i LEFT JOIN dues_campaigns c ON c.id=i.campaign_id WHERE i.family_id=? ORDER BY i.period DESC LIMIT 48").all(fid) as any[])
    : [];
  const paidCount = allInvoices.filter((i) => i.status === "PAID").length;
  const unpaidInvoices = allInvoices.filter((i) => i.status === "UNPAID" || i.status === "LATE" || i.status === "WAITING");
  const paidInvoices = allInvoices.filter((i) => i.status === "PAID");
  // Tampilkan seluruh tagihan yang belum bayar / menunggu di bagian atas, diikuti riwayat lunas terbaru
  const shownInvoices = [...unpaidInvoices, ...paidInvoices.slice(0, Math.max(8, 16 - unpaidInvoices.length))];

  const payments = fid
    ? db.prepare("SELECT amount,method,status,receipt_code,period,created_at FROM payments WHERE family_id=? ORDER BY created_at DESC LIMIT 15").all(fid)
    : [];
  // Kehadiran: hanya kegiatan yang benar-benar dihadiri (event_checkins)
  const attendance = fid
    ? db.prepare("SELECT e.title,e.date,e.category,ec.method,ec.checked_at FROM event_checkins ec JOIN events e ON e.id=ec.event_id WHERE ec.family_id=? ORDER BY ec.checked_at DESC").all(fid)
    : [];
  const reports = db
    .prepare(
      "SELECT ticket_code,title,category,status,urgency,created_at FROM reports WHERE COALESCE(anonymous,0)=0 AND (reporter_id=? OR (family_id=? AND reporter_id IS NULL)) ORDER BY created_at DESC",
    )
    .all(Number(req.params.id), fid ?? -1);

  // Detail anggota keluarga: gabungkan akun residents, dataset family_members, dan input registrasi — TANPA No. KK
  const memberMap = new Map<string, any>();
  const addMember = (m: {
    id: number;
    full_name: string;
    birth_date: string | null;
    relation: string | null;
    status: string;
    is_head: boolean;
  }) => {
    const key = normalizeName(m.full_name);
    if (!key) return;
    const prev = memberMap.get(key);
    const dob = m.birth_date || prev?.birth_date || null;
    const age = calcAge(dob);
    memberMap.set(key, {
      id: prev?.id || m.id,
      full_name: prev?.full_name || m.full_name,
      birth_date: dob,
      age,
      age_category: ageCategory(age),
      relation: m.relation || prev?.relation || (m.is_head ? "Kepala Keluarga" : "Anggota Keluarga"),
      status: prev?.status === "ACTIVE" ? "ACTIVE" : m.status,
      is_head: Boolean(prev?.is_head || m.is_head),
    });
  };

  if (fid) {
    const famRows = db
      .prepare("SELECT id, full_name, birth_date, status FROM residents WHERE family_id=? ORDER BY id ASC")
      .all(fid) as any[];
    for (const m of famRows) {
      addMember({
        id: m.id,
        full_name: m.full_name,
        birth_date: m.birth_date ?? null,
        relation: null,
        status: m.status,
        is_head: r.head_name ? normalizeName(m.full_name) === normalizeName(r.head_name) : false,
      });
    }
    const regRows = db
      .prepare("SELECT id, full_name, birth_date, relation FROM family_members WHERE family_id=? ORDER BY id ASC")
      .all(fid) as any[];
    for (const m of regRows) {
      addMember({
        id: 100000 + m.id,
        full_name: m.full_name,
        birth_date: m.birth_date ?? null,
        relation: m.relation ?? null,
        status: "TERCATAT",
        is_head: r.head_name ? normalizeName(m.full_name) === normalizeName(r.head_name) : false,
      });
    }
    if (r.head_name) {
      addMember({
        id: 0,
        full_name: r.head_name,
        birth_date: null,
        relation: "Kepala Keluarga",
        status: "TERCATAT",
        is_head: true,
      });
    }
  }
  if (r.family_member_input) {
    addMember({
      id: 0,
      full_name: r.family_member_input,
      birth_date: null,
      relation: "Input Registrasi",
      status: "TERCATAT",
      is_head: false,
    });
  }

  const familyMembers = Array.from(memberMap.values()).sort((a, b) => Number(b.is_head) - Number(a.is_head));
  const resAge = calcAge(r.birth_date);

  res.json({
    resident: {
      id: r.id,
      full_name: r.full_name,
      nickname: r.nickname,
      email: r.email,
      wa: r.wa,
      status: r.status,
      gang: r.gang,
      nik_mask: r.nik_mask,
      address_block: r.address_block,
      birth_date: r.birth_date ?? null,
      age: resAge,
      age_category: ageCategory(resAge),
    },
    family: {
      id: fid ?? null,
      gang: r.gang ?? null,
      head_name: r.head_name ?? null,
      members: familyMembers,
    },
    iuran: {
      paidCount,
      total: allInvoices.length,
      unpaidCount: unpaidInvoices.filter((i) => i.status !== "WAITING").length,
      waitingCount: unpaidInvoices.filter((i) => i.status === "WAITING").length,
      outstandingTotal: unpaidInvoices.filter((i) => i.status !== "WAITING").reduce((a, b) => a + b.amount, 0),
      invoices: shownInvoices,
    },
    payments,
    attendance,
    reports,
  });
});

/** CRUD: aktif/nonaktifkan warga (soft + cabut sesi saat nonaktif). */
residentsRouter.post("/:id/set-status", requireRole("ketua"), requirePin, (req: AuthedRequest, res) => {
  const schema = z.object({ status: z.enum(["ACTIVE", "INACTIVE"]) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Status tidak valid." });
  const rtCode = getKetuaRt(req.user!.uid);
  const id = Number(req.params.id);
  const target = db.prepare("SELECT id, role, rt_code FROM residents WHERE id=?").get(id) as any;
  if (!target) return res.status(404).json({ error: "Warga tidak ditemukan." });
  if ((target.rt_code || "RT.14-RW.13") !== rtCode) return res.status(403).json({ error: "Akses ditolak: warga bukan dari RT Anda." });
  if (target.role === "ketua") return res.status(403).json({ error: "Akun pengurus RT tidak dapat dinonaktifkan dari menu ini." });

  db.transaction(() => {
    db.prepare("UPDATE residents SET status=? WHERE id=?").run(parsed.data.status, id);
    if (parsed.data.status === "INACTIVE") {
      db.prepare("UPDATE sessions SET active=0 WHERE user_id=?").run(id);
    }
    appendAudit(String(req.user!.uid), "SET_RESIDENT_STATUS", `resident#${id}`, parsed.data.status);
  })();
  res.json({ ok: true });
});

/** Hak Hapus / Anonimisasi Data Pribadi Warga Pindah (UU PDP): hapus PII & lampiran, pertahankan integritas saldo kas. */
residentsRouter.post("/:id/erase", requireRole("ketua"), requirePin, (req: AuthedRequest, res) => {
  const schema = z.object({
    reason: z.string().trim().min(5, "Alasan penghapusan data wajib diisi minimal 5 karakter."),
    confirmed: z.literal(true, { errorMap: () => ({ message: "Konfirmasi penghapusan data wajib dicentang." }) }),
  });
  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) return res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Data tidak valid." });

  const rtCode = getKetuaRt(req.user!.uid);
  const id = Number(req.params.id);
  const target = db.prepare("SELECT id, role, family_id, rt_code FROM residents WHERE id=?").get(id) as any;
  if (!target) return res.status(404).json({ error: "Warga tidak ditemukan." });
  if ((target.rt_code || "RT.14-RW.13") !== rtCode) return res.status(403).json({ error: "Akses ditolak: warga bukan dari RT Anda." });
  if (target.role === "ketua") return res.status(403).json({ error: "Data akun pengurus RT tidak dapat dihapus dari menu ini." });

  db.transaction(() => {
    db.prepare(
      `UPDATE residents
       SET full_name=?, nickname=NULL, email=?, wa=NULL, birth_date=NULL, address_block=NULL,
           nik_enc='', nik_blind='', nik_mask='', family_member_input=NULL,
           status='INACTIVE', reject_reason=?
       WHERE id=?`,
    ).run(`Warga Pindah #${id}`, `anon_${id}_${Date.now()}@erased.local`, `Data dihapus (${parsed.data.reason})`, id);
    db.prepare("UPDATE sessions SET active=0 WHERE user_id=?").run(id);
    db.prepare("UPDATE letters SET attachment_data=NULL, attachment_name=NULL, attachment_mime=NULL WHERE requester_id=?").run(id);
    db.prepare("UPDATE reports SET wa=NULL WHERE reporter_id=?").run(id);
    db.prepare("DELETE FROM phone_change_requests WHERE resident_id=?").run(id);

    if (target.family_id) {
      const remainingActive = (
        db.prepare("SELECT COUNT(*) c FROM residents WHERE family_id=? AND status='ACTIVE'").get(target.family_id) as any
      ).c;
      if (remainingActive === 0) {
        db.prepare("UPDATE families SET status='INACTIVE', kk_enc='', kk_blind='', kk_mask='' WHERE id=?").run(target.family_id);
        db.prepare("DELETE FROM family_members WHERE family_id=?").run(target.family_id);
      }
    }
    appendAudit(String(req.user!.uid), "ERASE_RESIDENT_DATA", `resident#${id}`, "ERASED");
  })();

  res.json({ ok: true, message: "Data pribadi warga pindah berhasil dihapus dan dianonimkan sesuai UU PDP." });
});

// ---- Manajemen Kode Undangan RT (disimpan dalam bentuk hash, ditampilkan sekali saat dibuat) ----
residentsRouter.get("/tokens/list", requireRole("ketua"), (req: AuthedRequest, res) => {
  const rtCode = getKetuaRt(req.user!.uid);
  const rows = db
    .prepare("SELECT id, code, code_hash, quota, used, expires_at, revoked, created_at FROM rt_tokens WHERE COALESCE(rt_code,'RT.14-RW.13')=? ORDER BY created_at DESC")
    .all(rtCode) as any[];
  const tokens = rows.map((t) => {
    const label = t.code?.includes("••••") ? t.code : maskInviteCode(t.code ?? "", t.code_hash ?? hashInviteCode(t.code ?? ""));
    return {
      id: t.id,
      code: label,
      quota: t.quota,
      used: t.used,
      expires_at: t.expires_at,
      revoked: t.revoked,
      created_at: t.created_at,
    };
  });
  res.json({ tokens });
});

residentsRouter.post("/tokens", requireRole("ketua"), requirePin, (req: AuthedRequest, res) => {
  const schema = z.object({
    quota: z.number().int().min(1).max(500).default(10),
    days: z.number().int().min(1).max(365).default(30),
    expires_at: z.number().int().optional(),
  });
  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) return res.status(400).json({ error: "Kuota/masa berlaku tidak valid" });

  const rawPart = randomToken(8).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8).padEnd(8, "X");
  const plainCode = `RT-${rawPart}`;
  const codeHash = hashInviteCode(plainCode);
  const maskedLabel = maskInviteCode(plainCode, codeHash);
  const expiresAt = parsed.data.expires_at ?? Date.now() + parsed.data.days * 86400000;

  const rtCode = getKetuaRt(req.user!.uid);
  // Simpan hanya versi tersamar + code_hash di DB; plaintext hanya dikembalikan sekali pada respons ini.
  const info = db
    .prepare("INSERT INTO rt_tokens (code, code_hash, quota, used, expires_at, rt_code, created_at) VALUES (?,?,?,0,?,?,?)")
    .run(maskedLabel, codeHash, parsed.data.quota, expiresAt, rtCode, Date.now());
  appendAudit(String(req.user!.uid), "CREATE_TOKEN", maskedLabel, "OK");
  res.status(201).json({
    id: info.lastInsertRowid,
    code: plainCode,
    masked_code: maskedLabel,
    quota: parsed.data.quota,
    expires_at: expiresAt,
    once: true,
  });
});

residentsRouter.post("/tokens/:id/revoke", requireRole("ketua"), requirePin, (req: AuthedRequest, res) => {
  const rtCode = getKetuaRt(req.user!.uid);
  const tok = db.prepare("SELECT id, COALESCE(rt_code,'RT.14-RW.13') AS rt_code FROM rt_tokens WHERE id=?").get(Number(req.params.id)) as any;
  if (!tok) return res.status(404).json({ error: "Kode undangan tidak ditemukan." });
  if (tok.rt_code !== rtCode) return res.status(403).json({ error: "Akses ditolak: kode undangan bukan milik RT Anda." });
  db.prepare("UPDATE rt_tokens SET revoked=1 WHERE id=?").run(Number(req.params.id));
  appendAudit(String(req.user!.uid), "REVOKE_TOKEN", `token#${req.params.id}`, "OK");
  res.json({ ok: true });
});

// ---- Permintaan Ganti Nomor HP (Verifikasi Tatap Muka RT) ----
residentsRouter.get("/phone-change-requests", requireRole("ketua"), (req: AuthedRequest, res) => {
  const rtCode = getKetuaRt(req.user!.uid);
  const rows = db
    .prepare(
      `SELECT p.*, r.full_name AS resident_name, r.email AS resident_email, r.wa AS current_wa
       FROM phone_change_requests p
       LEFT JOIN residents r ON r.id = p.resident_id
       WHERE COALESCE(r.rt_code, p.rt_code, 'RT.14-RW.13') = ?
       ORDER BY (p.status = 'MENUNGGU_TATAP_MUKA') DESC, p.created_at DESC
       LIMIT 100`,
    )
    .all(rtCode);
  const residents = db
    .prepare("SELECT id, full_name, email, wa FROM residents WHERE status = 'ACTIVE' AND COALESCE(rt_code,'RT.14-RW.13') = ? ORDER BY full_name ASC")
    .all(rtCode);
  res.json({ requests: rows, residents });
});

residentsRouter.patch("/phone-change-requests/:id/approve", requireRole("ketua"), requirePin, (req: AuthedRequest, res) => {
  const schema = z.object({ resident_id: z.number().int().positive().optional() });
  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) return res.status(400).json({ error: "Data resident_id tidak valid" });

  const id = Number(req.params.id);
  const reqRow = db.prepare("SELECT * FROM phone_change_requests WHERE id=?").get(id) as any;
  if (!reqRow) return res.status(404).json({ error: "Permintaan ganti nomor HP tidak ditemukan" });
  if (reqRow.status !== "MENUNGGU_TATAP_MUKA") {
    return res.status(409).json({ error: "Permintaan ini sudah diproses sebelumnya" });
  }

  const targetResidentId = parsed.data.resident_id ?? reqRow.resident_id;
  if (!targetResidentId) {
    return res.status(400).json({ error: "Pilih akun warga yang akan diperbarui nomor HP-nya" });
  }
  const resRow = db.prepare("SELECT id, full_name, wa FROM residents WHERE id=?").get(targetResidentId) as any;
  if (!resRow) return res.status(404).json({ error: "Akun warga tidak ditemukan" });

  const now = Date.now();
  db.prepare("UPDATE residents SET wa = ? WHERE id = ?").run(reqRow.new_phone, targetResidentId);
  db.prepare(
    "UPDATE phone_change_requests SET status='DISETUJUI', resident_id=?, old_phone=COALESCE(old_phone, ?), resolved_at=?, resolved_by=? WHERE id=?",
  ).run(targetResidentId, resRow.wa ?? null, now, String(req.user!.uid), id);

  db.prepare("INSERT INTO notifications (user_id, tab, title, body, created_at) VALUES (?,?,?,?,?)").run(
    targetResidentId,
    "INFO",
    "Nomor HP diperbarui",
    `Pengajuan ganti nomor HP Anda telah diverifikasi tatap muka dan disetujui Ketua RT (${reqRow.new_phone}).`,
    now,
  );
  appendAudit(String(req.user!.uid), "APPROVE_PHONE_CHANGE", `phone_req#${id}`, `resident#${targetResidentId}`);
  res.json({ ok: true, status: "DISETUJUI", resident_id: targetResidentId, new_phone: reqRow.new_phone });
});

residentsRouter.patch("/phone-change-requests/:id/reject", requireRole("ketua"), requirePin, (req: AuthedRequest, res) => {
  const schema = z.object({ reason: z.string().trim().min(1, "Alasan penolakan wajib diisi") });
  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Alasan penolakan wajib diisi" });
  }

  const id = Number(req.params.id);
  const reqRow = db.prepare("SELECT * FROM phone_change_requests WHERE id=?").get(id) as any;
  if (!reqRow) return res.status(404).json({ error: "Permintaan ganti nomor HP tidak ditemukan" });
  if (reqRow.status !== "MENUNGGU_TATAP_MUKA") {
    return res.status(409).json({ error: "Permintaan ini sudah diproses sebelumnya" });
  }

  const now = Date.now();
  db.prepare(
    "UPDATE phone_change_requests SET status='DITOLAK', reject_reason=?, resolved_at=?, resolved_by=? WHERE id=?",
  ).run(parsed.data.reason, now, String(req.user!.uid), id);

  if (reqRow.resident_id) {
    db.prepare("INSERT INTO notifications (user_id, tab, title, body, created_at) VALUES (?,?,?,?,?)").run(
      reqRow.resident_id,
      "ACTION",
      "Pengajuan ganti nomor HP ditolak",
      `Pengajuan ganti nomor HP ditolak Ketua RT. Alasan: ${parsed.data.reason}`,
      now,
    );
  }
  appendAudit(String(req.user!.uid), "REJECT_PHONE_CHANGE", `phone_req#${id}`, "DITOLAK");
  res.json({ ok: true, status: "DITOLAK", reject_reason: parsed.data.reason });
});
