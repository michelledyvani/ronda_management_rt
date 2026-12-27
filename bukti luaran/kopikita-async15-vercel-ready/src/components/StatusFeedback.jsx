/**
 * src/components/StatusFeedback.jsx — Komponen Modular Loading & Error State
 */

export function LoadingState({ label = "Memuat data KopiKita..." }) {
  return (
    <div className="status-box loading-box" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <div>
        <strong>Sedang Memuat</strong>
        <p>{label}</p>
      </div>
    </div>
  );
}

export function ErrorState({
  message = "Terjadi kendala saat mengambil data. Periksa koneksi Anda lalu coba lagi.",
  onRetry,
}) {
  return (
    <div className="status-box error-box" role="alert">
      <span className="err-icon" aria-hidden="true">⚠️</span>
      <div className="err-body">
        <strong>Gagal Memuat Data</strong>
        <p>{message}</p>
      </div>
      {onRetry && (
        <button type="button" className="btn-retry" onClick={onRetry}>
          Coba Lagi
        </button>
      )}
    </div>
  );
}
