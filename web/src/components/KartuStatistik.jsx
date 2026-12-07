/**
 * Komponen kartu statistik bertema Deep Ocean Satelit.
 */

const GAYA_AKSEN = {
  apiRendah: {
    ikon: 'bg-orange-500/15 text-orange-300 ring-1 ring-orange-400/25',
    garisAtas: 'from-orange-400/90 via-amber-400/80 to-orange-500/40',
    batang: 'bg-gradient-to-r from-amber-400 to-orange-500',
  },
  apiTinggi: {
    ikon: 'bg-red-500/15 text-red-300 ring-1 ring-red-400/25',
    garisAtas: 'from-orange-400/90 via-red-500/90 to-red-600/50',
    batang: 'bg-gradient-to-r from-orange-400 to-red-500',
  },
  angin: {
    ikon: 'bg-teal-500/15 text-teal-300 ring-1 ring-teal-400/25',
    garisAtas: 'from-teal-400/90 via-cyan-400/75 to-teal-500/40',
    batang: 'bg-gradient-to-r from-teal-400 to-cyan-400',
  },
  netral: {
    ikon: 'bg-slate-700/45 text-slate-300 ring-1 ring-slate-600/50',
    garisAtas: 'from-slate-500/60 via-slate-600/40 to-transparent',
    batang: 'bg-slate-500',
  },
};

/**
 * Ikon kompas mini SVG bergaya instrumen gelap dengan jarum berputar sesuai arah tujuan asap (0° = Utara).
 */
export function KompasMini({ derajat }) {
  const valid = typeof derajat === 'number' && Number.isFinite(derajat);

  return (
    <span
      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#091423] ring-1 ring-teal-400/30 shadow-inner"
      aria-hidden="true"
      title={valid ? `Arah tujuan asap ${Math.round(derajat)}°` : 'Arah belum tersedia'}
    >
      <svg viewBox="0 0 28 28" className="h-6 w-6" fill="none">
        <circle cx="14" cy="14" r="11.5" stroke="#1e3a52" strokeWidth="1.4" />
        <circle cx="14" cy="3.8" r="1.2" fill="#2dd4bf" />
        {valid && (
          <g
            style={{
              transform: `rotate(${derajat}deg)`,
              transformOrigin: '14px 14px',
              transition: 'transform 200ms cubic-bezier(0.4, 0, 0.2, 1)',
            }}
          >
            <polygon points="14,5.2 17.3,15 14,13 10.7,15" fill="#2dd4bf" />
            <polygon points="14,22.8 16.5,15 14,16.5 11.5,15" fill="#475569" />
          </g>
        )}
        <circle cx="14" cy="14" r="1.5" fill="#091423" stroke="#2dd4bf" strokeWidth="1.1" />
      </svg>
    </span>
  );
}

export default function KartuStatistik({
  label,
  nilai,
  satuan = '',
  subteks,
  Ikon,
  aksen = 'angin',
  nilaiTeks = false,
  indikatorTambahan = null,
  persenBatang = null,
  onKlik = null,
  labelKlik = '',
}) {
  const gaya = GAYA_AKSEN[aksen] ?? GAYA_AKSEN.angin;

  const isiKartu = (
    <>
      <span
        className={`pointer-events-none absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r ${gaya.garisAtas}`}
        aria-hidden="true"
      />

      <div className="flex items-start justify-between gap-3 w-full">
        <h2 className="label-kecil leading-snug pt-0.5 text-left">{label}</h2>
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${gaya.ikon}`}
          aria-hidden="true"
        >
          <Ikon className="h-[18px] w-[18px]" />
        </span>
      </div>

      <div className="min-w-0 w-full space-y-2 text-left">
        <div className="flex items-baseline gap-2 flex-wrap">
          <p
            className={
              nilaiTeks
                ? 'text-xl sm:text-2xl font-bold tracking-tight text-slate-100 leading-tight break-words transisi-halus'
                : 'angka-statistik transisi-halus'
            }
          >
            {nilai}
          </p>
          {satuan && (
            <span className="text-sm sm:text-base font-medium text-slate-400">{satuan}</span>
          )}
          {indikatorTambahan && <div className="ml-auto self-center">{indikatorTambahan}</div>}
        </div>

        {typeof persenBatang === 'number' && Number.isFinite(persenBatang) && (
          <div className="h-1.5 w-full rounded-full bg-slate-800/90 overflow-hidden" aria-hidden="true">
            <div
              style={{ width: `${Math.min(100, Math.max(0, persenBatang))}%` }}
              className={`h-full rounded-full ${gaya.batang} transisi-halus`}
            />
          </div>
        )}

        <p className="text-xs sm:text-[13px] text-slate-400 leading-relaxed">{subteks}</p>
      </div>
    </>
  );

  if (onKlik) {
    return (
      <button
        type="button"
        onClick={onKlik}
        aria-label={labelKlik || `${label}: ${nilai}`}
        className="relative overflow-hidden kartu-dashboard kartu-interaktif p-5 sm:p-6 flex flex-col justify-between gap-4 cursor-pointer text-left w-full"
      >
        {isiKartu}
      </button>
    );
  }

  return (
    <article className="relative overflow-hidden kartu-dashboard kartu-interaktif p-5 sm:p-6 flex flex-col justify-between gap-4">
      {isiKartu}
    </article>
  );
}
