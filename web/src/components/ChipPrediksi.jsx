import { derajatKeMataAngin, normalisasiDerajat } from '../utils/arah.js';
import {
  formatAngka,
  formatDerajat,
  formatTanggalIndonesia,
  formatTanggalRingkas,
} from '../utils/format.js';

/**
 * Chip ringkas satu hari prediksi bergaya Deep Ocean (tanggal, H+N, kecepatan, panah mini, mata angin).
 */
export default function ChipPrediksi({ entri, indeksHari, aktif = false, onPilih }) {
  const sudut = normalisasiDerajat(entri?.arah_asap_ke);
  const mataAngin = sudut !== null ? derajatKeMataAngin(sudut) : null;

  const labelAksesibel = `Prediksi hari ke-${indeksHari + 1}, ${formatTanggalIndonesia(
    entri.tanggal
  )}, arah asap ${formatDerajat(sudut)} ${mataAngin ? mataAngin.nama : ''}, kecepatan angin ${formatAngka(
    entri.ws_ms,
    2
  )} meter per detik`;

  return (
    <button
      type="button"
      onClick={() => onPilih?.(entri.tanggal)}
      aria-pressed={aktif}
      aria-label={labelAksesibel}
      className={[
        'group w-full text-left rounded-xl border px-3 py-2.5 flex items-center justify-between gap-2 transisi-halus',
        aktif
          ? 'border-teal-400/80 bg-teal-500/15 ring-1 ring-inset ring-teal-400/25 shadow-xs'
          : 'border-slate-700/60 bg-[#091423] hover:border-teal-400/50 hover:bg-[#0d1d31] hover:-translate-y-0.5',
      ].join(' ')}
    >
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <span
            className={`text-xs font-semibold tabular-nums truncate ${
              aktif ? 'text-teal-200' : 'text-slate-100'
            }`}
          >
            {formatTanggalRingkas(entri.tanggal)}
          </span>
          <span
            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md tabular-nums ${
              aktif ? 'bg-teal-400 text-slate-950' : 'bg-slate-800 text-slate-300'
            }`}
          >
            H+{indeksHari + 1}
          </span>
        </div>
        <span className="mt-1 block text-[11px] font-medium text-slate-400 tabular-nums">
          {formatAngka(entri.ws_ms, 2)} m/s
        </span>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <span
          className={`inline-flex h-7 w-7 items-center justify-center rounded-full border transisi-halus ${
            aktif
              ? 'bg-teal-400 border-teal-300'
              : 'bg-[#0e1b2d] border-slate-700 group-hover:border-teal-400/60'
          }`}
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-3.5 w-3.5"
            fill="none"
            style={{
              transform: `rotate(${sudut ?? 0}deg)`,
              transition: 'transform 200ms cubic-bezier(0.4, 0, 0.2, 1)',
            }}
          >
            <path
              d="M12 3L18.5 19.5L12 16L5.5 19.5L12 3Z"
              fill={aktif ? '#07111e' : '#2dd4bf'}
              stroke={aktif ? '#07111e' : '#091423'}
              strokeWidth="0.8"
              strokeLinejoin="round"
            />
          </svg>
        </span>
        <span
          className={`text-[11px] font-bold w-5 text-center ${
            aktif ? 'text-teal-300' : 'text-slate-300'
          }`}
          title={mataAngin ? `${mataAngin.nama} (${formatDerajat(sudut)})` : undefined}
        >
          {mataAngin?.singkatan ?? '-'}
        </span>
      </div>
    </button>
  );
}
