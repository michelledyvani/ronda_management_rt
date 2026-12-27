/**
 * src/components/ConfirmDeleteModal.jsx — Modal Konfirmasi Sebelum Hapus Data Siswa
 * Mencegah penghapusan data secara tidak sengaja dengan menampilkan detail Nama & NIM.
 */

export default function ConfirmDeleteModal({ student, onCancel, onConfirm }) {
  if (!student) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="del-title">
      <div className="modal-box">
        <div className="modal-icon">⚠️</div>
        <h3 id="del-title" className="modal-title">Konfirmasi Hapus Data Siswa</h3>
        <p className="modal-desc">
          Apakah Anda yakin ingin menghapus data <b>{student.nama}</b> (NIM{" "}
          <code>{student.nim}</code> · {student.jurusan})? Tindakan ini tidak dapat dibatalkan.
        </p>
        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onCancel}>
            Batal
          </button>
          <button type="button" className="btn-danger" onClick={() => onConfirm(student.id)}>
            Ya, Hapus Data
          </button>
        </div>
      </div>
    </div>
  );
}
