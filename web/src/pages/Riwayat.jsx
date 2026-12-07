import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarRange,
  CloudRain,
  Flame,
  RefreshCw,
  Search,
  TrendingUp,
  Wind,
  X,
} from 'lucide-react';
import {
  ambilDataRiwayat,
  ambilDataRiwayatKabupaten,
} from '../services/dataService.js';
import GrafikRiwayat, { GAYA_SERI_PROVINSI } from '../components/GrafikRiwayat.jsx';
import { SkeletonKartu } from '../components/Skeleton.jsx';
import { ambilMetadataRiwayat, hitungRingkasanRiwayat } from '../utils/statistik.js';
import { formatAngka, formatBulanIndonesia } from '../utils/format.js';

const MAKS_BANDING = 3;

const DAFTAR_METRIK = [
  { kunci: 'hotspot', label: 'Hotspot', satuan: 'titik', desimal: 0, desimalSumbu: 0, ikon: Flame },
  { kunci: 'total_frp', label: 'FRP', satuan: 'MW', desimal: 1, desimalSumbu: 0, ikon: TrendingUp },
  { kunci: 'curah_hujan_rata2', label: 'Curah Hujan', satuan: 'mm/hari', desimal: 2, desimalSumbu: 1, ikon: CloudRain },
  { kunci: 'pm25_rata2', label: 'PM2.5', satuan: 'µg/m³', desimal: 2, desimalSumbu: 1, ikon: Wind },
];

function ringkasNamaKabupaten(nama) {
  if (!nama) return '';
  return nama.replace(/^Kabupaten\s+/i, '');
}

/**
 * Halaman Riwayat Bulanan Sumatra (2020–2025) dengan pilihan level Kabupaten (120) atau Provinsi (10).
 */
export default function Riwayat() {
  const [dataProvinsi, setDataProvinsi] = useState(null);
  const [dataKabupaten, setDataKabupaten] = useState(null);
  const [modeLevel, setModeLevel] = useState('kabupaten');
  const [daftarIdProvinsi, setDaftarIdProvinsi] = useState([]);
  const [daftarIdKabupaten, setDaftarIdKabupaten] = useState([]);
  const [filterProvinsiKab, setFilterProvinsiKab] = useState('semua');
  const [kataCariKab, setKataCariKab] = useState('');
  const [metrikAktif, setMetrikAktif] = useState('hotspot');
  const [filterTahun, setFilterTahun] = useState('semua');
  const [sorotMusiman, setSorotMusiman] = useState(true);
  const [memuat, setMemuat] = useState(true);
  const [pesanError, setPesanError] = useState(null);
  const [kunciMuatUlang, setKunciMuatUlang] = useState(0);

  const muatUlang = useCallback(() => {
    setKunciMuatUlang((v) => v + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let dibatalkan = false;

    async function muatData() {
      setMemuat(true);
      setPesanError(null);

      try {
        const [riwayatProv, riwayatKab] = await Promise.all([
          ambilDataRiwayat(controller.signal),
          ambilDataRiwayatKabupaten(controller.signal),
        ]);
        if (dibatalkan) return;

        const metaProv = ambilMetadataRiwayat(riwayatProv, 'provinsi');
        const metaKab = ambilMetadataRiwayat(riwayatKab, 'kabupaten');

        setDataProvinsi(riwayatProv);
        setDataKabupaten(riwayatKab);
        setDaftarIdProvinsi((sebelum) => (sebelum.length > 0 ? sebelum : metaProv.itemDefault));
        setDaftarIdKabupaten((sebelum) => (sebelum.length > 0 ? sebelum : metaKab.itemDefault));
      } catch (err) {
        if (dibatalkan || err?.name === 'AbortError') return;
        setPesanError(err?.message || 'Gagal memuat data riwayat bulanan.');
      } finally {
        if (!dibatalkan) {
          setMemuat(false);
        }
      }
    }

    muatData();

    return () => {
      dibatalkan = true;
      controller.abort();
    };
  }, [kunciMuatUlang]);

  const { daftarTahun } = useMemo(
    () =>
      modeLevel === 'kabupaten'
        ? ambilMetadataRiwayat(dataKabupaten, 'kabupaten')
        : ambilMetadataRiwayat(dataProvinsi, 'provinsi'),
    [modeLevel, dataKabupaten, dataProvinsi]
  );

  const semuaProvinsi = useMemo(
    () => (Array.isArray(dataProvinsi?.provinsi) ? dataProvinsi.provinsi : []),
    [dataProvinsi]
  );

  const semuaKabupaten = useMemo(
    () => (Array.isArray(dataKabupaten?.kabupaten) ? dataKabupaten.kabupaten : []),
    [dataKabupaten]
  );

  const daftarNamaProvinsi = useMemo(() => {
    const set = new Set(semuaKabupaten.map((k) => k.provinsi).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [semuaKabupaten]);

  const kabupatenTersaring = useMemo(() => {
    const q = kataCariKab.trim().toLowerCase();
    return semuaKabupaten.filter((k) => {
      if (
        filterProvinsiKab !== 'semua' &&
        k.provinsi?.toLowerCase() !== filterProvinsiKab.toLowerCase()
      ) {
        return false;
      }
      if (!q) return true;
      return (
        k.nama.toLowerCase().includes(q) ||
        k.provinsi.toLowerCase().includes(q) ||
        k.kode.toLowerCase().includes(q)
      );
    });
  }, [semuaKabupaten, filterProvinsiKab, kataCariKab]);

  const daftarIdAktif = modeLevel === 'kabupaten' ? daftarIdKabupaten : daftarIdProvinsi;

  const entitasTerpilihObj = useMemo(() => {
    const sumber = modeLevel === 'kabupaten' ? semuaKabupaten : semuaProvinsi;
    return daftarIdAktif
      .map((id) => sumber.find((item) => item.id === id))
      .filter(Boolean);
  }, [modeLevel, semuaKabupaten, semuaProvinsi, daftarIdAktif]);

  const metrikInfo = useMemo(
    () => DAFTAR_METRIK.find((m) => m.kunci === metrikAktif) ?? DAFTAR_METRIK[0],
    [metrikAktif]
  );

  const ringkasanMusiman = useMemo(
    () => hitungRingkasanRiwayat(entitasTerpilihObj, metrikAktif, filterTahun),
    [entitasTerpilihObj, metrikAktif, filterTahun]
  );

  const toggleItem = (idItem) => {
    const setter = modeLevel === 'kabupaten' ? setDaftarIdKabupaten : setDaftarIdProvinsi;
    setter((sebelum) => {
      if (sebelum.includes(idItem)) {
        if (sebelum.length === 1) return sebelum;
        return sebelum.filter((id) => id !== idItem);
      }
      if (sebelum.length >= MAKS_BANDING) {
        return sebelum;
      }
      return [...sebelum, idItem];
    });
  };

  const rentangTahunTeks =
    daftarTahun.length > 1
      ? `${daftarTahun[0]}–${daftarTahun[daftarTahun.length - 1]}`
      : daftarTahun[0] ?? '';

  const dataSiap = Boolean(dataKabupaten && dataProvinsi);

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-100">
          Riwayat Sumatra
        </h1>
        {rentangTahunTeks && (
          <span className="text-sm text-slate-400 tabular-nums">{rentangTahunTeks}</span>
        )}
      </header>

      {pesanError && (
        <section
          role="alert"
          className="kartu-dashboard border-red-500/40 bg-red-950/50 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-500/20 text-red-300"
              aria-hidden="true"
            >
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-red-200">Gagal memuat data</h2>
              <p className="mt-0.5 text-sm text-red-300/90">{pesanError}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={muatUlang}
            className="inline-flex items-center justify-center gap-2 self-start sm:self-center rounded-xl bg-red-500/20 px-4 py-2 text-sm font-medium text-red-100 border border-red-400/35 hover:bg-red-500/30 transisi-halus shrink-0"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Coba Lagi</span>
          </button>
        </section>
      )}

      {/* Kartu Filter */}
      {memuat ? (
        <SkeletonKartu tinggi="h-44" label="Memuat filter riwayat..." />
      ) : dataSiap ? (
        <section aria-label="Filter riwayat bulanan" className="kartu-dashboard p-5 sm:p-6 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div
              className="flex flex-wrap gap-1.5 rounded-xl bg-[#091423] p-1 border border-slate-700/70 w-fit"
              role="group"
              aria-label="Pilih metrik grafik"
            >
              {DAFTAR_METRIK.map((item) => {
                const Ikon = item.ikon;
                const aktif = item.kunci === metrikAktif;
                return (
                  <button
                    key={item.kunci}
                    type="button"
                    onClick={() => setMetrikAktif(item.kunci)}
                    aria-pressed={aktif}
                    className={[
                      'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs sm:text-sm font-medium transisi-halus',
                      aktif
                        ? 'bg-teal-400 text-slate-950 font-semibold shadow-xs'
                        : 'text-slate-300 hover:text-white hover:bg-white/5',
                    ].join(' ')}
                  >
                    <Ikon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Switch Level Kabupaten | Provinsi */}
              <div
                role="group"
                aria-label="Tingkat wilayah"
                className="inline-flex rounded-xl bg-[#091423] p-0.5 border border-slate-700/70 text-xs"
              >
                <button
                  type="button"
                  onClick={() => setModeLevel('kabupaten')}
                  aria-pressed={modeLevel === 'kabupaten'}
                  className={`px-2.5 py-1 rounded-lg font-semibold transisi-halus ${
                    modeLevel === 'kabupaten'
                      ? 'bg-teal-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Kabupaten
                </button>
                <button
                  type="button"
                  onClick={() => setModeLevel('provinsi')}
                  aria-pressed={modeLevel === 'provinsi'}
                  className={`px-2.5 py-1 rounded-lg font-semibold transisi-halus ${
                    modeLevel === 'provinsi'
                      ? 'bg-teal-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Provinsi
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <CalendarRange className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
                <label htmlFor="filter-tahun-riwayat" className="sr-only">
                  Pilih rentang tahun
                </label>
                <select
                  id="filter-tahun-riwayat"
                  value={filterTahun}
                  onChange={(e) => setFilterTahun(e.target.value)}
                  aria-label="Pilih rentang tahun riwayat"
                  className="rounded-xl border border-slate-700/80 bg-[#091423] px-3 py-1.5 text-xs sm:text-sm font-medium text-slate-100 hover:border-teal-400/60 transisi-halus"
                >
                  <option value="semua" className="bg-[#0e1b2d]">
                    Semua Tahun
                  </option>
                  {daftarTahun.map((tahun) => (
                    <option key={tahun} value={tahun} className="bg-[#0e1b2d]">
                      {tahun}
                    </option>
                  ))}
                </select>
              </div>

              <label className="inline-flex items-center gap-2 rounded-xl border border-slate-700/80 bg-[#091423] px-3 py-1.5 text-xs sm:text-sm font-medium text-slate-200 cursor-pointer hover:border-orange-400/50 transisi-halus">
                <input
                  type="checkbox"
                  checked={sorotMusiman}
                  onChange={(e) => setSorotMusiman(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-orange-400"
                />
                <span>Sorot Jul&ndash;Okt</span>
              </label>
            </div>
          </div>

          {/* Pemilih Wilayah (Kabupaten atau Provinsi) */}
          <div className="pt-3.5 border-t border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="label-kecil">
                {modeLevel === 'kabupaten' ? 'Kabupaten' : 'Provinsi'}
              </span>
              <span className="text-xs font-medium text-slate-400 tabular-nums">
                {daftarIdAktif.length}/{MAKS_BANDING}
              </span>
            </div>

            {modeLevel === 'kabupaten' ? (
              <div className="space-y-3">
                {/* Chip kabupaten yang sedang dibandingkan */}
                <div className="flex flex-wrap gap-2">
                  {entitasTerpilihObj.map((kab, idx) => {
                    const gaya = GAYA_SERI_PROVINSI[idx % GAYA_SERI_PROVINSI.length];
                    return (
                      <span
                        key={kab.id}
                        className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${gaya.kelasChip}`}
                      >
                        <span className={`h-2 w-2 rounded-full ${gaya.kelasTitik}`} aria-hidden="true" />
                        <span>{kab.nama}</span>
                        {daftarIdKabupaten.length > 1 && (
                          <button
                            type="button"
                            onClick={() => toggleItem(kab.id)}
                            aria-label={`Hapus ${kab.nama}`}
                            className="hover:text-white"
                          >
                            <X className="h-3 w-3" aria-hidden="true" />
                          </button>
                        )}
                      </span>
                    );
                  })}
                </div>

                {/* Filter Provinsi + Cari Kabupaten */}
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={filterProvinsiKab}
                    onChange={(e) => setFilterProvinsiKab(e.target.value)}
                    aria-label="Filter provinsi untuk daftar kabupaten"
                    className="sm:w-56 rounded-xl border border-slate-700/80 bg-[#091423] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500 transisi-halus"
                  >
                    <option value="semua" className="bg-[#0e1b2d]">
                      Semua Provinsi ({semuaKabupaten.length} kab.)
                    </option>
                    {daftarNamaProvinsi.map((prov) => (
                      <option key={prov} value={prov} className="bg-[#0e1b2d]">
                        {prov}
                      </option>
                    ))}
                  </select>

                  <div className="relative flex-1">
                    <Search
                      className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={kataCariKab}
                      onChange={(e) => setKataCariKab(e.target.value)}
                      placeholder="Cari kabupaten..."
                      aria-label="Cari kabupaten riwayat"
                      className="w-full rounded-xl border border-slate-700/80 bg-[#091423] pl-8 pr-8 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 hover:border-slate-500 transisi-halus"
                    />
                    {kataCariKab && (
                      <button
                        type="button"
                        onClick={() => setKataCariKab('')}
                        aria-label="Hapus pencarian kabupaten"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Daftar chip kabupaten yang dapat diklik */}
                <div
                  className="max-h-36 overflow-y-auto flex flex-wrap gap-1.5 pr-1"
                  role="group"
                  aria-label="Pilih kabupaten Sumatra"
                >
                  {kabupatenTersaring.length === 0 ? (
                    <span className="text-xs text-slate-400">Tidak ditemukan.</span>
                  ) : (
                    kabupatenTersaring.map((kab) => {
                      const indeksTerpilih = daftarIdKabupaten.indexOf(kab.id);
                      const terpilih = indeksTerpilih !== -1;
                      const penuh = !terpilih && daftarIdKabupaten.length >= MAKS_BANDING;
                      const gaya = terpilih
                        ? GAYA_SERI_PROVINSI[indeksTerpilih % GAYA_SERI_PROVINSI.length]
                        : null;

                      return (
                        <button
                          key={kab.id}
                          type="button"
                          onClick={() => toggleItem(kab.id)}
                          disabled={penuh}
                          aria-pressed={terpilih}
                          title={`${kab.nama} (${kab.provinsi})`}
                          className={[
                            'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transisi-halus',
                            terpilih
                              ? `${gaya.kelasChip} font-semibold`
                              : 'border-slate-700/80 bg-[#091423] text-slate-300 hover:border-slate-500 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed',
                          ].join(' ')}
                        >
                          {terpilih && (
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${gaya.kelasTitik}`}
                              aria-hidden="true"
                            />
                          )}
                          <span>{ringkasNamaKabupaten(kab.nama)}</span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2" role="group" aria-label="Pilih provinsi Sumatra">
                {semuaProvinsi.map((prov) => {
                  const indeksTerpilih = daftarIdProvinsi.indexOf(prov.id);
                  const terpilih = indeksTerpilih !== -1;
                  const penuh = !terpilih && daftarIdProvinsi.length >= MAKS_BANDING;
                  const gaya = terpilih
                    ? GAYA_SERI_PROVINSI[indeksTerpilih % GAYA_SERI_PROVINSI.length]
                    : null;

                  return (
                    <button
                      key={prov.id}
                      type="button"
                      onClick={() => toggleItem(prov.id)}
                      disabled={penuh}
                      aria-pressed={terpilih}
                      className={[
                        'inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transisi-halus',
                        terpilih
                          ? `${gaya.kelasChip} font-semibold`
                          : 'border-slate-700/80 bg-[#091423] text-slate-300 hover:border-slate-500 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed',
                      ].join(' ')}
                    >
                      {terpilih && (
                        <span
                          className={`h-2 w-2 rounded-full ${gaya.kelasTitik}`}
                          aria-hidden="true"
                        />
                      )}
                      <span>{prov.nama}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      ) : null}

      {/* 3 kartu angka musiman ringkas */}
      {!memuat && dataSiap && ringkasanMusiman.jumlahObservasi > 0 && (
        <section
          aria-label="Ringkasan pola musiman"
          className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6"
        >
          <div className="kartu-dashboard kartu-interaktif p-5">
            <span className="label-kecil">Rata-rata Jul&ndash;Okt</span>
            <p className="mt-2 angka-statistik text-orange-400">
              {formatAngka(ringkasanMusiman.rataRataJulOkt, metrikInfo.desimal)}{' '}
              <span className="text-sm font-medium text-slate-400">{metrikInfo.satuan}</span>
            </p>
          </div>

          <div className="kartu-dashboard kartu-interaktif p-5">
            <span className="label-kecil">Rata-rata Nov&ndash;Jun</span>
            <p className="mt-2 angka-statistik">
              {formatAngka(ringkasanMusiman.rataRataBulanLain, metrikInfo.desimal)}{' '}
              <span className="text-sm font-medium text-slate-400">{metrikInfo.satuan}</span>
            </p>
          </div>

          <div className="kartu-dashboard kartu-interaktif p-5">
            <span className="label-kecil">Puncak</span>
            <p className="mt-2 angka-statistik">
              {formatAngka(ringkasanMusiman.puncak?.nilai, metrikInfo.desimal)}{' '}
              <span className="text-sm font-medium text-slate-400">{metrikInfo.satuan}</span>
            </p>
            {ringkasanMusiman.puncak && (
              <p className="mt-1 text-xs text-slate-400">
                {ringkasanMusiman.puncak.provinsi} &middot;{' '}
                {formatBulanIndonesia(ringkasanMusiman.puncak.bulan)}
              </p>
            )}
          </div>
        </section>
      )}

      {/* Kartu Grafik Garis */}
      {memuat ? (
        <SkeletonKartu tinggi="h-80" label="Memuat grafik..." />
      ) : dataSiap ? (
        <section
          aria-label="Grafik tren riwayat bulanan"
          className="kartu-dashboard p-5 sm:p-6 space-y-4"
        >
          <h2 className="text-base font-semibold tracking-tight text-slate-100">
            {metrikInfo.label}
          </h2>

          <GrafikRiwayat
            provinsiTerpilihObj={entitasTerpilihObj}
            metrikInfo={metrikInfo}
            filterTahun={filterTahun}
            sorotMusiman={sorotMusiman}
          />

          {metrikAktif === 'pm25_rata2' && (
            <p className="text-xs text-slate-400">
              Catatan: data PM2.5 sebelum Agu 2022 sebagian bernilai sama.
            </p>
          )}
        </section>
      ) : null}
    </div>
  );
}
