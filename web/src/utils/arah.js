/**
 * Utilitas konversi arah angin, arah tujuan asap, mata angin Indonesia,
 * serta perhitungan rata-rata vektor arah (circular mean).
 *
 * Konvensi derajat kompas:
 * - 0°   = Utara (U)
 * - 90°  = Timur (T)
 * - 180° = Selatan (S)
 * - 270° = Barat (B)
 *
 * arah_angin_dari = arah ASAL angin berhembus
 * arah_asap_ke    = arah TUJUAN asap bergerak = (arah_angin_dari + 180) % 360
 */

export const MATA_ANGIN_INDONESIA = [
  { singkatan: 'U', nama: 'Utara', derajatPusat: 0 },
  { singkatan: 'TL', nama: 'Timur Laut', derajatPusat: 45 },
  { singkatan: 'T', nama: 'Timur', derajatPusat: 90 },
  { singkatan: 'TG', nama: 'Tenggara', derajatPusat: 135 },
  { singkatan: 'S', nama: 'Selatan', derajatPusat: 180 },
  { singkatan: 'BD', nama: 'Barat Daya', derajatPusat: 225 },
  { singkatan: 'B', nama: 'Barat', derajatPusat: 270 },
  { singkatan: 'BL', nama: 'Barat Laut', derajatPusat: 315 },
];

/**
 * Menormalkan sudut derajat ke rentang [0, 360).
 * @param {number} derajat
 * @returns {number|null}
 */
export function normalisasiDerajat(derajat) {
  if (typeof derajat !== 'number' || !Number.isFinite(derajat)) {
    return null;
  }
  const hasil = ((derajat % 360) + 360) % 360;
  return hasil === 360 ? 0 : hasil;
}

/**
 * Mengonversi arah asal angin menjadi arah tujuan pergerakan asap.
 * @param {number} arahAnginDari - Derajat arah asal angin (0-360)
 * @returns {number|null}
 */
export function anginKeArahAsap(arahAnginDari) {
  const norm = normalisasiDerajat(arahAnginDari);
  if (norm === null) return null;
  return (norm + 180) % 360;
}

/**
 * Mengambil arah tujuan asap dari satu entri data harian.
 * Menggunakan arah_asap_ke jika tersedia, atau menghitung dari arah_angin_dari.
 * @param {{ arah_asap_ke?: number, arah_angin_dari?: number }} entri
 * @returns {number|null}
 */
export function ambilArahAsap(entri) {
  if (!entri || typeof entri !== 'object') return null;
  if (typeof entri.arah_asap_ke === 'number' && Number.isFinite(entri.arah_asap_ke)) {
    return normalisasiDerajat(entri.arah_asap_ke);
  }
  if (typeof entri.arah_angin_dari === 'number' && Number.isFinite(entri.arah_angin_dari)) {
    return anginKeArahAsap(entri.arah_angin_dari);
  }
  return null;
}

/**
 * Mengonversi sudut derajat menjadi arah mata angin 8 penjuru dalam Bahasa Indonesia.
 * @param {number} derajat
 * @returns {{ singkatan: string, nama: string, derajatBulat: number }|null}
 */
export function derajatKeMataAngin(derajat) {
  const norm = normalisasiDerajat(derajat);
  if (norm === null) return null;

  const indeks = Math.floor(((norm + 22.5) % 360) / 45);
  const sektor = MATA_ANGIN_INDONESIA[indeks];
  const derajatBulat = Math.round(norm) % 360;

  return {
    singkatan: sektor.singkatan,
    nama: sektor.nama,
    derajatBulat,
  };
}

/**
 * Menghitung rata-rata vektor (circular mean) dari sekumpulan arah dalam derajat.
 * Menghindari kesalahan rata-rata aritmetika pada batas 0°/360° (mis. 350° & 10° -> 0°, bukan 180°).
 *
 * Menerima array angka derajat ATAU array objek { derajat, bobot }.
 * @param {Array<number|{ derajat: number, bobot?: number }>} daftarArah
 * @returns {number|null} Derajat rata-rata vektor dalam rentang [0, 360), atau null bila tidak valid
 */
export function hitungRataRataVektorArah(daftarArah) {
  if (!Array.isArray(daftarArah) || daftarArah.length === 0) {
    return null;
  }

  let jumlahSin = 0;
  let jumlahCos = 0;
  let totalBobot = 0;

  for (const item of daftarArah) {
    const nilaiDerajat = typeof item === 'number' ? item : item?.derajat;
    const bobot =
      typeof item === 'object' && item !== null && typeof item.bobot === 'number' && item.bobot > 0
        ? item.bobot
        : 1;

    const norm = normalisasiDerajat(nilaiDerajat);
    if (norm === null) continue;

    const radian = (norm * Math.PI) / 180;
    // Pada kompas: komponen Timur-Barat (x) = sin(θ), Utara-Selatan (y) = cos(θ)
    jumlahSin += Math.sin(radian) * bobot;
    jumlahCos += Math.cos(radian) * bobot;
    totalBobot += bobot;
  }

  if (totalBobot === 0) {
    return null;
  }

  // Jika vektor saling meniadakan sempurna, arah dominan tidak terdefinisi
  const magnitudo = Math.hypot(jumlahSin, jumlahCos);
  if (magnitudo < 1e-9) {
    return null;
  }

  const sudutRad = Math.atan2(jumlahSin, jumlahCos);
  const sudutDeg = (sudutRad * 180) / Math.PI;
  return normalisasiDerajat(sudutDeg);
}

/**
 * Menghitung koordinat tujuan [lat, lon] sejauh jarakKm dari titik asal mengikuti arah kompas.
 * Konvensi: 0° = Utara, 90° = Timur, 180° = Selatan, 270° = Barat.
 * @param {number} lat - Lintang asal (derajat)
 * @param {number} lon - Bujur asal (derajat)
 * @param {number} arahDerajat - Sudut arah tujuan (0-360)
 * @param {number} jarakKm - Jarak proyeksi dalam kilometer
 * @returns {[number, number]|null}
 */
export function hitungTitikTujuan(lat, lon, arahDerajat, jarakKm) {
  const norm = normalisasiDerajat(arahDerajat);
  if (
    norm === null ||
    typeof lat !== 'number' ||
    typeof lon !== 'number' ||
    !Number.isFinite(jarakKm) ||
    jarakKm <= 0
  ) {
    return null;
  }

  const rad = (norm * Math.PI) / 180;
  const kmPerDerajatLat = 111.32;
  const kosLat = Math.max(0.1, Math.cos((lat * Math.PI) / 180));
  const kmPerDerajatLon = kmPerDerajatLat * kosLat;

  const deltaLat = (jarakKm * Math.cos(rad)) / kmPerDerajatLat;
  const deltaLon = (jarakKm * Math.sin(rad)) / kmPerDerajatLon;

  return [lat + deltaLat, lon + deltaLon];
}

/**
 * Menghasilkan daftar koordinat poligon kerucut (fan) aliran asap memanjang dari titik asal
 * menuju arah_asap_ke dengan ujung melengkung halus untuk visualisasi sebaran asap di peta.
 * @param {number} lat
 * @param {number} lon
 * @param {number} arahAsapKe
 * @param {number} jarakKm
 * @param {number} [setengahSudut=18] - Lebar setengah sudut kerucut (derajat)
 * @param {number} [jumlahSegmen=6] - Jumlah segmen busur ujung
 * @returns {Array<[number, number]>}
 */
export function hitungPoligonKerucutAsap(
  lat,
  lon,
  arahAsapKe,
  jarakKm,
  setengahSudut = 18,
  jumlahSegmen = 6
) {
  const norm = normalisasiDerajat(arahAsapKe);
  if (norm === null || !Number.isFinite(jarakKm) || jarakKm <= 0) {
    return [];
  }

  const titik = [[lat, lon]];
  for (let i = 0; i <= jumlahSegmen; i += 1) {
    const fraksi = i / jumlahSegmen; // 0 .. 1
    const offsetSudut = -setengahSudut + fraksi * (setengahSudut * 2);
    // Busur sedikit memanjang di sumbu tengah agar tampak menyerupai kepulan asap alami
    const faktorJarak = 0.88 + 0.12 * Math.cos(((fraksi - 0.5) * Math.PI));
    const tujuan = hitungTitikTujuan(lat, lon, norm + offsetSudut, jarakKm * faktorJarak);
    if (tujuan) {
      titik.push(tujuan);
    }
  }

  return titik;
}

/**
 * Mengonversi arah kompas (derajat) menjadi vektor satuan koordinat layar/kanvas { vx, vy }.
 * Konvensi layar: +x = Timur (kanan), -y = Utara (atas), +y = Selatan (bawah), -x = Barat (kiri).
 * @param {number} arahDerajat
 * @returns {{ vx: number, vy: number }|null}
 */
export function arahKeVektorLayar(arahDerajat) {
  const norm = normalisasiDerajat(arahDerajat);
  if (norm === null) return null;
  const rad = (norm * Math.PI) / 180;
  return {
    vx: Math.sin(rad),
    vy: -Math.cos(rad),
  };
}
