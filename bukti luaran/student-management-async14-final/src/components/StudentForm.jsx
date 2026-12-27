/**
 * src/components/StudentForm.jsx — Form Tambah & Edit Data Siswa (Final Async 14)
 * Mendukung mode Tambah & Edit, validasi input kosong, format NIM/angkatan,
 * serta pencegahan NIM duplikat (dengan pengecualian NIM milik data yang sedang diedit).
 */

import { useEffect, useState } from "react";

export const JURUSAN_LIST = [
  "Sistem Informasi",
  "Informatika",
  "Sains Data",
  "Bisnis Digital",
  "Teknik Komputer",
];

export default function StudentForm({
  onSaveStudent,
  editingStudent,
  onCancelEdit,
  students,
}) {
  const [nama, setNama] = useState("");
  const [nim, setNim] = useState("");
  const [jurusan, setJurusan] = useState("Sistem Informasi");
  const [angkatan, setAngkatan] = useState("2024");
  const [error, setError] = useState("");

  // Isi form otomatis ketika pengguna memilih salah satu baris untuk diedit
  useEffect(() => {
    if (editingStudent) {
      setNama(editingStudent.nama);
      setNim(editingStudent.nim);
      setJurusan(editingStudent.jurusan);
      setAngkatan(String(editingStudent.angkatan));
      setError("");
    } else {
      setNama("");
      setNim("");
      setJurusan("Sistem Informasi");
      setAngkatan("2024");
      setError("");
    }
  }, [editingStudent]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanNama = nama.trim();
    const cleanNim = nim.trim();
    const numAngkatan = Number(angkatan);

    // 1. Validasi input kosong & panjang minimal
    if (!cleanNama) {
      return setError("Nama lengkap siswa tidak boleh kosong.");
    }
    if (cleanNama.length < 3) {
      return setError("Nama lengkap minimal 3 karakter.");
    }
    if (!cleanNim) {
      return setError("NIM tidak boleh kosong.");
    }
    if (!/^\d{5,15}$/.test(cleanNim)) {
      return setError("NIM wajib berupa angka 5–15 digit tanpa spasi.");
    }
    if (!angkatan || Number.isNaN(numAngkatan) || numAngkatan < 2018 || numAngkatan > 2028) {
      return setError("Angkatan wajib diisi antara tahun 2018 sampai 2028.");
    }

    // 2. Validasi NIM duplikat (abaikan NIM milik data yang sedang diedit sendiri)
    const isDuplicate = students.some(
      (item) => item.nim === cleanNim && item.id !== editingStudent?.id
    );
    if (isDuplicate) {
      return setError(`NIM ${cleanNim} sudah terdaftar! Gunakan NIM lain yang unik.`);
    }

    onSaveStudent({
      id: editingStudent ? editingStudent.id : Date.now(),
      nama: cleanNama,
      nim: cleanNim,
      jurusan,
      angkatan: numAngkatan,
    });

    // Reset form setelah berhasil simpan
    if (!editingStudent) {
      setNama("");
      setNim("");
      setJurusan("Sistem Informasi");
      setAngkatan("2024");
    }
    setError("");
  };

  const isEditMode = Boolean(editingStudent);

  return (
    <form className={`card form-card ${isEditMode ? "editing-mode" : ""}`} onSubmit={handleSubmit} noValidate>
      <div className="form-head">
        <div>
          <h2 className="sec-title" style={{ margin: 0 }}>
            {isEditMode ? "✏️ Edit Data Siswa" : "+ Tambah Data Siswa Baru"}
          </h2>
          <span className="sub-txt">
            {isEditMode
              ? `Sedang memperbarui data milik ${editingStudent.nama} (NIM ${editingStudent.nim}).`
              : "Semua kolom wajib diisi dan NIM tidak boleh sama dengan data yang sudah ada."}
          </span>
        </div>
        {isEditMode && <span className="mode-badge">Mode Edit Aktif</span>}
      </div>

      {error && (
        <div className="alert-err" role="alert">
          ⚠️ {error}
        </div>
      )}

      <div className="form-grid">
        <label className="field">
          <span>Nama Lengkap *</span>
          <input
            type="text"
            value={nama}
            onChange={(e) => setNama(e.target.value)}
            placeholder="Contoh: Nadia Putri Larasati"
          />
        </label>

        <label className="field">
          <span>NIM (Unik) *</span>
          <input
            type="text"
            value={nim}
            onChange={(e) => setNim(e.target.value)}
            placeholder="Contoh: 24082010045"
          />
        </label>

        <label className="field">
          <span>Jurusan *</span>
          <select value={jurusan} onChange={(e) => setJurusan(e.target.value)}>
            {JURUSAN_LIST.map((j) => (
              <option key={j} value={j}>
                {j}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span>Angkatan *</span>
          <input
            type="number"
            min="2018"
            max="2028"
            value={angkatan}
            onChange={(e) => setAngkatan(e.target.value)}
          />
        </label>
      </div>

      <div className="form-actions">
        <button type="submit" className={isEditMode ? "btn-update" : "btn-primary"}>
          {isEditMode ? "Simpan Perubahan" : "Simpan Siswa"}
        </button>
        {isEditMode && (
          <button type="button" className="btn-secondary" onClick={onCancelEdit}>
            Batal Edit
          </button>
        )}
      </div>
    </form>
  );
}
