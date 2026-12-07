import { Link, NavLink } from 'react-router-dom';
import { BarChart3, Map, Wind } from 'lucide-react';

const DAFTAR_MENU = [
  { to: '/', label: 'Peta', ikon: Map, end: true },
  { to: '/riwayat', label: 'Riwayat', ikon: BarChart3, end: false },
];

/**
 * Pil navigasi ringkas (Peta | Riwayat) yang menyatu rapi di dalam panel melayang
 * maupun header halaman Riwayat tanpa memakan ruang bilah atas di halaman peta.
 */
export function NavigasiPil({ kelas = '', ringkas = false }) {
  return (
    <nav
      aria-label="Navigasi utama"
      className={`inline-flex items-center gap-0.5 rounded-xl bg-[#07111e] p-0.5 border border-slate-700/70 ${kelas}`}
    >
      {DAFTAR_MENU.map((item) => {
        const Ikon = item.ikon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              [
                `inline-flex items-center gap-1 rounded-lg font-semibold transisi-halus ${
                  ringkas ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1 text-xs'
                }`,
                isActive
                  ? 'bg-teal-400 text-slate-950 shadow-xs'
                  : 'text-slate-300 hover:text-white hover:bg-white/10',
              ].join(' ')
            }
          >
            <Ikon className={ringkas ? 'h-3 w-3 shrink-0' : 'h-3.5 w-3.5 shrink-0'} aria-hidden="true" />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}

/**
 * Header ringkas khusus untuk halaman non-peta (Riwayat) berisi identitas proyek & NavigasiPil.
 */
export default function Navbar() {
  return (
    <header className="sticky top-0 z-40 bg-[#07111e]/92 backdrop-blur-md border-b border-slate-800/80 text-slate-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5 group min-w-0">
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-teal-400 text-slate-950 group-hover:bg-teal-300 transisi-halus"
            aria-hidden="true"
          >
            <Wind className="h-4 w-4 stroke-[2.4]" />
          </span>
          <span className="text-sm font-semibold tracking-tight text-white truncate">
            Asap Karhutla Sumatra
          </span>
        </Link>

        <NavigasiPil />
      </div>
    </header>
  );
}
