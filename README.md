# Prediksi Arah Asap Kebakaran Hutan dan Lahan di Pulau Sumatra Menggunakan AutoGluon-TimeSeries (V2)

Project ini membangun sistem peramalan deret waktu (*time-series forecasting*) menggunakan **AutoGluon-TimeSeries** dengan **3 predictor** (`u_wind` dan `v_wind` untuk arah, serta `kecepatan_angin_maks_ms` secara langsung sebagai target skalar `ws_ms`) selama **7 hari ke depan** pada **120 kabupaten di 10 provinsi Pulau Sumatra**, lalu mengonversinya menjadi `ws_ms`, `arah_angin_dari`, dan estimasi arah tujuan pergerakan asap (`arah_asap_ke`) beserta output JSON siap integrasi website.

---

## 1. Struktur Project Aktual

```text
.
├── .gitignore
├── .vscode/
│   └── settings.json
├── README.md
├── setup.md
├── data/
│   ├── dataset_cuaca_sumatra_2020_2025.xlsx       # Dataset asli (READ-ONLY, tidak diubah)
│   └── processed/
│       ├── dataset_sumatra_master.csv             # Hasil preprocessing terpisah (149.520 baris)
│       └── preprocessing_summary.json             # Ringkasan & catatan preprocessing
└── machine_learning/
    ├── .venv/                                     # Virtual environment Python 3.12.6
    ├── INTEGRASI_WEB.md                           # Dokumentasi integrasi JSON untuk website
    ├── prepare_dataset.py                         # Skrip preprocessing read-only terhadap data asli
    ├── prediksi_arah_asap_autogluon.ipynb         # Notebook utama (15 tahap lengkap & tereksekusi)
    ├── requirements.txt                           # Daftar dependensi Python
    ├── hasil_prediksi_arah_asap_7hari.csv         # Output prediksi 7 hari (CSV)
    ├── hasil_prediksi_arah_asap_7hari.xlsx        # Output prediksi 7 hari (Excel)
    ├── hasil_prediksi_arah_asap_7hari.json        # Output prediksi 7 hari (JSON untuk website)
    └── autogluon_models/                          # Artefak model terlatih (diabaikan Git)
```

---

## 2. Kondisi & Validasi Dataset Asli (`data/dataset_cuaca_sumatra_2020_2025.xlsx`)

Berdasarkan pemeriksaan langsung terhadap file sumber (tetap dijaga utuh tanpa modifikasi):
- **Ukuran asli:** `263.040` baris × `14` kolom (`2020-01-01` s.d. `2025-12-31`, `2.192` hari harian).
- **Cakupan wilayah:** `120` kabupaten pada `10` provinsi di Pulau Sumatra (`0` missing value, `0` duplikasi). **Catatan:** `34` Kota administratif di Sumatra tidak tersedia pada dataset asli.
- **Tipe `kode_wilayah`:** Pada file Excel terbaca `float64` (sehingga kode seperti `14.10` terbaca `14.1`). Pada pipeline preprocessing, `kode_wilayah` dikonversi menjadi **string 2 desimal** (`"14.10"`).
- **Artefak `pm25` sebelum `2022-08-04`:** Nilai `pm25` pada periode `2020-01-01` s.d. `2022-08-03` bersifat konstan per kabupaten (*backward-fill*), sehingga pada file olahan `data/processed/dataset_sumatra_master.csv` disaring mulai `2022-08-04` (`149.520` baris = `120` kabupaten × `1.246` hari).
- **Catatan `jumlah_hotspot` & `total_frp`:** Tersedia di dataset (`korelasi hotspot vs pm25 = 0.0637`), namun distribusi tahunannya relatif datar (~`2.430`/tahun tanpa lonjakan El Niño 2023), sehingga perlu dicatat sebagai keterbatasan data bila dianalisis lebih lanjut terhadap arsip satelit riil (NASA FIRMS / SiPongi).

---

## 3. Metodologi & Batasan Ilmiah

1. **Pemodelan Vektor Arah & Kecepatan Angin (3 Predictor):**
   - `arah_angin_dari` = `arah_angin_dominan_derajat % 360` (arah asal datangnya angin).
   - `arah_asap_ke` = `(arah_angin_dari + 180) % 360` (estimasi arah tujuan pergerakan asap).
   - `u_wind = ws * sin(rad(arah_asap_ke))` dan `v_wind = ws * cos(rad(arah_asap_ke))` dipakai untuk merekonstruksi arah prediksi.
   - `ws_ms` dilatih langsung menggunakan target skalar `kecepatan_angin_maks_ms` agar grafik kecepatan angin saat transisi tidak mengalami penurunan tajam akibat *vector cancellation*.
2. **Konfigurasi AutoGluon-TimeSeries (`1.6.3`):**
   - `item_id`: `kode_wilayah` (string) | `timestamp`: `tanggal` (`freq="D"`)
   - `static_features`: `kabupaten`, `provinsi`, `latitude`, `longitude`
   - `known_covariates`: `bulan`, `sin_doy`, `cos_doy`
   - `past_covariates`: `curah_hujan_mm`, `suhu_rata_rata_c`, `kelembapan_rata_rata_persen`, `pm25`, `jumlah_hotspot`, `total_frp`
   - `prediction_length = 7`, `eval_metric = "RMSE"`, `num_val_windows = 2`.
3. **Kejujuran Metodologis:** Karena dataset tidak memiliki pengamatan langsung lintasan *plume* asap satelit/lapisan atmosfer `925/850 hPa`, output `arah_asap_ke` adalah **estimasi arah pergerakan angin permukaan sebagai indikator/proksi arah transport asap**, bukan pengukuran langsung arah asap karhutla.

---

## 4. Ringkasan Hasil Eksekusi & Evaluasi Aktual

Pada jendela uji `2025-12-25` s.d. `2025-12-31` (`120` kabupaten × `7` hari = `840` titik evaluasi):
- **Model Terlatih:** `WeightedEnsemble`, `DeepAR`, `TemporalFusionTransformer`, `SeasonalNaive`, `Naive`, `NPTS`.
- **Model Terbaik `u_wind`:** `WeightedEnsemble` (pooled Test RMSE = `1.6625` m/s), mengalahkan `SeasonalNaive` (`2.0264`) dan `Naive` (`2.1434`).
- **Model Terbaik `v_wind`:** `WeightedEnsemble` (pooled Test RMSE = `1.6778` m/s), mengalahkan `SeasonalNaive` (`2.1429`) dan `Naive` (`2.2498`).
- **Model Terbaik `ws_ms` (skalar langsung):** `WeightedEnsemble` (pooled Test RMSE = `0.8172` m/s, MAE = `0.6515` m/s — jauh membaik dibanding baseline turunan vektor $\sqrt{u^2 + v^2}$ yang memiliki RMSE `1.1964` m/s dan MAE `0.9407` m/s).
- **Evaluasi Arah Gabungan (840 titik uji):**
  - `Mean Angular Error`: `39.02°` | `Median Angular Error`: `18.86°`
  - `Akurasi toleransi <= 45°`: `71.67%` | `Akurasi 8 arah mata angin`: `48.21%`
  - *Subset titik dengan `jumlah_hotspot > 0` (`n=21`)*: `MAE Sudut = 30.33°`, `Akurasi <= 45° = 85.71%`.
- **Output Prediksi 7 Hari ke Depan (`2026-01-01` s.d. `2026-01-07`):** `840` baris prediksi untuk `120` kabupaten (`ws_ms` berkisar `1.56`–`6.43` m/s) tersimpan di `machine_learning/hasil_prediksi_arah_asap_7hari.{csv,xlsx,json}`.

---

## 5. Cara Menjalankan & Integrasi Website

- Lihat [setup.md](./setup.md) untuk panduan environment Python 3.12 dan urutan eksekusi notebook.
- Lihat [machine_learning/INTEGRASI_WEB.md](./machine_learning/INTEGRASI_WEB.md) untuk spesifikasi lengkap JSON dan contoh kode JavaScript/Python.
