# Asap Karhutla Sumatra

Aplikasi web statis untuk pemantauan titik panas (*hotspot*) dan prediksi arah pergerakan asap kebakaran hutan dan lahan (Karhutla) di **120 kabupaten pada 10 provinsi Pulau Sumatra** menggunakan model **AutoGluon-TimeSeries**.

Seluruh data dibaca dari berkas JSON statis di folder `public/data/` (tanpa backend).

## Fitur Utama

- **Peta Interaktif Layar Penuh (`/`)**
  - 3 pilihan peta dasar gratis tanpa API key: **Satelit** (bawaan), **Gelap**, dan **Terang** (Esri ArcGIS; opsional CartoDB Positron lewat `VITE_CARTO_API_KEY`).
  - Lapisan **Hotspot** (titik api harian per kabupaten berdasarkan FRP), animasi **Aliran Asap** kanvas HTML5, dan **Panah** arah tujuan asap.
  - Peralihan level **Provinsi** (10 ringkasan makro) dan **Kabupaten** (120 titik detail), otomatis saat memilih provinsi/zoom masuk atau manual 1 klik.
  - **Slider Timeline 21 Hari** (14 hari aktual + 7 hari prediksi) dengan tombol **Putar/Jeda** (`1x` / `2x`).
- **Panel Pemantauan Tunggal (Kanan)**
  - Statistik ringkas harian (Hotspot, Kabupaten terbanyak 30 hari, Angin rata-rata, Arah dominan).
  - Filter provinsi, pilihan 120 kabupaten, dan pencarian cepat.
  - Kompas arah tujuan asap, chip prediksi 7 hari interaktif, grafik kecepatan angin 21 hari, serta peringkat hotspot 30 hari (Kabupaten / Provinsi).
- **Riwayat Bulanan (`/riwayat`)**
  - Perbandingan hingga 3 **Kabupaten** atau **Provinsi** selama **2020–2025** untuk metrik **Hotspot**, **FRP**, **Curah Hujan**, dan **PM2.5**, dilengkapi sorotan musim kemarau **Jul–Okt**.

## Teknologi

- React 19 + Vite 6 (JavaScript)
- Tailwind CSS v4 (`@tailwindcss/vite`)
- Leaflet + `react-leaflet` v5
- Chart.js + `react-chartjs-2`
- `react-router-dom` v7, `lucide-react`, `@fontsource/inter`

## Cara Menjalankan

Prasyarat: **Node.js 18+** dan **npm**.

```bash
# 1. Pasang dependensi
npm install

# 2. Jalankan server lokal
npm run dev

# 3. Build produksi & pratinjau
npm run build
npm run preview
```

Buka alamat lokal yang tampil di terminal (umumnya `http://localhost:5173`).

## Model & Ringkasan Evaluasi

Prediksi 7 hari (`2026-01-01` s.d. `2026-01-07`) dihasilkan oleh **AutoGluon-TimeSeries (`WeightedEnsemble`)** pada 120 kabupaten Sumatra:
- Arah angin dan arah asap diturunkan dari prediksi vektor angin permukaan (`u_wind`, `v_wind`) dengan konvensi `arah_asap_ke = (arah_angin_dari + 180) % 360` (`0°` = Utara, `90°` = Timur, `180°` = Selatan, `270°` = Barat).
- Kecepatan angin (`ws_ms`) diprediksi terpisah sebagai target skalar agar tidak mengalami bias penyusutan akibat *vector cancellation*.
- Evaluasi jendela uji 7 hari (`840` titik): `RMSE ws_ms = 0,82 m/s`, `MAE ws_ms = 0,65 m/s`, median error arah `18,86°`, akurasi arah dalam ±45° sebesar `71,67%`.

## Memperbarui Data Prediksi

Jika ada keluaran prediksi AutoGluon terbaru (format JSON dengan daftar `predictions` berisi `kode_wilayah`, `tanggal`, `ws_ms`, `arah_angin_dari`, dan `arah_asap_ke`), jalankan:

```bash
python scripts/gabung_prediksi.py path/ke/hasil_prediksi.json
npm run build
```

Skrip memakai pustaka standar Python (tanpa perlu `pip install`), menggabungkan hasil prediksi 7 hari dengan data aktual 14 hari serta koordinat 120 kabupaten ke `public/data/prediksi.json`, dan mengatur `"contoh": false`.

## Struktur Folder

```text
public/data/
  prediksi.json           # 120 kabupaten: 14 hari aktual + 7 hari prediksi AutoGluon
  hotspot.json            # Titik hotspot harian per kabupaten (Desember 2025)
  riwayat_kabupaten.json  # Agregat bulanan 2020–2025 untuk 120 kabupaten
  riwayat_bulanan.json    # Agregat bulanan 2020–2025 untuk 10 provinsi
scripts/
  olah_excel.py           # Pengolah dataset mentah Excel 2020–2025 -> JSON dasar & riwayat
  gabung_prediksi.py      # Penggabung keluaran model AutoGluon ke public/data/prediksi.json
src/
  components/
    PetaAsap.jsx          # Peta Leaflet, basemap switcher, hotspot, panah & toggle level
    LapisanAsapCanvas.jsx # Animasi aliran asap pada kanvas HTML5
    LegendaPeta.jsx       # Legenda peta lipat
    SliderTanggal.jsx     # Kontrol timeline 21 hari + Play/Pause
    PanelTunggal.jsx      # Panel kanan (statistik, cari kabupaten, kompas, grafik, peringkat)
    KompasArah.jsx        # Kompas SVG arah tujuan asap
    ChipPrediksi.jsx      # Kartu ringkas harian prediksi H+1 s.d. H+7
    GrafikAngin.jsx       # Grafik kecepatan angin harian (aktual vs prediksi)
    GrafikRiwayat.jsx     # Grafik riwayat bulanan multi-wilayah
    KartuStatistik.jsx    # Komponen KompasMini & kartu statistik
    Navbar.jsx            # Header halaman Riwayat & pil navigasi Peta/Riwayat
    Footer.jsx            # Catatan sumber data halaman Riwayat
    BadgeContoh.jsx       # Penanda otomatis bila prediksi.json berstatus contoh
    Skeleton.jsx          # Placeholder saat data dimuat
  pages/
    Beranda.jsx           # Halaman utama peta layar penuh + panel
    Riwayat.jsx           # Halaman riwayat bulanan (Kabupaten / Provinsi)
  services/
    dataService.js        # Modul terpusat pembacaan JSON dari public/data/
  utils/
    arah.js               # Konversi sudut, 8 mata angin Indonesia, rata-rata vektor, proyeksi
    statistik.js          # Agregasi statistik harian, peringkat 30 hari, & ringkasan musiman
    format.js             # Pemformatan tanggal & angka lokal (id-ID)
```

## Batasan & Sumber Data

- **Cakupan wilayah:** 120 kabupaten di Pulau Sumatra (34 kota administratif tidak tersedia pada dataset sumber).
- **Batasan pemodelan:** arah asap dihitung dari vektor angin permukaan sebagai proksi arah transport asap, bukan simulasi dispersi atmosfer 3D, dan bukan pengganti peringatan resmi.
- **Sumber data:** NASA FIRMS, BMKG, ERA5 (Copernicus Climate Change Service), dan Esri.
