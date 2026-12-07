/**
 * Utilitas perhitungan statistik dashboard langsung dari berkas JSON statis.
 * Mendukung data tingkat kabupaten (120 kabupaten Sumatra) sekaligus ringkasan per provinsi.
 */

import {
  ambilArahAsap,
  derajatKeMataAngin,
  hitungRataRataVektorArah,
} from './arah.js';

const MILIDETIK_PER_HARI = 24 * 60 * 60 * 1000;

/**
 * Mengonversi kecepatan angin dari meter/detik (m/s) ke kilometer/jam (km/jam).
 * @param {number} wsMs
 * @returns {number|null}
 */
export function msKeKmJam(wsMs) {
  if (typeof wsMs !== 'number' || !Number.isFinite(wsMs)) {
    return null;
  }
  return wsMs * 3.6;
}

/**
 * Mengelompokkan kecepatan angin (m/s) ke kategori deskriptif sederhana (skala Beaufort Indonesia).
 * @param {number} wsMs
 * @returns {{ label: string, persenSkala: number }|null}
 */
export function kategoriKecepatanAngin(wsMs) {
  if (typeof wsMs !== 'number' || !Number.isFinite(wsMs)) {
    return null;
  }
  const persenSkala = Math.min(100, Math.max(8, Math.round((wsMs / 8) * 100)));
  if (wsMs < 1.6) return { label: 'Tenang', persenSkala };
  if (wsMs < 3.4) return { label: 'Sepoi Lemah', persenSkala };
  if (wsMs < 5.5) return { label: 'Sepoi Sedang', persenSkala };
  if (wsMs < 8.0) return { label: 'Angin Segar', persenSkala };
  return { label: 'Angin Kencang', persenSkala };
}

function tanggalKeUtcMs(tanggalIso) {
  if (typeof tanggalIso !== 'string') return null;
  const cocok = /^(\d{4})-(\d{2})-(\d{2})$/.exec(tanggalIso.trim());
  if (!cocok) return null;
  return Date.UTC(Number(cocok[1]), Number(cocok[2]) - 1, Number(cocok[3]));
}

function cocokProvinsi(namaProvItem, filterProvinsi) {
  if (!filterProvinsi || filterProvinsi === 'semua') return true;
  return namaProvItem?.toLowerCase() === filterProvinsi.toLowerCase();
}

/**
 * Mengambil daftar unik nama provinsi terurut dari prediksi.json.
 * @param {object} dataPrediksi
 * @returns {string[]}
 */
export function ambilDaftarProvinsiDariPrediksi(dataPrediksi) {
  const daftarWilayah = Array.isArray(dataPrediksi?.wilayah) ? dataPrediksi.wilayah : [];
  const himpunan = new Set();
  for (const w of daftarWilayah) {
    const prov = w.provinsi ?? w.nama;
    if (prov) himpunan.add(prov);
  }
  return Array.from(himpunan).sort((a, b) => a.localeCompare(b));
}

/**
 * Menghitung batas koordinat (bounds) satu provinsi berdasarkan sebaran kabupatennya.
 * @param {object} dataPrediksi
 * @param {string} namaProvinsi
 * @returns {[[number, number], [number, number]]|null}
 */
export function hitungBatasProvinsi(dataPrediksi, namaProvinsi) {
  const daftarWilayah = Array.isArray(dataPrediksi?.wilayah) ? dataPrediksi.wilayah : [];
  const titik = daftarWilayah.filter(
    (w) =>
      cocokProvinsi(w.provinsi ?? w.nama, namaProvinsi) &&
      typeof w.lat === 'number' &&
      typeof w.lon === 'number'
  );
  if (titik.length === 0) return null;

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLon = Infinity;
  let maxLon = -Infinity;
  for (const w of titik) {
    if (w.lat < minLat) minLat = w.lat;
    if (w.lat > maxLat) maxLat = w.lat;
    if (w.lon < minLon) minLon = w.lon;
    if (w.lon > maxLon) maxLon = w.lon;
  }

  const pad = 0.35;
  return [
    [minLat - pad, minLon - pad],
    [maxLat + pad, maxLon + pad],
  ];
}

/**
 * Menyusun daftar tanggal terurut (aktual lalu prediksi) dari prediksi.json
 * serta menentukan tanggal bawaan (hari aktual terakhir yang tersedia).
 */
export function ambilDaftarTanggalPrediksi(dataPrediksi) {
  const petaTanggal = new Map();
  const daftarWilayah = Array.isArray(dataPrediksi?.wilayah) ? dataPrediksi.wilayah : [];

  for (const wilayah of daftarWilayah) {
    if (Array.isArray(wilayah.aktual)) {
      for (const item of wilayah.aktual) {
        if (item?.tanggal) {
          petaTanggal.set(item.tanggal, 'aktual');
        }
      }
    }
    if (Array.isArray(wilayah.prediksi)) {
      for (const item of wilayah.prediksi) {
        if (item?.tanggal && !petaTanggal.has(item.tanggal)) {
          petaTanggal.set(item.tanggal, 'prediksi');
        }
      }
    }
  }

  const daftarTanggal = Array.from(petaTanggal.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([tanggal, tipe]) => ({ tanggal, tipe }));

  const daftarAktual = daftarTanggal.filter((item) => item.tipe === 'aktual');
  const tanggalDefault =
    daftarAktual.length > 0
      ? daftarAktual[daftarAktual.length - 1].tanggal
      : daftarTanggal[0]?.tanggal ?? null;

  return { daftarTanggal, tanggalDefault };
}

/**
 * Mengambil catatan angin dan arah asap seluruh wilayah (kabupaten) untuk satu tanggal terpilih.
 */
export function ambilDataWilayahPadaTanggal(dataPrediksi, tanggal) {
  const daftarWilayah = Array.isArray(dataPrediksi?.wilayah) ? dataPrediksi.wilayah : [];
  const hasil = [];

  for (const wilayah of daftarWilayah) {
    const entriAktual = Array.isArray(wilayah.aktual)
      ? wilayah.aktual.find((item) => item.tanggal === tanggal)
      : null;
    const entriPrediksi =
      !entriAktual && Array.isArray(wilayah.prediksi)
        ? wilayah.prediksi.find((item) => item.tanggal === tanggal)
        : null;

    const entri = entriAktual || entriPrediksi;
    if (!entri) continue;

    const cuplikanPrediksi = (Array.isArray(wilayah.prediksi) ? wilayah.prediksi : [])
      .slice(0, 3)
      .map((p) => ({
        tanggal: p.tanggal,
        ws_ms: typeof p.ws_ms === 'number' ? p.ws_ms : null,
        arah_asap_ke: ambilArahAsap(p),
      }));

    hasil.push({
      id: wilayah.id,
      kode: wilayah.kode ?? wilayah.id,
      nama: wilayah.nama,
      provinsi: wilayah.provinsi ?? wilayah.nama,
      lat: wilayah.lat,
      lon: wilayah.lon,
      tipe: entriAktual ? 'aktual' : 'prediksi',
      tanggal: entri.tanggal,
      ws_ms: typeof entri.ws_ms === 'number' ? entri.ws_ms : null,
      arah_angin_dari: typeof entri.arah_angin_dari === 'number' ? entri.arah_angin_dari : null,
      arah_asap_ke: ambilArahAsap(entri),
      cuplikanPrediksi,
    });
  }

  return hasil;
}

/**
 * Mengagregasi daftar kabupaten pada satu tanggal menjadi 10 ringkasan tingkat provinsi
 * untuk tampilan peta makro se-Sumatra agar tidak tumpang tindih saat zoom jauh.
 */
export function agregasiWilayahPerProvinsi(daftarWilayahTanggal) {
  const kelompok = new Map();
  for (const w of daftarWilayahTanggal) {
    const prov = w.provinsi ?? w.nama;
    if (!kelompok.has(prov)) kelompok.set(prov, []);
    kelompok.get(prov).push(w);
  }

  const hasil = [];
  for (const [prov, items] of kelompok.entries()) {
    const validKoord = items.filter(
      (i) => typeof i.lat === 'number' && typeof i.lon === 'number'
    );
    if (validKoord.length === 0) continue;

    const lat = validKoord.reduce((s, i) => s + i.lat, 0) / validKoord.length;
    const lon = validKoord.reduce((s, i) => s + i.lon, 0) / validKoord.length;

    const daftarWs = items.map((i) => i.ws_ms).filter((v) => typeof v === 'number');
    const ws_ms =
      daftarWs.length > 0 ? daftarWs.reduce((s, v) => s + v, 0) / daftarWs.length : null;

    const daftarArah = items.map((i) => i.arah_asap_ke).filter((v) => typeof v === 'number');
    const arah_asap_ke = hitungRataRataVektorArah(daftarArah);

    // Agregasi cuplikan 3 hari prediksi untuk popup ringkasan provinsi
    const jumlahCuplikan = items[0]?.cuplikanPrediksi?.length ?? 0;
    const cuplikanPrediksi = [];
    for (let idx = 0; idx < jumlahCuplikan; idx += 1) {
      const tgl = items[0].cuplikanPrediksi[idx]?.tanggal;
      const wsHari = items
        .map((i) => i.cuplikanPrediksi?.[idx]?.ws_ms)
        .filter((v) => typeof v === 'number');
      const arahHari = items
        .map((i) => i.cuplikanPrediksi?.[idx]?.arah_asap_ke)
        .filter((v) => typeof v === 'number');
      cuplikanPrediksi.push({
        tanggal: tgl,
        ws_ms: wsHari.length > 0 ? wsHari.reduce((s, v) => s + v, 0) / wsHari.length : null,
        arah_asap_ke: hitungRataRataVektorArah(arahHari),
      });
    }

    hasil.push({
      id: `prov:${prov}`,
      nama: prov,
      provinsi: prov,
      adalahAgregatProvinsi: true,
      jumlahKabupaten: items.length,
      lat,
      lon,
      tipe: items[0].tipe,
      tanggal: items[0].tanggal,
      ws_ms,
      arah_asap_ke,
      cuplikanPrediksi,
    });
  }

  return hasil.sort((a, b) => a.nama.localeCompare(b.nama));
}

/**
 * Menghitung total hotspot dan jumlah kabupaten terdampak pada tanggal terpilih.
 */
export function hitungStatistikHotspotTanggal(dataHotspot, tanggal, filterProvinsi = 'semua') {
  const daftar = Array.isArray(dataHotspot) ? dataHotspot : [];
  const barisTanggal = daftar.filter(
    (item) => item?.tanggal === tanggal && cocokProvinsi(item.provinsi, filterProvinsi)
  );

  let totalHotspot = 0;
  let totalFrp = 0;
  const kabupatenUnik = new Set();

  for (const item of barisTanggal) {
    const jumlah = typeof item.jumlah === 'number' && Number.isFinite(item.jumlah) ? item.jumlah : 0;
    const frp =
      typeof item.total_frp === 'number' && Number.isFinite(item.total_frp) ? item.total_frp : 0;

    totalHotspot += jumlah;
    totalFrp += frp;

    if (jumlah > 0) {
      const kunciKab = item.kode ? String(item.kode) : String(item.kabupaten ?? '');
      if (kunciKab) kabupatenUnik.add(kunciKab);
    }
  }

  return {
    totalHotspot,
    jumlahKabupaten: kabupatenUnik.size,
    totalFrp,
    daftarHotspot: barisTanggal,
    adaHotspot: totalHotspot > 0,
  };
}

function cariBatasPeriodeHotspot(daftar, periodeHari) {
  let maksMs = -Infinity;
  let tanggalAkhir = null;
  for (const item of daftar) {
    const ms = tanggalKeUtcMs(item?.tanggal);
    if (ms !== null && ms > maksMs) {
      maksMs = ms;
      tanggalAkhir = item.tanggal;
    }
  }
  const batasAwalMs = Number.isFinite(maksMs)
    ? maksMs - (periodeHari - 1) * MILIDETIK_PER_HARI
    : -Infinity;
  return { batasAwalMs, tanggalAkhir };
}

/**
 * Menentukan kabupaten dengan akumulasi hotspot terbanyak dalam N hari terakhir.
 */
export function hitungKabupatenTerbanyak(dataHotspot, periodeHari = 30, filterProvinsi = 'semua') {
  const daftar = Array.isArray(dataHotspot) ? dataHotspot : [];
  if (daftar.length === 0) {
    return { kode: null, kabupaten: null, provinsi: null, totalHotspot: 0, periodeHari };
  }

  const { batasAwalMs } = cariBatasPeriodeHotspot(daftar, periodeHari);
  const petaKab = new Map();

  for (const item of daftar) {
    const ms = tanggalKeUtcMs(item?.tanggal);
    if (ms === null || ms < batasAwalMs) continue;
    if (!cocokProvinsi(item.provinsi, filterProvinsi)) continue;

    const jumlah = typeof item.jumlah === 'number' && Number.isFinite(item.jumlah) ? item.jumlah : 0;
    if (jumlah <= 0) continue;

    const kode = item.kode ? String(item.kode) : String(item.kabupaten ?? '');
    const sekarang = petaKab.get(kode) ?? {
      kode,
      kabupaten: item.kabupaten ?? kode,
      provinsi: item.provinsi ?? '',
      totalHotspot: 0,
    };
    sekarang.totalHotspot += jumlah;
    petaKab.set(kode, sekarang);
  }

  let teratas = null;
  for (const entri of petaKab.values()) {
    if (!teratas || entri.totalHotspot > teratas.totalHotspot) {
      teratas = entri;
    }
  }

  return teratas
    ? { ...teratas, periodeHari }
    : { kode: null, kabupaten: null, provinsi: null, totalHotspot: 0, periodeHari };
}

/**
 * Menentukan provinsi dengan akumulasi hotspot terbanyak dalam periode N hari terakhir.
 */
export function hitungProvinsiTerbanyak(dataHotspot, periodeHari = 30) {
  const daftar = Array.isArray(dataHotspot) ? dataHotspot : [];
  if (daftar.length === 0) {
    return { provinsi: null, totalHotspot: 0, periodeHari, tanggalAwal: null, tanggalAkhir: null };
  }

  const { batasAwalMs, tanggalAkhir } = cariBatasPeriodeHotspot(daftar, periodeHari);
  let minMsTerpakai = Infinity;
  let tanggalAwal = null;
  const totalPerProvinsi = new Map();

  for (const item of daftar) {
    const ms = tanggalKeUtcMs(item?.tanggal);
    if (ms === null || ms < batasAwalMs) continue;
    if (ms < minMsTerpakai) {
      minMsTerpakai = ms;
      tanggalAwal = item.tanggal;
    }
    const namaProv = item.provinsi;
    const jumlah = typeof item.jumlah === 'number' && Number.isFinite(item.jumlah) ? item.jumlah : 0;
    if (namaProv && jumlah > 0) {
      totalPerProvinsi.set(namaProv, (totalPerProvinsi.get(namaProv) ?? 0) + jumlah);
    }
  }

  let provinsiTeratas = null;
  let jumlahTeratas = 0;
  for (const [provinsi, total] of totalPerProvinsi.entries()) {
    if (total > jumlahTeratas) {
      jumlahTeratas = total;
      provinsiTeratas = provinsi;
    }
  }

  return {
    provinsi: provinsiTeratas,
    totalHotspot: jumlahTeratas,
    periodeHari,
    tanggalAwal,
    tanggalAkhir,
  };
}

/**
 * Menghitung peringkat kabupaten berdasarkan akumulasi hotspot N hari terakhir.
 */
export function hitungPeringkatKabupaten(
  dataPrediksi,
  dataHotspot,
  periodeHari = 30,
  filterProvinsi = 'semua'
) {
  const daftarWilayah = (Array.isArray(dataPrediksi?.wilayah) ? dataPrediksi.wilayah : []).filter(
    (w) => cocokProvinsi(w.provinsi ?? w.nama, filterProvinsi)
  );
  const daftar = Array.isArray(dataHotspot) ? dataHotspot : [];
  const { batasAwalMs } = cariBatasPeriodeHotspot(daftar, periodeHari);

  const totalPerKode = new Map();
  for (const item of daftar) {
    const ms = tanggalKeUtcMs(item?.tanggal);
    if (ms === null || ms < batasAwalMs) continue;
    const kode = item.kode ? String(item.kode) : null;
    const jumlah = typeof item.jumlah === 'number' && Number.isFinite(item.jumlah) ? item.jumlah : 0;
    if (kode && jumlah > 0) {
      totalPerKode.set(kode, (totalPerKode.get(kode) ?? 0) + jumlah);
    }
  }

  const hasil = daftarWilayah.map((w) => {
    const kode = String(w.kode ?? w.id);
    return {
      id: w.id,
      kode,
      nama: w.nama,
      provinsi: w.provinsi ?? w.nama,
      totalHotspot: totalPerKode.get(kode) ?? 0,
    };
  });

  hasil.sort((a, b) => b.totalHotspot - a.totalHotspot || a.nama.localeCompare(b.nama));
  const maks = hasil[0]?.totalHotspot ?? 0;

  return hasil.map((item) => ({
    ...item,
    persen: maks > 0 ? Math.round((item.totalHotspot / maks) * 100) : 0,
  }));
}

/**
 * Menghitung peringkat seluruh provinsi Sumatra berdasarkan akumulasi hotspot N hari terakhir.
 */
export function hitungPeringkatProvinsi(dataPrediksi, dataHotspot, periodeHari = 30) {
  const daftarNamaProv = ambilDaftarProvinsiDariPrediksi(dataPrediksi);
  const daftar = Array.isArray(dataHotspot) ? dataHotspot : [];
  const { batasAwalMs } = cariBatasPeriodeHotspot(daftar, periodeHari);

  const totalPerNama = new Map();
  for (const item of daftar) {
    const ms = tanggalKeUtcMs(item?.tanggal);
    if (ms === null || ms < batasAwalMs) continue;
    const kunci = item.provinsi?.toLowerCase();
    const jumlah = typeof item.jumlah === 'number' && Number.isFinite(item.jumlah) ? item.jumlah : 0;
    if (kunci && jumlah > 0) {
      totalPerNama.set(kunci, (totalPerNama.get(kunci) ?? 0) + jumlah);
    }
  }

  const hasil = daftarNamaProv.map((namaProv) => ({
    id: namaProv,
    nama: namaProv,
    totalHotspot: totalPerNama.get(namaProv.toLowerCase()) ?? 0,
  }));

  hasil.sort((a, b) => b.totalHotspot - a.totalHotspot || a.nama.localeCompare(b.nama));
  const maks = hasil[0]?.totalHotspot ?? 0;

  return hasil.map((item) => ({
    ...item,
    persen: maks > 0 ? Math.round((item.totalHotspot / maks) * 100) : 0,
  }));
}

/**
 * Menghitung rata-rata kecepatan angin dan arah asap dominan (rata-rata vektor)
 * pada tanggal terpilih (seluruh Sumatra atau difilter 1 provinsi).
 */
export function hitungStatistikAnginTanggal(dataPrediksi, tanggal, filterProvinsi = 'semua') {
  const daftarWilayah = ambilDataWilayahPadaTanggal(dataPrediksi, tanggal).filter((w) =>
    cocokProvinsi(w.provinsi, filterProvinsi)
  );

  const daftarKecepatan = daftarWilayah
    .map((w) => w.ws_ms)
    .filter((v) => typeof v === 'number' && Number.isFinite(v));

  const rataRataMs =
    daftarKecepatan.length > 0
      ? daftarKecepatan.reduce((akum, nilai) => akum + nilai, 0) / daftarKecepatan.length
      : null;

  const rataRataKmJam = rataRataMs !== null ? msKeKmJam(rataRataMs) : null;

  const daftarArahAsap = daftarWilayah
    .map((w) => w.arah_asap_ke)
    .filter((v) => typeof v === 'number' && Number.isFinite(v));

  const arahDominanDerajat = hitungRataRataVektorArah(daftarArahAsap);
  const mataAngin = arahDominanDerajat !== null ? derajatKeMataAngin(arahDominanDerajat) : null;
  const tipeTanggal = daftarWilayah[0]?.tipe ?? null;

  return {
    rataRataMs,
    rataRataKmJam,
    arahDominanDerajat,
    mataAngin,
    jumlahWilayah: daftarWilayah.length,
    tipeTanggal,
  };
}

/**
 * Menghitung seluruh statistik yang dibutuhkan 4 kartu ringkasan Beranda.
 */
export function hitungRingkasanBeranda(
  dataPrediksi,
  dataHotspot,
  tanggal,
  filterProvinsi = 'semua'
) {
  return {
    hotspot: hitungStatistikHotspotTanggal(dataHotspot, tanggal, filterProvinsi),
    kabupatenTerbanyak: hitungKabupatenTerbanyak(dataHotspot, 30, filterProvinsi),
    provinsiTerbanyak: hitungProvinsiTerbanyak(dataHotspot, 30),
    angin: hitungStatistikAnginTanggal(dataPrediksi, tanggal, filterProvinsi),
  };
}

/**
 * Memilih ID wilayah bawaan (kabupaten terbanyak hotspot 30 hari, atau wilayah pertama).
 */
export function ambilKabupatenDefault(dataPrediksi, dataHotspot) {
  const daftarWilayah = Array.isArray(dataPrediksi?.wilayah) ? dataPrediksi.wilayah : [];
  if (daftarWilayah.length === 0) return null;

  const terbanyak = hitungKabupatenTerbanyak(dataHotspot, 30);
  if (terbanyak.kode) {
    const cocok = daftarWilayah.find(
      (w) => String(w.kode ?? w.id) === String(terbanyak.kode)
    );
    if (cocok) return cocok.id;
  }

  return daftarWilayah[0].id;
}

export const ambilProvinsiDefault = ambilKabupatenDefault;

/**
 * Mengambil detail lengkap satu wilayah/kabupaten (aktual, prediksi 7 hari, gabungan terurut,
 * serta catatan pada tanggal terpilih).
 */
export function ambilDetailWilayah(dataPrediksi, idWilayah, tanggalTerpilih) {
  const daftarWilayah = Array.isArray(dataPrediksi?.wilayah) ? dataPrediksi.wilayah : [];
  if (daftarWilayah.length === 0) return null;

  const wilayah = daftarWilayah.find((w) => w.id === idWilayah) ?? daftarWilayah[0];

  const normalisasiEntri = (item, tipe) => ({
    tanggal: item.tanggal,
    tipe,
    ws_ms: typeof item.ws_ms === 'number' && Number.isFinite(item.ws_ms) ? item.ws_ms : null,
    arah_angin_dari:
      typeof item.arah_angin_dari === 'number' && Number.isFinite(item.arah_angin_dari)
        ? item.arah_angin_dari
        : null,
    arah_asap_ke: ambilArahAsap(item),
  });

  const daftarAktual = (Array.isArray(wilayah.aktual) ? wilayah.aktual : [])
    .map((item) => normalisasiEntri(item, 'aktual'))
    .sort((a, b) => a.tanggal.localeCompare(b.tanggal));

  const daftarPrediksi = (Array.isArray(wilayah.prediksi) ? wilayah.prediksi : [])
    .map((item) => normalisasiEntri(item, 'prediksi'))
    .sort((a, b) => a.tanggal.localeCompare(b.tanggal));

  const daftarGabungan = [...daftarAktual, ...daftarPrediksi];
  const entriTerpilih =
    daftarGabungan.find((item) => item.tanggal === tanggalTerpilih) ??
    daftarAktual[daftarAktual.length - 1] ??
    daftarPrediksi[0] ??
    null;

  return {
    id: wilayah.id,
    kode: wilayah.kode ?? wilayah.id,
    nama: wilayah.nama,
    provinsi: wilayah.provinsi ?? wilayah.nama,
    lat: wilayah.lat,
    lon: wilayah.lon,
    entriTerpilih,
    daftarAktual,
    daftarPrediksi,
    daftarGabungan,
  };
}

export const ambilDetailProvinsi = ambilDetailWilayah;

/**
 * Menentukan apakah string bulan "YYYY-MM" termasuk musim kemarau puncak Karhutla (Juli–Oktober).
 */
export function adalahMusimKarhutla(bulanIso) {
  if (typeof bulanIso !== 'string') return false;
  const cocok = /^\d{4}-(\d{2})$/.exec(bulanIso.trim());
  if (!cocok) return false;
  const nomorBulan = Number(cocok[1]);
  return nomorBulan >= 7 && nomorBulan <= 10;
}

/**
 * Mengambil daftar tahun unik terurut dan item bawaan (urut akumulasi hotspot terbanyak).
 * Mendukung struktur riwayat_bulanan.json ('provinsi') maupun riwayat_kabupaten.json ('kabupaten').
 */
export function ambilMetadataRiwayat(dataRiwayat, kunciDaftar = 'provinsi') {
  const daftarItem = Array.isArray(dataRiwayat?.[kunciDaftar]) ? dataRiwayat[kunciDaftar] : [];
  const himpunanTahun = new Set();

  const peringkatHotspot = daftarItem.map((item) => {
    let totalHotspot = 0;
    const baris = Array.isArray(item.data) ? item.data : [];
    for (const row of baris) {
      if (typeof row?.bulan === 'string' && row.bulan.length >= 4) {
        himpunanTahun.add(row.bulan.slice(0, 4));
      }
      if (typeof row?.hotspot === 'number' && Number.isFinite(row.hotspot)) {
        totalHotspot += row.hotspot;
      }
    }
    return { id: item.id, nama: item.nama, totalHotspot };
  });

  peringkatHotspot.sort((a, b) => b.totalHotspot - a.totalHotspot);

  const daftarTahun = Array.from(himpunanTahun).sort((a, b) => a.localeCompare(b));
  const itemDefault = peringkatHotspot.slice(0, 2).map((p) => p.id);

  return {
    daftarTahun,
    itemDefault,
    provinsiDefault: itemDefault,
  };
}

/**
 * Menghitung ringkasan perbandingan musim Juli–Oktober vs bulan lainnya (Nov–Jun)
 * serta nilai puncak untuk daftar provinsi atau kabupaten terpilih.
 */
export function hitungRingkasanRiwayat(daftarTerpilihObj, metrik, filterTahun = 'semua') {
  const daftar = Array.isArray(daftarTerpilihObj) ? daftarTerpilihObj : [];

  let jumlahMusim = 0;
  let hitungMusim = 0;
  let jumlahLuarMusim = 0;
  let hitungLuarMusim = 0;
  let puncak = null;

  for (const entitas of daftar) {
    const baris = Array.isArray(entitas?.data) ? entitas.data : [];
    for (const item of baris) {
      if (!item?.bulan) continue;
      if (filterTahun !== 'semua' && !item.bulan.startsWith(`${filterTahun}-`)) continue;

      const nilai = item[metrik];
      if (typeof nilai !== 'number' || !Number.isFinite(nilai)) continue;

      if (adalahMusimKarhutla(item.bulan)) {
        jumlahMusim += nilai;
        hitungMusim += 1;
      } else {
        jumlahLuarMusim += nilai;
        hitungLuarMusim += 1;
      }

      if (!puncak || nilai > puncak.nilai) {
        puncak = {
          nilai,
          bulan: item.bulan,
          provinsi: entitas.nama,
        };
      }
    }
  }

  return {
    rataRataJulOkt: hitungMusim > 0 ? jumlahMusim / hitungMusim : null,
    rataRataBulanLain: hitungLuarMusim > 0 ? jumlahLuarMusim / hitungLuarMusim : null,
    puncak,
    jumlahObservasi: hitungMusim + hitungLuarMusim,
  };
}
