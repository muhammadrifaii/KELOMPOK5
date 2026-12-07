# Panduan Belajar & Penjelasan Lengkap: AutoGluon-TimeSeries pada Project Ini

Dokumen ini dirancang sekaligus sebagai **modul belajar mandiri dari nol** dan **dokumentasi konsep project**. Siapa pun—bahkan yang baru pertama kali mengenal *Machine Learning*—bisa memakainya untuk memahami:
1. **Konsep dasar** AutoGluon dan *time-series forecasting*.
2. **Bedah kode nyata** yang dipakai di [prediksi_arah_asap_autogluon.ipynb](file:///c:/Faiq/capstone/2%20ini%20yang%20di%20push%20di%20github/machine_learning/prediksi_arah_asap_autogluon.ipynb).
3. **Contoh hitungan langkah demi langkah** (mengubah sudut angin menjadi vektor dan kembali ke sudut).
4. **Latihan praktik langsung** dan **latihan tanya-jawab untuk presentasi/sidang**.

### Peta Belajar Cepat (Urutan yang Disarankan)
- **Tahap 1 — Paham Konsep (Bagian 1–4):** Kenali apa itu AutoML, *time series*, dan cara AutoGluon membaca data.
- **Tahap 2 — Paham Model & Logika Project (Bagian 5–8):** Pahami model-model yang dilatih, kenapa memakai 3 predictor (`u_wind`, `v_wind`, `ws_ms`), cara membaca metrik, serta batasan ilmiahnya.
- **Tahap 3 — Belajar Kode & Hitungan (Bagian 10–11):** Pelajari baris demi baris kode AutoGluon dan contoh hitungan manualnya.
- **Tahap 4 — Praktik & Uji Pemahaman (Bagian 12–13):** Coba latihan mandiri dan jawab simulasi pertanyaan penguji.

---

## 1. Apa Itu AutoGluon?

Secara singkat, **AutoGluon** adalah *library* Python buatan Amazon (*AWS*) untuk **AutoML (*Automated Machine Learning*)**.

### Analogi Sederhana
Bayangkan Anda ingin mencari **koki terbaik** untuk memasak menu spesial:
- **Cara manual (tanpa AutoGluon):** Anda harus memilih resep sendiri, mencoba satu per satu 5–10 koki berbeda, mengatur takaran bumbu tiap koki, mencicipi hasilnya satu-satu, lalu memutuskan mana yang paling enak. Proses ini butuh waktu lama dan keahlian tinggi.
- **Cara AutoGluon (AutoML):** Anda cukup menyerahkan bahan masakannya (dataset) dan memberi tahu tujuan masakannya (*target* yang ingin diprediksi). Setelah itu, **AutoGluon otomatis**:
  1. Merapikan dan menyiapkan bahan (*preprocessing* internal).
  2. Melatih **banyak jenis model sekaligus** (dari model statistik sederhana sampai *Deep Learning* modern).
  3. Menguji setiap model secara adil pada data ujian (*validation*).
  4. Membuat **peringkat (*leaderboard*)** dari yang paling akurat sampai yang paling lemah.
  5. Menggabungkan beberapa model terbaik menjadi satu **"tim gabungan" (`WeightedEnsemble`)** yang biasanya lebih akurat daripada satu model saja.

Jadi, **AutoGluon bukan satu algoritma tunggal**, melainkan sebuah **"manajer otomatis"** yang menjalankan, membandingkan, dan menggabungkan banyak algoritma *Machine Learning* sekaligus.

---

## 2. Mengenal `AutoGluon-TimeSeries`

AutoGluon punya beberapa modul (untuk tabel biasa, gambar, teks, dan deret waktu). Project ini memakai modul **`autogluon.timeseries`** (versi `1.6.3`) karena data kita adalah **data deret waktu (*time series*)**.

### Apa Bedanya Data Biasa dengan *Time Series*?
- **Data tabel biasa:** Urutan baris tidak penting (misal memprediksi harga rumah dari luas tanah dan jumlah kamar).
- **Data *time series*:** **Urutan waktu sangat menentukan.** Suhu, angin, dan asap besok sangat dipengaruhi oleh pola kemarin, minggu lalu, dan musim bulan ini. Karena itu data tidak boleh diacak saat dilatih maupun diuji.

Di project ini, kita punya **120 kabupaten** yang masing-masing punya catatan harian dari `2022-08-04` sampai `2025-12-31` (`1.246` hari per kabupaten). AutoGluon-TimeSeries bisa mempelajari **seluruh 120 deret waktu kabupaten sekaligus dalam satu sistem** (*global forecasting*), sehingga pola dari kabupaten yang berdekatan atau bermiripan ikut membantu pembelajaran model.

---

## 3. Alur Kerja AutoGluon-TimeSeries di Project Ini

Berikut gambaran lengkap alur kerja yang berjalan di [prediksi_arah_asap_autogluon.ipynb](file:///c:/Faiq/capstone/2%20ini%20yang%20di%20push%20di%20github/machine_learning/prediksi_arah_asap_autogluon.ipynb):

```mermaid
flowchart TD
    A["Dataset Asli Excel<br/>(2020-2025, 120 Kabupaten)"] --> B["Preprocessing (prepare_dataset.py)<br/>Format kode_wilayah teks & hitung u_wind, v_wind"]
    B --> C["TimeSeriesDataFrame<br/>(item_id, timestamp, target, covariates, static_features)"]
    C --> D["Split Kronologis<br/>Train: 2022-08-04 s.d. 2025-12-24<br/>Test: 7 hari terakhir (25-31 Des 2025)"]
    D --> E["3 TimeSeriesPredictor Dilatih Terpisah<br/>1) u_wind | 2) v_wind | 3) ws_ms"]
    E --> F["AutoGluon Melatih Banyak Model<br/>Naive, SeasonalNaive, NPTS, TFT, DeepAR"]
    F --> G["Validasi & Leaderboard<br/>Pemilihan Bobot WeightedEnsemble"]
    G --> H["Prediksi 7 Hari ke Depan<br/>(1 - 7 Jan 2026)"]
    H --> I["Gabung Hasil & Konversi Sudut<br/>ws_ms + arah_angin_dari + arah_asap_ke"]
    I --> J["Export Website & Laporan<br/>JSON, CSV, Excel (840 baris)"]
```

Mari kita bahas bagian-bagian penting di dalam alur ini supaya benar-benar paham.

---

## 4. Konsep Kunci dalam `AutoGluon-TimeSeries`

### A. `TimeSeriesDataFrame` (Format Tabel Khusus Waktu)
Agar AutoGluon mengerti mana wilayah dan mana tanggalnya, data disusun ke dalam **`TimeSeriesDataFrame`** dengan dua penanda wajib:
1. **`item_id` (`kode_wilayah`)**: identitas masing-masing deret waktu (misal `"11.01"` untuk Aceh Selatan, `"14.10"` untuk Kepulauan Meranti). Harus berbentuk **teks/string**, bukan angka desimal, agar `"14.10"` tidak berubah menjadi `14.1`.
2. **`timestamp` (`tanggal`)**: waktu pengamatan harian (`freq = "D"`).

### B. Tiga Jenis Fitur (Variabel Pendukung)
AutoGluon membedakan kolom pendukung menjadi 3 kelompok agar model tidak "mencontek" masa depan (*data leakage*):

| Jenis Fitur | Artinya (Bahasa Sederhana) | Contoh di Project Ini |
| :--- | :--- | :--- |
| **`static_features`** | Data identitas wilayah yang **tidak berubah** dari hari ke hari. | `kabupaten`, `provinsi`, `latitude`, `longitude` |
| **`past_covariates`** | Data historis yang **hanya kita ketahui sampai hari ini**. Untuk 7 hari ke depan kita belum tahu nilai aslinya. | `curah_hujan_mm`, `suhu_rata_rata_c`, `kelembapan_rata_rata_persen`, `pm25`, `jumlah_hotspot`, `total_frp` |
| **`known_covariates`** | Data masa depan yang **sudah pasti diketahui** untuk 7 hari ke depan karena sifatnya kalender/terjadwal. | `bulan`, `sin_doy`, `cos_doy` (penanda siklus musim tahunan) |

> **Kenapa pemisahan ini penting?**  
> Saat memprediksi tanggal `1–7 Januari 2026`, kita tentu belum tahu curah hujan atau jumlah hotspot minggu depan. AutoGluon memanfaatkan `past_covariates` untuk membaca tren masa lalu sampai `31 Desember 2025`, lalu memakai `known_covariates` kalender untuk memperkirakan pergeseran musimnya di `1–7 Januari 2026`.

### C. `prediction_length = 7` dan `num_val_windows = 2`
- **`prediction_length = 7`:** Model diminta meramal **7 langkah ke depan** (7 hari) sekaligus.
- **`train_test_split(prediction_length=7)`:** Memotong `7` hari terakhir data historis (`25–31 Desember 2025`) sebagai "soal ujian akhir" (`test_data`) yang belum pernah dilihat model saat belajar.
- **`num_val_windows = 2`:** Di dalam data latihan (*train*), AutoGluon menguji kandidat model pada **2 jendela waktu validasi** yang berbeda sebelum menentukan model terbaik, sehingga pemilihan model lebih stabil.

---

## 5. Model-Model yang Dilatih oleh AutoGluon di Project Ini

Saat perintah `TimeSeriesPredictor.fit(...)` dijalankan, AutoGluon otomatis melatih berbagai keluarga model dari yang paling sederhana hingga *Deep Learning*:

1. **`Naive`** *(Baseline paling dasar)*  
   - **Cara kerjanya:** Menganggap besok sampai 7 hari lagi nilainya sama persis dengan **nilai hari terakhir**.  
   - **Fungsinya:** Sebagai pembanding minimal. Kalau model pintar kalah dari `Naive`, berarti model pintarnya belum berguna.
2. **`SeasonalNaive`** *(Baseline musiman)*  
   - **Cara kerjanya:** Menganggap nilai hari Senin depan sama dengan Senin minggu lalu (mengulang siklus mingguan).
3. **`NPTS` (*Non-Parametric Time Series*)**  
   - **Cara kerjanya:** Model statistik probabilistik yang menebak masa depan dengan mengambil sampel dari pola masa lalu yang waktunya berdekatan/mirip.
4. **`DeepAR`** *(Deep Learning berbasis RNN/LSTM)*  
   - **Cara kerjanya:** Jaringan saraf tiruan (*Recurrent Neural Network*) yang dirancang khusus untuk ribuan deret waktu sekaligus. Model ini belajar pola temporal di semua 120 kabupaten secara bersamaan serta memanfaatkan *static features* dan *covariates*.
   - Di project ini, **`DeepAR`** menjadi model tunggal terkuat!
5. **`TemporalFusionTransformer` (`TFT`)** *(Deep Learning berbasis Transformer/Attention)*  
   - **Cara kerjanya:** Arsitektur *Attention* yang mampu menimbang bagian histori mana (misalnya beberapa hari atau minggu sebelumnya) dan variabel mana yang paling berpengaruh untuk tiap langkah prediksi.
6. **`WeightedEnsemble`** *(Model Gabungan Terbaik AutoGluon)*  
   - **Cara kerjanya:** Alih-alih hanya memilih 1 juara, AutoGluon mencari kombinasi bobot optimal dari model-model terbaik di atas (misalnya gabungan dominan `DeepAR` dengan porsi kecil model lain) agar kesalahannya paling kecil pada data validasi.

*(Catatan: Konfigurasi juga menyertakan model tabular `PerStepTabular` dan `DirectTabular`, namun pada environment Windows saat ini keduanya terlewati oleh AutoGluon dan sistem tetap berjalan lancar dengan 5 model dasar + `WeightedEnsemble`.)*

---

## 6. Kenapa Project Ini Memakai 3 Model AutoGluon (`u_wind`, `v_wind`, dan `ws_ms`)?

Ini salah satu bagian paling cerdas secara matematika dan rekayasa:

### A. Kenapa Arah Dipecah Menjadi `u_wind` dan `v_wind`?
Sudut kompas (`0°–360°`) sifatnya **melingkar**:
- Secara nyata, arah **`359°`** (hampir Utara) dan **`1°`** (hampir Utara) hanya berjarak **`2°`**.
- Tapi kalau komputer memprediksi sudut langsung sebagai angka biasa, selisih `359 - 1 = 358` akan dianggap kesalahan raksasa!

Solusinya di meteorologi adalah memecah vektor angin menjadi dua sumbu datar:
- **`u_wind`**: komponen gerak arah **Barat → Timur** (m/s). Positif = bergerak ke Timur, Negatif = bergerak ke Barat.
- **`v_wind`**: komponen gerak arah **Selatan → Utara** (m/s). Positif = bergerak ke Utara, Negatif = bergerak ke Selatan.

Setelah Model 1 memprediksi `u_wind` dan Model 2 memprediksi `v_wind`, keduanya digabung memakai fungsi trigonometri `arctan2(u, v)` untuk menghasilkan:
- **`arah_asap_ke`**: estimasi arah tujuan pergerakan asap (`0°–360°`).
- **`arah_angin_dari`**: arah asal angin (`(arah_asap_ke + 180°) mod 360°`).

### B. Kenapa Kecepatan Angin (`ws_ms`) Dilatih Pakai Model Ke-3 Tersendiri?
Awalnya jika kecepatan angin dihitung dari $\sqrt{u_{\text{pred}}^2 + v_{\text{pred}}^2}$, muncul masalah **pembatalan vektor (*vector cancellation*)**:
- Ketika arah angin sering berbalik (`+` dan `-`), rata-rata prediksi `u` dan `v` bisa mendekati `0`, sehingga hasil $\sqrt{u^2 + v^2}$ ikut anjlok mendekati `0` (di hasil awal sempat turun ke `0,11–0,40 m/s`), padahal kecepatan angin aslinya tidak pernah sekecil itu.
- Dengan melatih **Model ke-3 (`ws_ms`)** langsung pada target skalar **`kecepatan_angin_maks_ms`** (yang nilainya selalu positif), error kecepatan angin turun drastis (**RMSE membaik dari `1,1964 m/s` menjadi `0,8172 m/s`**) dan grafik kecepatan angin di website menyambung mulus pada transisi `31 Des → 1 Jan`.

---

## 7. Cara Membaca Hasil & Metrik Evaluasi

### A. Mengapa Nilai di `Leaderboard` AutoGluon Bertanda Negatif?
Di tabel `leaderboard` AutoGluon, Anda akan melihat `score_val` atau `score_test` bernilai negatif, misalnya **`-0.8217`** atau **`-1.6746`**.
- Ini **bukan berarti error-nya minus**, melainkan konvensi AutoGluon: **skor selalu dibuat "semakin besar semakin baik"**.
- Karena metrik yang dipakai adalah **`RMSE`** (*Root Mean Squared Error* — di mana semakin kecil error semakin bagus), AutoGluon membalik tandanya menjadi `-RMSE`.
- Jadi `score_test = -0.8217` artinya **RMSE-nya `0,8217 m/s`**. Angka `-0.82` lebih besar (lebih baik) daripada `-1.00`.

### B. Hasil Evaluasi Aktual di Project Ini (`25–31 Desember 2025`, `840` titik uji)
- **Model terbaik untuk ketiga target:** `WeightedEnsemble` (mengungguli `SeasonalNaive` dan `Naive`).
- **RMSE `u_wind`:** `1,6625 m/s` | **RMSE `v_wind`:** `1,6778 m/s`.
- **RMSE `ws_ms` (skalar langsung):** **`0,8172 m/s`** (`MAE = 0,6515 m/s`), jauh lebih akurat dibanding baseline turunan vektor (`RMSE = 1,1964 m/s`).
- **Akurasi Arah (`arah_asap_ke`):**
  - **Mean Angular Error (MAE Sudut):** **`39,02°`** | **Median:** **`18,86°`** (setengah dari seluruh prediksi meleset kurang dari `19°`).
  - **Akurasi dalam toleransi `<= 45°`:** **`71,67%`**.
  - **Akurasi tepat 8 sektor mata angin:** **`48,21%`**.

---

## 8. Batasan Penting yang Wajib Dipahami (Untuk Kejujuran Ilmiah)

1. **Prediksi ini adalah proksi angin permukaan, bukan lintasan asap langsung:**  
   Dataset sumber tidak memiliki data pengamatan langsung pergerakan gumpalan asap dari satelit maupun angin lapisan atas (`850/925 hPa`). Maka `arah_asap_ke` merupakan **estimasi arah tujuan angin permukaan sebagai indikator arah pergerakan asap**.
2. **Cakupan 120 Kabupaten (tanpa 34 Kota):**  
   Dataset asli hanya berisi `120` kabupaten pada `10` provinsi di Pulau Sumatra (`34` Kota administratif tidak tersedia di file sumber).
3. **Kualitas kolom hotspot/FRP sumber:**  
   Kolom `jumlah_hotspot` dan `total_frp` di file Excel sumber memiliki sebaran tahunan yang sangat datar tanpa lonjakan El Niño 2023 dan korelasi yang lemah terhadap `pm25` (`0,0637`), sehingga apabila kelak ingin memprediksi sumber titik api, data hotspot perlu diverifikasi terhadap arsip satelit resmi (NASA FIRMS / SiPongi KLHK).

---

## 9. Glosarium Singkat (Kamus Istilah)

| Istilah | Arti Sederhana |
| :--- | :--- |
| **AutoML** | Otomatisasi proses memilih, melatih, dan menyetel berbagai model *Machine Learning*. |
| **Time Series** | Data yang dicatat berurutan berdasarkan waktu (harian, mingguan, bulanan). |
| **Covariates** | Variabel tambahan selain target utama (seperti suhu, hujan, bulan) yang membantu model menebak lebih akurat. |
| **Horizon (`prediction_length`)** | Seberapa jauh ke depan model diminta meramal (di sini `7` hari). |
| **RMSE / MAE** | Ukuran rata-rata kesalahan prediksi; semakin kecil angkanya (mendekati `0`), semakin akurat modelnya. |
| **WeightedEnsemble** | Gabungan beberapa model terbaik dengan bobot tertentu agar hasil akhirnya lebih stabil dan akurat. |
| **Angular Error** | Selisih sudut terpendek antara arah sebenarnya dan arah prediksi (rentang `0°`–`180°`). |

---

## 10. Bedah Kode AutoGluon Baris demi Baris (Untuk Belajar Praktis)

Jika Anda membuka [prediksi_arah_asap_autogluon.ipynb](file:///c:/Faiq/capstone/2%20ini%20yang%20di%20push%20di%20github/machine_learning/prediksi_arah_asap_autogluon.ipynb), bagian inti AutoGluon-TimeSeries sebenarnya ringkas. Mari kita bedah arti setiap barisnya.

### Langkah 1: Membentuk `TimeSeriesDataFrame`
```python
ts_df_u = TimeSeriesDataFrame.from_data_frame(
    master_df[cols_u],
    id_column="kode_wilayah",
    timestamp_column="tanggal",
    static_features_df=static_df.copy(),
)
```
**Penjelasan untuk pemula:**
- `master_df[cols_u]`: tabel biasa (`DataFrame` pandas) yang berisi kolom waktu, kode wilayah, target `u_wind`, dan fitur cuaca/kalender.
- `id_column="kode_wilayah"`: memberi tahu AutoGluon kolom mana yang membedakan antar kabupaten (`"11.01"`, `"14.10"`, dst.).
- `timestamp_column="tanggal"`: memberi tahu kolom tanggal agar diurutkan secara kronologis.
- `static_features_df=static_df.copy()`: melampirkan data tetap per wilayah (`kabupaten`, `provinsi`, `latitude`, `longitude`). Dipakai `.copy()` supaya tabel aslinya tidak berubah saat dipanggil berulang untuk `v_wind` dan `ws_ms`.

### Langkah 2: Membagi Data Latih dan Data Uji Secara Kronologis
```python
train_u, test_u = ts_df_u.train_test_split(prediction_length=7)
```
**Penjelasan:**
- Berbeda dengan `train_test_split` acak pada scikit-learn, fungsi milik `TimeSeriesDataFrame` ini **memotong 7 hari terakhir** (`2025-12-25` s.d. `2025-12-31`) dari setiap kabupaten.
- `train_u` hanya berisi data sampai `2025-12-24`, sedangkan `test_u` berisi data lengkap sampai `2025-12-31` untuk menilai akurasi prediksi pada 7 hari terakhir tersebut.

### Langkah 3: Mengonfigurasi dan Melatih `TimeSeriesPredictor`
```python
predictor_u = TimeSeriesPredictor(
    target="u_wind",
    known_covariates_names=["bulan", "sin_doy", "cos_doy"],
    prediction_length=7,
    freq="D",
    eval_metric="RMSE",
    path="autogluon_models/u_wind",
).fit(
    train_data=train_u,
    hyperparameters=HYPERPARAMETERS,
    num_val_windows=2,
    time_limit=180,
    random_seed=42,
)
```
**Arti setiap parameter:**
- `target="u_wind"`: nama kolom yang ingin diramal.
- `known_covariates_names`: kolom yang **sudah diketahui di masa depan** (fitur kalender). Kolom lain yang tidak disebut di sini (seperti `curah_hujan_mm`, `pm25`, `jumlah_hotspot`) otomatis dianggap AutoGluon sebagai `past_covariates`.
- `prediction_length=7` dan `freq="D"`: meramal 7 hari ke depan dengan frekuensi harian (`D` = *Daily*).
- `eval_metric="RMSE"`: patokan nilai kesalahan yang diminimalkan.
- `num_val_windows=2`: menguji tiap model pada 2 jendela validasi sebelum memberi skor.
- `time_limit=180`: batas waktu maksimal pelatihan (180 detik) agar tidak berjalan terlalu lama di CPU.
- `random_seed=42`: mengunci angka acak agar eksperimen bisa diulang dengan hasil yang konsisten.

### Langkah 4: Membuat Kerangka Tanggal Masa Depan & Memprediksi
```python
future_template = predictor_u.make_future_data_frame(ts_df_u)
# Isi kolom bulan, sin_doy, cos_doy untuk tanggal 2026-01-01 s.d. 2026-01-07
forecast_u = predictor_u.predict(ts_df_u, known_covariates=future_known)
```
**Penjelasan:**
- `make_future_data_frame(ts_df_u)` otomatis membuat daftar `(kode_wilayah, tanggal)` untuk 7 hari setelah tanggal terakhir data (`2026-01-01` s.d. `2026-01-07`) sebanyak `120 × 7 = 840` baris.
- Kita cukup mengisi nilai kalender (`bulan`, `sin_doy`, `cos_doy`) pada kerangka tersebut, lalu memasukkannya ke `predict(...)`.

---

## 11. Contoh Hitungan Nyata (Mengubah Arah ke Vektor dan Kembali Lagi)

Supaya tidak hanya hafal istilah, mari lihat satu contoh angka nyata agar paham bagaimana `u_wind`, `v_wind`, `arah_angin_dari`, dan `arah_asap_ke` dihitung:

Misalkan pada suatu hari tercatat:
- Kecepatan angin (`kecepatan_angin_maks_ms`) = **`4,0 m/s`**
- Arah asal angin (`arah_angin_dominan_derajat`) = **`135°`** (bertiup **dari Tenggara**)

1. **Menentukan ke mana asap bergerak (`arah_asap_ke`):**
   - Karena angin bertiup **dari** `135°` (Tenggara), maka asap terdorong **menuju** arah berlawanannya (`+180°`):
   - $\text{arah\_asap\_ke} = (135^\circ + 180^\circ) \bmod 360^\circ = 315^\circ$ (**menuju Barat Laut**).

2. **Memecah menjadi vektor `u_wind` dan `v_wind` untuk dilatih AutoGluon:**
   - $u\_wind = 4{,}0 \times \sin(315^\circ) = 4{,}0 \times (-0{,}7071) = -2{,}83\text{ m/s}$ *(tanda minus artinya bergerak ke **Barat**)*.
   - $v\_wind = 4{,}0 \times \cos(315^\circ) = 4{,}0 \times (+0{,}7071) = +2{,}83\text{ m/s}$ *(tanda plus artinya bergerak ke **Utara**)*.
   - Gabungan Barat + Utara = **Barat Laut (`315°`)**. Cocok!

3. **Mengembalikan hasil prediksi `(u_pred, v_pred)` ke sudut kompas:**
   - Pakai rumus `arctan2(u_pred, v_pred)`:
   - $\text{atan2}(-2{,}83,\ +2{,}83) = -45^\circ \rightarrow (-45^\circ + 360^\circ) \bmod 360^\circ = \mathbf{315^\circ}$ (**Barat Laut**).
   - Dan arah asal anginnya kembali ke $(315^\circ + 180^\circ) \bmod 360^\circ = \mathbf{135^\circ}$ (**Tenggara**).

---

## 12. Latihan Mandiri untuk Memperdalam Pemahaman

Anda bisa mencoba 4 latihan kecil ini menggunakan `machine_learning/.venv` (tanpa mengubah dataset asli):

1. **Latihan 1 — Eksperimen Mini AutoGluon (5 menit):**
   Buat sel sementara atau skrip Python kecil untuk memfilter **1 provinsi saja** (misal `provinsi == "Riau"`, hanya 10 kabupaten), lalu jalankan `TimeSeriesPredictor` dengan `time_limit=30`. Amati seberapa cepat training selesai dan model mana yang menjadi juara di Riau saja.
2. **Latihan 2 — Bandingkan Grafik Transisi `31 Des → 1 Jan`:**
   Plot data `2025-12-15` s.d. `2025-12-31` disambung dengan hasil prediksi `2026-01-01` s.d. `2026-01-07` pada Kabupaten Lebong (`17.07`) dan Aceh Utara (`11.08`). Cek bagaimana `ws_ms` menyambung mulus dengan garis historis.
3. **Latihan 3 — Uji Musim Kemarau (Agustus–September):**
   Coba ganti titik potong uji di salinan notebook (misalnya menguji `7` hari di bulan **September 2025** saat puncak musim kemarau/karhutla) dan bandingkan apakah `MAE Sudut`-nya berbeda dengan jendela uji akhir Desember (musim hujan).
4. **Latihan 4 — Membaca Output JSON Seperti Backend Web:**
   Jalankan kode contoh Python atau JavaScript di [INTEGRASI_WEB.md](file:///c:/Faiq/capstone/2%20ini%20yang%20di%20push%20di%20github/machine_learning/INTEGRASI_WEB.md) untuk memfilter prediksi kabupaten pilihan Anda (`"14.01"`, `"14.10"`, dll.) dan pastikan Anda paham arti setiap field JSON-nya.

---

## 13. Simulasi Tanya-Jawab (Untuk Belajar & Persiapan Sidang/Demo)

1. **T: Kenapa memakai AutoGluon-TimeSeries, bukan membuat model ARIMA atau LSTM manual dari nol?**  
   **J:** Karena dataset kita memiliki **120 deret waktu sekaligus** (120 kabupaten) dengan fitur statis (koordinat/provinsi) dan kovariat cuaca/kalender. ARIMA klasik umumnya bekerja per wilayah satu per satu dan tidak mudah menangkap hubungan lintas 120 wilayah sekaligus, sedangkan membuat *Deep Learning* seperti `DeepAR` + `TemporalFusionTransformer` + *ensemble* secara manual sangat rawan salah penyetelan. AutoGluon memungkinkan kita membandingkan baseline statistik (`Naive`, `SeasonalNaive`, `NPTS`) hingga *Deep Learning* (`DeepAR`, `TFT`) secara otomatis, adil, dan terukur pada satu *leaderboard*.

2. **T: Kenapa target arah dipecah jadi `u_wind` dan `v_wind`?**  
   **J:** Karena sudut kompas bersifat melingkar (`0°` dan `360°` adalah arah yang sama). Jika diprediksi langsung sebagai regresi angka biasa, selisih antara `359°` dan `1°` dihitung sebagai error `358°` padahal aslinya hanya `2°`. Pemecahan menjadi vektor ortogonal `(u_wind, v_wind)` menghilangkan masalah batas `0°/360°`.

3. **T: Kenapa kecepatan angin (`ws_ms`) dilatih terpisah sebagai model ke-3, tidak dihitung dari $\sqrt{u^2 + v^2}$?**  
   **J:** Karena rata-rata prediksi vektor `u` dan `v` saat arah angin berubah-ubah cenderung mengalami *vector cancellation* (saling meniadakan mendekati `0`), sehingga $\sqrt{u^2 + v^2}$ meremehkan kecepatan angin (*underestimation bias* hingga `0,11–0,40 m/s` pada transisi 31 Des → 1 Jan). Dengan melatih `kecepatan_angin_maks_ms` langsung sebagai target skalar, RMSE `ws_ms` turun dari `1,1964 m/s` menjadi **`0,8172 m/s`** dan grafik kecepatan angin tetap realistis (`1,56–6,43 m/s`).

4. **T: Apakah model ini benar-benar memprediksi arah asap langsung dari citra asap?**  
   **J:** Secara jujur, **tidak**. Dataset yang tersedia hanya memiliki variabel cuaca permukaan (`10 m`) dan tidak memiliki data pengamatan langsung lintasan gumpalan asap satelit atau angin lapisan atas (`850/925 hPa`). Karena itu, `arah_asap_ke` pada sistem ini adalah **estimasi arah pergerakan angin permukaan sebagai proksi/indikator ke mana asap akan terbawa**.

5. **T: Kenapa data sebelum `2022-08-04` disaring pada dataset olahan?**  
   **J:** Karena pada dataset sumber, nilai `pm25` periode `2020-01-01` s.d. `2022-08-03` masih berupa nilai konstan (*backward-fill*), sedangkan file Excel aslinya tetap dijaga utuh (*read-only*). Penyaringan hanya dilakukan pada salinan olahan di `data/processed/dataset_sumatra_master.csv` agar model tidak belajar dari nilai konstan buatan.
