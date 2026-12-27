/**
 * src/components/StudentList.jsx — Tabel Daftar Siswa dengan Aksi Edit & Hapus
 * Menampilkan daftar siswa terfilter, highlight baris yang sedang diedit,
 * serta tombol Edit & Hapus (yang memicu modal konfirmasi di App.jsx).
 */

export default function StudentList({
  students,
  editingId,
  onEditStudent,
  onRequestDelete,
  hasActiveFilter,
}) {
  if (students.length === 0) {
    return (
      <div className="empty-box">
        {hasActiveFilter
          ? "Tidak ada data siswa yang cocok dengan kata kunci pencarian atau filter jurusan."
          : "Belum ada data siswa tersimpan. Silakan tambahkan melalui formulir di atas."}
      </div>
    );
  }

  return (
    <div className="table-wrap">
      <table className="student-table">
        <thead>
          <tr>
            <th>No</th>
            <th>NIM</th>
            <th>Nama Lengkap</th>
            <th>Jurusan</th>
            <th>Angkatan</th>
            <th style={{ textAlign: "right" }}>Aksi</th>
          </tr>
        </thead>
        <tbody>
          {students.map((student, index) => {
            const isEditing = student.id === editingId;
            return (
              <tr key={student.id} className={isEditing ? "row-editing" : ""}>
                <td>{index + 1}</td>
                <td>
                  <code className="nim-code">{student.nim}</code>
                </td>
                <td>
                  <b>{student.nama}</b>
                  {isEditing && <span className="inline-tag">Sedang diedit</span>}
                </td>
                <td>
                  <span className="jur-badge">{student.jurusan}</span>
                </td>
                <td>{student.angkatan}</td>
                <td>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn-edit"
                      onClick={() => onEditStudent(student)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn-del"
                      onClick={() => onRequestDelete(student)}
                    >
                      Hapus
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
