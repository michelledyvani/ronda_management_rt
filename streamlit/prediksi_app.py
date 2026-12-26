"""
Prediksi Kas & Iuran RT Digital (RONDA) — Khusus Iframe Prediksi
Tema: Hijau & Merah Bata | Tanpa Sidebar | Bahasa Non-Teknis
"""

from __future__ import annotations

import os
import sqlite3
import tempfile
from pathlib import Path
from typing import Optional

import pandas as pd
import plotly.graph_objects as go
import streamlit as st

st.set_page_config(
    page_title="Prediksi Kas RT — RONDA",
    page_icon="📈",
    layout="wide",
    initial_sidebar_state="collapsed",
)

# Tema: Hijau & Merah Bata (serasi dengan dashboard_app.py)
C_GREEN = "#1B5E3F"
C_GREEN_SOFT = "#5D9B7E"
C_BRICK = "#B23A2E"
C_AMBER = "#C97A1A"
C_BORDER = "#E6E1DD"
C_TEXT_MUTED = "#6B7280"

st.markdown(
    f"""
    <style>
      [data-testid="stSidebar"],
      [data-testid="collapsedControl"],
      [data-testid="stSidebarCollapsedControl"],
      header[data-testid="stHeader"],
      #MainMenu,
      footer {{
        display: none !important;
      }}
      .block-container {{
        padding: 0.65rem 1.0rem 1.5rem 1.0rem !important;
        max-width: 100% !important;
      }}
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
        font-size: 1.42rem;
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


def rp(val: float | int | None) -> str:
    if val is None or pd.isna(val):
        return "Rp0"
    sign = "-" if val < 0 else ""
    return f"{sign}Rp{abs(round(val)):,}".replace(",", ".")


def kpi_html(label: str, value: str, sub: str = "", tone: str = "") -> str:
    cls = f"kpi-value {tone}".strip()
    return (
        f'<div class="kpi-card">'
        f'  <div class="kpi-label">{label}</div>'
        f'  <div class="{cls}">{value}</div>'
        f'  <div class="kpi-sub">{sub}</div>'
        f'</div>'
    )


def find_db_path() -> Optional[Path]:
    env_path = os.getenv("RT_DB_PATH")
    if env_path and Path(env_path).exists():
        return Path(env_path).resolve()
    for p in [
        Path("data/rt.db"),
        Path(__file__).parent / "data" / "rt.db",
        Path("rt.db"),
        Path(__file__).parent / "rt.db",
    ]:
        if p.exists():
            return p.resolve()
    return None


@st.cache_data(ttl=30, show_spinner=False)
def load_baseline_tables(db_path: str, mtime: float) -> dict[str, pd.DataFrame]:
    del mtime
    conn = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
    queries = {
        "rt_profile": "SELECT rt, rw, kelurahan, kota, emergency_target FROM rt_profile",
        "families": "SELECT id FROM families",
        "dues_campaigns": "SELECT per_kk_amount FROM dues_campaigns",
        "invoices": "SELECT amount, status FROM invoices",
        "cash_ledger": "SELECT type, amount, occurred_on, created_at FROM cash_ledger",
    }
    out: dict[str, pd.DataFrame] = {}
    try:
        for k, sql in queries.items():
            try:
                out[k] = pd.read_sql_query(sql, conn)
            except Exception:
                out[k] = pd.DataFrame()
    finally:
        conn.close()
    return out


# Baris expander tipis di paling atas (tanpa sidebar)
with st.expander("Ganti dataset rt.db untuk sesi ini", expanded=False):
    uploaded = st.file_uploader(
        "Unggah file rt.db terbaru (opsional — jika kosong otomatis membaca data/rt.db)",
        type=["db", "sqlite", "sqlite3"],
        label_visibility="collapsed",
    )

db_path = find_db_path()
if uploaded is not None:
    tmp_path = Path(tempfile.gettempdir()) / "ronda_prediksi_uploaded.db"
    tmp_path.write_bytes(uploaded.getvalue())
    db_path = tmp_path

if not db_path:
    st.warning("File `data/rt.db` belum ditemukan. Klik **Ganti dataset rt.db untuk sesi ini** di atas untuk mengunggah file database.")
    st.stop()

data = load_baseline_tables(str(db_path), db_path.stat().st_mtime)
rt_prof = data["rt_profile"]
ledger = data["cash_ledger"].copy()
families = data["families"]
campaigns = data["dues_campaigns"]
invoices = data["invoices"].copy()

# Hitung angka dasar (baseline) dari data aktual
if not ledger.empty:
    ledger["dt"] = pd.to_datetime(ledger["occurred_on"], errors="coerce")
    if ledger["dt"].isna().all():
        ledger["dt"] = pd.to_datetime(ledger["created_at"], errors="coerce")
    ledger["amount"] = pd.to_numeric(ledger["amount"], errors="coerce").fillna(0)
    ledger["is_in"] = ledger["type"].astype(str).str.lower().str.strip().isin({"in", "masuk", "pemasukan", "income"})
    ledger["signed"] = ledger["amount"].where(ledger["is_in"], -ledger["amount"])
    base_saldo = float(ledger["signed"].sum())
    n_months = max(int(ledger["dt"].dt.to_period("M").nunique()), 1) if ledger["dt"].notna().any() else 1
    base_in_monthly = float(ledger.loc[ledger["is_in"], "amount"].sum()) / n_months
    base_out_monthly = float(ledger.loc[~ledger["is_in"], "amount"].sum()) / n_months
else:
    base_saldo, base_in_monthly, base_out_monthly = 0.0, 0.0, 0.0

base_kk = len(families) if not families.empty else 50
if not invoices.empty:
    invoices["amount"] = pd.to_numeric(invoices["amount"], errors="coerce").fillna(0)
    invoices["is_paid"] = invoices["status"].astype(str).str.lower().str.strip().isin({"paid", "lunas", "settled"})
    base_compliance = float(invoices["is_paid"].mean() * 100)
else:
    base_compliance = 80.0

if not campaigns.empty and "per_kk_amount" in campaigns.columns:
    vals = pd.to_numeric(campaigns["per_kk_amount"], errors="coerce").dropna()
    base_dues = float(vals.median()) if not vals.empty else 50000.0
elif not invoices.empty:
    base_dues = float(invoices["amount"].median())
else:
    base_dues = 50000.0

emergency_target = 0.0
if not rt_prof.empty and "emergency_target" in rt_prof.columns:
    emergency_target = float(pd.to_numeric(rt_prof["emergency_target"].iloc[0], errors="coerce") or 0.0)

# Header
st.markdown('<div class="page-title">Prediksi Kas RT</div>', unsafe_allow_html=True)
st.markdown(
    '<div class="page-sub">Perkirakan kondisi kas RT ke depan berdasarkan perubahan iuran, tingkat pembayaran warga, biaya rutin, atau rencana kegiatan besar — tanpa mengubah data asli.</div>',
    unsafe_allow_html=True,
)

# Preset pilihan cepat
preset = st.radio(
    "Pilih Skenario",
    ["Atur Sendiri", "Optimis (Bayar 95%)", "Waspada (Biaya +15%, Bayar 75%)", "Rencana Proyek Besar"],
    horizontal=True,
)

if preset == "Optimis (Bayar 95%)":
    d_dues, d_comp, d_cost, d_proj, d_extra = 0, 95, 0, 0, 250000
elif preset == "Waspada (Biaya +15%, Bayar 75%)":
    d_dues, d_comp, d_cost, d_proj, d_extra = 0, 75, 15, 0, 0
elif preset == "Rencana Proyek Besar":
    d_dues, d_comp, d_cost, d_proj, d_extra = 10000, 90, 5, 10000000, 0
else:
    d_dues = 0
    d_comp = int(round(min(max(base_compliance, 40.0), 100.0)))
    d_cost, d_proj, d_extra = 0, 0, 0

col_ctrl, col_res = st.columns([1.05, 1.95])

with col_ctrl:
    with st.container(border=True):
        st.markdown('<div class="panel-title">Asumsi Prediksi</div>', unsafe_allow_html=True)
        st.markdown(
            f'<div class="panel-sub">Data saat ini: {base_kk} KK · Iuran ~{rp(base_dues)}/KK · '
            f'Kepatuhan {base_compliance:.1f}%</div>'.replace(".", ","),
            unsafe_allow_html=True,
        )
        horizon = st.select_slider("Jangka waktu prediksi (bulan)", options=[3, 6, 12, 18, 24], value=12)
        delta_dues = st.slider("Perubahan iuran per KK / bulan (Rp)", -25000, 100000, d_dues, 5000)
        sim_comp = st.slider("Perkiraan warga membayar tepat waktu (%)", 40, 100, d_comp, 1)
        cost_pct = st.slider("Perubahan biaya rutin RT (%)", -30, 50, d_cost, 1)
        extra_in = st.number_input("Tambahan donasi / pemasukan lain per bulan (Rp)", 0, 50_000_000, int(d_extra), 100_000)
        proj_cost = st.number_input(
            "Biaya rencana proyek sekali bayar (Rp)",
            0, 100_000_000, int(d_proj), 500_000,
            help="Misal: perbaikan jalan, pasang CCTV, atau renovasi pos ronda.",
        )
        if emergency_target <= 0:
            emergency_target = float(
                st.number_input("Target dana darurat RT (Rp)", 0, 100_000_000, int(max(base_out_monthly * 3, 5_000_000)), 500_000)
            )

# Kalkulasi
new_dues = max(base_dues + delta_dues, 0.0)
base_dues_rev = base_kk * base_dues * (base_compliance / 100.0)
other_in = max(base_in_monthly - base_dues_rev, 0.0)

pred_in = (base_kk * new_dues * (sim_comp / 100.0)) + other_in + float(extra_in)
pred_out = base_out_monthly * (1.0 + cost_pct / 100.0)
base_net = base_in_monthly - base_out_monthly
pred_net = pred_in - pred_out

today_m = pd.Timestamp.today().to_period("M")
months = [(today_m + i).strftime("%b %Y") for i in range(1, horizon + 1)]
rows = []
b_bal, p_bal = base_saldo, base_saldo
for idx, lbl in enumerate(months, start=1):
    b_bal += base_net
    out_m = pred_out + (float(proj_cost) if idx == 1 else 0.0)
    p_bal += pred_in - out_m
    rows.append(
        {
            "Bulan": lbl,
            "Saldo Saat Ini": round(b_bal),
            "Saldo Prediksi": round(p_bal),
            "Selisih": round(p_bal - b_bal),
            "Pemasukan Prediksi": round(pred_in),
            "Pengeluaran Prediksi": round(out_m),
        }
    )
proj_df = pd.DataFrame(rows)

final_base = float(proj_df["Saldo Saat Ini"].iloc[-1])
final_pred = float(proj_df["Saldo Prediksi"].iloc[-1])

with col_res:
    k1, k2, k3, k4 = st.columns(4)
    k1.markdown(kpi_html("Pemasukan / Bln", rp(pred_in), f"Saat ini {rp(base_in_monthly)}", "green"), unsafe_allow_html=True)
    k2.markdown(kpi_html("Pengeluaran / Bln", rp(pred_out), f"Saat ini {rp(base_out_monthly)}", "brick"), unsafe_allow_html=True)
    k3.markdown(
        kpi_html("Surplus / Defisit Bln", rp(pred_net), f"Selisih {rp(pred_net - base_net)}", "green" if pred_net >= 0 else "brick"),
        unsafe_allow_html=True,
    )
    k4.markdown(
        kpi_html(f"Saldo Bln ke-{horizon}", rp(final_pred), f"Saat ini {rp(final_base)}", "green" if final_pred >= emergency_target else "brick"),
        unsafe_allow_html=True,
    )

    st.markdown('<div style="height:6px"></div>', unsafe_allow_html=True)
    if final_pred < 0:
        st.error(f"Perhatian: dengan asumsi ini, kas RT berpotensi minus ({rp(final_pred)}) dalam {horizon} bulan.")
    elif final_pred < emergency_target:
        st.warning(f"Saldo prediksi ({rp(final_pred)}) masih di bawah target dana darurat RT ({rp(emergency_target)}).")
    else:
        st.success(f"Aman: saldo prediksi ({rp(final_pred)}) berada di atas target dana darurat RT ({rp(emergency_target)}).")

    with st.container(border=True):
        st.markdown('<div class="panel-title">Grafik Prediksi Saldo Kas</div>', unsafe_allow_html=True)
        st.markdown('<div class="panel-sub">Perbandingan tren saat ini vs hasil prediksi</div>', unsafe_allow_html=True)
        fig = go.Figure()
        fig.add_scatter(
            x=proj_df["Bulan"], y=proj_df["Saldo Saat Ini"], name="Tren Saat Ini",
            mode="lines+markers", line=dict(color="#6B7280", width=2, dash="dash"),
        )
        fig.add_scatter(
            x=proj_df["Bulan"], y=proj_df["Saldo Prediksi"], name="Hasil Prediksi",
            mode="lines+markers", line=dict(color=C_GREEN, width=3),
            fill="tozeroy", fillcolor="rgba(27, 94, 63, 0.10)",
        )
        if emergency_target > 0:
            fig.add_hline(
                y=emergency_target, line_dash="dot", line_color=C_BRICK,
                annotation_text=f"Target Dana Darurat ({rp(emergency_target)})",
                annotation_position="top left",
            )
        fig.update_layout(
            height=280, margin=dict(l=8, r=8, t=12, b=8),
            legend=dict(orientation="h", yanchor="bottom", y=1.02, xanchor="left", x=0),
            yaxis=dict(tickprefix="Rp", gridcolor="#F3F4F6"),
            plot_bgcolor="white",
        )
        st.plotly_chart(fig, use_container_width=True)

    with st.container(border=True):
        st.markdown('<div class="panel-title">Perbandingan Arus Kas Bulanan</div>', unsafe_allow_html=True)
        cmp_df = pd.DataFrame(
            {
                "Kategori": ["Pemasukan", "Pengeluaran", "Surplus/Defisit"],
                "Saat Ini": [base_in_monthly, base_out_monthly, base_net],
                "Prediksi": [pred_in, pred_out, pred_net],
            }
        )
        fig2 = go.Figure()
        fig2.add_bar(name="Saat Ini", x=cmp_df["Kategori"], y=cmp_df["Saat Ini"], marker_color="#9CA3AF")
        fig2.add_bar(name="Prediksi", x=cmp_df["Kategori"], y=cmp_df["Prediksi"], marker_color=C_BRICK)
        fig2.update_layout(
            barmode="group", height=220, margin=dict(l=8, r=8, t=8, b=8),
            legend=dict(orientation="h", yanchor="bottom", y=1.02, xanchor="left", x=0),
            yaxis=dict(tickprefix="Rp", gridcolor="#F3F4F6"),
            plot_bgcolor="white",
        )
        st.plotly_chart(fig2, use_container_width=True)

with st.container(border=True):
    st.markdown('<div class="panel-title">Rincian Prediksi per Bulan</div>', unsafe_allow_html=True)
    st.dataframe(proj_df, use_container_width=True, hide_index=True)
    st.download_button(
        "Export Hasil Prediksi (CSV)",
        data=proj_df.to_csv(index=False).encode("utf-8"),
        file_name="prediksi_kas_rt.csv",
        mime="text/csv",
    )