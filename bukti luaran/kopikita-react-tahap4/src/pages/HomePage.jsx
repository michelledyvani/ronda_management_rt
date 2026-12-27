import { Link } from "react-router-dom";

export default function HomePage() {
  return (
    <section className="space-y-6">
      <div className="rounded-3xl bg-gradient-to-br from-[#4E2F1E] to-[#351F13] p-7 text-white shadow-md">
        <span className="text-xs font-bold tracking-widest text-amber-200 uppercase">
          KOPIKITA · REACTJS TAHAP 4
        </span>
        <h1 className="mt-2 text-3xl font-black">Seduhan Kopi Lokal, Pengalaman Web Modern</h1>
        <p className="mt-2 max-w-2xl text-sm text-amber-50/90">
          Dibangun dengan React Router, Tailwind CSS responsif, Custom Hook <code>useDebounce</code>, keranjang{" "}
          <code>useReducer</code>, <code>React.memo</code>, <code>React.lazy + Suspense</code>, serta{" "}
          <code>ErrorBoundary</code>.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link
            to="/katalog"
            className="rounded-xl bg-[#C48341] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#a96d30]"
          >
            Jelajahi Katalog Menu →
          </Link>
          <Link
            to="/keranjang"
            className="rounded-xl border border-white/30 bg-white/10 px-5 py-2.5 text-sm font-bold text-white hover:bg-white/20"
          >
            Lihat Keranjang
          </Link>
        </div>
      </div>
    </section>
  );
}
