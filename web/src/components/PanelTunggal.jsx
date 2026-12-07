import { useMemo, useState } from 'react';
import {
  BarChart2,
  Compass,
  Flame,
  LocateFixed,
  MapPin,
  PanelRightClose,
  Search,
  Wind,
  X,
} from 'lucide-react';
import BadgeContoh from './BadgeContoh.jsx';
import ChipPrediksi from './ChipPrediksi.jsx';
import GrafikAngin from './GrafikAngin.jsx';
import { KompasMini } from './KartuStatistik.jsx';
import KompasArah from './KompasArah.jsx';
import { NavigasiPil } from './Navbar.jsx';
import { SkeletonBlok } from './Skeleton.jsx';
import { derajatKeMataAngin } from '../utils/arah.js';
import { msKeKmJam } from '../utils/statistik.js';
import {
  formatAngka,
  formatDerajat,
  formatTanggalIndonesia,
} from '../utils/format.js';

function ringkasNamaKabupaten(nama) {
  if (!nama) return '—';
  return nama.replace(/^Kabupaten\s+/i, '');
}

/**
 * Panel tunggal melayang di sisi kanan (desktop) / penuh di bawah peta (HP).
 * Mendukung pengecekan satu per satu dari 120 kabupaten Sumatra (pencarian cepat,
 * filter provinsi, dropdown kabupaten, kompas, prediksi 7 hari, grafik angin, dan peringkat).
 */
export default function PanelTunggal({
  memuat = false,
  dataPrediksi,
  ringkasan,
  daftarProvinsi = [],
  daftarKabupaten = [],
  filterProvinsi = 'semua',
  detailWilayah,
  peringkatKabupaten = [],
  peringkatProvinsi = [],
  tanggalTerpilih,
  onUbahFilterProvinsi,
  onFokusKabupaten,
  onPilihTanggal,
  onTutupPanel,
}) {
  const [tabAktif, setTabAktif] = useState('prediksi');
  const [modePeringkat, setModePeringkat] = useState('kabupaten');
  const [modeCari, setModeCari] = useState(false);
  const [kataCari, setKataCari] = useState('');

  const entri = detailWilayah?.entriTerpilih;
  const mataAnginAsap = entri ? derajatKeMataAngin(entri.arah_asap_ke) : null;
  const kecepatanKmJam = entri ? msKeKmJam(entri.ws_ms) : null;
  const adalahPrediksi = entri?.tipe === 'prediksi';

  // Daftar kabupaten yang tampil di dropdown sesuai filter provinsi
  const kabupatenTersaring = useMemo(() => {
    if (filterProvinsi === 'semua') return daftarKabupaten;
    return daftarKabupaten.filter(
      (k) => k.provinsi?.toLowerCase() === filterProvinsi.toLowerCase()
    );
  }, [daftarKabupaten, filterProvinsi]);

  // Pengelompokan <optgroup> saat filterProvinsi === 'semua'
  const kabupatenPerProvinsi = useMemo(() => {
    const peta = new Map();
    for (const kab of daftarKabupaten) {
      if (!peta.has(kab.provinsi)) peta.set(kab.provinsi, []);
      peta.get(kab.provinsi).push(kab);
    }
    return Array.from(peta.entries());
  }, [daftarKabupaten]);

  // Hasil pencarian instan di seluruh 120 kabupaten
  const hasilCari = useMemo(() => {
    const q = kataCari.trim().toLowerCase();
    if (!q) return [];
    return daftarKabupaten
      .filter(
        (k) =>
          k.nama.toLowerCase().includes(q) ||
          k.provinsi.toLowerCase().includes(q) ||
          k.kode.toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [daftarKabupaten, kataCari]);

  const daftarPeringkatAktif = useMemo(() => {
    if (modePeringkat === 'provinsi') return peringkatProvinsi;
    return filterProvinsi === 'semua' ? peringkatKabupaten.slice(0, 15) : peringkatKabupaten;
  }, [modePeringkat, peringkatProvinsi, peringkatKabupaten, filterProvinsi]);

  const kabTerbanyak = ringkasan?.kabupatenTerbanyak;

  return (
    <aside
      aria-label="Panel pemantauan dan prediksi Sumatra"
      className="flex flex-col h-full rounded-2xl border border-slate-600/40 bg-[#0a1626]/92 backdrop-blur-xl text-slate-100 shadow-2xl overflow-hidden"
    >
      {/* Header sticky panel */}
      <div className="shrink-0 px-4 pt-3.5 pb-3 border-b border-slate-800/90 space-y-3 bg-[#091423]/95">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-teal-400 text-slate-950"
              aria-hidden="true"
            >
              <Wind className="h-3.5 w-3.5 stroke-[2.5]" />
            </span>
            <div className="min-w-0">
              <h1 className="text-xs sm:text-[13px] font-semibold tracking-tight text-white truncate leading-tight">
                Asap Karhutla Sumatra
              </h1>
              <p className="text-[10px] text-slate-400 tabular-nums truncate leading-tight mt-0.5">
                {memuat
                  ? 'Memuat...'
                  : tanggalTerpilih
                    ? `${formatTanggalIndonesia(tanggalTerpilih)} · ${
                        ringkasan?.angin.tipeTanggal === 'prediksi' ? 'Prediksi' : 'Aktual'
                      }`
                    : '—'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <NavigasiPil ringkas />
            {onTutupPanel && (
              <button
                type="button"
                onClick={onTutupPanel}
                aria-label="Sembunyikan panel kanan"
                title="Lipat panel"
                className="hidden lg:inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700/80 bg-[#0e1b2d] text-slate-300 hover:border-teal-400/50 hover:text-white transisi-halus"
              >
                <PanelRightClose className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {!memuat && dataPrediksi?.contoh === true && (
          <div>
            <BadgeContoh aktif catatan={dataPrediksi?.catatan} />
          </div>
        )}

        <div
          role="tablist"
          aria-label="Bagian panel prediksi"
          className="grid grid-cols-2 gap-1 rounded-xl bg-[#07111e] p-1 border border-slate-800"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tabAktif === 'prediksi'}
            onClick={() => setTabAktif('prediksi')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transisi-halus ${
              tabAktif === 'prediksi'
                ? 'bg-teal-400 text-slate-950 shadow-xs'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Ringkasan</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tabAktif === 'grafik'}
            onClick={() => setTabAktif('grafik')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transisi-halus ${
              tabAktif === 'grafik'
                ? 'bg-teal-400 text-slate-950 shadow-xs'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <BarChart2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Grafik</span>
          </button>
        </div>
      </div>

      {/* Isi panel */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {memuat ? (
          <div className="space-y-3" role="status" aria-label="Memuat data panel">
            <div className="grid grid-cols-2 gap-2.5">
              <SkeletonBlok className="h-20" />
              <SkeletonBlok className="h-20" />
              <SkeletonBlok className="h-20" />
              <SkeletonBlok className="h-20" />
            </div>
            <SkeletonBlok className="h-56" />
            <SkeletonBlok className="h-32" />
          </div>
        ) : tabAktif === 'prediksi' ? (
          <>
            {/* 1. Baris 4 Kartu Statistik (2x2) */}
            {ringkasan && (
              <section aria-label="Ringkasan statistik harian" className="grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-slate-700/60 bg-[#0e1b2d] p-2.5">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Hotspot
                    </span>
                    <Flame className="h-3.5 w-3.5 text-orange-400 shrink-0" aria-hidden="true" />
                  </div>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-white leading-tight">
                    {formatAngka(ringkasan.hotspot.totalHotspot)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400 truncate">
                    {ringkasan.hotspot.adaHotspot
                      ? `${formatAngka(ringkasan.hotspot.jumlahKabupaten)} kab.`
                      : 'Nihil'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => kabTerbanyak?.kode && onFokusKabupaten?.(kabTerbanyak.kode)}
                  title={kabTerbanyak?.kabupaten ?? undefined}
                  aria-label={`Fokus peta ke kabupaten terbanyak ${kabTerbanyak?.kabupaten ?? ''}`}
                  className="rounded-xl border border-slate-700/60 bg-[#0e1b2d] p-2.5 text-left hover:border-slate-500 transisi-halus cursor-pointer flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Terbanyak 30h
                    </span>
                    <MapPin className="h-3.5 w-3.5 text-red-400 shrink-0" aria-hidden="true" />
                  </div>
                  <p className="mt-1 text-[13px] font-bold text-white leading-tight line-clamp-2">
                    {ringkasNamaKabupaten(kabTerbanyak?.kabupaten)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums truncate">
                    {kabTerbanyak?.totalHotspot
                      ? `${formatAngka(kabTerbanyak.totalHotspot)} titik`
                      : 'Nihil'}
                  </p>
                </button>

                <div className="rounded-xl border border-slate-700/60 bg-[#0e1b2d] p-2.5">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Angin
                    </span>
                    <Wind className="h-3.5 w-3.5 text-teal-400 shrink-0" aria-hidden="true" />
                  </div>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-white leading-tight">
                    {formatAngka(ringkasan.angin.rataRataMs, 2)}{' '}
                    <span className="text-[11px] font-medium text-slate-400">m/s</span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums truncate">
                    {ringkasan.angin.rataRataKmJam !== null
                      ? `${formatAngka(ringkasan.angin.rataRataKmJam, 1)} km/j`
                      : '—'}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-700/60 bg-[#0e1b2d] p-2.5">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Arah Dominan
                    </span>
                    <KompasMini derajat={ringkasan.angin.arahDominanDerajat} />
                  </div>
                  <p className="text-xl font-bold tabular-nums text-teal-300 leading-tight">
                    {formatDerajat(ringkasan.angin.arahDominanDerajat)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400 truncate">
                    {ringkasan.angin.mataAngin ? ringkasan.angin.mataAngin.nama : '—'}
                  </p>
                </div>
              </section>
            )}

            {/* 2. Pemilih Kabupaten (2 baris ringkas + tombol cari) + Kompas Radar */}
            {detailWilayah && (
              <section
                aria-label={`Detail prediksi ${detailWilayah.nama}`}
                className="rounded-2xl border border-slate-700/60 bg-[#0e1b2d] p-3 space-y-2.5"
              >
                {modeCari ? (
                  <div className="space-y-2">
                    <div className="relative">
                      <Search
                        className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-teal-400"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        autoFocus
                        value={kataCari}
                        onChange={(e) => setKataCari(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') {
                            setKataCari('');
                            setModeCari(false);
                          }
                        }}
                        placeholder="Ketik nama kabupaten..."
                        aria-label="Cari kabupaten di Sumatra"
                        className="w-full rounded-xl border border-teal-400/50 bg-[#091423] pl-8 pr-8 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 transisi-halus"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setKataCari('');
                          setModeCari(false);
                        }}
                        aria-label="Tutup pencarian"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    {kataCari.trim() !== '' && (
                      <div className="rounded-xl border border-slate-700/70 bg-[#091423] max-h-48 overflow-y-auto divide-y divide-slate-800/80">
                        {hasilCari.length === 0 ? (
                          <p className="px-3 py-2.5 text-xs text-slate-400">Tidak ditemukan.</p>
                        ) : (
                          hasilCari.map((kab) => (
                            <button
                              key={kab.id}
                              type="button"
                              onClick={() => {
                                onFokusKabupaten?.(kab.id);
                                setKataCari('');
                                setModeCari(false);
                              }}
                              className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-xs hover:bg-white/5 transisi-halus ${
                                kab.id === detailWilayah.id
                                  ? 'bg-teal-500/15 text-teal-200'
                                  : 'text-slate-200'
                              }`}
                            >
                              <span className="font-medium truncate">{kab.nama}</span>
                              <span className="text-[10px] text-slate-400 shrink-0">
                                {kab.provinsi}
                              </span>
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {/* Baris 1: Filter Provinsi + Tombol Cari */}
                    <div className="flex items-center gap-1.5">
                      <label htmlFor="filter-provinsi-panel" className="sr-only">
                        Filter provinsi
                      </label>
                      <select
                        id="filter-provinsi-panel"
                        value={filterProvinsi}
                        onChange={(e) => onUbahFilterProvinsi?.(e.target.value)}
                        aria-label="Filter provinsi Sumatra"
                        className="flex-1 min-w-0 rounded-xl border border-slate-700/80 bg-[#091423] px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-slate-500 transisi-halus"
                      >
                        <option value="semua" className="bg-[#0e1b2d]">
                          Semua Provinsi ({daftarKabupaten.length} kab.)
                        </option>
                        {daftarProvinsi.map((prov) => (
                          <option key={prov} value={prov} className="bg-[#0e1b2d]">
                            {prov}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => setModeCari(true)}
                        aria-label="Cari kabupaten"
                        title="Cari kabupaten"
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-700/80 bg-[#091423] text-slate-300 hover:border-teal-400/50 hover:text-teal-300 transisi-halus"
                      >
                        <Search className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    {/* Baris 2: Pemilih Kabupaten + Fokus */}
                    <div className="flex items-center gap-1.5">
                      <div className="relative flex-1 min-w-0">
                        <MapPin
                          className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-teal-400"
                          aria-hidden="true"
                        />
                        <label htmlFor="pilih-kabupaten-tunggal" className="sr-only">
                          Pilih kabupaten Sumatra
                        </label>
                        <select
                          id="pilih-kabupaten-tunggal"
                          value={detailWilayah.id}
                          onChange={(e) => onFokusKabupaten?.(e.target.value)}
                          aria-label="Pilih kabupaten Sumatra"
                          className="w-full rounded-xl border border-slate-700/80 bg-[#091423] pl-8 pr-3 py-1.5 text-xs sm:text-[13px] font-semibold text-slate-100 hover:border-teal-400/60 transisi-halus"
                        >
                          {filterProvinsi === 'semua'
                            ? kabupatenPerProvinsi.map(([namaProv, daftar]) => (
                                <optgroup
                                  key={namaProv}
                                  label={namaProv}
                                  className="bg-[#091423] text-slate-400"
                                >
                                  {daftar.map((kab) => (
                                    <option
                                      key={kab.id}
                                      value={kab.id}
                                      className="bg-[#0e1b2d] text-slate-100"
                                    >
                                      {kab.nama}
                                    </option>
                                  ))}
                                </optgroup>
                              ))
                            : kabupatenTersaring.map((kab) => (
                                <option
                                  key={kab.id}
                                  value={kab.id}
                                  className="bg-[#0e1b2d] text-slate-100"
                                >
                                  {kab.nama}
                                </option>
                              ))}
                        </select>
                      </div>

                      <button
                        type="button"
                        onClick={() => onFokusKabupaten?.(detailWilayah.id)}
                        aria-label={`Arahkan peta ke ${detailWilayah.nama}`}
                        title="Fokus peta"
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-teal-400/35 bg-teal-500/15 text-teal-300 hover:bg-teal-500/25 transisi-halus"
                      >
                        <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Kompas Radar & 2 Kotak Metrik */}
                <div className="relative rounded-xl border border-slate-700/50 bg-[#091423] p-3 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-slate-400 truncate">
                      {detailWilayah.provinsi}
                    </span>
                    {entri && (
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          adalahPrediksi
                            ? 'border border-dashed border-teal-400/70 bg-teal-500/15 text-teal-200'
                            : 'border border-slate-600/80 bg-slate-800 text-slate-200'
                        }`}
                      >
                        {adalahPrediksi ? 'Prediksi' : 'Aktual'}
                      </span>
                    )}
                  </div>

                  <KompasArah
                    arahAsapKe={entri?.arah_asap_ke ?? null}
                    namaProvinsi={detailWilayah.nama}
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-lg border border-teal-500/25 bg-teal-500/10 p-2.5">
                      <span className="block text-[10px] font-semibold uppercase tracking-wider text-teal-300/85">
                        Arah Asap
                      </span>
                      <p className="mt-0.5 text-lg font-bold text-teal-300 tabular-nums leading-tight">
                        {formatDerajat(entri?.arah_asap_ke)}
                      </p>
                      <p className="text-[11px] text-slate-200 truncate">
                        {mataAnginAsap ? mataAnginAsap.nama : '—'}
                      </p>
                    </div>

                    <div className="rounded-lg border border-slate-700/60 bg-[#0e1b2d] p-2.5">
                      <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Angin
                      </span>
                      <p className="mt-0.5 text-lg font-bold text-slate-100 tabular-nums leading-tight">
                        {formatAngka(entri?.ws_ms, 2)}{' '}
                        <span className="text-[10px] font-normal text-slate-400">m/s</span>
                      </p>
                      <p className="text-[11px] text-slate-400 truncate tabular-nums">
                        {kecepatanKmJam !== null ? `${formatAngka(kecepatanKmJam, 1)} km/j` : '—'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* 3. Daftar 7 Hari Prediksi Kabupaten */}
                <div className="space-y-2">
                  <span className="label-kecil block">
                    Prediksi {detailWilayah.daftarPrediksi.length} Hari
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {detailWilayah.daftarPrediksi.map((itemPrediksi, indeks) => (
                      <ChipPrediksi
                        key={itemPrediksi.tanggal}
                        entri={itemPrediksi}
                        indeksHari={indeks}
                        aktif={itemPrediksi.tanggal === tanggalTerpilih}
                        onPilih={onPilihTanggal}
                      />
                    ))}
                  </div>
                </div>
              </section>
            )}
          </>
        ) : (
          /* TAB 2: Grafik Angin Kabupaten + Peringkat Hotspot 30 Hari (Kabupaten / Provinsi) */
          <div className="space-y-4">
            {detailWilayah && (
              <GrafikAngin
                detailProvinsi={detailWilayah}
                tanggalTerpilih={tanggalTerpilih}
                onPilihTanggal={onPilihTanggal}
                ringkas
              />
            )}

            <section
              aria-label="Peringkat hotspot 30 hari"
              className="rounded-2xl border border-slate-700/60 bg-[#0e1b2d] p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="label-kecil">Hotspot 30 Hari</h2>
                <div className="inline-flex rounded-lg bg-[#091423] p-0.5 border border-slate-700/70 text-[10px]">
                  <button
                    type="button"
                    onClick={() => setModePeringkat('kabupaten')}
                    className={`px-2 py-0.5 rounded-md font-semibold transisi-halus ${
                      modePeringkat === 'kabupaten'
                        ? 'bg-teal-400 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Kabupaten
                  </button>
                  <button
                    type="button"
                    onClick={() => setModePeringkat('provinsi')}
                    className={`px-2 py-0.5 rounded-md font-semibold transisi-halus ${
                      modePeringkat === 'provinsi'
                        ? 'bg-teal-400 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Provinsi
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                {daftarPeringkatAktif.map((item, idx) => {
                  const terpilih =
                    modePeringkat === 'kabupaten'
                      ? item.id === detailWilayah?.id
                      : item.nama === filterProvinsi;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (modePeringkat === 'kabupaten') {
                          onFokusKabupaten?.(item.id);
                        } else {
                          onUbahFilterProvinsi?.(item.nama);
                        }
                      }}
                      className={`relative w-full overflow-hidden rounded-xl border px-3 py-2 text-left transisi-halus ${
                        terpilih
                          ? 'border-teal-400/75 bg-teal-500/15'
                          : 'border-slate-800 bg-[#091423] hover:border-slate-600'
                      }`}
                    >
                      {item.persen > 0 && (
                        <span
                          style={{ width: `${item.persen}%` }}
                          className="pointer-events-none absolute inset-y-0 left-0 bg-orange-500/12"
                          aria-hidden="true"
                        />
                      )}
                      <div className="relative flex items-center justify-between gap-2 text-xs">
                        <span className="flex items-center gap-2 min-w-0">
                          <span className="w-4 text-[10px] font-semibold text-slate-500 tabular-nums shrink-0">
                            {idx + 1}
                          </span>
                          <span className="min-w-0">
                            <span
                              className={`block truncate ${
                                terpilih ? 'text-teal-200 font-semibold' : 'text-slate-200 font-medium'
                              }`}
                            >
                              {modePeringkat === 'kabupaten'
                                ? ringkasNamaKabupaten(item.nama)
                                : item.nama}
                            </span>
                            {modePeringkat === 'kabupaten' && filterProvinsi === 'semua' && (
                              <span className="block text-[10px] text-slate-500 truncate">
                                {item.provinsi}
                              </span>
                            )}
                          </span>
                        </span>
                        <span className="font-semibold tabular-nums text-orange-300 shrink-0">
                          {formatAngka(item.totalHotspot)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        <footer className="pt-3 border-t border-slate-800/90 text-[10px] text-slate-500">
          <span className="text-orange-400">Sumber: NASA FIRMS, BMKG, ERA5, Esri</span> &middot; Perkiraan model.
        </footer>
      </div>
    </aside>
  );
}
