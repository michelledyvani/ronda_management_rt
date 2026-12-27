/**
 * src/components/StudentForm.jsx — Form Tambah Data Mahasiswa
 * Menggunakan controlled inputs (useState) + validasi dasar sebelum disimpan ke App.jsx
 */

import { useState } from "react";

const JURUSAN_LIST = [
  "Sistem Informasi",
  "Informatika",
  "Sains Data",
  "Bisnis Digital",
  "Teknik Komputer",
];

export default function StudentForm({ onAddStudent, existingNims }) {
  const [nama, setNama] = useState("");
  const [nim, setNim] = useState("");
  const [jurusan, setJurusan] = useState("Sistem Informasi");
  const [angkatan, setAngkatan] = useState("2024");
  const [error, setError] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanNama = nama.trim();
    const cleanNim = nim.trim();

    if (cleanNama.length < 3) {
      return setError("Nama mahasiswa wajib diisi minimal 3 karakter.");
    }
    if (!/^\d{5,15}$/.test(cleanNim)) {
      return setError("NIM harus berupa angka 5–15 digit.");
    }
    if (existingNims.includes(cleanNim)) {
      return setError(`NIM ${cleanNim} sudah terdaftar.`);
    }

    onAddStudent({
      id: Date.now(),
      nama: cleanNama,
      nim: cleanNim,
      jurusan,
      angkatan: Number(angkatan),
    });

    // Reset form setelah berhasil tambah
    setNama("");
    setNim("");
    setError("");
  };

  return (
    <form className="card form-card" onSubmit={handleSubmit}>
      <h2 className="sec-title">+ Tambah Data Mahasiswa</h2>

      {error && <div className="alert-err">{error}</div>}

      <div className="form-grid">
        <label className="field">
          <span>Nama Lengkap</span>
          <input
            type="text"
            value={nama}
            onChange={(e) => setNama(e.target.value)}
            placeholder="Contoh: Nadia Putri"
          />
        </label>

        <label className="field">
          <span>NIM</span>
          <input
            type="text"
            value={nim}
            onChange={(e) => setNim(e.target.value)}
            placeholder="Contoh: 24082010045"
          />
        </label>

        <label className="field">
          <span>Jurusan</span>
          <select value={jurusan} onChange={(e) => setJurusan(e.target.value)}>
            {JURUSAN_LIST.map((j) => (
              <option key={j} value={j}>
                {j}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span>Angkatan</span>
          <input
            type="number"
            min="2018"
            max="2028"
            value={angkatan}
            onChange={(e) => setAngkatan(e.target.value)}
          />
        </label>
      </div>

      <button type="submit" className="btn-primary">
        Simpan Mahasiswa
      </button>
    </form>
  );
}
