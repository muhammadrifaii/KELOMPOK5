import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import Footer from './components/Footer.jsx';
import Beranda from './pages/Beranda.jsx';
import Riwayat from './pages/Riwayat.jsx';

/**
 * Komponen utama aplikasi.
 * Halaman Peta (/) tampil 100% layar penuh tanpa bilah Navbar atas,
 * sedangkan halaman Riwayat (/riwayat) menampilkan Navbar ringkas dan Footer.
 */
export default function App() {
  const lokasi = useLocation();
  const diBeranda = lokasi.pathname === '/';

  return (
    <div className="min-h-screen flex flex-col bg-[#07111e] text-slate-100">
      <a
        href="#konten-utama"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-lg focus:bg-teal-400 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-slate-950 focus:shadow-md"
      >
        Loncat ke konten utama
      </a>

      {!diBeranda && <Navbar />}

      <main id="konten-utama" className="flex-1 w-full">
        <Routes>
          <Route path="/" element={<Beranda />} />
          <Route
            path="/riwayat"
            element={
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
                <Riwayat />
              </div>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      {!diBeranda && <Footer />}
    </div>
  );
}
