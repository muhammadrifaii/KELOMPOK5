/**
 * Layanan tunggal untuk memuat seluruh data JSON statis dari folder public/data/.
 * Komponen tidak boleh mengambil file JSON secara langsung agar sumber data terpusat.
 */

const BASE_DATA_URL = `${import.meta.env.BASE_URL}data`;

/**
 * Mengambil dan memvalidasi berkas JSON dari public/data/.
 * @param {string} namaBerkas - Nama file JSON di dalam public/data/
 * @param {AbortSignal} [signal] - Sinyal pembatalan fetch opsional
 * @returns {Promise<any>}
 */
async function ambilJson(namaBerkas, signal) {
  const url = `${BASE_DATA_URL}/${namaBerkas}`;

  let respons;
  try {
    respons = await fetch(url, {
      signal,
      cache: 'no-cache',
      headers: { Accept: 'application/json' },
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw err;
    }
    throw new Error(
      `Gagal terhubung saat memuat ${namaBerkas}. Periksa koneksi atau ketersediaan berkas data.`
    );
  }

  if (!respons.ok) {
    throw new Error(
      `Berkas ${namaBerkas} gagal dimuat (HTTP ${respons.status}). Pastikan berkas tersedia di public/data/.`
    );
  }

  try {
    return await respons.json();
  } catch {
    throw new Error(
      `Format berkas ${namaBerkas} tidak valid (bukan JSON yang dapat dibaca).`
    );
  }
}

/**
 * Mengambil data prediksi arah asap dan kecepatan angin (120 kabupaten Sumatra).
 * @param {AbortSignal} [signal]
 */
export async function ambilDataPrediksi(signal) {
  const data = await ambilJson('prediksi.json', signal);
  if (!data || !Array.isArray(data.wilayah)) {
    throw new Error('Struktur prediksi.json tidak sesuai: properti "wilayah" tidak ditemukan.');
  }
  return data;
}

/**
 * Mengambil data titik panas (hotspot) harian tingkat kabupaten di Sumatra.
 * @param {AbortSignal} [signal]
 */
export async function ambilDataHotspot(signal) {
  const data = await ambilJson('hotspot.json', signal);
  if (!Array.isArray(data)) {
    throw new Error('Struktur hotspot.json tidak sesuai: data harus berupa array.');
  }
  return data;
}

/**
 * Mengambil data riwayat bulanan (hotspot, FRP, curah hujan, PM2.5) per provinsi.
 * @param {AbortSignal} [signal]
 */
export async function ambilDataRiwayat(signal) {
  const data = await ambilJson('riwayat_bulanan.json', signal);
  if (!data || !Array.isArray(data.provinsi)) {
    throw new Error(
      'Struktur riwayat_bulanan.json tidak sesuai: properti "provinsi" tidak ditemukan.'
    );
  }
  return data;
}

/**
 * Mengambil data riwayat bulanan (hotspot, FRP, curah hujan, PM2.5) per kabupaten (120 kabupaten).
 * @param {AbortSignal} [signal]
 */
export async function ambilDataRiwayatKabupaten(signal) {
  const data = await ambilJson('riwayat_kabupaten.json', signal);
  if (!data || !Array.isArray(data.kabupaten)) {
    throw new Error(
      'Struktur riwayat_kabupaten.json tidak sesuai: properti "kabupaten" tidak ditemukan.'
    );
  }
  return data;
}

/**
 * Mengambil seluruh data yang dibutuhkan halaman Beranda secara paralel.
 * @param {AbortSignal} [signal]
 */
export async function ambilDataBeranda(signal) {
  const [prediksi, hotspot] = await Promise.all([
    ambilDataPrediksi(signal),
    ambilDataHotspot(signal),
  ]);
  return { prediksi, hotspot };
}
