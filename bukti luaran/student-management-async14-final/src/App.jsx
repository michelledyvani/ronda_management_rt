/**
 * src/App.jsx — Aplikasi Student Management (Pengumpulan Final Async 14)
 * Fitur lengkap:
 * 1. CRUD Penuh (Tambah, Tampil, Edit data siswa, Hapus dengan modal konfirmasi).
 * 2. Pencarian real-time (Nama/NIM) + Filter Jurusan terintegrasi.
 * 3. Validasi input kosong & pencegahan NIM duplikat di StudentForm.
 * 4. Indikator jumlah total siswa, hasil filter, & jumlah jurusan aktif.
 * 5. Sinkronisasi otomatis ke localStorage via useEffect.
 */

import { useEffect, useMemo, useState } from "react";
import StudentForm, { JURUSAN_LIST } from "./components/StudentForm";
import StudentList from "./components/StudentList";
import ConfirmDeleteModal from "./components/ConfirmDeleteModal";

const STORAGE_KEY = "student_management_async14_final_v2";

const INITIAL_STUDENTS = [
  { id: 1, nama: "Michelle Evelyn Dyvani", nim: "24082010016", jurusan: "Sistem Informasi", angkatan: 2024 },
  { id: 2, nama: "Nadia Putri Larasati",   nim: "24082010028", jurusan: "Sistem Informasi", angkatan: 2024 },
  { id: 3, nama: "Raka Pratama Wijaya",    nim: "23081010054", jurusan: "Informatika",      angkatan: 2023 },
  { id: 4, nama: "Dina Kartika Sari",      nim: "25083010012", jurusan: "Sains Data",       angkatan: 2025 },
  { id: 5, nama: "Bagus Adi Saputra",      nim: "23084010031", jurusan: "Bisnis Digital",   angkatan: 2023 },
];

export default function App() {
  const [students, setStudents] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : INITIAL_STUDENTS;
    } catch {
      return INITIAL_STUDENTS;
    }
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [filterJurusan, setFilterJurusan] = useState("Semua");
  const [editingStudent, setEditingStudent] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [notice, setNotice] = useState("");

  // Simpan otomatis ke localStorage setiap kali daftar siswa berubah
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(students));
  }, [students]);

  const showNotice = (message) => {
    setNotice(message);
    window.clearTimeout(window.__smNoticeTimer);
    window.__smNoticeTimer = window.setTimeout(() => setNotice(""), 3500);
  };

  // Handler terpadu untuk Tambah Baru maupun Simpan Perubahan (Edit)
  const handleSaveStudent = (studentData) => {
    if (editingStudent) {
      setStudents((prev) =>
        prev.map((item) => (item.id === studentData.id ? studentData : item))
      );
      setEditingStudent(null);
      showNotice(`Perubahan data "${studentData.nama}" berhasil disimpan.`);
    } else {
      setStudents((prev) => [studentData, ...prev]);
      showNotice(`Siswa baru "${studentData.nama}" berhasil ditambahkan.`);
    }
  };

  // Konfirmasi hapus setelah pengguna menekan "Ya, Hapus Data" di modal
  const handleConfirmDelete = (id) => {
    const removed = students.find((s) => s.id === id);
    setStudents((prev) => prev.filter((item) => item.id !== id));
    if (editingStudent?.id === id) setEditingStudent(null);
    setDeleteTarget(null);
    if (removed) {
      showNotice(`Data "${removed.nama}" (NIM ${removed.nim}) telah dihapus.`);
    }
  };

  // Gabungan pencarian teks + filter jurusan
  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      const matchJurusan = filterJurusan === "Semua" || s.jurusan === filterJurusan;
      const matchQuery = !q || `${s.nama} ${s.nim}`.toLowerCase().includes(q);
      return matchJurusan && matchQuery;
    });
  }, [students, searchQuery, filterJurusan]);

  const activeMajorsCount = useMemo(
    () => new Set(students.map((s) => s.jurusan)).size,
    [students]
  );

  const hasActiveFilter = searchQuery.trim() !== "" || filterJurusan !== "Semua";

  return (
    <div className="app-shell">
      <header className="hero">
        <div className="hero-inner">
          <span className="eyebrow">FINAL ASYNC 14 · REACTJS + VITE · CRUD LENGKAP &amp; LOCALSTORAGE</span>
          <h1>Student Management App</h1>
          <p>
            Aplikasi pengelolaan data siswa dengan fitur <b>Tambah, Edit, Filter Jurusan, Pencarian,</b>{" "}
            validasi <b>NIM unik</b>, dan <b>konfirmasi hapus</b> tersimpan otomatis di{" "}
            <code>localStorage</code>.
          </p>
        </div>
        <div className="stat-pill">
          Total Siswa: <b>{students.length}</b> · 💾 Auto-Sync Aktif
        </div>
      </header>

      <main className="container">
        {/* Indikator Ringkas Jumlah Total Siswa */}
        <section className="kpi-strip" aria-label="Ringkasan jumlah siswa">
          <div className="kpi-box">
            <span className="kpi-lbl">Total Siswa Terdaftar</span>
            <strong className="kpi-val">{students.length}</strong>
            <span className="kpi-sub">Tersimpan di localStorage</span>
          </div>
          <div className="kpi-box">
            <span className="kpi-lbl">Ditampilkan Saat Ini</span>
            <strong className="kpi-val accent">{filteredStudents.length}</strong>
            <span className="kpi-sub">
              {filterJurusan === "Semua" ? "Semua jurusan" : `Filter: ${filterJurusan}`}
            </span>
          </div>
          <div className="kpi-box">
            <span className="kpi-lbl">Jurusan Aktif</span>
            <strong className="kpi-val">{activeMajorsCount}</strong>
            <span className="kpi-sub">Dari {JURUSAN_LIST.length} pilihan jurusan</span>
          </div>
        </section>

        {notice && (
          <div className="alert-ok" role="status">
            ✓ {notice}
          </div>
        )}

        <StudentForm
          onSaveStudent={handleSaveStudent}
          editingStudent={editingStudent}
          onCancelEdit={() => setEditingStudent(null)}
          students={students}
        />

        <section className="card list-card">
          <div className="list-toolbar">
            <div>
              <h2 className="sec-title" style={{ margin: 0 }}>
                Daftar Siswa ({filteredStudents.length} dari {students.length})
              </h2>
              <span className="sub-txt">
                Cari berdasarkan Nama/NIM atau saring berdasarkan Jurusan.
              </span>
            </div>

            <div className="filter-controls">
              <select
                className="filter-select"
                value={filterJurusan}
                onChange={(e) => setFilterJurusan(e.target.value)}
                aria-label="Filter berdasarkan jurusan"
              >
                <option value="Semua">Semua Jurusan ({students.length})</option>
                {JURUSAN_LIST.map((j) => {
                  const count = students.filter((s) => s.jurusan === j).length;
                  return (
                    <option key={j} value={j}>
                      {j} ({count})
                    </option>
                  );
                })}
              </select>

              <input
                type="search"
                className="search-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="🔍 Cari nama atau NIM..."
                aria-label="Cari nama atau NIM siswa"
              />

              {hasActiveFilter && (
                <button
                  type="button"
                  className="btn-reset"
                  onClick={() => {
                    setSearchQuery("");
                    setFilterJurusan("Semua");
                  }}
                >
                  Reset Filter
                </button>
              )}
            </div>
          </div>

          <StudentList
            students={filteredStudents}
            editingId={editingStudent?.id ?? null}
            onEditStudent={(student) => {
              setEditingStudent(student);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onRequestDelete={(student) => setDeleteTarget(student)}
            hasActiveFilter={hasActiveFilter}
          />
        </section>
      </main>

      <ConfirmDeleteModal
        student={deleteTarget}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
