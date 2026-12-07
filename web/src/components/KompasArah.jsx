import { derajatKeMataAngin, normalisasiDerajat } from '../utils/arah.js';
import { formatDerajat } from '../utils/format.js';

const PENANDA_PENJURU = [
  { sudut: 0, label: 'U', utama: true, x: 110, y: 20 },
  { sudut: 45, label: 'TL', utama: false, x: 173, y: 47 },
  { sudut: 90, label: 'T', utama: true, x: 200, y: 110 },
  { sudut: 135, label: 'TG', utama: false, x: 173, y: 173 },
  { sudut: 180, label: 'S', utama: true, x: 110, y: 200 },
  { sudut: 225, label: 'BD', utama: false, x: 47, y: 173 },
  { sudut: 270, label: 'B', utama: true, x: 20, y: 110 },
  { sudut: 315, label: 'BL', utama: false, x: 47, y: 47 },
];

const SKALA_DERAJAT = Array.from({ length: 24 }, (_, i) => i * 15);

/**
 * Kompas SVG instrumen gelap (gaya radar meteorologi satelit) dengan skala 360°,
 * busur sebaran asap ±18°, dan jarum teal cerah berputar halus ke arah_asap_ke.
 * Konvensi: 0° = Utara, 90° = Timur, 180° = Selatan, 270° = Barat.
 */
export default function KompasArah({ arahAsapKe, namaProvinsi = '' }) {
  const sudut = normalisasiDerajat(arahAsapKe);
  const mataAngin = sudut !== null ? derajatKeMataAngin(sudut) : null;

  const deskripsiAksesibel =
    sudut !== null && mataAngin
      ? `Kompas arah tujuan asap ${namaProvinsi ? `untuk ${namaProvinsi}` : ''}: ${formatDerajat(sudut)} menuju ${mataAngin.nama}`
      : 'Kompas arah asap belum memiliki data sudut';

  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox="0 0 220 220"
        className="w-40 h-40 sm:w-44 sm:h-44 select-none"
        role="img"
        aria-label={deskripsiAksesibel}
      >
        <defs>
          <radialGradient id="latarKompasGelap" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor="#12263f" />
            <stop offset="100%" stopColor="#07111e" />
          </radialGradient>
          <linearGradient id="busurSebaranGelap" x1="50%" y1="100%" x2="50%" y2="0%">
            <stop offset="0%" stopColor="#2dd4bf" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#2dd4bf" stopOpacity="0.03" />
          </linearGradient>
        </defs>

        {/* Piringan luar dan cincin radar presisi */}
        <circle
          cx="110"
          cy="110"
          r="96"
          fill="url(#latarKompasGelap)"
          stroke="#1e3550"
          strokeWidth="1.5"
        />
        <circle cx="110" cy="110" r="76" fill="#091525" stroke="#1e3a52" strokeWidth="1.25" />
        <circle
          cx="110"
          cy="110"
          r="48"
          fill="none"
          stroke="#1b314b"
          strokeWidth="1"
          strokeDasharray="3 3"
        />

        {/* Garis sumbu radar halus */}
        <line x1="110" y1="36" x2="110" y2="184" stroke="#13253b" strokeWidth="1.25" />
        <line x1="36" y1="110" x2="184" y2="110" stroke="#13253b" strokeWidth="1.25" />

        {/* Skala derajat tiap 15° */}
        {SKALA_DERAJAT.map((deg) => {
          const utama = deg % 90 === 0;
          const sedang = deg % 45 === 0;
          return (
            <g key={deg} transform={`rotate(${deg} 110 110)`}>
              <line
                x1="110"
                y1="34"
                x2="110"
                y2={utama ? '44' : sedang ? '41' : '38'}
                stroke={deg === 0 ? '#2dd4bf' : utama ? '#64748b' : '#26415e'}
                strokeWidth={utama ? '2' : sedang ? '1.4' : '1'}
                strokeLinecap="round"
              />
            </g>
          );
        })}

        {/* Label 8 mata angin Indonesia */}
        {PENANDA_PENJURU.map((item) => (
          <text
            key={item.label}
            x={item.x}
            y={item.y}
            textAnchor="middle"
            dominantBaseline="central"
            fill={item.sudut === 0 ? '#2dd4bf' : item.utama ? '#cbd5e1' : '#64748b'}
            fontSize={item.utama ? '12.5' : '9.5'}
            fontWeight={item.utama ? '700' : '600'}
          >
            {item.label}
          </text>
        ))}

        {/* Sektor sebaran + jarum kompas */}
        {sudut !== null && (
          <g
            style={{
              transform: `rotate(${sudut}deg)`,
              transformOrigin: '110px 110px',
              transition: 'transform 200ms cubic-bezier(0.4, 0, 0.2, 1)',
            }}
          >
            <path d="M110,110 L87,40 A74,74 0 0,1 133,40 Z" fill="url(#busurSebaranGelap)" />

            {/* Jarum facet teal bercahaya */}
            <polygon points="110,42 110,104 99,112" fill="#2dd4bf" />
            <polygon points="110,42 121,112 110,104" fill="#0d9488" />

            {/* Ekor jarum */}
            <polygon
              points="110,166 116.5,112 110,118 103.5,112"
              fill="#475569"
              stroke="#091525"
              strokeWidth="1"
              strokeLinejoin="round"
            />
          </g>
        )}

        {/* Poros tengah instrumen */}
        <circle cx="110" cy="110" r="8" fill="#091525" stroke="#2dd4bf" strokeWidth="2.5" />
        <circle cx="110" cy="110" r="2.8" fill="#5eead4" />
      </svg>
    </div>
  );
}
