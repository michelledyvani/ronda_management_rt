/**
 * src/components/ErrorBoundary.jsx — Menangkap Error Render React (Anti Layar Putih)
 * Jika salah satu komponen anak gagal render, tampilkan UI pemulihan yang ramah pengguna.
 */

import React from "react";

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, errorMessage: error?.message || "Kesalahan tidak terduga." };
  }

  componentDidCatch(error, info) {
    console.error("[ErrorBoundary KopiKita]", error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto my-12 max-w-lg rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-xl font-bold text-red-700">
            !
          </div>
          <h2 className="text-lg font-extrabold text-[#4E2F1E]">Ups, Terjadi Kendala Tampilan</h2>
          <p className="mt-1 text-sm text-[#6B584D]">
            Halaman tidak dapat ditampilkan sementara ({this.state.errorMessage}). Data keranjang Anda tetap aman.
          </p>
          <button
            type="button"
            onClick={() => window.location.assign("/")}
            className="mt-4 rounded-xl bg-[#4E2F1E] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#351F13]"
          >
            Kembali ke Beranda
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
