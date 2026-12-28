"""
Dashboard RT Digital (RONDA) — 4 Tab Utama (Siap Embed Iframe)
Tema: Hijau & Merah Bata | Tanpa Sidebar | Auto-refresh saat rt.db berubah
"""

from __future__ import annotations

import os
import sqlite3
import tempfile
from pathlib import Path
from typing import Optional

import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
import streamlit as st

# -----------------------------------------------------------------------------
# Konfigurasi Halaman (Full-width, tanpa sidebar, ramah iframe)
# -----------------------------------------------------------------------------
st.set_page_config(
    page_title="Dashboard RT Digital — RONDA",
    page_icon="🏘️",
    layout="wide",
    initial_sidebar_state="collapsed",
)

# Tema: Hijau & Merah Bata
C_GREEN = "#1B5E3F"        # hijau utama
C_GREEN_SOFT = "#5D9B7E"   # hijau lembut
C_BRICK = "#B23A2E"        # merah bata utama
C_BRICK_SOFT = "#DC8A7F"   # merah bata lembut
C_AMBER = "#C97A1A"        # amber netral
C_BG_SOFT = "#F6F3F1"      # latar pill tab lembut
C_BORDER = "#E6E1DD"
C_TEXT_MUTED = "#6B7280"
DONUT_COLORS = [C_GREEN, C_GREEN_SOFT, C_BRICK, C_BRICK_SOFT, "#9EBCA9", "#D9A89F"]

st.markdown(
    f"""
    <style>
      /* Sembunyikan sidebar & header bawaan agar bersih di dalam iframe */
      [data-testid="stSidebar"],
      [data-testid="collapsedControl"],
      [data-testid="stSidebarCollapsedControl"],
      header[data-testid="stHeader"],
      #MainMenu,
      footer {{
        display: none !important;
      }}
      /* Margin kanan-kiri tipis seperti layout referensi */
      .block-container {{
        padding: 0.65rem 1.0rem 1.5rem 1.0rem !important;
        max-width: 100% !important;
      }}
      /* Expander upload dataset di atas (ramping) */
      div[data-testid="stExpander"] {{
        border: 1px solid {C_BORDER};
        border-radius: 8px;
        background: #FFFFFF;
        margin-bottom: 0.45rem;
      }}
      div[data-testid="stExpander"] summary {{
        padding: 0.35rem 0.75rem;
        font-size: 0.8rem;
        color: #4B5563;
      }}
      /* Tab bar pill penuh */
      div[data-testid="stTabs"] [data-baseweb="tab-list"] {{
        gap: 6px;
        background: #F4EFECE6;
        padding: 4px;
        border-radius: 999px;
        border: 1px solid {C_BORDER};
        margin-bottom: 0.5rem;
      }}
      div[data-testid="stTabs"] button[data-baseweb="tab"] {{
        flex: 1;
        justify-content: center;
        border-radius: 999px;
        padding: 6px 12px;
        font-size: 0.86rem;
        font-weight: 500;
        color: #4B5563;
        border: none !important;
      }}
      div[data-testid="stTabs"] button[aria-selected="true"] {{
        background: #FFFFFF !important;
        color: {C_BRICK} !important;
        font-weight: 600;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
      }}
      div[data-testid="stTabs"] [data-baseweb="tab-highlight"] {{
        display: none;
      }}
      /* Kartu KPI */
      .kpi-card {{
        background: #FFFFFF;
        border: 1px solid {C_BORDER};
        border-radius: 9px;
        padding: 12px 16px;
        height: 100%;
      }}
      .kpi-label {{
        font-size: 0.7rem;
        font-weight: 600;
        letter-spacing: 0.04em;
        color: {C_TEXT_MUTED};
        text-transform: uppercase;
        margin-bottom: 3px;
      }}
      .kpi-value {{
        font-size: 1.48rem;
        font-weight: 700;
        color: #111827;
        line-height: 1.2;
      }}
      .kpi-value.green {{ color: {C_GREEN}; }}
      .kpi-value.brick {{ color: {C_BRICK}; }}
      .kpi-sub {{
        font-size: 0.73rem;
        color: {C_TEXT_MUTED};
        margin-top: 2px;
      }}
      /* Panel & List */
      .panel-title {{
        font-size: 0.94rem;
        font-weight: 600;
        color: #111827;
        margin: 0;
      }}
      .panel-sub {{
        font-size: 0.74rem;
        color: {C_TEXT_MUTED};
        margin-bottom: 6px;
      }}
      .list-row {{
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 6px 0;
        border-bottom: 1px solid #F3F4F6;
        font-size: 0.82rem;
      }}
      .list-row:last-child {{ border-bottom: none; }}
      .badge {{
        font-size: 0.68rem;
        font-weight: 600;
        padding: 2px 8px;
        border-radius: 999px;
        white-space: nowrap;
      }}
      .badge-warn {{ background: #FEF3C7; color: #92400E; }}
      .badge-high {{ background: #FBE9E7; color: {C_BRICK}; }}
      .badge-ok {{ background: #E6F4EC; color: {C_GREEN}; }}
      .amt-in {{ color: {C_GREEN}; font-weight: 600; white-space: nowrap; }}
      .amt-out {{ color: {C_BRICK}; font-weight: 600; white-space: nowrap; }}
      .page-title {{
        font-size: 1.42rem;
        font-weight: 700;
        color: #111827;
        margin: 0 0 2px 0;
      }}
      .page-sub {{
        font-size: 0.82rem;
        color: {C_TEXT_MUTED};
        margin-bottom: 10px;
      }}
    </style>
    """,
    unsafe_allow_html=True,
)


# -----------------------------------------------------------------------------
# Utilitas Format & Normalisasi
# -----------------------------------------------------------------------------
def rp(val: float | int | None) -> str:
    if val is None or pd.isna(val):
        return "Rp0"
    sign = "-" if val < 0 else ""
    return f"{sign}Rp{abs(round(val)):,}".replace(",", ".")


def pct(num: float, den: float) -> str:
    if den <= 0:
        return "0,0%"
    return f"{(num / den) * 100:.1f}%".replace(".", ",")


def kpi_html(label: str, value: str, sub: str = "", tone: str = "") -> str:
    cls = f"kpi-value {tone}".strip()
    return (
        f'<div class="kpi-card">'
        f'  <div class="kpi-label">{label}</div>'
        f'  <div class="{cls}">{value}</div>'
        f'  <div class="kpi-sub">{sub}</div>'
        f'</div>'
    )


def is_income_type(series: pd.Series) -> pd.Series:
    return series.astype(str).str.lower().str.strip().isin(
        {"in", "masuk", "pemasukan", "income", "credit", "kredit"}
    )


def is_paid_status(series: pd.Series) -> pd.Series:
    return series.astype(str).str.lower().str.strip().isin(
        {"paid", "lunas", "verified", "settled", "selesai"}
    )


def is_closed_status(series: pd.Series) -> pd.Series:
    return series.astype(str).str.lower().str.strip().isin(
        {"closed", "selesai", "resolved", "done", "rejected", "ditolak"}
    )


def safe_datetime(df: pd.DataFrame, col: str) -> pd.Series:
    if df.empty or col not in df.columns:
        return pd.Series(dtype="datetime64[ns]")
    return pd.to_datetime(df[col], errors="coerce")


# -----------------------------------------------------------------------------
# Sumber Database (Auto-deteksi data/rt.db + Opsi Upload di Atas)
# -----------------------------------------------------------------------------
def find_excel_path() -> Optional[Path]:
    env_path = os.getenv("RT_EXCEL_PATH")
    if env_path and Path(env_path).exists():
        return Path(env_path).resolve()
    for p in [
        Path("data/rt.xlsx"),
        Path(__file__).parent / "data" / "rt.xlsx",
        Path("rt.xlsx"),
        Path(__file__).parent / "rt.xlsx",
    ]:
        if p.exists():
            return p.resolve()
    return None


@st.cache_data(ttl=30, show_spinner=False)
def load_tables(excel_path: str, mtime: float) -> dict[str, pd.DataFrame]:
    del mtime
    sheet_names = [
        "rt_profile",
        "cash_accounts",
        "families",
        "dues_campaigns",
        "invoices",
        "payments",
        "cash_ledger",
        "reports",
        "aspirations",
        "events",
        "event_rsvps",
        "event_checkins",
        "announcements",
    ]
    data: dict[str, pd.DataFrame] = {}
    with pd.ExcelFile(excel_path, engine="openpyxl") as xls:
        available = set(xls.sheet_names)
        for name in sheet_names:
            if name in available:
                data[name] = pd.read_excel(xls, sheet_name=name)
            else:
                data[name] = pd.DataFrame()
    return data


# Baris expander tipis di paling atas
with st.expander("Ganti dataset Excel untuk sesi ini", expanded=False):
    uploaded = st.file_uploader(
        "Unggah file Excel terbaru (opsional — jika kosong otomatis membaca rt.xlsx)",
        type=["xlsx"],
        label_visibility="collapsed",
    )

excel_path = find_excel_path()
if uploaded is not None:
    tmp_path = Path(tempfile.gettempdir()) / "ronda_dashboard_uploaded.xlsx"
    tmp_path.write_bytes(uploaded.getvalue())
    excel_path = tmp_path

if not excel_path:
    st.warning("File `rt.xlsx` belum ditemukan. Klik **Ganti dataset Excel untuk sesi ini** di atas untuk mengunggah file Excel.")
    st.stop()

data = load_tables(str(excel_path), excel_path.stat().st_mtime)


@st.cache_data(ttl=30, show_spinner=False)
def load_tables(db_path: str, mtime: float) -> dict[str, pd.DataFrame]:
    del mtime
    conn = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
    queries = {
        "rt_profile": "SELECT id, rt, rw, kelurahan, kecamatan, kota, emergency_target FROM rt_profile",
        "cash_accounts": "SELECT id, name, kind, target_amount, active, start_date FROM cash_accounts",
        "families": "SELECT id, kk_mask, gang, status FROM families",
        "dues_campaigns": """
            SELECT id, name, type, pos, account_id, target_amount, subsidy_amount,
                   per_kk_amount, scheme, issue_date, due_date, status, created_at
            FROM dues_campaigns
        """,
        "invoices": """
            SELECT id, campaign_id, family_id, amount, status, period, created_at, paid_at
            FROM invoices
        """,
        "payments": """
            SELECT id, invoice_id, family_id, amount, method, status, period, created_at, verified_at
            FROM payments
        """,
        "cash_ledger": """
            SELECT id, seq, type, pos, account_id, description, amount, occurred_on, created_at
            FROM cash_ledger
        """,
        "reports": """
            SELECT id, ticket_code, kind, category, urgency, title, location,
                   incident_at, anonymous, family_id, status, supports,
                   sla_due_at, created_at, closed_at
            FROM reports
        """,
        "aspirations": """
            SELECT id, category, scope, title, anonymous, family_id, status,
                   supports, agenda_event_id, created_at
            FROM aspirations
        """,
        "events": """
            SELECT id, title, category, date, start_time, end_time, location,
                   participant_group, mandatory, quota, status, created_at
            FROM events
        """,
        "event_rsvps": "SELECT id, event_id, family_id, status FROM event_rsvps",
        "event_checkins": "SELECT id, event_id, family_id, method, checked_at FROM event_checkins",
        "announcements": """
            SELECT id, title, body, category, pinned, expires_at, created_at
            FROM announcements
        """,
    }
    data: dict[str, pd.DataFrame] = {}
    try:
        for name, sql in queries.items():
            try:
                data[name] = pd.read_sql_query(sql, conn)
            except Exception:
                data[name] = pd.DataFrame()
    finally:
        conn.close()
    return data


# Baris expander tipis di paling atas (seperti "Ganti dataset Excel untuk sesi ini")
with st.expander("Ganti dataset rt.db untuk sesi ini", expanded=False):
    uploaded = st.file_uploader(
        "Unggah file rt.db terbaru (opsional — jika kosong otomatis membaca data/rt.db)",
        type=["db", "sqlite", "sqlite3"],
        label_visibility="collapsed",
    )

db_path = find_db_path()
if uploaded is not None:
    tmp_path = Path(tempfile.gettempdir()) / "ronda_dashboard_uploaded.db"
    tmp_path.write_bytes(uploaded.getvalue())
    db_path = tmp_path

if not db_path:
    st.warning("File `data/rt.db` belum ditemukan. Klik **Ganti dataset rt.db untuk sesi ini** di atas untuk mengunggah file database.")
    st.stop()

data = load_tables(str(db_path), db_path.stat().st_mtime)

rt_prof = data["rt_profile"]
ledger = data["cash_ledger"].copy()
accounts = data["cash_accounts"].copy()
families = data["families"].copy()
campaigns = data["dues_campaigns"].copy()
invoices = data["invoices"].copy()
payments = data["payments"].copy()
reports = data["reports"].copy()
aspirations = data["aspirations"].copy()
events = data["events"].copy()
rsvps = data["event_rsvps"].copy()
checkins = data["event_checkins"].copy()
announcements = data["announcements"].copy()

rt_label = "RT Digital — RONDA"
if not rt_prof.empty:
    r0 = rt_prof.iloc[0]
    rt_label = f"RT {r0.get('rt', '-')}/RW {r0.get('rw', '-')} · {r0.get('kelurahan', '')}"
    if r0.get("kota"):
        rt_label += f", {r0.get('kota')}"

if not ledger.empty:
    ledger["dt"] = safe_datetime(ledger, "occurred_on")
    if ledger["dt"].isna().all():
        ledger["dt"] = safe_datetime(ledger, "created_at")
    ledger["amount"] = pd.to_numeric(ledger["amount"], errors="coerce").fillna(0)
    ledger["is_in"] = is_income_type(ledger["type"])
    ledger["signed_amount"] = ledger["amount"].where(ledger["is_in"], -ledger["amount"])
    ledger["pos"] = ledger["pos"].fillna("Lainnya").replace("", "Lainnya")

if not invoices.empty:
    invoices["amount"] = pd.to_numeric(invoices["amount"], errors="coerce").fillna(0)
    invoices["is_paid"] = is_paid_status(invoices["status"])

if not reports.empty:
    reports["dt"] = safe_datetime(reports, "created_at")
    reports["is_closed"] = is_closed_status(reports["status"])
    reports["kind"] = reports["kind"].fillna("KELUHAN").astype(str)

if not aspirations.empty:
    aspirations["dt"] = safe_datetime(aspirations, "created_at")

if not events.empty:
    events["dt"] = safe_datetime(events, "date")

# -----------------------------------------------------------------------------
# 4 Tab Utama (Persis seperti layout referensi)
# -----------------------------------------------------------------------------
tab1, tab2, tab3, tab4 = st.tabs(
    ["Ringkasan RT", "Kas & Iuran", "Keluhan & Aspirasi", "Kegiatan & Pengumuman"]
)

# =============================================================================
# TAB 1 — RINGKASAN RT
# =============================================================================
with tab1:
    st.markdown('<div class="page-title">Ringkasan RT</div>', unsafe_allow_html=True)
    st.markdown(
        f'<div class="page-sub">Ringkasan kinerja & transparansi {rt_label}: saldo kas, iuran, keluhan, dan kegiatan.</div>',
        unsafe_allow_html=True,
    )

    f1, f2, f3 = st.columns([2, 1.5, 1.5])
    if not ledger.empty and ledger["dt"].notna().any():
        min_d, max_d = ledger["dt"].min().date(), ledger["dt"].max().date()
    else:
        today = pd.Timestamp.today().date()
        min_d, max_d = today.replace(day=1), today

    with f1:
        date_range = st.date_input("Rentang tanggal", value=(min_d, max_d), min_value=min_d, max_value=max_d, key="dr1")
    with f2:
        agg_mode = st.selectbox("Agregasi tren", ["Bulanan", "Mingguan"], index=0)
    with f3:
        acc_options = ["Semua Akun Kas"]
        acc_map = {}
        if not accounts.empty:
            for _, row in accounts.iterrows():
                lbl = str(row["name"])
                acc_options.append(lbl)
                acc_map[lbl] = row["id"]
        selected_acc = st.selectbox("Akun kas", acc_options, index=0)

    if isinstance(date_range, tuple) and len(date_range) == 2:
        start_d, end_d = pd.Timestamp(date_range[0]), pd.Timestamp(date_range[1]) + pd.Timedelta(days=1)
    else:
        start_d, end_d = pd.Timestamp(min_d), pd.Timestamp(max_d) + pd.Timedelta(days=1)

    led_f = ledger.copy()
    if not led_f.empty:
        led_f = led_f[(led_f["dt"] >= start_d) & (led_f["dt"] < end_d)]
        if selected_acc != "Semua Akun Kas":
            led_f = led_f[led_f["account_id"] == acc_map[selected_acc]]

    tot_in = float(led_f.loc[led_f["is_in"], "amount"].sum()) if not led_f.empty else 0.0
    tot_out = float(led_f.loc[~led_f["is_in"], "amount"].sum()) if not led_f.empty else 0.0
    saldo_akhir = tot_in - tot_out

    inv_paid = int(invoices["is_paid"].sum()) if not invoices.empty else 0
    inv_total = len(invoices)
    open_reports = int((~reports["is_closed"]).sum()) if not reports.empty else 0
    total_kk = len(families) if not families.empty else 0

    if not events.empty and not checkins.empty and total_kk > 0:
        ci_per_ev = checkins.groupby("event_id")["family_id"].nunique()
        avg_att = float((ci_per_ev / total_kk * 100).mean())
        att_str = f"{avg_att:.1f}%".replace(".", ",")
        att_sub = f"Rata-rata dari {len(ci_per_ev)} kegiatan"
    else:
        att_str = f"{len(checkins)}" if not checkins.empty else "0"
        att_sub = "Total check-in kegiatan"

    # 2 baris x 3 kartu KPI
    k1, k2, k3 = st.columns(3)
    k1.markdown(kpi_html("Saldo Kas", rp(saldo_akhir), "Saldo akhir periode terpilih"), unsafe_allow_html=True)
    k2.markdown(kpi_html("Total Pemasukan", rp(tot_in), "Iuran & pemasukan kas", "green"), unsafe_allow_html=True)
    k3.markdown(kpi_html("Total Pengeluaran", rp(tot_out), "Operasional & kegiatan RT", "brick"), unsafe_allow_html=True)

    st.markdown('<div style="height:8px"></div>', unsafe_allow_html=True)
    k4, k5, k6 = st.columns(3)
    k4.markdown(kpi_html("Kepatuhan Iuran", pct(inv_paid, inv_total), f"{inv_paid:,} dari {inv_total:,} tagihan lunas".replace(",", "."), "green"), unsafe_allow_html=True)
    k5.markdown(kpi_html("Laporan Aktif", f"{open_reports}", "Keluhan & laporan belum selesai"), unsafe_allow_html=True)
    k6.markdown(kpi_html("Rata-rata Kehadiran", att_str, att_sub), unsafe_allow_html=True)

    st.markdown('<div style="height:8px"></div>', unsafe_allow_html=True)

    # Grafik Baris 1
    g1, g2 = st.columns([1.5, 1])
    with g1:
        with st.container(border=True):
            st.markdown('<div class="panel-title">Tren pemasukan, pengeluaran & selisih</div>', unsafe_allow_html=True)
            st.markdown(f'<div class="panel-sub">Per {agg_mode.lower()} — dalam rupiah</div>', unsafe_allow_html=True)
            if not led_f.empty and led_f["dt"].notna().any():
                freq = "ME" if agg_mode == "Bulanan" else "W"
                tmp = led_f.set_index("dt")
                in_s = tmp[tmp["is_in"]]["amount"].resample(freq).sum()
                out_s = tmp[~tmp["is_in"]]["amount"].resample(freq).sum()
                trend = pd.DataFrame({"Pemasukan": in_s, "Pengeluaran": out_s}).fillna(0)
                trend["Selisih"] = trend["Pemasukan"] - trend["Pengeluaran"]
                trend.index = trend.index.strftime("%b %Y") if agg_mode == "Bulanan" else trend.index.strftime("%d %b")

                fig = go.Figure()
                fig.add_bar(name="Pemasukan", x=trend.index, y=trend["Pemasukan"], marker_color=C_GREEN_SOFT)
                fig.add_bar(name="Pengeluaran", x=trend.index, y=trend["Pengeluaran"], marker_color=C_BRICK)
                fig.add_scatter(name="Selisih", x=trend.index, y=trend["Selisih"], mode="lines+markers", line=dict(color=C_GREEN, width=2))
                fig.update_layout(
                    barmode="group", height=270, margin=dict(l=8, r=8, t=8, b=8),
                    legend=dict(orientation="h", yanchor="bottom", y=1.02, xanchor="left", x=0),
                    yaxis=dict(tickprefix="Rp", gridcolor="#F3F4F6"),
                    plot_bgcolor="white",
                )
                st.plotly_chart(fig, use_container_width=True)
            else:
                st.caption("Belum ada transaksi pada rentang ini.")

    with g2:
        with st.container(border=True):
            st.markdown('<div class="panel-title">Pemasukan per kategori</div>', unsafe_allow_html=True)
            st.markdown('<div class="panel-sub">Proporsi pos buku kas</div>', unsafe_allow_html=True)
            in_df = led_f[led_f["is_in"]] if not led_f.empty else pd.DataFrame()
            if not in_df.empty:
                by_pos = in_df.groupby("pos", as_index=False)["amount"].sum().sort_values("amount", ascending=False)
                fig = px.pie(by_pos, names="pos", values="amount", hole=0.58, color_discrete_sequence=DONUT_COLORS)
                fig.update_traces(textposition="inside", textinfo="percent")
                fig.update_layout(height=270, margin=dict(l=8, r=8, t=8, b=8), legend=dict(orientation="v", y=0.5, font=dict(size=11)))
                st.plotly_chart(fig, use_container_width=True)
            else:
                st.caption("Belum ada pemasukan pada rentang ini.")

    # Grafik Baris 2
    g3, g4 = st.columns([1.5, 1])
    with g3:
        with st.container(border=True):
            st.markdown('<div class="panel-title">Saldo kas</div>', unsafe_allow_html=True)
            st.markdown('<div class="panel-sub">Saldo berjalan setelah setiap transaksi</div>', unsafe_allow_html=True)
            if not led_f.empty and led_f["dt"].notna().any():
                run_df = led_f.sort_values(["dt", "seq"] if "seq" in led_f.columns else ["dt"]).copy()
                run_df["saldo"] = run_df["signed_amount"].cumsum()
                fig = go.Figure()
                fig.add_scatter(
                    x=run_df["dt"], y=run_df["saldo"], mode="lines",
                    fill="tozeroy", line=dict(color=C_BRICK, width=2),
                    fillcolor="rgba(178, 58, 46, 0.12)",
                )
                fig.update_layout(
                    height=230, margin=dict(l=8, r=8, t=8, b=8),
                    yaxis=dict(tickprefix="Rp", gridcolor="#F3F4F6"),
                    xaxis=dict(gridcolor="#F9FAFB"),
                    plot_bgcolor="white",
                )
                st.plotly_chart(fig, use_container_width=True)
            else:
                st.caption("Belum ada data saldo berjalan.")

    with g4:
        with st.container(border=True):
            st.markdown('<div class="panel-title">Pengeluaran terbesar</div>', unsafe_allow_html=True)
            st.markdown('<div class="panel-sub">5 pos pengeluaran teratas</div>', unsafe_allow_html=True)
            out_df = led_f[~led_f["is_in"]] if not led_f.empty else pd.DataFrame()
            if not out_df.empty:
                top_out = out_df.groupby("pos", as_index=False)["amount"].sum().nlargest(5, "amount").sort_values("amount")
                fig = px.bar(
                    top_out, x="amount", y="pos", orientation="h",
                    text=top_out["amount"].map(rp), color_discrete_sequence=[C_BRICK],
                )
                fig.update_traces(textposition="outside")
                fig.update_layout(height=230, margin=dict(l=8, r=60, t=8, b=8), xaxis=dict(visible=False), yaxis=dict(title=""), plot_bgcolor="white")
                st.plotly_chart(fig, use_container_width=True)
            else:
                st.caption("Belum ada pengeluaran pada rentang ini.")

    # Baris Bawah 3 Panel
    b1, b2, b3 = st.columns(3)
    with b1:
        with st.container(border=True):
            st.markdown('<div class="panel-title">Komposisi laporan warga</div>', unsafe_allow_html=True)
            st.markdown('<div class="panel-sub">Keluhan, laporan & aspirasi</div>', unsafe_allow_html=True)
            rows_comp = []
            if not reports.empty:
                for k, cnt in reports["kind"].value_counts().items():
                    rows_comp.append({"Tipe": str(k).capitalize(), "Jumlah": int(cnt)})
            if not aspirations.empty:
                rows_comp.append({"Tipe": "Aspirasi", "Jumlah": int(len(aspirations))})
            if rows_comp:
                comp_df = pd.DataFrame(rows_comp).sort_values("Jumlah")
                fig = px.bar(comp_df, x="Jumlah", y="Tipe", orientation="h", text="Jumlah", color_discrete_sequence=[C_GREEN_SOFT])
                fig.update_traces(textposition="outside")
                fig.update_layout(height=175, margin=dict(l=5, r=30, t=5, b=5), xaxis=dict(visible=False), yaxis=dict(title=""), plot_bgcolor="white")
                st.plotly_chart(fig, use_container_width=True)
            else:
                st.caption("Belum ada laporan.")

    with b2:
        with st.container(border=True):
            st.markdown('<div class="panel-title">Perlu tindak lanjut segera</div>', unsafe_allow_html=True)
            st.markdown('<div class="panel-sub">Laporan aktif prioritas tertinggi</div>', unsafe_allow_html=True)
            if not reports.empty:
                active_r = reports[~reports["is_closed"]].head(5)
                if active_r.empty:
                    st.caption("Semua laporan sudah selesai.")
                else:
                    for _, row in active_r.iterrows():
                        urg = str(row.get("urgency", "SEDANG")).upper()
                        b_cls = "badge-high" if urg in {"DARURAT", "TINGGI"} else "badge-warn"
                        title = str(row.get("title", "-"))[:34]
                        st.markdown(
                            f'<div class="list-row"><span>{title}</span>'
                            f'<span class="badge {b_cls}">{urg.capitalize()}</span></div>',
                            unsafe_allow_html=True,
                        )
            else:
                st.caption("Belum ada laporan.")

    with b3:
        with st.container(border=True):
            st.markdown('<div class="panel-title">5 transaksi terakhir</div>', unsafe_allow_html=True)
            st.markdown('<div class="panel-sub">Transparansi kas terbaru</div>', unsafe_allow_html=True)
            if not led_f.empty:
                recent = led_f.sort_values("dt", ascending=False).head(5)
                for _, row in recent.iterrows():
                    tgl = row["dt"].strftime("%Y-%m-%d") if pd.notna(row["dt"]) else "-"
                    desc = str(row.get("description") or row.get("pos") or "-")[:26]
                    amt_cls = "amt-in" if row["is_in"] else "amt-out"
                    prefix = "+" if row["is_in"] else "-"
                    st.markdown(
                        f'<div class="list-row">'
                        f'<span><small style="color:#6B7280">{tgl}</small> · {desc}</span>'
                        f'<span class="{amt_cls}">{prefix}{rp(row["amount"])}</span></div>',
                        unsafe_allow_html=True,
                    )
            else:
                st.caption("Belum ada transaksi.")


# =============================================================================
# TAB 2 — KAS & IURAN
# =============================================================================
with tab2:
    st.markdown('<div class="page-title">Kas & Iuran</div>', unsafe_allow_html=True)
    st.markdown('<div class="page-sub">Detail buku kas, tunggakan per gang, dan verifikasi pembayaran warga.</div>', unsafe_allow_html=True)

    tot_tunggakan = float(invoices.loc[~invoices["is_paid"], "amount"].sum()) if not invoices.empty else 0.0
    wait_pay = int((~is_paid_status(payments["status"])).sum()) if not payments.empty else 0
    active_camp = int(
        campaigns["status"].astype(str).str.lower().isin({"active", "aktif", "open", "published"}).sum()
    ) if not campaigns.empty else 0

    c1, c2, c3, c4 = st.columns(4)
    c1.markdown(kpi_html("Total KK Terdaftar", f"{total_kk}", "Basis iuran warga"), unsafe_allow_html=True)
    c2.markdown(kpi_html("Total Tunggakan", rp(tot_tunggakan), "Tagihan belum lunas", "brick"), unsafe_allow_html=True)
    c3.markdown(kpi_html("Campaign Aktif", f"{active_camp}", f"Dari {len(campaigns)} campaign", "green"), unsafe_allow_html=True)
    c4.markdown(kpi_html("Menunggu Verifikasi", f"{wait_pay}", "Pembayaran berstatus WAITING"), unsafe_allow_html=True)

    st.markdown('<div style="height:8px"></div>', unsafe_allow_html=True)
    ch1, ch2 = st.columns(2)
    with ch1:
        with st.container(border=True):
            st.markdown('<div class="panel-title">Status tagihan per gang</div>', unsafe_allow_html=True)
            if not invoices.empty and not families.empty:
                inv_fam = invoices.merge(families[["id", "gang"]], left_on="family_id", right_on="id", how="left")
                inv_fam["gang"] = inv_fam["gang"].fillna("Tanpa Gang")
                inv_fam["Status"] = inv_fam["is_paid"].map({True: "Lunas", False: "Belum Lunas"})
                grp = inv_fam.groupby(["gang", "Status"], as_index=False).size()
                fig = px.bar(
                    grp, x="gang", y="size", color="Status", barmode="stack",
                    color_discrete_map={"Lunas": C_GREEN, "Belum Lunas": C_BRICK},
                )
                fig.update_layout(height=270, margin=dict(l=8, r=8, t=8, b=8), plot_bgcolor="white", yaxis_title="Tagihan", xaxis_title="")
                st.plotly_chart(fig, use_container_width=True)
            else:
                st.caption("Data tagihan/keluarga belum tersedia.")

    with ch2:
        with st.container(border=True):
            st.markdown('<div class="panel-title">Target per campaign iuran</div>', unsafe_allow_html=True)
            if not campaigns.empty:
                cdf = campaigns.copy()
                cdf["target_amount"] = pd.to_numeric(cdf["target_amount"], errors="coerce").fillna(0)
                fig = px.bar(cdf.head(8), x="name", y="target_amount", color_discrete_sequence=[C_GREEN_SOFT])
                fig.update_layout(height=270, margin=dict(l=8, r=8, t=8, b=8), plot_bgcolor="white", yaxis=dict(tickprefix="Rp", title=""), xaxis_title="")
                st.plotly_chart(fig, use_container_width=True)
            else:
                st.caption("Belum ada campaign iuran.")

    with st.container(border=True):
        st.markdown('<div class="panel-title">Buku Kas Lengkap</div>', unsafe_allow_html=True)
        if not ledger.empty:
            show_led = ledger.sort_values("dt", ascending=False)[["occurred_on", "type", "pos", "description", "amount"]].copy()
            show_led.columns = ["Tanggal", "Tipe", "Pos", "Keterangan", "Nominal"]
            st.dataframe(show_led, use_container_width=True, hide_index=True)
            st.download_button(
                "Export Buku Kas (CSV)",
                data=show_led.to_csv(index=False).encode("utf-8"),
                file_name="buku_kas_rt.csv",
                mime="text/csv",
            )
        else:
            st.caption("Buku kas masih kosong.")


# =============================================================================
# TAB 3 — KELUHAN & ASPIRASI
# =============================================================================
with tab3:
    st.markdown('<div class="page-title">Keluhan & Aspirasi</div>', unsafe_allow_html=True)
    st.markdown('<div class="page-sub">Monitoring laporan warga, tingkat urgensi, dan dukungan aspirasi.</div>', unsafe_allow_html=True)

    tot_rep = len(reports)
    closed_rep = int(reports["is_closed"].sum()) if not reports.empty else 0
    tot_asp = len(aspirations)
    tot_sup = int(pd.to_numeric(reports["supports"], errors="coerce").fillna(0).sum()) if not reports.empty else 0

    r1, r2, r3, r4 = st.columns(4)
    r1.markdown(kpi_html("Total Laporan", f"{tot_rep}", "Keluhan & laporan warga"), unsafe_allow_html=True)
    r2.markdown(kpi_html("Tiket Selesai", f"{closed_rep}", f"Rasio {pct(closed_rep, tot_rep)}", "green"), unsafe_allow_html=True)
    r3.markdown(kpi_html("Total Aspirasi", f"{tot_asp}", "Usulan warga"), unsafe_allow_html=True)
    r4.markdown(kpi_html("Total Dukungan", f"{tot_sup}", "Upvote laporan"), unsafe_allow_html=True)

    st.markdown('<div style="height:8px"></div>', unsafe_allow_html=True)
    rc1, rc2 = st.columns(2)
    with rc1:
        with st.container(border=True):
            st.markdown('<div class="panel-title">Status laporan</div>', unsafe_allow_html=True)
            if not reports.empty:
                st_cnt = reports["status"].fillna("UNKNOWN").value_counts().reset_index()
                st_cnt.columns = ["Status", "Jumlah"]
                fig = px.pie(st_cnt, names="Status", values="Jumlah", hole=0.55, color_discrete_sequence=DONUT_COLORS)
                fig.update_layout(height=260, margin=dict(l=8, r=8, t=8, b=8))
                st.plotly_chart(fig, use_container_width=True)
            else:
                st.caption("Belum ada laporan.")

    with rc2:
        with st.container(border=True):
            st.markdown('<div class="panel-title">Laporan per kategori</div>', unsafe_allow_html=True)
            if not reports.empty:
                cat_cnt = reports["category"].fillna("Lainnya").value_counts().reset_index()
                cat_cnt.columns = ["Kategori", "Jumlah"]
                fig = px.bar(cat_cnt.sort_values("Jumlah"), x="Jumlah", y="Kategori", orientation="h", color_discrete_sequence=[C_BRICK])
                fig.update_layout(height=260, margin=dict(l=8, r=8, t=8, b=8), plot_bgcolor="white", yaxis_title="")
                st.plotly_chart(fig, use_container_width=True)
            else:
                st.caption("Belum ada laporan.")

    with st.container(border=True):
        st.markdown('<div class="panel-title">Daftar Tiket Keluhan & Laporan</div>', unsafe_allow_html=True)
        if not reports.empty:
            fc1, fc2 = st.columns(2)
            kinds = ["Semua"] + sorted(reports["kind"].dropna().unique().tolist())
            statuses = ["Semua"] + sorted(reports["status"].dropna().astype(str).unique().tolist())
            sel_k = fc1.selectbox("Filter Tipe", kinds)
            sel_s = fc2.selectbox("Filter Status", statuses)
            rf = reports.copy()
            if sel_k != "Semua":
                rf = rf[rf["kind"] == sel_k]
            if sel_s != "Semua":
                rf = rf[rf["status"].astype(str) == sel_s]
            cols = ["ticket_code", "kind", "category", "urgency", "title", "location", "status", "supports", "created_at"]
            st.dataframe(rf[[c for c in cols if c in rf.columns]].sort_values("created_at", ascending=False), use_container_width=True, hide_index=True)
        else:
            st.caption("Belum ada tiket.")

    with st.container(border=True):
        st.markdown('<div class="panel-title">Daftar Aspirasi Warga</div>', unsafe_allow_html=True)
        if not aspirations.empty:
            st.dataframe(
                aspirations[["category", "scope", "title", "status", "supports", "created_at"]].sort_values("created_at", ascending=False),
                use_container_width=True, hide_index=True,
            )
        else:
            st.caption("Belum ada aspirasi.")


# =============================================================================
# TAB 4 — KEGIATAN & PENGUMUMAN
# =============================================================================
with tab4:
    st.markdown('<div class="page-title">Kegiatan & Pengumuman</div>', unsafe_allow_html=True)
    st.markdown('<div class="page-sub">Kehadiran kegiatan/ronda dan daftar pengumuman RT.</div>', unsafe_allow_html=True)

    e1, e2, e3, e4 = st.columns(4)
    e1.markdown(kpi_html("Total Kegiatan", f"{len(events)}", "Rapat, ronda & kerja bakti"), unsafe_allow_html=True)
    e2.markdown(kpi_html("Total RSVP", f"{len(rsvps)}", "Konfirmasi hadir"), unsafe_allow_html=True)
    e3.markdown(kpi_html("Total Check-in", f"{len(checkins)}", "Kehadiran tercatat", "green"), unsafe_allow_html=True)
    e4.markdown(kpi_html("Pengumuman", f"{len(announcements)}", "Aktif & arsip"), unsafe_allow_html=True)

    st.markdown('<div style="height:8px"></div>', unsafe_allow_html=True)
    ec1, ec2 = st.columns([1.45, 1])
    with ec1:
        with st.container(border=True):
            st.markdown('<div class="panel-title">RSVP vs Check-in per kegiatan</div>', unsafe_allow_html=True)
            if not events.empty:
                r_cnt = rsvps.groupby("event_id").size().rename("RSVP") if not rsvps.empty else pd.Series(dtype=int)
                c_cnt = checkins.groupby("event_id").size().rename("Check-in") if not checkins.empty else pd.Series(dtype=int)
                ev_m = events[["id", "title", "date"]].set_index("id").join([r_cnt, c_cnt]).fillna(0).reset_index()
                ev_m["label"] = ev_m["title"].astype(str).str.slice(0, 26)
                ev_long = ev_m.melt(id_vars=["label"], value_vars=["RSVP", "Check-in"], var_name="Metrik", value_name="Jumlah")
                fig = px.bar(
                    ev_long.tail(16), x="label", y="Jumlah", color="Metrik", barmode="group",
                    color_discrete_map={"RSVP": C_BRICK_SOFT, "Check-in": C_GREEN},
                )
                fig.update_layout(height=270, margin=dict(l=8, r=8, t=8, b=8), plot_bgcolor="white", xaxis_title="")
                st.plotly_chart(fig, use_container_width=True)
            else:
                st.caption("Belum ada data kegiatan.")

    with ec2:
        with st.container(border=True):
            st.markdown('<div class="panel-title">Metode check-in</div>', unsafe_allow_html=True)
            if not checkins.empty and "method" in checkins.columns:
                mc = checkins["method"].fillna("Manual").value_counts().reset_index()
                mc.columns = ["Metode", "Jumlah"]
                fig = px.pie(mc, names="Metode", values="Jumlah", hole=0.55, color_discrete_sequence=DONUT_COLORS)
                fig.update_layout(height=270, margin=dict(l=8, r=8, t=8, b=8))
                st.plotly_chart(fig, use_container_width=True)
            else:
                st.caption("Belum ada check-in tercatat.")

    with st.container(border=True):
        st.markdown('<div class="panel-title">Pengumuman Terbaru</div>', unsafe_allow_html=True)
        if not announcements.empty:
            ann_s = announcements.sort_values(["pinned", "created_at"], ascending=[False, False]).head(10)
            for _, row in ann_s.iterrows():
                pin = "📌 " if str(row.get("pinned", 0)) in {"1", "True", "true"} else ""
                cat = str(row.get("category", "Umum"))
                tgl = str(row.get("created_at", ""))[:10]
                st.markdown(
                    f'<div class="list-row">'
                    f'<span>{pin}<strong>{row.get("title", "-")}</strong> '
                    f'<small style="color:#6B7280">· {tgl}</small></span>'
                    f'<span class="badge badge-ok">{cat}</span></div>',
                    unsafe_allow_html=True,
                )
        else:
            st.caption("Belum ada pengumuman.")

    if not events.empty:
        with st.container(border=True):
            st.markdown('<div class="panel-title">Daftar Kegiatan</div>', unsafe_allow_html=True)
            st.dataframe(
                events[["date", "title", "category", "location", "mandatory", "status"]].sort_values("date", ascending=False),
                use_container_width=True, hide_index=True,
            )
