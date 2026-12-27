/**
 * src/components/StudentList.jsx — Daftar Mahasiswa dalam Bentuk Tabel Responsif
 * Menampilkan daftar mahasiswa + tombol hapus per baris + pesan kosong (empty state)
 */

export default function StudentList({ students, onDeleteStudent, searchQuery }) {
  if (students.length === 0) {
    return (
      <div className="empty-box">
        {searchQuery
          ? `Tidak ditemukan mahasiswa dengan kata kunci "${searchQuery}".`
          : "Belum ada data mahasiswa. Tambahkan lewat formulir di atas."}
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
            <th>Nama Mahasiswa</th>
            <th>Jurusan</th>
            <th>Angkatan</th>
            <th>Aksi</th>
          </tr>
        </thead>
        <tbody>
          {students.map((student, index) => (
            <tr key={student.id}>
              <td>{index + 1}</td>
              <td>
                <code className="nim-code">{student.nim}</code>
              </td>
              <td>
                <b>{student.nama}</b>
              </td>
              <td>
                <span className="jur-badge">{student.jurusan}</span>
              </td>
              <td>{student.angkatan}</td>
              <td>
                <button
                  type="button"
                  className="btn-del"
                  onClick={() => onDeleteStudent(student.id)}
                >
                  Hapus
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
