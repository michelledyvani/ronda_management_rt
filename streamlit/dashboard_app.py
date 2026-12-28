"""
Dashboard RT Digital (RONDA) — 4 Tab Utama (Siap Embed Iframe)
Tema: Hijau & Merah Bata | Tanpa Sidebar | Auto-refresh saat rt.xlsx berubah
"""

from __future__ import annotations

import os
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
# Sumber Database Excel (Auto-deteksi rt.xlsx + Opsi Upload di Atas)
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
