import { Router } from "express";
import { z } from "zod";
import { db } from "../db.ts";
import { randomToken } from "../crypto.ts";
import { appendAudit } from "../chain.ts";
import { authenticate, requireRole, requireActive, requireWarga, type AuthedRequest } from "../middleware.ts";
import { requirePin } from "../pin.ts";
import { evaluateReportsOnTime } from "../wargaMetrics.ts";
import { validateImageDataUrl, validateAttachmentStrict } from "../upload.ts";
import { idempotencyGuard, isRapidDuplicate } from "../idempotency.ts";

export const servicesRouter = Router();
servicesRouter.use(authenticate);

const SLA_HOURS: Record<string, number> = { DARURAT: 24, TINGGI: 48, SEDANG: 72, RENDAH: 168 };
const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
const ALLOWED_ATTACHMENT_MIMES = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);
const MAX_ATTACHMENT_BYTES = 2 * 1024 * 1024; // 2 MB
const TARGET_LETTER_WORKING_DAYS = 3;

function rtProfile() {
  return (db.prepare("SELECT * FROM rt_profile WHERE id=1").get() as any) ?? {
    rt: "14",
    rw: "13",
    kelurahan: "Sidotopo Wetan",
    kecamatan: "Kenjeran",
    kota: "Surabaya",
  };
}

function defaultRtCode() {
  const p = rtProfile();
  return `RT.${p.rt}-RW.${p.rw}`;
}

function getUserRtCode(uid: number): string {
  const row = db.prepare("SELECT rt_code FROM residents WHERE id=?").get(uid) as { rt_code?: string | null } | undefined;
  return (row?.rt_code && row.rt_code.trim()) ? row.rt_code.trim() : defaultRtCode();
}

function getResidentAddress(uid: number): { full_name: string; address: string; family_id: number | null; rt_code: string; members: string[] } {
  const me = db.prepare("SELECT id, full_name, family_id, address_block, rt_code FROM residents WHERE id=?").get(uid) as any;
  const prof = rtProfile();
  const fam = me?.family_id ? (db.prepare("SELECT id, gang, head_name FROM families WHERE id=?").get(me.family_id) as any) : null;
  const rtCode = (me?.rt_code && String(me.rt_code).trim()) ? String(me.rt_code).trim() : defaultRtCode();
  const baseAddr = [me?.address_block || fam?.gang || "Lingkungan RT", rtCode.replace(".", " ").replace("-", " / "), prof.kelurahan ? `Kel. ${prof.kelurahan}` : null, prof.kota]
    .filter(Boolean)
    .join(", ");

  const memberSet = new Map<string, string>();
  if (me?.full_name) memberSet.set(String(me.full_name).trim().toLowerCase(), String(me.full_name).trim());
  if (fam?.head_name) {
    const k = String(fam.head_name).trim().toLowerCase();
    if (!memberSet.has(k)) memberSet.set(k, String(fam.head_name).trim());
  }
  if (me?.family_id) {
    const famRows = db.prepare("SELECT full_name FROM residents WHERE family_id=? AND status='ACTIVE' ORDER BY id ASC").all(me.family_id) as Array<{ full_name: string }>;
    for (const r of famRows) {
      const k = String(r.full_name ?? "").trim().toLowerCase();
      if (k && !memberSet.has(k)) memberSet.set(k, String(r.full_name).trim());
    }
  }
  return {
    full_name: me?.full_name ?? "",
    address: baseAddr,
    family_id: me?.family_id ?? null,
    rt_code: rtCode,
    members: Array.from(memberSet.values()),
  };
}

/** Hitung hari kerja (Senin–Jumat) antara startMs dan endMs. */
function countWorkingDays(startMs: number, endMs: number): number {
  if (!startMs || endMs <= startMs) return 0;
  const start = new Date(startMs);
  const end = new Date(endMs);
  const cur = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const last = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  if (cur.getTime() === last.getTime()) {
    const day = cur.getDay();
    return day === 0 || day === 6 ? 0 : 1;
  }
  let count = 0;
  while (cur < last) {
    cur.setDate(cur.getDate() + 1);
    const day = cur.getDay();
    if (day !== 0 && day !== 6) count++;
  }
  return count;
}

function validateAttachment(
  name?: string | null,
  mime?: string | null,
  data?: string | null,
) {
  return validateAttachmentStrict(name, mime, data);
}

function maskApplicantName(name: string | null | undefined): string {
  const clean = String(name ?? "").trim();
  if (!clean) return "***";
  return clean
    .split(/\s+/)
    .map((part) => (part.length <= 1 ? "*" : part.length === 2 ? `${part[0]}*` : `${part.slice(0, 2)}${"*".repeat(Math.min(6, part.length - 2))}`))
    .join(" ");
}

function enrichLetter(row: any, includeLogs = true) {
  const endMs =
    row.status === "TERBIT" && row.issued_at
      ? row.issued_at
      : row.status === "DITOLAK" && row.rejected_at
        ? row.rejected_at
        : row.status === "DICABUT" && row.issued_at
          ? row.issued_at
          : Date.now();
  const workingDays = countWorkingDays(row.created_at, endMs);
  const logs = includeLogs
    ? db.prepare("SELECT id,status,note,actor_name,created_at FROM letter_logs WHERE letter_id=? ORDER BY created_at ASC, id ASC").all(row.id)
    : undefined;
  const { attachment_data, ...safe } = row;
  return {
    ...safe,
    has_attachment: Boolean(attachment_data),
    working_days: workingDays,
    target_working_days: TARGET_LETTER_WORKING_DAYS,
    within_target: workingDays <= TARGET_LETTER_WORKING_DAYS,
    ...(logs ? { logs } : {}),
  };
}

function notifyKetuaOfRt(rtCode: string, title: string, body: string) {
  db.prepare(
    "INSERT INTO notifications (user_id,tab,title,body,created_at) SELECT id,'ACTION',?,?,? FROM residents WHERE role='ketua' AND (rt_code=? OR rt_code IS NULL)",
  ).run(title, body, Date.now(), rtCode);
}

function nextUniqueLetterNumber(code: string, rtCode: string, issuedAtMs: number): string {
  const d = new Date(issuedAtMs);
  const year = d.getFullYear();
  const month = ROMAN[d.getMonth() + 1];
  const existing = db
    .prepare("SELECT number FROM letters WHERE number IS NOT NULL AND number LIKE ?")
    .all(`%/${year}`) as Array<{ number: string }>;
  let maxSeq = 0;
  for (const row of existing) {
    const first = Number(String(row.number).split("/")[0]);
    if (Number.isFinite(first) && first > maxSeq) maxSeq = first;
  }
  let seq = maxSeq + 1;
  while (true) {
    const candidate = `${String(seq).padStart(3, "0")}/${code}/${rtCode}/${month}/${year}`;
    const clash = db.prepare("SELECT id FROM letters WHERE number=?").get(candidate);
    if (!clash) return candidate;
    seq++;
  }
}

// ================= LAPORAN WARGA (TERPADU) =================

servicesRouter.post("/reports", requireActive, idempotencyGuard, (req: AuthedRequest, res) => {
  const schema = z.object({
    kind: z.enum(["KELUHAN", "LAPORAN"]).default("LAPORAN"),
    category: z.string().min(1, "Kategori aduan wajib dipilih."),
    urgency: z.enum(["RENDAH", "SEDANG", "TINGGI", "DARURAT"]),
    title: z.string().trim().min(5, "Judul minimal 5 karakter."),
    chronology: z.string().trim().min(10, "Kronologi minimal 10 karakter."),
    location: z.string().trim().min(3, "Lokasi wajib diisi."),
    incident_at: z.string().optional(),
    photo: z.string().optional(),
    anonymous: z.boolean().default(false),
    case_details: z.record(z.string()).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Data laporan tidak valid" });
  const d = parsed.data;
  if (isRapidDuplicate(req.user!.uid, "create_report", { title: d.title, chronology: d.chronology, location: d.location })) {
    return res.status(409).json({ error: "Laporan yang sama baru saja terkirim. Periksa riwayat laporan Anda." });
  }
  const imgCheck = validateImageDataUrl(d.photo, { required: false, fieldLabel: "Foto bukti" });
  if (!imgCheck.ok) return res.status(400).json({ error: imgCheck.error });
  const me = db.prepare("SELECT family_id, wa, rt_code FROM residents WHERE id=?").get(req.user!.uid) as any;
  // Anonim: JANGAN simpan nomor WA; non-anonim: ambil otomatis dari database RT (bukan input bebas).
  const savedWa = d.anonymous ? null : (me?.wa ?? null);
  const ticket = "TKT-" + randomToken(4).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  const slaDue = Date.now() + (SLA_HOURS[d.urgency] ?? 72) * 3600 * 1000;
  const now = Date.now();
  const caseJson = d.case_details && Object.keys(d.case_details).length > 0 ? JSON.stringify(d.case_details) : null;
  const info = db
    .prepare(
      `INSERT INTO reports (ticket_code,kind,category,urgency,title,chronology,location,incident_at,wa,photo,anonymous,family_id,reporter_id,status,sla_due_at,case_details,created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?, 'TERKIRIM', ?, ?, ?)`,
    )
    .run(
      ticket,
      "LAPORAN",
      d.category,
      d.urgency,
      d.title,
      d.chronology,
      d.location,
      d.incident_at || null,
      savedWa,
      imgCheck.data,
      d.anonymous ? 1 : 0,
      me?.family_id ?? null,
      req.user!.uid,
      slaDue,
      caseJson,
      now,
    );
  db.prepare("INSERT INTO report_timelines (report_id,status,note,photo,created_at) VALUES (?,?,?,?,?)").run(
    info.lastInsertRowid,
    "TERKIRIM",
    "Laporan diterima sistem dan menunggu dibaca Ketua RT.",
    imgCheck.data,
    now,
  );
  appendAudit(String(req.user!.uid), "CREATE_REPORT", ticket, d.urgency);
  res.status(201).json({ ok: true, ticket_code: ticket });
});

servicesRouter.get("/reports/mine", requireWarga, (req: AuthedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT id,ticket_code,title,category,urgency,status,location,pj,estimated_done_at,read_at,anonymous,created_at,closed_at,sla_due_at
       FROM reports WHERE reporter_id=? ORDER BY created_at DESC`,
    )
    .all(req.user!.uid) as any[];
  const evalRes = evaluateReportsOnTime(rows);
  res.json({
    reports: evalRes.items,
    onTimeCount: evalRes.onTimeCount,
    totalEligible: evalRes.totalEligible,
    onTimePct: evalRes.percentage,
  });
});

servicesRouter.get("/reports/track/:code", (req: AuthedRequest, res) => {
  const r = db.prepare("SELECT * FROM reports WHERE ticket_code=?").get(req.params.code) as any;
  if (!r) return res.status(404).json({ error: "Kode tiket tidak ditemukan" });
  // Proteksi IDOR antar-warga & antar-RT: hanya pelapor sendiri atau Ketua RT di RT yang sama yang boleh membuka detail tiket.
  if (req.user!.role === "ketua") {
    const ketuaRt = getUserRtCode(req.user!.uid);
    const repRt = (r.rt_code && String(r.rt_code).trim()) ? String(r.rt_code).trim() : defaultRtCode();
    if (repRt !== ketuaRt) return res.status(403).json({ error: "Akses ditolak: aduan bukan dari RT Anda." });
  } else {
    if (r.reporter_id !== req.user!.uid) {
      return res.status(403).json({ error: "Anda tidak memiliki izin untuk melihat detail aduan warga lain." });
    }
  }
  const timeline = db
    .prepare("SELECT status,note,photo,created_at FROM report_timelines WHERE report_id=? ORDER BY created_at ASC, id ASC")
    .all(r.id);

  // WA & identitas pelapor HANYA terlihat oleh Ketua RT bila laporan TIDAK anonim.
  const canSeeReporter = req.user?.role === "ketua" && !r.anonymous;
  let reporterName: string | null = null;
  let reporterWa: string | null = null;
  if (canSeeReporter) {
    const rep = r.reporter_id
      ? (db.prepare("SELECT full_name, wa FROM residents WHERE id=?").get(r.reporter_id) as any)
      : null;
    reporterName = rep?.full_name ?? null;
    reporterWa = r.wa ?? rep?.wa ?? null;
  }

  let parsedCaseDetails: Record<string, string> | null = null;
  if (r.case_details) {
    try {
      parsedCaseDetails = JSON.parse(r.case_details);
    } catch {
      parsedCaseDetails = null;
    }
  }

  res.json({
    report: {
      id: r.id,
      ticket_code: r.ticket_code,
      title: r.title,
      category: r.category,
      urgency: r.urgency,
      kind: r.kind,
      status: r.status,
      pj: r.pj,
      pj_wa: r.pj_wa,
      location: r.location,
      chronology: r.chronology,
      supports: r.supports,
      incident_at: r.incident_at,
      photo: r.photo,
      case_details: parsedCaseDetails,
      read_at: r.read_at ?? null,
      estimated_done_at: r.estimated_done_at ?? null,
      wa: reporterWa,
      reporter_name: reporterName,
      anonymous: Boolean(r.anonymous),
      sla_due_at: r.sla_due_at,
      created_at: r.created_at,
      closed_at: r.closed_at,
    },
    timeline,
  });
});

servicesRouter.post("/reports/:id/support", requireActive, (req, res) => {
  db.prepare("UPDATE reports SET supports = supports + 1 WHERE id=?").run(Number(req.params.id));
  res.json({ ok: true });
});

servicesRouter.get("/reports", requireRole("ketua"), (req: AuthedRequest, res) => {
  const status = String(req.query.status ?? "");
  const rtCode = getUserRtCode(req.user!.uid);
  const now = Date.now();
  const rows = db
    .prepare(
      `SELECT * FROM reports WHERE COALESCE(rt_code,'RT.14-RW.13')=? ${status ? "AND status=?" : ""} ORDER BY created_at DESC`,
    )
    .all(rtCode, ...(status ? [status] : [])) as any[];
  const evalMap = new Map(evaluateReportsOnTime(rows, now).items.map((x) => [x.id, x]));
  const tlStmt = db.prepare(
    "SELECT status, note, photo, created_at FROM report_timelines WHERE report_id=? ORDER BY created_at DESC, id DESC",
  );
  const repStmt = db.prepare("SELECT full_name FROM residents WHERE id=?");

  const enriched = rows.map((r) => {
    const total = (r.sla_due_at ?? now) - r.created_at;
    const elapsed = now - r.created_at;
    const ratio = total > 0 ? elapsed / total : 1;
    let slaState: "GREEN" | "AMBER" | "RED" = "GREEN";
    if (r.status !== "SELESAI") {
      if (ratio >= 1 || elapsed > 7 * 86_400_000) slaState = "RED";
      else if (ratio >= 0.75 || elapsed > 5 * 86_400_000) slaState = "AMBER";
    }
    const tls = tlStmt.all(r.id) as Array<{ status: string; note: string | null; photo: string | null; created_at: number }>;
    const latest = tls[0] ?? null;
    const hasFinalPhoto = tls.some((t) => t.status === "SELESAI" && Boolean(t.photo)) || Boolean(r.photo);
    const ev = evalMap.get(r.id);
    const reporter = !r.anonymous && r.reporter_id ? (repStmt.get(r.reporter_id) as { full_name?: string } | undefined) : undefined;
    // Pastikan laporan anonim TIDAK membocorkan identitas apa pun (WA, nama, reporter_id, family_id) bahkan ke Ketua RT.
    return {
      ...r,
      reporter_id: r.anonymous ? null : r.reporter_id,
      family_id: r.anonymous ? null : r.family_id,
      wa: r.anonymous ? null : r.wa,
      reporter_name: r.anonymous ? null : (reporter?.full_name ?? null),
      slaState,
      duration_days: ev?.duration_days ?? 0,
      on_time_7d: ev?.on_time_7d ?? false,
      is_late_7d: r.status !== "SELESAI" && (now - r.created_at) > 7 * 86_400_000,
      latest_note: latest?.note ?? null,
      latest_at: latest?.created_at ?? r.created_at,
      timeline_count: tls.length,
      has_final_photo: hasFinalPhoto,
    };
  });
  res.json({ reports: enriched });
});

function notifyReporter(reportId: number, title: string, body: string) {
  const r = db.prepare("SELECT reporter_id FROM reports WHERE id=?").get(reportId) as any;
  if (r?.reporter_id) {
    db.prepare("INSERT INTO notifications (user_id,tab,title,body,created_at) VALUES (?,?,?,?,?)").run(
      r.reporter_id,
      "INFO",
      title,
      body,
      Date.now(),
    );
  }
}

/** Tahap 2: Ketua RT menandai laporan sudah dibaca. */
servicesRouter.post("/reports/:id/read", requireRole("ketua"), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const r = db.prepare("SELECT id, ticket_code, status, read_at FROM reports WHERE id=?").get(id) as any;
  if (!r) return res.status(404).json({ error: "Laporan tidak ditemukan" });
  const now = Date.now();
  const nextStatus = r.status === "TERKIRIM" ? "DIBACA" : r.status;
  db.prepare("UPDATE reports SET status=?, read_at=COALESCE(read_at, ?) WHERE id=?").run(nextStatus, now, id);
  if (!r.read_at) {
    db.prepare("INSERT INTO report_timelines (report_id,status,note,created_at) VALUES (?,?,?,?)").run(
      id,
      "DIBACA",
      "Laporan telah dibaca oleh Ketua RT.",
      now,
    );
    notifyReporter(id, "Laporan dibaca Ketua RT", `Tiket ${r.ticket_code} telah dibaca oleh Ketua RT.`);
    appendAudit(String(req.user!.uid), "READ_REPORT", r.ticket_code, "DIBACA");
  }
  res.json({ ok: true, status: nextStatus });
});

/** Tahap 3: Ketua RT menetapkan PJ + estimasi tanggal selesai. */
servicesRouter.post("/reports/:id/assign", requireRole("ketua"), (req: AuthedRequest, res) => {
  const schema = z.object({
    pj: z.string().min(2, "Nama PJ wajib diisi"),
    pj_wa: z.string().optional(),
    estimated_done_at: z.string().min(8, "Estimasi tanggal selesai wajib diisi"),
    note: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Nama PJ & estimasi selesai wajib diisi" });
  const id = Number(req.params.id);
  const r = db.prepare("SELECT id, ticket_code, read_at FROM reports WHERE id=?").get(id) as any;
  if (!r) return res.status(404).json({ error: "Laporan tidak ditemukan" });
  const now = Date.now();
  if (!r.read_at) {
    db.prepare("UPDATE reports SET read_at=? WHERE id=?").run(now - 1000, id);
    db.prepare("INSERT INTO report_timelines (report_id,status,note,created_at) VALUES (?,?,?,?)").run(
      id,
      "DIBACA",
      "Laporan telah dibaca oleh Ketua RT.",
      now - 1000,
    );
  }
  db.prepare("UPDATE reports SET status='DIPROSES', pj=?, pj_wa=?, estimated_done_at=? WHERE id=?").run(
    parsed.data.pj,
    parsed.data.pj_wa ?? null,
    parsed.data.estimated_done_at,
    id,
  );
  db.prepare("INSERT INTO report_timelines (report_id,status,note,created_at) VALUES (?,?,?,?)").run(
    id,
    "DIPROSES",
    `Ditangani oleh: ${parsed.data.pj} · Estimasi selesai: ${parsed.data.estimated_done_at}${parsed.data.note ? " — " + parsed.data.note : ""}`,
    now,
  );
  notifyReporter(
    id,
    "Laporan Anda sedang diproses",
    `Tiket ${r.ticket_code} ditangani oleh ${parsed.data.pj} (estimasi selesai ${parsed.data.estimated_done_at}).`,
  );
  appendAudit(String(req.user!.uid), "ASSIGN_REPORT", r.ticket_code, parsed.data.pj);
  res.json({ ok: true });
});

servicesRouter.post("/reports/:id/progress", requireRole("ketua"), (req: AuthedRequest, res) => {
  const schema = z.object({ note: z.string().min(2), photo: z.string().optional() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Catatan progres wajib diisi" });
  const imgCheck = validateImageDataUrl(parsed.data.photo, { required: false, fieldLabel: "Foto bukti progres" });
  if (!imgCheck.ok) return res.status(400).json({ error: imgCheck.error });
  const id = Number(req.params.id);
  const r = db.prepare("SELECT ticket_code FROM reports WHERE id=?").get(id) as any;
  db.prepare("INSERT INTO report_timelines (report_id,status,note,photo,created_at) VALUES (?,?,?,?,?)").run(
    id,
    "DIPROSES",
    parsed.data.note,
    imgCheck.data,
    Date.now(),
  );
  notifyReporter(id, "Ada progres penanganan", parsed.data.note);
  appendAudit(String(req.user!.uid), "REPORT_PROGRESS", r?.ticket_code ?? `report#${id}`, "OK");
  res.json({ ok: true });
});

// Direktori pengurus / seksi
servicesRouter.get("/committee", requireRole("ketua"), (_req, res) => {
  res.json({ committee: db.prepare("SELECT id,name,role,wa FROM committee WHERE active=1 ORDER BY id").all() });
});
servicesRouter.post("/committee", requireRole("ketua"), (req: AuthedRequest, res) => {
  const schema = z.object({ name: z.string().min(2), role: z.string().min(2), wa: z.string().optional() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Nama & peran wajib" });
  db.prepare("INSERT INTO committee (name,role,wa,active,created_at) VALUES (?,?,?,1,?)").run(
    parsed.data.name,
    parsed.data.role,
    parsed.data.wa ?? null,
    Date.now(),
  );
  res.status(201).json({ ok: true });
});

servicesRouter.post("/reports/:id/close", requireRole("ketua"), requirePin, (req: AuthedRequest, res) => {
  const schema = z.object({ decision: z.string().min(3), photo: z.string().min(5, "Foto bukti selesai wajib dilampirkan") });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Pernyataan keputusan & foto akhir wajib diisi" });
  const imgCheck = validateImageDataUrl(parsed.data.photo, { required: true, fieldLabel: "Foto kondisi akhir" });
  if (!imgCheck.ok) return res.status(400).json({ error: imgCheck.error });
  const id = Number(req.params.id);
  const now = Date.now();
  db.prepare("UPDATE reports SET status='SELESAI', closed_at=? WHERE id=?").run(now, id);
  db.prepare("INSERT INTO report_timelines (report_id,status,note,photo,created_at) VALUES (?,?,?,?,?)").run(
    id,
    "SELESAI",
    parsed.data.decision,
    imgCheck.data,
    now,
  );
  const rc = db.prepare("SELECT ticket_code FROM reports WHERE id=?").get(id) as any;
  notifyReporter(id, "Laporan Anda selesai ditangani", `Tiket ${rc?.ticket_code ?? id}: ${parsed.data.decision}`);
  appendAudit(String(req.user!.uid), "CLOSE_REPORT", rc?.ticket_code ?? `report#${id}`, "SELESAI");
  res.json({ ok: true });
});

// ================= ASPIRASI (ANONIM, 1x SETUJU PER WARGA) =================

servicesRouter.post("/aspirations", requireActive, (req: AuthedRequest, res) => {
  const schema = z.object({
    category: z.string().min(1),
    scope: z.enum(["PRIBADI", "GANG", "RT"]),
    title: z.string().trim().min(5, "Judul minimal 5 karakter."),
    background: z.string().trim().min(10, "Latar belakang minimal 10 karakter."),
    solution: z.string().trim().min(10, "Rumusan solusi minimal 10 karakter."),
    benefit: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Data aspirasi tidak valid" });
  const d = parsed.data;
  const me = db.prepare("SELECT family_id FROM residents WHERE id=?").get(req.user!.uid) as any;
  const info = db
    .prepare(
      `INSERT INTO aspirations (category,scope,title,background,solution,benefit,wa,anonymous,family_id,author_id,status,created_at)
       VALUES (?,?,?,?,?,?,NULL,1,?,?, 'DITAMPUNG', ?)`,
    )
    .run(d.category, d.scope, d.title, d.background, d.solution, d.benefit ?? null, me?.family_id ?? null, req.user!.uid, Date.now());
  appendAudit(String(req.user!.uid), "CREATE_ASPIRATION", d.title, d.scope);
  res.status(201).json({ ok: true, id: info.lastInsertRowid });
});

servicesRouter.get("/aspirations", requireWarga, (req: AuthedRequest, res) => {
  const me = db.prepare("SELECT family_id FROM residents WHERE id=?").get(req.user!.uid) as any;
  const rows = db
    .prepare(
      "SELECT id,category,scope,title,background,solution,benefit,status,supports,agenda_event_id,author_id,family_id,response_note,updated_at,created_at FROM aspirations ORDER BY supports DESC, created_at DESC",
    )
    .all() as any[];
  const mySupports = new Set(
    (db.prepare("SELECT aspiration_id FROM aspiration_supports WHERE user_id=?").all(req.user!.uid) as Array<{ aspiration_id: number }>).map(
      (s) => s.aspiration_id,
    ),
  );
  // Jangan pernah kembalikan author_id atau family_id agar tetap anonim di papan warga.
  const aspirations = rows.map((a) => {
    const isMine =
      a.author_id != null
        ? a.author_id === req.user!.uid
        : me?.family_id != null && a.family_id === me.family_id;
    return {
      id: a.id,
      category: a.category,
      scope: a.scope,
      title: a.title,
      background: a.background,
      solution: a.solution,
      benefit: a.benefit,
      status: a.status,
      supports: a.supports,
      agenda_event_id: a.agenda_event_id,
      response_note: a.response_note ?? null,
      updated_at: a.updated_at ?? null,
      created_at: a.created_at,
      is_mine: Boolean(isMine),
      has_supported: mySupports.has(a.id),
    };
  });
  res.json({ aspirations });
});

servicesRouter.post("/aspirations/:id/support", requireActive, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const asp = db.prepare("SELECT id, title, author_id, family_id, supports FROM aspirations WHERE id=?").get(id) as any;
  if (!asp) return res.status(404).json({ error: "Aspirasi tidak ditemukan" });
  const me = db.prepare("SELECT family_id FROM residents WHERE id=?").get(req.user!.uid) as any;
  const isMine =
    asp.author_id != null
      ? asp.author_id === req.user!.uid
      : me?.family_id != null && asp.family_id === me.family_id;
  if (isMine) {
    return res.status(403).json({ error: "Anda tidak dapat memberikan tanda setuju pada aspirasi milik Anda sendiri." });
  }
  const existing = db
    .prepare("SELECT 1 FROM aspiration_supports WHERE aspiration_id=? AND user_id=?")
    .get(id, req.user!.uid);
  if (existing) {
    return res.status(409).json({ error: "Anda sudah menyetujui aspirasi ini sebelumnya." });
  }
  db.prepare("INSERT INTO aspiration_supports (aspiration_id, user_id, created_at) VALUES (?,?,?)").run(id, req.user!.uid, Date.now());
  db.prepare("UPDATE aspirations SET supports = supports + 1 WHERE id=?").run(id);
  appendAudit(String(req.user!.uid), "SUPPORT_ASPIRATION", asp.title, "SETUJU");
  res.json({ ok: true, supports: Number(asp.supports ?? 0) + 1 });
});

servicesRouter.post("/aspirations/:id/status", requireRole("ketua"), (req: AuthedRequest, res) => {
  const schema = z.object({ status: z.enum(["DITAMPUNG", "DIBAHAS", "DIADOPSI", "DIARSIPKAN"]), note: z.string().optional() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Status tidak valid" });
  const id = Number(req.params.id);
  const now = Date.now();
  const cleanNote = parsed.data.note?.trim() || null;
  db.prepare("UPDATE aspirations SET status=?, response_note=COALESCE(?, response_note), updated_at=? WHERE id=?").run(
    parsed.data.status,
    cleanNote,
    now,
    id,
  );
  const a = db.prepare("SELECT family_id, author_id, title FROM aspirations WHERE id=?").get(id) as any;
  const statusLabelMap: Record<string, string> = {
    DITAMPUNG: "Belum Ditindaklanjuti",
    DIBAHAS: "Dibahas Rapat",
    DIADOPSI: "Diadopsi RT",
    DIARSIPKAN: "Diarsipkan",
  };
  const statusHuman = statusLabelMap[parsed.data.status] ?? parsed.data.status;
  if (a?.author_id) {
    db.prepare("INSERT INTO notifications (user_id,tab,title,body,created_at) VALUES (?,?,?,?,?)").run(
      a.author_id,
      "INFO",
      `Aspirasi: ${statusHuman}`,
      `"${a.title}"${cleanNote ? " — " + cleanNote : ""}`,
      now,
    );
  } else if (a?.family_id) {
    db.prepare("INSERT INTO notifications (user_id,tab,title,body,created_at) SELECT id,'INFO',?,?,? FROM residents WHERE family_id=?").run(
      `Aspirasi: ${statusHuman}`,
      `"${a.title}"${cleanNote ? " — " + cleanNote : ""}`,
      now,
      a.family_id,
    );
  }
  appendAudit(String(req.user!.uid), "UPDATE_ASPIRATION", a?.title ?? `asp#${id}`, parsed.data.status);
  res.json({ ok: true });
});

// ================= SURAT RESMI (WARGA & KETUA RT) =================

/** Konteks formulir surat warga: nama & alamat otomatis dari DB + daftar anggota KK sendiri. */
servicesRouter.get("/letters/form-context", requireWarga, (req: AuthedRequest, res) => {
  const info = getResidentAddress(req.user!.uid);
  res.json({
    me: { full_name: info.full_name, address: info.address, rt_code: info.rt_code },
    members: info.members,
  });
});

servicesRouter.post("/letters", requireActive, (req: AuthedRequest, res) => {
  const schema = z.object({
    code: z.enum(["SPeng", "SKet", "SR"]).default("SKet"),
    type: z.string().trim().min(2, "Jenis surat wajib dipilih."),
    applicant_name: z.string().trim().optional(),
    purpose: z.string().trim().min(5, "Keperluan wajib diisi minimal 5 karakter."),
    needed_date: z.string().optional(),
    notes: z.string().optional(),
    attachment_name: z.string().optional().nullable(),
    attachment_mime: z.string().optional().nullable(),
    attachment_data: z.string().optional().nullable(),
    data_confirmed: z.boolean().refine((v) => v === true, "Anda wajib mencentang pernyataan bahwa data ini benar."),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Data surat tidak valid" });
  const d = parsed.data;

  const ctx = getResidentAddress(req.user!.uid);
  const chosenApplicant = (d.applicant_name && d.applicant_name.trim()) ? d.applicant_name.trim() : ctx.full_name;
  if (!chosenApplicant) return res.status(400).json({ error: "Nama pemohon tidak ditemukan di database." });
  // Pastikan nama pemohon adalah diri sendiri atau anggota KK sendiri.
  const memberMatches = ctx.members.some((m) => m.toLowerCase() === chosenApplicant.toLowerCase());
  if (!memberMatches) {
    return res.status(403).json({ error: "Surat hanya dapat diajukan untuk diri sendiri atau anggota KK Anda." });
  }

  const att = validateAttachment(d.attachment_name, d.attachment_mime, d.attachment_data);
  if (!att.ok) return res.status(400).json({ error: att.error });

  const now = Date.now();
  const info = db
    .prepare(
      `INSERT INTO letters (code,type,applicant_name,applicant_address,family_id,requester_id,rt_code,purpose,needed_date,notes,format,attachment_name,attachment_mime,attachment_data,data_confirmed,status,created_at,updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?, 'FISIK', ?,?,?, 1, 'DIAJUKAN', ?, ?)`,
    )
    .run(
      d.code,
      d.type,
      chosenApplicant,
      ctx.address,
      ctx.family_id,
      req.user!.uid,
      ctx.rt_code,
      d.purpose,
      d.needed_date || null,
      d.notes?.trim() || null,
      att.name,
      att.mime,
      att.data,
      now,
      now,
    );
  const letterId = Number(info.lastInsertRowid);
  db.prepare("INSERT INTO letter_logs (letter_id,status,note,actor_name,created_at) VALUES (?,?,?,?,?)").run(
    letterId,
    "DIAJUKAN",
    `Pengajuan ${d.type} untuk ${chosenApplicant} diterima sistem.`,
    ctx.full_name,
    now,
  );
  db.prepare("INSERT INTO notifications (user_id,tab,title,body,created_at) VALUES (?,?,?,?,?)").run(
    req.user!.uid,
    "INFO",
    "Pengajuan surat dikirim",
    `${d.type} telah diajukan dan menunggu pemeriksaan Ketua RT (target maks. 3 hari kerja).`,
    now,
  );
  notifyKetuaOfRt(ctx.rt_code, "Pengajuan surat baru", `${chosenApplicant} mengajukan ${d.type}.`);
  appendAudit(String(req.user!.uid), "REQUEST_LETTER", `${d.type} (#${letterId})`, "DIAJUKAN");
  res.status(201).json({ ok: true, id: letterId, status: "DIAJUKAN" });
});

/** Warga memperbaiki & mengirim ulang surat berstatus PERLU_DIPERBAIKI / REVISI. */
servicesRouter.put("/letters/:id/resubmit", requireActive, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare("SELECT * FROM letters WHERE id=?").get(id) as any;
  if (!existing) return res.status(404).json({ error: "Surat tidak ditemukan" });
  if (existing.requester_id !== req.user!.uid) {
    return res.status(403).json({ error: "Anda tidak berhak mengubah pengajuan surat milik warga lain." });
  }
  if (existing.status !== "PERLU_DIPERBAIKI" && existing.status !== "REVISI") {
    return res.status(409).json({ error: "Hanya pengajuan berstatus Perlu Diperbaiki yang dapat dikirim ulang." });
  }

  const schema = z.object({
    code: z.enum(["SPeng", "SKet", "SR"]).optional(),
    type: z.string().trim().min(2, "Jenis surat wajib diisi.").optional(),
    applicant_name: z.string().trim().optional(),
    purpose: z.string().trim().min(5, "Keperluan wajib diisi minimal 5 karakter."),
    needed_date: z.string().optional(),
    notes: z.string().optional(),
    attachment_name: z.string().optional().nullable(),
    attachment_mime: z.string().optional().nullable(),
    attachment_data: z.string().optional().nullable(),
    keep_existing_attachment: z.boolean().optional(),
    data_confirmed: z.boolean().refine((v) => v === true, "Anda wajib mencentang pernyataan bahwa data ini benar."),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Data perbaikan surat tidak valid" });
  const d = parsed.data;

  const ctx = getResidentAddress(req.user!.uid);
  const chosenApplicant = (d.applicant_name && d.applicant_name.trim()) ? d.applicant_name.trim() : existing.applicant_name;
  const memberMatches = ctx.members.some((m) => m.toLowerCase() === String(chosenApplicant).toLowerCase());
  if (!memberMatches) {
    return res.status(403).json({ error: "Surat hanya dapat diajukan untuk diri sendiri atau anggota KK Anda." });
  }

  let attName = existing.attachment_name;
  let attMime = existing.attachment_mime;
  let attData = existing.attachment_data;
  if (d.attachment_data) {
    const att = validateAttachment(d.attachment_name, d.attachment_mime, d.attachment_data);
    if (!att.ok) return res.status(400).json({ error: att.error });
    attName = att.name;
    attMime = att.mime;
    attData = att.data;
  } else if (!d.keep_existing_attachment && d.attachment_data === null) {
    attName = null;
    attMime = null;
    attData = null;
  }

  const now = Date.now();
  db.prepare(
    `UPDATE letters
     SET code=?, type=?, applicant_name=?, applicant_address=?, purpose=?, needed_date=?, notes=?,
         attachment_name=?, attachment_mime=?, attachment_data=?, data_confirmed=1,
         status='DIAJUKAN', status_reason=NULL, updated_at=?
     WHERE id=?`,
  ).run(
    d.code ?? existing.code,
    d.type ?? existing.type,
    chosenApplicant,
    ctx.address,
    d.purpose,
    d.needed_date || null,
    d.notes?.trim() || null,
    attName,
    attMime,
    attData,
    now,
    id,
  );
  db.prepare("INSERT INTO letter_logs (letter_id,status,note,actor_name,created_at) VALUES (?,?,?,?,?)").run(
    id,
    "DIAJUKAN",
    "Pengajuan diperbaiki dan dikirim ulang oleh warga.",
    ctx.full_name,
    now,
  );
  notifyKetuaOfRt(existing.rt_code ?? ctx.rt_code, "Perbaikan surat dikirim ulang", `${chosenApplicant} mengirim ulang ${d.type ?? existing.type}.`);
  appendAudit(String(req.user!.uid), "RESUBMIT_LETTER", `letter#${id}`, "DIAJUKAN");
  res.json({ ok: true, id, status: "DIAJUKAN" });
});

servicesRouter.get("/letters/mine", requireWarga, (req: AuthedRequest, res) => {
  const rows = db
    .prepare("SELECT * FROM letters WHERE requester_id=? ORDER BY created_at DESC")
    .all(req.user!.uid) as any[];
  res.json({ letters: rows.map((r) => enrichLetter(r, true)) });
});

servicesRouter.get("/letters", requireRole("ketua"), (req: AuthedRequest, res) => {
  const myRt = getUserRtCode(req.user!.uid);
  const rows = db
    .prepare("SELECT * FROM letters WHERE COALESCE(rt_code, ?) = ? ORDER BY created_at DESC")
    .all(defaultRtCode(), myRt) as any[];
  res.json({ letters: rows.map((r) => enrichLetter(r, true)) });
});

/** Verifikasi publik (alias terotentikasi, tanpa NIK/alamat). */
servicesRouter.get("/letters/verify/:hash", (req, res) => {
  const l = db
    .prepare("SELECT number,type,applicant_name,issued_at,status,revoked_at,revoked_reason,issued_by_name,rt_code FROM letters WHERE qr_hash=?")
    .get(req.params.hash) as any;
  if (!l || (l.status !== "TERBIT" && l.status !== "DICABUT")) {
    return res.status(404).json({ found: false, valid: false, status: "TIDAK_DITEMUKAN" });
  }
  const prof = rtProfile();
  const isValid = l.status === "TERBIT";
  res.json({
    found: true,
    valid: isValid,
    status: isValid ? "VALID" : "DICABUT",
    number: l.number,
    type: l.type,
    issued_at: l.issued_at,
    revoked_at: l.status === "DICABUT" ? (l.revoked_at ?? null) : null,
    revoked_reason: l.status === "DICABUT" ? (l.revoked_reason ?? null) : null,
    applicant_masked: maskApplicantName(l.applicant_name),
    issuer: l.issued_by_name
      ? `${l.issued_by_name} (Ketua ${l.rt_code ?? `RT.${prof.rt}-RW.${prof.rw}`})`
      : `Ketua ${l.rt_code ?? `RT.${prof.rt}-RW.${prof.rw}`}`,
  });
});

/** Detail satu surat (privat: hanya pemohon sendiri atau Ketua RT dari RT yang sama). */
servicesRouter.get("/letters/:id", requireWarga, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const l = db.prepare("SELECT * FROM letters WHERE id=?").get(id) as any;
  if (!l) return res.status(404).json({ error: "Surat tidak ditemukan" });
  if (req.user!.role === "warga") {
    if (l.requester_id !== req.user!.uid) {
      return res.status(403).json({ error: "Akses ditolak: Anda tidak berhak membuka surat milik warga lain." });
    }
  } else {
    const myRt = getUserRtCode(req.user!.uid);
    const letterRt = l.rt_code || defaultRtCode();
    if (letterRt !== myRt) {
      return res.status(403).json({ error: "Akses ditolak: surat ini bukan milik warga RT Anda." });
    }
  }
  res.json({ letter: enrichLetter(l, true) });
});

/** Akses lampiran surat secara privat (hanya pemohon sendiri atau Ketua RT yang berwenang). */
servicesRouter.get("/letters/:id/attachment", requireWarga, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const l = db.prepare("SELECT requester_id, rt_code, attachment_name, attachment_mime, attachment_data FROM letters WHERE id=?").get(id) as any;
  if (!l) return res.status(404).json({ error: "Surat tidak ditemukan" });
  if (req.user!.role === "warga") {
    if (l.requester_id !== req.user!.uid) {
      return res.status(403).json({ error: "Akses ditolak: Anda tidak berhak membuka lampiran surat warga lain." });
    }
  } else {
    const myRt = getUserRtCode(req.user!.uid);
    const letterRt = l.rt_code || defaultRtCode();
    if (letterRt !== myRt) {
      return res.status(403).json({ error: "Akses ditolak: lampiran surat ini bukan milik warga RT Anda." });
    }
  }
  if (!l.attachment_data) return res.status(404).json({ error: "Lampiran tidak tersedia." });
  res.json({ name: l.attachment_name, mime: l.attachment_mime, data: l.attachment_data });
});

function assertKetuaOwnsLetter(req: AuthedRequest, res: any, id: number): any | null {
  const l = db.prepare("SELECT * FROM letters WHERE id=?").get(id) as any;
  if (!l) {
    res.status(404).json({ error: "Surat tidak ditemukan" });
    return null;
  }
  const myRt = getUserRtCode(req.user!.uid);
  const letterRt = l.rt_code || defaultRtCode();
  if (letterRt !== myRt) {
    res.status(403).json({ error: "Akses ditolak: surat ini bukan milik warga RT Anda." });
    return null;
  }
  return l;
}

/** Tahap 2: Ketua RT menandai surat sedang diperiksa (DIAJUKAN -> DIPERIKSA). */
servicesRouter.post("/letters/:id/review", requireRole("ketua"), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const l = assertKetuaOwnsLetter(req, res, id);
  if (!l) return;
  if (l.status === "TERBIT" || l.status === "DICABUT") {
    return res.status(409).json({ error: "Surat yang sudah terbit/dicabut terkunci dan tidak dapat diubah." });
  }
  if (l.status === "DITOLAK") {
    return res.status(409).json({ error: "Surat yang ditolak tidak dapat diperiksa kembali." });
  }
  const ketua = db.prepare("SELECT full_name FROM residents WHERE id=?").get(req.user!.uid) as { full_name?: string } | undefined;
  const now = Date.now();
  db.prepare("UPDATE letters SET status='DIPERIKSA', reviewed_at=COALESCE(reviewed_at, ?), updated_at=? WHERE id=?").run(now, now, id);
  db.prepare("INSERT INTO letter_logs (letter_id,status,note,actor_name,created_at) VALUES (?,?,?,?,?)").run(
    id,
    "DIPERIKSA",
    String(req.body?.note ?? "").trim() || "Berkas sedang diperiksa oleh Ketua RT.",
    ketua?.full_name ?? "Ketua RT",
    now,
  );
  db.prepare("INSERT INTO notifications (user_id,tab,title,body,created_at) VALUES (?,?,?,?,?)").run(
    l.requester_id,
    "INFO",
    "Surat sedang diperiksa",
    `${l.type} sedang diperiksa oleh Ketua RT.`,
    now,
  );
  appendAudit(String(req.user!.uid), "REVIEW_LETTER", `letter#${id}`, "DIPERIKSA");
  res.json({ ok: true, status: "DIPERIKSA" });
});

/** Minta perbaikan berkas surat (alasan wajib). */
servicesRouter.post("/letters/:id/revisi", requireRole("ketua"), (req: AuthedRequest, res) => {
  const schema = z.object({ reason: z.string().trim().min(3, "Alasan perbaikan wajib diisi minimal 3 karakter.") });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Alasan perbaikan wajib diisi" });
  const id = Number(req.params.id);
  const l = assertKetuaOwnsLetter(req, res, id);
  if (!l) return;
  if (l.status === "TERBIT" || l.status === "DICABUT") {
    return res.status(409).json({ error: "Surat yang sudah terbit terkunci. Untuk koreksi, cabut surat lalu terbitkan baru." });
  }
  const ketua = db.prepare("SELECT full_name FROM residents WHERE id=?").get(req.user!.uid) as { full_name?: string } | undefined;
  const now = Date.now();
  db.prepare("UPDATE letters SET status='PERLU_DIPERBAIKI', status_reason=?, updated_at=? WHERE id=?").run(parsed.data.reason, now, id);
  db.prepare("INSERT INTO letter_logs (letter_id,status,note,actor_name,created_at) VALUES (?,?,?,?,?)").run(
    id,
    "PERLU_DIPERBAIKI",
    parsed.data.reason,
    ketua?.full_name ?? "Ketua RT",
    now,
  );
  db.prepare("INSERT INTO notifications (user_id,tab,title,body,created_at) VALUES (?,?,?,?,?)").run(
    l.requester_id,
    "ACTION",
    "Surat perlu diperbaiki",
    `${l.type}: ${parsed.data.reason}`,
    now,
  );
  appendAudit(String(req.user!.uid), "LETTER_REVISI", `letter#${id}`, "PERLU_DIPERBAIKI");
  res.json({ ok: true, status: "PERLU_DIPERBAIKI" });
});

/** Tolak pengajuan surat (alasan wajib). */
servicesRouter.post("/letters/:id/reject", requireRole("ketua"), (req: AuthedRequest, res) => {
  const schema = z.object({ reason: z.string().trim().min(3, "Alasan penolakan wajib diisi minimal 3 karakter.") });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Alasan penolakan wajib diisi" });
  const id = Number(req.params.id);
  const l = assertKetuaOwnsLetter(req, res, id);
  if (!l) return;
  if (l.status === "TERBIT" || l.status === "DICABUT") {
    return res.status(409).json({ error: "Surat yang sudah terbit terkunci dan tidak dapat ditolak." });
  }
  const ketua = db.prepare("SELECT full_name FROM residents WHERE id=?").get(req.user!.uid) as { full_name?: string } | undefined;
  const now = Date.now();
  db.prepare("UPDATE letters SET status='DITOLAK', status_reason=?, rejected_at=?, updated_at=? WHERE id=?").run(parsed.data.reason, now, now, id);
  db.prepare("INSERT INTO letter_logs (letter_id,status,note,actor_name,created_at) VALUES (?,?,?,?,?)").run(
    id,
    "DITOLAK",
    parsed.data.reason,
    ketua?.full_name ?? "Ketua RT",
    now,
  );
  db.prepare("INSERT INTO notifications (user_id,tab,title,body,created_at) VALUES (?,?,?,?,?)").run(
    l.requester_id,
    "ACTION",
    "Pengajuan surat ditolak",
    `${l.type} ditolak: ${parsed.data.reason}`,
    now,
  );
  appendAudit(String(req.user!.uid), "REJECT_LETTER", `letter#${id}`, "DITOLAK");
  res.json({ ok: true, status: "DITOLAK" });
});

/** Terbitkan surat resmi (wajib PIN, terkunci setelah terbit, nomor unik bulan romawi, token QR acak unik). */
servicesRouter.post("/letters/:id/issue", requireRole("ketua"), requirePin, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const l = assertKetuaOwnsLetter(req, res, id);
  if (!l) return;
  if (l.status === "TERBIT" || l.status === "DICABUT") {
    return res.status(409).json({ error: "Surat sudah terbit dan terkunci. Untuk koreksi, cabut surat lalu terbitkan surat baru." });
  }
  if (l.status === "DITOLAK") {
    return res.status(409).json({ error: "Surat yang sudah ditolak tidak dapat diterbitkan." });
  }
  if (!String(l.applicant_name ?? "").trim() || !String(l.purpose ?? "").trim()) {
    return res.status(400).json({ error: "Surat tidak dapat diterbitkan karena nama pemohon atau keperluan kosong." });
  }

  const ketua = db.prepare("SELECT full_name FROM residents WHERE id=?").get(req.user!.uid) as { full_name?: string } | undefined;
  const issuedByName = ketua?.full_name ?? "Ketua RT";
  const rtCode = l.rt_code || getUserRtCode(req.user!.uid);
  const issuedAt = Date.now();
  const number = nextUniqueLetterNumber(l.code, rtCode, issuedAt);
  const qrToken = randomToken(18);

  if (!l.reviewed_at) {
    db.prepare("INSERT INTO letter_logs (letter_id,status,note,actor_name,created_at) VALUES (?,?,?,?,?)").run(
      id,
      "DIPERIKSA",
      "Berkas diverifikasi oleh Ketua RT.",
      issuedByName,
      issuedAt - 1000,
    );
  }
  db.prepare(
    `UPDATE letters
     SET status='TERBIT', number=?, qr_hash=?, issued_at=?, reviewed_at=COALESCE(reviewed_at, ?), issued_by_name=?, status_reason=NULL, updated_at=?
     WHERE id=?`,
  ).run(number, qrToken, issuedAt, issuedAt, issuedByName, issuedAt, id);

  db.prepare("INSERT INTO letter_logs (letter_id,status,note,actor_name,created_at) VALUES (?,?,?,?,?)").run(
    id,
    "TERBIT",
    `Surat diterbitkan dengan nomor ${number}.`,
    issuedByName,
    issuedAt,
  );
  db.prepare("INSERT INTO notifications (user_id,tab,title,body,created_at) VALUES (?,?,?,?,?)").run(
    l.requester_id,
    "INFO",
    "Surat resmi terbit",
    `${l.type} No. ${number} telah terbit dan siap diunduh (PDF ber-QR).`,
    issuedAt,
  );
  appendAudit(String(req.user!.uid), "ISSUE_LETTER", number, "TERBIT");
  res.json({ ok: true, number, qr_hash: qrToken, issued_at: issuedAt, issued_by_name: issuedByName });
});

/** Cabut surat yang sudah terbit (karena surat terbit terkunci; koreksi = cabut lalu terbitkan baru). */
servicesRouter.post("/letters/:id/revoke", requireRole("ketua"), requirePin, (req: AuthedRequest, res) => {
  const schema = z.object({
    reason: z.string().trim().min(3, "Alasan pencabutan wajib diisi minimal 3 karakter."),
    create_replacement: z.boolean().default(false),
    new_applicant_name: z.string().trim().optional(),
    new_purpose: z.string().trim().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Alasan pencabutan wajib diisi" });
  const id = Number(req.params.id);
  const l = assertKetuaOwnsLetter(req, res, id);
  if (!l) return;
  if (l.status !== "TERBIT") {
    return res.status(400).json({ error: "Hanya surat berstatus Terbit yang dapat dicabut." });
  }
  const ketua = db.prepare("SELECT full_name FROM residents WHERE id=?").get(req.user!.uid) as { full_name?: string } | undefined;
  const actorName = ketua?.full_name ?? "Ketua RT";
  const now = Date.now();
  let replacementId: number | null = null;

  if (parsed.data.create_replacement) {
    const replName = parsed.data.new_applicant_name || l.applicant_name;
    const replPurpose = parsed.data.new_purpose || l.purpose;
    const ins = db
      .prepare(
        `INSERT INTO letters (code,type,applicant_name,applicant_address,family_id,requester_id,rt_code,purpose,needed_date,notes,format,attachment_name,attachment_mime,attachment_data,data_confirmed,status,reviewed_at,created_at,updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?, 'FISIK', ?,?,?, 1, 'DIPERIKSA', ?, ?, ?)`,
      )
      .run(
        l.code,
        l.type,
        replName,
        l.applicant_address,
        l.family_id,
        l.requester_id,
        l.rt_code,
        replPurpose,
        l.needed_date,
        l.notes,
        l.attachment_name,
        l.attachment_mime,
        l.attachment_data,
        now,
        now,
        now,
      );
    replacementId = Number(ins.lastInsertRowid);
    db.prepare("INSERT INTO letter_logs (letter_id,status,note,actor_name,created_at) VALUES (?,?,?,?,?)").run(
      replacementId,
      "DIPERIKSA",
      `Pengajuan koreksi pengganti surat No. ${l.number}.`,
      actorName,
      now,
    );
  }

  db.prepare(
    "UPDATE letters SET status='DICABUT', revoked_at=?, revoked_reason=?, status_reason=?, replaced_by_id=?, updated_at=? WHERE id=?",
  ).run(now, parsed.data.reason, parsed.data.reason, replacementId, now, id);
  db.prepare("INSERT INTO letter_logs (letter_id,status,note,actor_name,created_at) VALUES (?,?,?,?,?)").run(
    id,
    "DICABUT",
    `Surat dicabut: ${parsed.data.reason}${replacementId ? ` (pengganti #${replacementId} disiapkan)` : ""}`,
    actorName,
    now,
  );
  db.prepare("INSERT INTO notifications (user_id,tab,title,body,created_at) VALUES (?,?,?,?,?)").run(
    l.requester_id,
    "ACTION",
    "Surat resmi dicabut",
    `${l.type} No. ${l.number} dicabut: ${parsed.data.reason}.`,
    now,
  );
  appendAudit(String(req.user!.uid), "REVOKE_LETTER", l.number ?? `letter#${id}`, "DICABUT");
  res.json({ ok: true, status: "DICABUT", replacement_id: replacementId });
});

// ================= DOKUMENTASI KEGIATAN (GALERI) =================
servicesRouter.get("/gallery", requireWarga, (_req, res) => {
  const rows = db.prepare("SELECT id,title,caption,emoji,photo,event_id,taken_at FROM gallery ORDER BY taken_at DESC").all();
  res.json({ gallery: rows });
});

servicesRouter.post("/gallery", requireRole("ketua"), (req: AuthedRequest, res) => {
  const schema = z.object({
    title: z.string().min(2),
    caption: z.string().optional(),
    photo: z.string().min(10), // data URL foto terkompresi
    taken_at: z.string().optional(),
    event_id: z.number().int().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Judul dan foto dokumentasi wajib diisi." });
  const d = parsed.data;
  const imgCheck = validateImageDataUrl(d.photo, { required: true, fieldLabel: "Foto dokumentasi" });
  if (!imgCheck.ok) return res.status(400).json({ error: imgCheck.error });
  db.prepare("INSERT INTO gallery (title,caption,photo,event_id,taken_at,created_at) VALUES (?,?,?,?,?,?)").run(
    d.title,
    d.caption ?? null,
    imgCheck.data,
    d.event_id ?? null,
    d.taken_at ?? new Date().toISOString().slice(0, 16).replace("T", " "),
    Date.now(),
  );
  appendAudit(String(req.user!.uid), "ADD_GALLERY", d.title, "OK");
  res.status(201).json({ ok: true });
});

// ================= PENGUMUMAN RT =================
servicesRouter.post("/announcements", requireRole("ketua"), (req: AuthedRequest, res) => {
  const schema = z.object({
    title: z.string().min(3),
    body: z.string().min(3),
    category: z.string().optional(),
    pinned: z.boolean().default(false),
    days: z.number().int().min(1).max(90).default(14),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Judul & isi pengumuman wajib" });
  const d = parsed.data;
  db.prepare("INSERT INTO announcements (title,body,category,pinned,expires_at,created_at) VALUES (?,?,?,?,?,?)").run(
    d.title,
    d.body,
    d.category ?? "Umum",
    d.pinned ? 1 : 0,
    Date.now() + d.days * 86400000,
    Date.now(),
  );
  db.prepare(
    "INSERT INTO notifications (user_id,tab,title,body,created_at) SELECT id,'INFO',?,?,? FROM residents WHERE role='warga' AND status='ACTIVE'",
  ).run(`📢 ${d.title}`, d.body, Date.now());
  appendAudit(String(req.user!.uid), "ANNOUNCE", d.title, "OK");
  res.status(201).json({ ok: true });
});
