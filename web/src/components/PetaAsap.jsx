import { Fragment, useEffect, useMemo, useState } from 'react';
import L from 'leaflet';
import {
  CircleMarker,
  MapContainer,
  Marker,
  Polygon,
  Popup,
  TileLayer,
  Tooltip,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import {
  Cloud,
  Flame,
  LocateFixed,
  Minus,
  Navigation,
  Plus,
} from 'lucide-react';
import LapisanAsapCanvas from './LapisanAsapCanvas.jsx';
import LegendaPeta from './LegendaPeta.jsx';
import { derajatKeMataAngin, hitungPoligonKerucutAsap } from '../utils/arah.js';
import { agregasiWilayahPerProvinsi, msKeKmJam } from '../utils/statistik.js';
import {
  formatAngka,
  formatDerajat,
  formatTanggalIndonesia,
  formatTanggalRingkas,
} from '../utils/format.js';

// Cakupan geografis Pulau Sumatra (Aceh hingga Lampung & Kepulauan Riau)
const BATAS_SUMATRA = [
  [-6.1, 94.8],
  [6.0, 109.0],
];

const BATAS_GESER_MAKS = [
  [-8.5, 92.0],
  [8.5, 112.0],
];

const DAFTAR_BASEMAP = [
  { id: 'satelit', label: 'Satelit' },
  { id: 'gelap', label: 'Gelap' },
  { id: 'terang', label: 'Terang' },
];

const KUNCI_CARTO = import.meta.env.VITE_CARTO_API_KEY?.trim() || '';
const AMBANG_ZOOM_KABUPATEN = 7.5;

function hitungRadiusHotspot(totalFrp) {
  const frp = typeof totalFrp === 'number' && Number.isFinite(totalFrp) ? Math.max(0, totalFrp) : 0;
  return Math.min(18, Math.max(6, 5 + Math.sqrt(frp) * 0.85));
}

function ambilWarnaHotspot(totalFrp, modeGelap) {
  const frp = typeof totalFrp === 'number' && Number.isFinite(totalFrp) ? totalFrp : 0;
  if (frp >= 90) {
    return {
      fillColor: modeGelap ? '#ef4444' : '#dc2626',
      color: modeGelap ? '#fecaca' : '#991b1b',
      glowColor: '#ef4444',
    };
  }
  if (frp >= 50) {
    return {
      fillColor: '#f97316',
      color: modeGelap ? '#fed7aa' : '#9a3412',
      glowColor: '#fb923c',
    };
  }
  return {
    fillColor: modeGelap ? '#facc15' : '#f97316',
    color: modeGelap ? '#fef08a' : '#c2410c',
    glowColor: '#facc15',
  };
}

function hitungUkuranPanah(wsMs, modePadat = false) {
  const kec = typeof wsMs === 'number' && Number.isFinite(wsMs) ? Math.max(0, wsMs) : 2.5;
  if (modePadat) {
    return Math.round(Math.min(30, Math.max(19, 15 + kec * 2.4)));
  }
  return Math.round(Math.min(40, Math.max(24, 18 + kec * 3.5)));
}

function hitungPanjangKoridorKm(wsMs, modePadat = false) {
  const kec = typeof wsMs === 'number' && Number.isFinite(wsMs) ? Math.max(0, wsMs) : 2.5;
  if (modePadat) {
    return Math.min(75, Math.max(30, 18 + kec * 10));
  }
  return Math.min(125, Math.max(46, 26 + kec * 15));
}

function buatIkonPanahAsap(arahAsapKe, wsMs, terpilih, modeGelap, modePadat = false) {
  const sudut = typeof arahAsapKe === 'number' && Number.isFinite(arahAsapKe) ? arahAsapKe : 0;
  const ukuran = terpilih ? hitungUkuranPanah(wsMs, false) : hitungUkuranPanah(wsMs, modePadat);
  const wadah = terpilih ? ukuran + 12 : ukuran;

  const warnaIsi = modeGelap
    ? terpilih
      ? '#2dd4bf'
      : '#14b8a6'
    : terpilih
      ? '#0f766e'
      : '#0d9488';

  const cincinTerpilih = terpilih
    ? `<span style="position:absolute;inset:0;border-radius:9999px;border:2px solid ${
        modeGelap ? '#5eead4' : '#0d9488'
      };background:${modeGelap ? 'rgba(45,212,191,0.22)' : 'rgba(13,148,136,0.14)'};"></span>`
    : '';

  const html = `
    <div style="position:relative;width:${wadah}px;height:${wadah}px;display:flex;align-items:center;justify-content:center;">
      ${cincinTerpilih}
      <svg
        width="${ukuran}"
        height="${ukuran}"
        viewBox="0 0 36 36"
        fill="none"
        style="transform:rotate(${sudut}deg);transition:transform 200ms cubic-bezier(0.4,0,0.2,1);filter:drop-shadow(0 1.5px 3px rgba(0,0,0,0.55));"
        aria-hidden="true"
      >
        <path
          d="M18 3.5L29.5 29.5L18 23.5L6.5 29.5L18 3.5Z"
          fill="${warnaIsi}"
          stroke="#ffffff"
          stroke-width="${modePadat && !terpilih ? '2.2' : '2.6'}"
          stroke-linejoin="round"
        />
      </svg>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'ikon-panah-asap',
    iconSize: [wadah, wadah],
    iconAnchor: [wadah / 2, wadah / 2],
    popupAnchor: [0, -wadah / 2],
  });
}

/**
 * Mengatur kamera peta (awal Sumatra, fokus kabupaten, atau fokus batas provinsi)
 * sekaligus melacak level zoom untuk peralihan otomatis tampilan provinsi -> kabupaten.
 */
function PengaturKameraSumatra({ permintaanFokus, panelTerbuka, onUbahZoom }) {
  const map = useMap();

  useMapEvents({
    zoomend(e) {
      onUbahZoom?.(e.target.getZoom());
    },
  });

  // Pembingkaian awal sekali saat peta siap
  useEffect(() => {
    const desktop = typeof window !== 'undefined' && window.innerWidth >= 1024;
    map.fitBounds(BATAS_SUMATRA, {
      paddingTopLeft: [24, 60],
      paddingBottomRight: desktop && panelTerbuka ? [420, 100] : [24, 60],
      animate: false,
    });
    onUbahZoom?.(map.getZoom());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map]);

  useEffect(() => {
    if (!permintaanFokus) return;

    const kurangiGerak =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const desktop = typeof window !== 'undefined' && window.innerWidth >= 1024;

    if (permintaanFokus.tipe === 'sumatra') {
      map.fitBounds(BATAS_SUMATRA, {
        paddingTopLeft: [24, 60],
        paddingBottomRight: desktop && panelTerbuka ? [420, 100] : [24, 60],
        animate: !kurangiGerak,
      });
      return;
    }

    if (permintaanFokus.tipe === 'batas' && Array.isArray(permintaanFokus.bounds)) {
      map.fitBounds(permintaanFokus.bounds, {
        paddingTopLeft: [36, 72],
        paddingBottomRight: desktop && panelTerbuka ? [440, 110] : [36, 72],
        maxZoom: 8.5,
        animate: !kurangiGerak,
      });
      return;
    }

    if (
      typeof permintaanFokus.lat === 'number' &&
      typeof permintaanFokus.lon === 'number'
    ) {
      const zoomTujuan = Math.max(map.getZoom(), permintaanFokus.zoom ?? 8.5);
      // Geser titik pusat sedikit ke timur agar kabupaten tampil di tengah area bebas kiri panel kanan
      const offsetLon = desktop && panelTerbuka ? 0.85 : 0;
      const target = [permintaanFokus.lat, permintaanFokus.lon + offsetLon];

      if (kurangiGerak) {
        map.setView(target, zoomTujuan, { animate: false });
      } else {
        map.flyTo(target, zoomTujuan, { duration: 0.65 });
      }
    }
  }, [map, permintaanFokus, panelTerbuka]);

  return null;
}

/**
 * Dock kontrol peta ringkas (Zoom +, -, Reset Sumatra, dan pemilih 3 mode Basemap).
 */
function KontrolPetaRingkas({ modePeta, onUbahModePeta, panelTerbuka, onResetSumatra }) {
  const map = useMap();

  const handleReset = () => {
    onResetSumatra?.();
    const kurangiGerak =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const desktop = typeof window !== 'undefined' && window.innerWidth >= 1024;

    map.fitBounds(BATAS_SUMATRA, {
      paddingTopLeft: [24, 60],
      paddingBottomRight: desktop && panelTerbuka ? [420, 100] : [24, 60],
      animate: !kurangiGerak,
    });
  };

  return (
    <div
      className={`pointer-events-none absolute bottom-7 sm:bottom-5 z-[450] flex flex-col items-end gap-2 transisi-halus ${
        panelTerbuka ? 'right-3 lg:right-[436px]' : 'right-3 sm:right-4'
      }`}
    >
      <div
        role="group"
        aria-label="Pilih gaya peta dasar"
        className="pointer-events-auto inline-flex items-center rounded-xl border border-slate-600/45 bg-[#07111e]/86 backdrop-blur-md p-1 shadow-lg text-[11px]"
      >
        {DAFTAR_BASEMAP.map((b) => {
          const aktif = b.id === modePeta;
          return (
            <button
              key={b.id}
              type="button"
              onClick={() => onUbahModePeta?.(b.id)}
              aria-pressed={aktif}
              className={`px-2.5 py-1 rounded-lg font-semibold transisi-halus ${
                aktif
                  ? 'bg-teal-400 text-slate-950'
                  : 'text-slate-300 hover:text-white hover:bg-white/10'
              }`}
            >
              {b.label}
            </button>
          );
        })}
      </div>

      <div className="pointer-events-auto flex items-center gap-1.5">
        <button
          type="button"
          onClick={handleReset}
          aria-label="Reset tampilan ke seluruh Pulau Sumatra"
          title="Reset Sumatra"
          className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-slate-600/45 bg-[#07111e]/86 backdrop-blur-md px-2.5 text-[11px] font-semibold text-slate-200 hover:text-teal-300 hover:border-teal-400/50 shadow-lg transisi-halus"
        >
          <LocateFixed className="h-3.5 w-3.5 text-teal-400" aria-hidden="true" />
          <span className="hidden sm:inline">Sumatra</span>
        </button>

        <div className="inline-flex items-center rounded-xl border border-slate-600/45 bg-[#07111e]/86 backdrop-blur-md shadow-lg overflow-hidden">
          <button
            type="button"
            onClick={() => map.zoomOut()}
            aria-label="Perkecil peta"
            className="flex h-8 w-8 items-center justify-center text-slate-200 hover:bg-white/10 hover:text-teal-300 border-r border-slate-700/70 transisi-halus"
          >
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => map.zoomIn()}
            aria-label="Perbesar peta"
            className="flex h-8 w-8 items-center justify-center text-slate-200 hover:bg-white/10 hover:text-teal-300 transisi-halus"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Peta interaktif layar penuh Pulau Sumatra yang mendukung 120 kabupaten:
 * - Saat zoom jauh & semua provinsi: tampilkan 10 ringkasan provinsi + kabupaten terpilih agar rapi.
 * - Saat memilih 1 provinsi atau zoom dekat (>= 7.5): tampilkan panah & aliran asap per kabupaten.
 */
export default function PetaAsap({
  daftarWilayah = [],
  daftarHotspot = [],
  tanggalTerpilih,
  kabupatenTerpilih,
  filterProvinsi = 'semua',
  permintaanFokus = null,
  modePeta = 'satelit',
  panelTerbuka = true,
  onUbahModePeta,
  onPilihKabupaten,
  onPilihProvinsiDariPeta,
  onResetSumatra,
}) {
  const [tampilHotspot, setTampilHotspot] = useState(true);
  const [tampilAliranAsap, setTampilAliranAsap] = useState(true);
  const [tampilPanah, setTampilPanah] = useState(true);
  const [zoomSaatIni, setZoomSaatIni] = useState(6);
  const [modeLevelPeta, setModeLevelPeta] = useState('auto');

  useEffect(() => {
    setModeLevelPeta('auto');
  }, [filterProvinsi]);

  const modeGelap = modePeta !== 'terang';
  const modeDetailKabupaten =
    modeLevelPeta === 'kabupaten' ||
    (modeLevelPeta === 'auto' &&
      (filterProvinsi !== 'semua' || zoomSaatIni >= AMBANG_ZOOM_KABUPATEN));

  // Susun daftar wilayah yang ditampilkan di peta (kabupaten atau ringkasan 10 provinsi)
  const daftarTampilPeta = useMemo(() => {
    if (modeLevelPeta === 'provinsi') {
      const ringkasProv = agregasiWilayahPerProvinsi(daftarWilayah);
      const kabAktif = daftarWilayah.find((w) => w.id === kabupatenTerpilih);
      return kabAktif ? [...ringkasProv, kabAktif] : ringkasProv;
    }

    if (filterProvinsi !== 'semua') {
      return daftarWilayah.filter(
        (w) => w.provinsi?.toLowerCase() === filterProvinsi.toLowerCase()
      );
    }

    if (modeDetailKabupaten) {
      return daftarWilayah;
    }

    // Zoom jauh se-Sumatra: 10 ringkasan provinsi + pastikan kabupaten terpilih tetap tampil menonjol
    const ringkasProv = agregasiWilayahPerProvinsi(daftarWilayah);
    const kabAktif = daftarWilayah.find((w) => w.id === kabupatenTerpilih);
    return kabAktif ? [...ringkasProv, kabAktif] : ringkasProv;
  }, [daftarWilayah, filterProvinsi, modeLevelPeta, modeDetailKabupaten, kabupatenTerpilih]);

  const wilayahDenganLapisan = useMemo(
    () =>
      daftarTampilPeta.map((wilayah) => {
        const terpilih = !wilayah.adalahAgregatProvinsi && wilayah.id === kabupatenTerpilih;
        const padat = modeDetailKabupaten && !wilayah.adalahAgregatProvinsi;
        const panjangKm = hitungPanjangKoridorKm(wilayah.ws_ms, padat);
        const poligonBatas = terpilih
          ? hitungPoligonKerucutAsap(wilayah.lat, wilayah.lon, wilayah.arah_asap_ke, panjangKm, 16, 6)
          : [];

        return {
          ...wilayah,
          terpilih,
          mataAngin: derajatKeMataAngin(wilayah.arah_asap_ke),
          kecepatanKmJam: msKeKmJam(wilayah.ws_ms),
          ikon: buatIkonPanahAsap(wilayah.arah_asap_ke, wilayah.ws_ms, terpilih, modeGelap, padat),
          poligonBatas,
        };
      }),
    [daftarTampilPeta, kabupatenTerpilih, modeGelap, modeDetailKabupaten]
  );

  const adaHotspot = Array.isArray(daftarHotspot) && daftarHotspot.length > 0;

  return (
    <div
      className="relative z-0 w-full h-full bg-[#061322]"
      aria-label="Peta interaktif sebaran hotspot dan arah asap Pulau Sumatra"
    >
      <MapContainer
        center={[-0.2, 102.2]}
        zoom={6}
        zoomControl={false}
        zoomSnap={0.5}
        minZoom={5}
        maxZoom={11}
        maxBounds={BATAS_GESER_MAKS}
        maxBoundsViscosity={0.85}
        scrollWheelZoom
        className="h-full w-full"
      >
        {modePeta === 'satelit' ? (
          <>
            <TileLayer
              key="esri-satelit-base"
              url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
              attribution="Tiles &copy; Esri &mdash; Esri, Maxar, Earthstar Geographics"
              maxZoom={18}
            />
            <TileLayer
              key="esri-satelit-label"
              url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
              maxZoom={18}
              zIndex={2}
            />
          </>
        ) : modePeta === 'gelap' ? (
          <>
            <TileLayer
              key="esri-gelap-base"
              url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"
              attribution="Tiles &copy; Esri &mdash; Esri, HERE, Garmin"
              maxZoom={16}
            />
            <TileLayer
              key="esri-gelap-label"
              url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}"
              maxZoom={16}
              zIndex={2}
            />
          </>
        ) : KUNCI_CARTO ? (
          <TileLayer
            key="carto-positron"
            url={`https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png?key=${encodeURIComponent(KUNCI_CARTO)}`}
            attribution="&copy; OpenStreetMap contributors &copy; CARTO"
            subdomains="abcd"
            maxZoom={19}
          />
        ) : (
          <>
            <TileLayer
              key="esri-terang-base"
              url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}"
              attribution="Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ"
              maxZoom={16}
            />
            <TileLayer
              key="esri-terang-label"
              url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}"
              maxZoom={16}
              zIndex={2}
            />
          </>
        )}

        <PengaturKameraSumatra
          permintaanFokus={permintaanFokus}
          panelTerbuka={panelTerbuka}
          onUbahZoom={setZoomSaatIni}
        />

        <KontrolPetaRingkas
          modePeta={modePeta}
          onUbahModePeta={onUbahModePeta}
          panelTerbuka={panelTerbuka}
          onResetSumatra={onResetSumatra}
        />

        {/* Batas koridor tipis khusus kabupaten terpilih */}
        {tampilAliranAsap &&
          wilayahDenganLapisan
            .filter((w) => w.terpilih && w.poligonBatas.length >= 3)
            .map((wilayah) => (
              <Polygon
                key={`batas-${wilayah.id}`}
                positions={wilayah.poligonBatas}
                interactive={false}
                pathOptions={{
                  fill: false,
                  color: modeGelap ? '#5eead4' : '#0d9488',
                  opacity: modeGelap ? 0.45 : 0.34,
                  weight: 1.25,
                  dashArray: '4 4',
                }}
              />
            ))}

        {/* Titik Hotspot kabupaten (klik otomatis memilih kabupaten di panel) */}
        {tampilHotspot &&
          daftarHotspot.map((item, idx) => {
            if (typeof item.lat !== 'number' || typeof item.lon !== 'number') return null;
            const warna = ambilWarnaHotspot(item.total_frp, modeGelap);
            const radius = hitungRadiusHotspot(item.total_frp);
            const kunci = `${item.kode ?? idx}-${item.tanggal}-${modePeta}`;

            return (
              <Fragment key={kunci}>
                <CircleMarker
                  center={[item.lat, item.lon]}
                  radius={radius + 6}
                  interactive={false}
                  pathOptions={{
                    fillColor: warna.glowColor,
                    fillOpacity: modeGelap ? 0.28 : 0.2,
                    stroke: false,
                  }}
                />

                <CircleMarker
                  center={[item.lat, item.lon]}
                  radius={radius}
                  eventHandlers={{
                    click: () => {
                      if (item.kode) {
                        onPilihKabupaten?.(String(item.kode));
                      }
                    },
                  }}
                  pathOptions={{
                    fillColor: warna.fillColor,
                    color: warna.color,
                    fillOpacity: modeGelap ? 0.9 : 0.78,
                    opacity: 0.95,
                    weight: 1.5,
                  }}
                >
                  <Tooltip direction="top" offset={[0, -radius]}>
                    <div className="text-xs">
                      <p className="font-semibold text-slate-100">{item.kabupaten}</p>
                      <p className="text-slate-300">
                        {formatAngka(item.jumlah)} hotspot &middot; FRP{' '}
                        {formatAngka(item.total_frp, 1)} MW
                      </p>
                    </div>
                  </Tooltip>

                  <Popup>
                    <div className="min-w-[180px] space-y-1.5 text-xs">
                      <div>
                        <p className="font-semibold text-sm text-slate-100">{item.kabupaten}</p>
                        <p className="text-slate-400">{item.provinsi}</p>
                      </div>
                      <div className="grid grid-cols-2 gap-2 pt-1.5 border-t border-slate-700/70">
                        <div>
                          <span className="block text-[10px] uppercase tracking-wide text-slate-400">
                            Hotspot
                          </span>
                          <span className="font-semibold text-orange-400 tabular-nums">
                            {formatAngka(item.jumlah)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[10px] uppercase tracking-wide text-slate-400">
                            FRP
                          </span>
                          <span className="font-semibold text-red-400 tabular-nums">
                            {formatAngka(item.total_frp, 2)} MW
                          </span>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-400 pt-0.5 tabular-nums">
                        {formatTanggalIndonesia(item.tanggal)}
                      </p>
                    </div>
                  </Popup>
                </CircleMarker>
              </Fragment>
            );
          })}

        {/* Animasi aliran asap adaptif basemap & kepadatan kabupaten */}
        <LapisanAsapCanvas
          daftarWilayah={daftarTampilPeta}
          provinsiTerpilih={kabupatenTerpilih}
          modePeta={modePeta}
          modePadat={modeDetailKabupaten}
          aktif={tampilAliranAsap}
        />

        {/* Panah arah tujuan asap */}
        {tampilPanah &&
          wilayahDenganLapisan.map((wilayah) => {
            if (typeof wilayah.lat !== 'number' || typeof wilayah.lon !== 'number') return null;

            return (
              <Marker
                key={wilayah.id}
                position={[wilayah.lat, wilayah.lon]}
                icon={wilayah.ikon}
                zIndexOffset={wilayah.terpilih ? 350 : wilayah.adalahAgregatProvinsi ? 100 : 180}
                title={`Arah asap ${wilayah.nama}: ${formatDerajat(wilayah.arah_asap_ke)}`}
                eventHandlers={{
                  click: () => {
                    if (wilayah.adalahAgregatProvinsi) {
                      onPilihProvinsiDariPeta?.(wilayah.provinsi);
                    } else {
                      onPilihKabupaten?.(wilayah.id);
                    }
                  },
                }}
              >
                <Tooltip direction="top" offset={[0, -14]}>
                  <div className="text-xs">
                    <p className="font-semibold text-slate-100">{wilayah.nama}</p>
                    {!wilayah.adalahAgregatProvinsi && (
                      <p className="text-[11px] text-slate-400">{wilayah.provinsi}</p>
                    )}
                    <p className="text-teal-300 font-medium tabular-nums">
                      {formatDerajat(wilayah.arah_asap_ke)}{' '}
                      {wilayah.mataAngin ? wilayah.mataAngin.nama : ''}
                    </p>
                    <p className="text-slate-300 tabular-nums">
                      {formatAngka(wilayah.ws_ms, 2)} m/s
                      {wilayah.adalahAgregatProvinsi ? ` · ${wilayah.jumlahKabupaten} kab.` : ''}
                    </p>
                  </div>
                </Tooltip>

                {!wilayah.adalahAgregatProvinsi && (
                  <Popup>
                    <div className="min-w-[225px] space-y-2 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-sm text-slate-100 leading-snug">
                            {wilayah.nama}
                          </p>
                          <p className="text-[11px] text-slate-400">{wilayah.provinsi}</p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            wilayah.tipe === 'prediksi'
                              ? 'bg-teal-500/20 text-teal-200 border border-dashed border-teal-400/70'
                              : 'bg-slate-800 text-slate-200 border border-slate-700'
                          }`}
                        >
                          {wilayah.tipe === 'prediksi' ? 'Prediksi' : 'Aktual'}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-1.5 border-t border-slate-700/70">
                        <div>
                          <span className="block text-[10px] uppercase tracking-wide text-slate-400">
                            Arah Asap
                          </span>
                          <span className="font-semibold text-teal-300 tabular-nums">
                            {formatDerajat(wilayah.arah_asap_ke)}
                          </span>
                          {wilayah.mataAngin && (
                            <span className="block text-[11px] text-slate-300">
                              {wilayah.mataAngin.nama}
                            </span>
                          )}
                        </div>
                        <div>
                          <span className="block text-[10px] uppercase tracking-wide text-slate-400">
                            Angin
                          </span>
                          <span className="font-semibold text-slate-100 tabular-nums">
                            {formatAngka(wilayah.ws_ms, 2)} m/s
                          </span>
                          {wilayah.kecepatanKmJam !== null && (
                            <span className="block text-[11px] text-slate-300 tabular-nums">
                              {formatAngka(wilayah.kecepatanKmJam, 1)} km/j
                            </span>
                          )}
                        </div>
                      </div>

                      {Array.isArray(wilayah.cuplikanPrediksi) &&
                        wilayah.cuplikanPrediksi.length > 0 && (
                          <div className="pt-1.5 border-t border-slate-700/70 space-y-1">
                            <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                              3 Hari Berikutnya
                            </span>
                            <div className="grid grid-cols-3 gap-1">
                              {wilayah.cuplikanPrediksi.map((p) => {
                                const mata = derajatKeMataAngin(p.arah_asap_ke);
                                return (
                                  <div
                                    key={p.tanggal}
                                    className="rounded-lg bg-[#091423] border border-slate-700/70 px-1.5 py-1 text-center"
                                  >
                                    <span className="block text-[10px] font-semibold text-slate-200 tabular-nums">
                                      {formatTanggalRingkas(p.tanggal)}
                                    </span>
                                    <div className="flex items-center justify-center gap-0.5 mt-0.5">
                                      <svg
                                        viewBox="0 0 24 24"
                                        className="h-3 w-3 shrink-0"
                                        fill="none"
                                        style={{ transform: `rotate(${p.arah_asap_ke ?? 0}deg)` }}
                                        aria-hidden="true"
                                      >
                                        <path
                                          d="M12 3L18.5 19.5L12 16L5.5 19.5L12 3Z"
                                          fill="#2dd4bf"
                                        />
                                      </svg>
                                      <span className="text-[10px] font-bold text-teal-300">
                                        {mata?.singkatan ?? '-'}
                                      </span>
                                    </div>
                                    <span className="block text-[10px] text-slate-400 tabular-nums">
                                      {formatAngka(p.ws_ms, 1)} m/s
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                      <p className="text-[10px] text-slate-400 tabular-nums">
                        {formatTanggalIndonesia(tanggalTerpilih)}
                      </p>
                    </div>
                  </Popup>
                )}
              </Marker>
            );
          })}
      </MapContainer>

      {/* KIRI ATAS: Kontrol pil lapisan + legenda ringkas + status */}
      <div className="pointer-events-none absolute top-3.5 left-3.5 sm:top-4 sm:left-4 z-[430] flex flex-col items-start gap-2">
        <div
          role="group"
          aria-label="Kontrol lapisan peta"
          className="pointer-events-auto flex flex-wrap items-center gap-1.5"
        >
          <button
            type="button"
            onClick={() => setTampilHotspot((v) => !v)}
            aria-pressed={tampilHotspot}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold backdrop-blur-md shadow-md transisi-halus ${
              tampilHotspot
                ? 'border-orange-400/60 bg-orange-950/75 text-orange-200'
                : 'border-slate-600/45 bg-[#07111e]/80 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Flame className="h-3.5 w-3.5 text-orange-400 shrink-0" aria-hidden="true" />
            <span>Hotspot</span>
          </button>

          <button
            type="button"
            onClick={() => setTampilAliranAsap((v) => !v)}
            aria-pressed={tampilAliranAsap}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold backdrop-blur-md shadow-md transisi-halus ${
              tampilAliranAsap
                ? 'border-teal-400/60 bg-teal-950/75 text-teal-200'
                : 'border-slate-600/45 bg-[#07111e]/80 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Cloud className="h-3.5 w-3.5 text-teal-300 shrink-0" aria-hidden="true" />
            <span>Asap</span>
          </button>

          <button
            type="button"
            onClick={() => setTampilPanah((v) => !v)}
            aria-pressed={tampilPanah}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold backdrop-blur-md shadow-md transisi-halus ${
              tampilPanah
                ? 'border-teal-400/60 bg-teal-950/75 text-teal-200'
                : 'border-slate-600/45 bg-[#07111e]/80 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Navigation className="h-3.5 w-3.5 text-teal-300 shrink-0" aria-hidden="true" />
            <span>Panah</span>
          </button>

          <div
            role="group"
            aria-label="Tingkat tampilan panah peta"
            className="inline-flex items-center rounded-full border border-slate-600/45 bg-[#07111e]/82 backdrop-blur-md p-0.5 shadow-md text-[11px]"
          >
            <button
              type="button"
              onClick={() => setModeLevelPeta('provinsi')}
              aria-pressed={!modeDetailKabupaten}
              className={`rounded-full px-2.5 py-0.5 font-semibold transisi-halus ${
                !modeDetailKabupaten
                  ? 'bg-teal-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Provinsi
            </button>
            <button
              type="button"
              onClick={() => setModeLevelPeta('kabupaten')}
              aria-pressed={modeDetailKabupaten}
              className={`rounded-full px-2.5 py-0.5 font-semibold transisi-halus ${
                modeDetailKabupaten
                  ? 'bg-teal-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Kabupaten
            </button>
          </div>
        </div>

        <LegendaPeta modePeta={modePeta} />

        {!adaHotspot && (
          <div
            role="status"
            aria-live="polite"
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-600/45 bg-[#07111e]/82 backdrop-blur-md px-2.5 py-1 text-[11px] font-medium text-slate-300 shadow-md"
          >
            <Flame className="h-3 w-3 text-orange-400 shrink-0" aria-hidden="true" />
            <span>Tidak ada hotspot</span>
          </div>
        )}
      </div>
    </div>
  );
}
