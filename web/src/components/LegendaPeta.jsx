import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

/**
 * Legenda ringkas bernuansa Deep Ocean Glass melayang di sudut kanan atas peta.
 */
export default function LegendaPeta({ modePeta = 'satelit' }) {
  const [terbuka, setTerbuka] = useState(false);
  const modeSatelit = modePeta === 'satelit';

  return (
    <aside
      aria-label="Legenda peta"
      className="pointer-events-auto rounded-xl border border-slate-600/45 bg-[#07111e]/82 backdrop-blur-md shadow-lg text-slate-100"
    >
      <div className="flex items-center justify-between gap-3 px-3 py-1.5">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-200">
          Legenda
        </span>
        <button
          type="button"
          onClick={() => setTerbuka((sebelum) => !sebelum)}
          aria-expanded={terbuka}
          aria-label={terbuka ? 'Sembunyikan legenda peta' : 'Tampilkan legenda peta'}
          className="inline-flex h-5 w-5 items-center justify-center rounded text-slate-400 hover:bg-white/10 hover:text-white transisi-halus"
        >
          {terbuka ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
        </button>
      </div>

      {terbuka && (
        <div className="border-t border-slate-700/60 px-3 py-2 flex flex-col gap-1.5 text-[11px] text-slate-300">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 shrink-0 w-7 justify-center" aria-hidden="true">
              <span className="h-2.5 w-2.5 rounded-full bg-orange-400 border border-orange-200" />
              <span className="h-3 w-3 rounded-full bg-red-500 border border-red-200" />
            </span>
            <span>Hotspot (FRP)</span>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center shrink-0 w-7" aria-hidden="true">
              <span
                className={`h-3.5 w-3.5 rounded-full blur-[1px] ${
                  modeSatelit ? 'bg-teal-300/65' : 'bg-teal-600/55'
                }`}
              />
            </span>
            <span>Aliran asap</span>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex shrink-0 w-7 justify-center" aria-hidden="true">
              <svg viewBox="0 0 24 24" className="h-4 w-4 drop-shadow-xs" fill="none">
                <path
                  d="M12 2.5L20 19.5L12 15.5L4 19.5L12 2.5Z"
                  fill="#2dd4bf"
                  stroke="#ffffff"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span>Arah asap</span>
          </div>
        </div>
      )}
    </aside>
  );
}
