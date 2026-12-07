import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, PanelRightOpen, RefreshCw } from 'lucide-react';
import { ambilDataBeranda } from '../services/dataService.js';
import { NavigasiPil } from '../components/Navbar.jsx';
import PanelTunggal from '../components/PanelTunggal.jsx';
import PetaAsap from '../components/PetaAsap.jsx';
import SliderTanggal from '../components/SliderTanggal.jsx';
import {
  ambilDaftarProvinsiDariPrediksi,
  ambilDaftarTanggalPrediksi,
  ambilDataWilayahPadaTanggal,
  ambilDetailWilayah,
  ambilKabupatenDefault,
  hitungBatasProvinsi,
  hitungPeringkatKabupaten,
  hitungPeringkatProvinsi,
  hitungRingkasanBeranda,
} from '../utils/statistik.js';

/**
 * Halaman utama (Beranda):
 * Peta Sumatra layar penuh (120 kabupaten) + 1 panel kaca melayang di sisi kanan + slider 21 hari.
 */
export default function Beranda() {
  const [dataPrediksi, setDataPrediksi] = useState(null);
  const [dataHotspot, setDataHotspot] = useState([]);
  const [tanggalTerpilih, setTanggalTerpilih] = useState(null);
  const [filterProvinsi, setFilterProvinsi] = useState('semua');
  const [kabupatenTerpilih, setKabupatenTerpilih] = useState(null);
  const [permintaanFokus, setPermintaanFokus] = useState(null);
  const [modePeta, setModePeta] = useState('satelit');
  const [panelTerbuka, setPanelTerbuka] = useState(true);
  const [sedangPutar, setSedangPutar] = useState(false);
  const [memuat, setMemuat] = useState(true);
  const [pesanError, setPesanError] = useState(null);
  const [kunciMuatUlang, setKunciMuatUlang] = useState(0);

  const muatUlangData = useCallback(() => {
    setSedangPutar(false);
    setKunciMuatUlang((nilai) => nilai + 1);
  }, []);

  const ubahTanggal = useCallback((tanggalBaru, opsi = {}) => {
    if (!opsi.dariAnimasi) {
      setSedangPutar(false);
    }
    setTanggalTerpilih(tanggalBaru);
  }, []);

  // Pilih 1 provinsi: fokuskan peta ke provinsi itu agar seluruh panah kabupatennya muncul rapi
  const ubahFilterProvinsi = useCallback(
    (namaProvinsi) => {
      setFilterProvinsi(namaProvinsi);

      if (namaProvinsi === 'semua') {
        setPermintaanFokus({ tipe: 'sumatra', urutan: Date.now() });
        return;
      }

      const batas = hitungBatasProvinsi(dataPrediksi, namaProvinsi);
      if (batas) {
        setPermintaanFokus({ tipe: 'batas', bounds: batas, urutan: Date.now() });
      }

      // Pastikan kabupaten terpilih berada di provinsi yang baru dipilih
      const daftarKab = dataPrediksi?.wilayah ?? [];
      const kabSaatIni = daftarKab.find((w) => w.id === kabupatenTerpilih);
      if (!kabSaatIni || kabSaatIni.provinsi?.toLowerCase() !== namaProvinsi.toLowerCase()) {
        const peringkatDiProv = hitungPeringkatKabupaten(
          dataPrediksi,
          dataHotspot,
          30,
          namaProvinsi
        );
        if (peringkatDiProv[0]?.id) {
          setKabupatenTerpilih(peringkatDiProv[0].id);
        }
      }
    },
    [dataPrediksi, dataHotspot, kabupatenTerpilih]
  );

  // Pilih & fokus kamera langsung ke 1 kabupaten (zoom 8.5 agar detail kabupaten terlihat jelas)
  const fokusKeKabupaten = useCallback(
    (idKabupaten) => {
      if (!idKabupaten) return;
      const wilayah = dataPrediksi?.wilayah?.find(
        (w) => w.id === idKabupaten || String(w.kode) === String(idKabupaten)
      );
      if (!wilayah) return;

      setKabupatenTerpilih(wilayah.id);
      if (
        filterProvinsi !== 'semua' &&
        wilayah.provinsi?.toLowerCase() !== filterProvinsi.toLowerCase()
      ) {
        setFilterProvinsi(wilayah.provinsi);
      }

      if (typeof wilayah.lat === 'number' && typeof wilayah.lon === 'number') {
        setPermintaanFokus({
          tipe: 'titik',
          id: wilayah.id,
          lat: wilayah.lat,
          lon: wilayah.lon,
          zoom: 8.5,
          urutan: Date.now(),
        });
      }
    },
    [dataPrediksi, filterProvinsi]
  );

  // Klik marker kabupaten/hotspot langsung di peta: pilih tanpa memaksa loncat kamera
  const pilihKabupatenDariPeta = useCallback(
    (idAtauKode) => {
      if (!idAtauKode) return;
      const wilayah = dataPrediksi?.wilayah?.find(
        (w) => w.id === idAtauKode || String(w.kode) === String(idAtauKode)
      );
      if (!wilayah) return;
      setKabupatenTerpilih(wilayah.id);
      setPanelTerbuka(true);
    },
    [dataPrediksi]
  );

  useEffect(() => {
    const controller = new AbortController();
    let dibatalkan = false;

    async function muatData() {
      setMemuat(true);
      setPesanError(null);

      try {
        const { prediksi, hotspot } = await ambilDataBeranda(controller.signal);
        if (dibatalkan) return;

        const { tanggalDefault } = ambilDaftarTanggalPrediksi(prediksi);
        const idKabDefault = ambilKabupatenDefault(prediksi, hotspot);

        setDataPrediksi(prediksi);
        setDataHotspot(hotspot);
        setTanggalTerpilih((sebelum) => sebelum ?? tanggalDefault);
        setKabupatenTerpilih((sebelum) => sebelum ?? idKabDefault);
      } catch (err) {
        if (dibatalkan || err?.name === 'AbortError') return;
        setPesanError(err?.message || 'Gagal memuat data.');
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

  const { daftarTanggal, tanggalDefault } = useMemo(
    () => ambilDaftarTanggalPrediksi(dataPrediksi),
    [dataPrediksi]
  );

  const daftarProvinsi = useMemo(
    () => ambilDaftarProvinsiDariPrediksi(dataPrediksi),
    [dataPrediksi]
  );

  const daftarKabupaten = useMemo(() => {
    if (!Array.isArray(dataPrediksi?.wilayah)) return [];
    return dataPrediksi.wilayah.map((w) => ({
      id: w.id,
      kode: w.kode ?? w.id,
      nama: w.nama,
      provinsi: w.provinsi ?? w.nama,
    }));
  }, [dataPrediksi]);

  const ringkasan = useMemo(() => {
    if (!dataPrediksi || !tanggalTerpilih) return null;
    return hitungRingkasanBeranda(dataPrediksi, dataHotspot, tanggalTerpilih, filterProvinsi);
  }, [dataPrediksi, dataHotspot, tanggalTerpilih, filterProvinsi]);

  const daftarWilayahTanggal = useMemo(() => {
    if (!dataPrediksi || !tanggalTerpilih) return [];
    return ambilDataWilayahPadaTanggal(dataPrediksi, tanggalTerpilih);
  }, [dataPrediksi, tanggalTerpilih]);

  const detailWilayah = useMemo(() => {
    if (!dataPrediksi || !kabupatenTerpilih) return null;
    return ambilDetailWilayah(dataPrediksi, kabupatenTerpilih, tanggalTerpilih);
  }, [dataPrediksi, kabupatenTerpilih, tanggalTerpilih]);

  const peringkatKabupaten = useMemo(() => {
    if (!dataPrediksi) return [];
    return hitungPeringkatKabupaten(dataPrediksi, dataHotspot, 30, filterProvinsi);
  }, [dataPrediksi, dataHotspot, filterProvinsi]);

  const peringkatProvinsi = useMemo(() => {
    if (!dataPrediksi) return [];
    return hitungPeringkatProvinsi(dataPrediksi, dataHotspot, 30);
  }, [dataPrediksi, dataHotspot]);

  return (
    <div className="relative w-full lg:h-dvh lg:overflow-hidden bg-[#061322]">
      {pesanError && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[500] w-[calc(100%-2rem)] max-w-lg">
          <section
            role="alert"
            className="rounded-2xl border border-red-500/45 bg-red-950/92 backdrop-blur-md p-4 flex items-center justify-between gap-3 shadow-2xl"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="h-5 w-5 text-red-300 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-xs">
                <h2 className="font-semibold text-red-100">Gagal memuat data</h2>
                <p className="mt-0.5 text-red-200/90">{pesanError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={muatUlangData}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-500/25 px-3 py-1.5 text-xs font-semibold text-red-100 border border-red-400/35 hover:bg-red-500/35 shrink-0"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Ulangi</span>
            </button>
          </section>
        </div>
      )}

      {/* Kanvas Peta Penuh */}
      <section
        aria-label="Peta interaktif Pulau Sumatra"
        className="relative w-full h-[55vh] min-h-[390px] lg:h-full"
      >
        {memuat ? (
          <div className="h-full w-full flex items-center justify-center bg-[#061322] text-slate-400 text-sm">
            Memuat peta...
          </div>
        ) : dataPrediksi ? (
          <PetaAsap
            daftarWilayah={daftarWilayahTanggal}
            daftarHotspot={ringkasan?.hotspot.daftarHotspot ?? []}
            tanggalTerpilih={tanggalTerpilih}
            kabupatenTerpilih={kabupatenTerpilih}
            filterProvinsi={filterProvinsi}
            permintaanFokus={permintaanFokus}
            modePeta={modePeta}
            panelTerbuka={panelTerbuka}
            onUbahModePeta={setModePeta}
            onPilihKabupaten={pilihKabupatenDariPeta}
            onPilihProvinsiDariPeta={ubahFilterProvinsi}
            onResetSumatra={() => setFilterProvinsi('semua')}
          />
        ) : null}

        {/* Slider Tanggal melayang di kiri bawah peta (Desktop lg+) */}
        {!memuat && dataPrediksi && (
          <div className="pointer-events-auto hidden lg:block absolute bottom-5 left-4 z-[440] w-[410px] xl:w-[440px]">
            <SliderTanggal
              daftarTanggal={daftarTanggal}
              tanggalTerpilih={tanggalTerpilih}
              tanggalDefault={tanggalDefault}
              sedangPutar={sedangPutar}
              varian="hud"
              onUbahTanggal={ubahTanggal}
              onUbahSedangPutar={setSedangPutar}
            />
          </div>
        )}

        {/* Pil navigasi Peta/Riwayat di pojok kanan atas peta khusus layar HP/Tablet */}
        <div className="lg:hidden absolute top-3.5 right-3.5 z-[450]">
          <NavigasiPil kelas="bg-[#07111e]/88 backdrop-blur-md shadow-xl" />
        </div>

        {/* Saat panel kanan dilipat di desktop */}
        {!panelTerbuka && (
          <div className="hidden lg:flex items-center gap-2 absolute top-4 right-4 z-[450]">
            <NavigasiPil kelas="bg-[#07111e]/88 backdrop-blur-md shadow-xl" />
            <button
              type="button"
              onClick={() => setPanelTerbuka(true)}
              aria-label="Buka panel informasi dan prediksi"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-600/45 bg-[#07111e]/88 backdrop-blur-md px-3.5 py-2 text-xs font-semibold text-slate-100 shadow-xl hover:border-teal-400/60 hover:text-teal-200 transisi-halus"
            >
              <PanelRightOpen className="h-4 w-4 text-teal-400" aria-hidden="true" />
              <span>Buka Panel</span>
            </button>
          </div>
        )}

        {/* 1 PANEL TUNGGAL MELAYANG DI SISI KANAN (Desktop lg+) */}
        {panelTerbuka && (
          <div className="hidden lg:block absolute top-4 right-4 bottom-4 z-[450] w-[408px]">
            <PanelTunggal
              memuat={memuat}
              dataPrediksi={dataPrediksi}
              ringkasan={ringkasan}
              daftarProvinsi={daftarProvinsi}
              daftarKabupaten={daftarKabupaten}
              filterProvinsi={filterProvinsi}
              detailWilayah={detailWilayah}
              peringkatKabupaten={peringkatKabupaten}
              peringkatProvinsi={peringkatProvinsi}
              tanggalTerpilih={tanggalTerpilih}
              onUbahFilterProvinsi={ubahFilterProvinsi}
              onFokusKabupaten={fokusKeKabupaten}
              onPilihTanggal={ubahTanggal}
              onTutupPanel={() => setPanelTerbuka(false)}
            />
          </div>
        )}
      </section>

      {/* Tampilan Mobile & Tablet (< lg) */}
      <div className="lg:hidden px-4 py-4 space-y-4 bg-[#07111e]">
        {!memuat && dataPrediksi && (
          <SliderTanggal
            daftarTanggal={daftarTanggal}
            tanggalTerpilih={tanggalTerpilih}
            tanggalDefault={tanggalDefault}
            sedangPutar={sedangPutar}
            varian="kartu"
            onUbahTanggal={ubahTanggal}
            onUbahSedangPutar={setSedangPutar}
          />
        )}

        <PanelTunggal
          memuat={memuat}
          dataPrediksi={dataPrediksi}
          ringkasan={ringkasan}
          daftarProvinsi={daftarProvinsi}
          daftarKabupaten={daftarKabupaten}
          filterProvinsi={filterProvinsi}
          detailWilayah={detailWilayah}
          peringkatKabupaten={peringkatKabupaten}
          peringkatProvinsi={peringkatProvinsi}
          tanggalTerpilih={tanggalTerpilih}
          onUbahFilterProvinsi={ubahFilterProvinsi}
          onFokusKabupaten={fokusKeKabupaten}
          onPilihTanggal={ubahTanggal}
        />
      </div>
    </div>
  );
}
