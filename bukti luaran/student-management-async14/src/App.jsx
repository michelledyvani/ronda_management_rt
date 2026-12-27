/**
 * src/App.jsx — Aplikasi Student Management (Async 14)
 * Menggunakan useState untuk daftar mahasiswa & pencarian, serta useEffect untuk
 * menyinkronkan data ke localStorage agar tetap tersimpan saat halaman di-refresh.
 */

import { useEffect, useState } from "react";
import StudentForm from "./components/StudentForm";
import StudentList from "./components/StudentList";

const STORAGE_KEY = "student_management_async14_v1";

// Data awal contoh jika localStorage masih kosong
const INITIAL_STUDENTS = [
  { id: 1, nama: "Michelle Evelyn Dyvani", nim: "24082010016", jurusan: "Sistem Informasi", angkatan: 2024 },
  { id: 2, nama: "Nadia Putri Larasati",   nim: "24082010028", jurusan: "Sistem Informasi", angkatan: 2024 },
  { id: 3, nama: "Raka Pratama Wijaya",    nim: "23081010054", jurusan: "Informatika",      angkatan: 2023 },
  { id: 4, nama: "Dina Kartika Sari",      nim: "25083010012", jurusan: "Sains Data",       angkatan: 2025 },
];

export default function App() {
  // 1. Baca data awal dari localStorage saat komponen pertama kali dimuat
  const [students, setStudents] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : INITIAL_STUDENTS;
    } catch {
      return INITIAL_STUDENTS;
    }
  });

  const [searchQuery, setSearchQuery] = useState("");

  // 2. Simpan otomatis ke localStorage setiap kali state `students` berubah
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(students));
  }, [students]);

  const handleAddStudent = (newStudent) => {
    setStudents((prev) => [newStudent, ...prev]);
  };

  const handleDeleteStudent = (id) => {
    setStudents((prev) => prev.filter((item) => item.id !== id));
  };

  // 3. Saring mahasiswa berdasarkan pencarian nama atau NIM
  const filteredStudents = students.filter((s) =>
    `${s.nama} ${s.nim}`.toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

  return (
    <div className="app-shell">
      <header className="hero">
        <div className="hero-inner">
          <span className="eyebrow">ASYNC 14 · REACTJS + VITE · USESTATE &amp; USEEFFECT</span>
          <h1>Student Management App</h1>
          <p>
            Kelola data mahasiswa (Nama, NIM, Jurusan, Angkatan) tersimpan otomatis di{" "}
            <code>localStorage</code> agar aman saat halaman di-refresh.
          </p>
        </div>
        <div className="stat-pill">
          Total: <b>{students.length}</b> Mahasiswa · 💾 Sync Aktif
        </div>
      </header>

      <main className="container">
        <StudentForm
          onAddStudent={handleAddStudent}
          existingNims={students.map((s) => s.nim)}
        />

        <section className="card list-card">
          <div className="list-toolbar">
            <div>
              <h2 className="sec-title" style={{ margin: 0 }}>
                Daftar Mahasiswa ({filteredStudents.length})
              </h2>
              <span className="sub-txt">Ketik nama atau NIM untuk menyaring data secara langsung.</span>
            </div>
            <input
              type="search"
              className="search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="🔍 Cari nama atau NIM mahasiswa..."
              aria-label="Cari nama mahasiswa"
            />
          </div>

          <StudentList
            students={filteredStudents}
            onDeleteStudent={handleDeleteStudent}
            searchQuery={searchQuery}
          />
        </section>
      </main>
    </div>
  );
}
