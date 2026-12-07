/**
 * Utilitas pemformatan tanggal, bulan, dan angka dalam format Indonesia.
 * Pemrosesan tanggal YYYY-MM-DD dilakukan secara eksplisit tanpa bergantung zona waktu lokal.
 */

const NAMA_BULAN_PENDEK = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const NAMA_BULAN_PANJANG = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

/**
 * Memecah string tanggal ISO "YYYY-MM-DD" menjadi komponen angka.
 * @param {string} tanggalIso
 * @returns {{ tahun: number, bulan: number, hari: number }|null}
 */
function uraiTanggalIso(tanggalIso) {
  if (typeof tanggalIso !== 'string') return null;
  const cocok = /^(\d{4})-(\d{2})-(\d{2})/.exec(tanggalIso.trim());
  if (!cocok) return null;

  const tahun = Number(cocok[1]);
  const bulan = Number(cocok[2]);
  const hari = Number(cocok[3]);
  if (bulan < 1 || bulan > 12 || hari < 1 || hari > 31) return null;

  return { tahun, bulan, hari };
}

/**
 * Memformat tanggal "YYYY-MM-DD" ke format Indonesia (mis. "31 Des 2025" atau "31 Desember 2025").
 * @param {string} tanggalIso
 * @param {{ panjang?: boolean }} [opsi]
 * @returns {string}
 */
export function formatTanggalIndonesia(tanggalIso, { panjang = false } = {}) {
  const bagian = uraiTanggalIso(tanggalIso);
  if (!bagian) return '-';

  const daftarBulan = panjang ? NAMA_BULAN_PANJANG : NAMA_BULAN_PENDEK;
  return `${bagian.hari} ${daftarBulan[bagian.bulan - 1]} ${bagian.tahun}`;
}

/**
 * Memformat tanggal ringkas tanpa tahun (mis. "31 Des") untuk label chip, slider, dan sumbu grafik.
 * @param {string} tanggalIso
 * @returns {string}
 */
export function formatTanggalRingkas(tanggalIso) {
  const bagian = uraiTanggalIso(tanggalIso);
  if (!bagian) return '-';
  return `${bagian.hari} ${NAMA_BULAN_PENDEK[bagian.bulan - 1]}`;
}

/**
 * Memformat string bulan "YYYY-MM" menjadi "Jan 2020" atau "Januari 2020".
 * @param {string} bulanIso
 * @param {{ panjang?: boolean }} [opsi]
 * @returns {string}
 */
export function formatBulanIndonesia(bulanIso, { panjang = false } = {}) {
  if (typeof bulanIso !== 'string') return '-';
  const cocok = /^(\d{4})-(\d{2})$/.exec(bulanIso.trim());
  if (!cocok) return '-';

  const tahun = Number(cocok[1]);
  const bulan = Number(cocok[2]);
  if (bulan < 1 || bulan > 12) return '-';

  const daftarBulan = panjang ? NAMA_BULAN_PANJANG : NAMA_BULAN_PENDEK;
  return `${daftarBulan[bulan - 1]} ${tahun}`;
}

/**
 * Memformat angka menggunakan pemisah desimal/ribuan Indonesia (id-ID).
 * @param {number} nilai
 * @param {number} [desimal=0]
 * @returns {string}
 */
export function formatAngka(nilai, desimal = 0) {
  if (typeof nilai !== 'number' || !Number.isFinite(nilai)) {
    return '-';
  }
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: desimal,
    maximumFractionDigits: desimal,
  }).format(nilai);
}

/**
 * Memformat sudut derajat menjadi teks bulat bersimbol derajat (mis. "143°").
 * @param {number} derajat
 * @returns {string}
 */
export function formatDerajat(derajat) {
  if (typeof derajat !== 'number' || !Number.isFinite(derajat)) {
    return '-';
  }
  const bulat = Math.round(((derajat % 360) + 360) % 360) % 360;
  return `${bulat}°`;
}
