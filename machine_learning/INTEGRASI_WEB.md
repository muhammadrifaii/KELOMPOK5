# Dokumentasi Integrasi Website — Prediksi Arah Asap Karhutla Sumatra (7 Hari ke Depan)

Dokumen ini menjelaskan cara backend/frontend website membaca hasil prediksi AutoGluon-TimeSeries untuk **7 hari ke depan** dari file JSON yang dihasilkan oleh pipeline Machine Learning.

---

## 1. Lokasi File Output
- **File utama untuk website (JSON):** `machine_learning/hasil_prediksi_arah_asap_7hari.json`
- **File pendukung (tabel):**
  - CSV: `machine_learning/hasil_prediksi_arah_asap_7hari.csv`
  - Excel: `machine_learning/hasil_prediksi_arah_asap_7hari.xlsx`

---

## 2. Cakupan Wilayah dan Tanggal Aktual yang Tersedia
- **Jumlah wilayah:** **120 kabupaten** di **10 provinsi** Pulau Sumatra.  
  *(Catatan penting: 34 Kota administratif di Sumatra tidak tersedia pada dataset sumber `data/dataset_cuaca_sumatra_2020_2025.xlsx`, sehingga JSON hanya memuat 120 kabupaten yang benar-benar memiliki data historis dan hasil model valid).*
- **Rentang tanggal prediksi:** `2026-01-01` s.d. `2026-01-07` (**7 hari** berturut-turut per kabupaten).
- **Total item prediksi (`predictions`):** `120 × 7 = 840` objek prediksi (`0` nilai `null`).

---

## 3. Struktur JSON dan Penjelasan Setiap Field

### A. Root Object
```json
{
  "metadata": { ... },
  "predictions": [ ... ]
}
```

### B. Object `metadata`
| Field | Tipe | Penjelasan |
| :--- | :--- | :--- |
| `project` | `string` | Nama project (`"Prediksi Arah Asap Karhutla Sumatra"`). |
| `model` | `string` | Framework model (`"AutoGluon-TimeSeries"`). |
| `best_model_u_wind` | `string` | Model terbaik untuk komponen `u_wind` (mis. `"WeightedEnsemble"`). |
| `best_model_v_wind` | `string` | Model terbaik untuk komponen `v_wind` (mis. `"WeightedEnsemble"`). |
| `best_model_ws_ms` | `string` | Model terbaik untuk target skalar `ws_ms` / `kecepatan_angin_maks_ms` (mis. `"WeightedEnsemble"`). |
| `forecast_horizon` | `integer` | Panjang horizon prediksi (`7` hari). |
| `num_regions` | `integer` | Jumlah wilayah unik (`120`). |
| `num_predictions` | `integer` | Jumlah total entri pada array `predictions` (`840`). |
| `forecast_start` | `string` | Tanggal awal prediksi (`"2026-01-01"`). |
| `forecast_end` | `string` | Tanggal akhir prediksi (`"2026-01-07"`). |
| `generated_at` | `string` | Waktu pembuatan file (`"YYYY-MM-DD HH:mm:ss"`). |
| `data_source` | `string` | Nama file sumber (`"dataset_cuaca_sumatra_2020_2025.xlsx"`). |
| `methodology_note` | `string` | Penjelasan batasan ilmiah (proksi angin permukaan & cakupan 120 kabupaten). |
| `evaluation_test_window` | `object` | Ringkasan metrik evaluasi pada jendela uji 7 hari terakhir dataset historis. |

### C. Setiap Item di Array `predictions`
| Field | Tipe | Format / Satuan | Penjelasan |
| :--- | :--- | :--- | :--- |
| `kode_wilayah` | **`string`** | `"XX.YY"` (contoh `"11.01"`, `"14.10"`) | Kode unik kabupaten BPS. **Selalu bertipe string** agar nol di belakang desimal seperti `.10` tidak hilang. |
| `kabupaten` | `string` | Teks | Nama kabupaten administratif (contoh `"Kabupaten Kepulauan Meranti"`). |
| `provinsi` | `string` | Teks | Nama provinsi di Pulau Sumatra (10 provinsi). |
| `tanggal` | `string` | `"YYYY-MM-DD"` (ISO-8601) | Tanggal prediksi (contoh `"2026-01-01"`). |
| `ws_ms` | `number` | Meter per detik (`m/s`) | Prediksi kecepatan angin permukaan yang dilatih langsung sebagai target skalar (`kecepatan_angin_maks_ms`) agar bebas bias penurunan akibat *vector cancellation*. |
| `arah_angin_dari` | `number` | Derajat (`0.0` – `< 360.0`) | Prediksi arah **asal datangnya** angin permukaan (konvensi meteorologi). |
| `arah_asap_ke` | `number` | Derajat (`0.0` – `< 360.0`) | Estimasi arah **tujuan pergerakan** asap/angin permukaan. |
| `arah_mata_angin_asap` | `string` | Teks (8 arah kompas) | Label arah tujuan asap: `Utara`, `Timur Laut`, `Timur`, `Tenggara`, `Selatan`, `Barat Daya`, `Barat`, `Barat Laut`. |
| `u_wind` | `number` | `m/s` | Komponen vektor gerak Barat → Timur (`+` ke Timur, `-` ke Barat). |
| `v_wind` | `number` | `m/s` | Komponen vektor gerak Selatan → Utara (`+` ke Utara, `-` ke Selatan). |

---

## 4. Konvensi Derajat & Perbedaan `arah_angin_dari` vs `arah_asap_ke`

Semua sudut menggunakan **azimut kompas searah jarum jam dari Utara**:
- `0°` = Utara (North)
- `90°` = Timur (East)
- `180°` = Selatan (South)
- `270°` = Barat (West)

Perbedaan kedua kolom sudut:
- **`arah_angin_dari`**: Arah **dari mana** angin bertiup (standar meteorologi/BMKG). Contoh: `352.6°` berarti angin bertiup **dari** arah hampir Utara.
- **`arah_asap_ke`**: Arah **ke mana** angin membawa partikel asap:
  $$\text{arah\_asap\_ke} = (\text{arah\_angin\_dari} + 180^\circ) \bmod 360^\circ$$
  Contoh: jika `arah_angin_dari = 352.6°` (dari Utara), maka `arah_asap_ke = 172.6°` (**bergerak menuju Selatan**).

> **Catatan Visualisasi Peta (Leaflet / Mapbox / Deck.gl):**  
> Jika menggambar panah arah sebaran asap di peta, gunakan **`arah_asap_ke`** (bukan `arah_angin_dari`), dengan rotasi ikon panah `0°` menghadap ke Utara (`rotate(${arah_asap_ke}deg)`).

---

## 5. Cara Membaca JSON di JavaScript & Python

### JavaScript (Frontend / Node.js)
```javascript
// Contoh di Node.js atau fetch() di browser
async function loadSmokeForecast(url = "/data/hasil_prediksi_arah_asap_7hari.json") {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP error: ${res.status}`);
  const payload = await res.json();

  console.log("Horizon:", payload.metadata.forecast_horizon, "hari");
  console.log("Jumlah wilayah:", payload.metadata.num_regions);

  // Filter prediksi untuk kode_wilayah "14.10" (tetap string)
  const meranti = payload.predictions.filter(
    (item) => item.kode_wilayah === "14.10"
  );

  meranti.forEach((row) => {
    const arahTeks = row.arah_asap_ke !== null ? `${row.arah_asap_ke}° (${row.arah_mata_angin_asap})` : "Data belum tersedia";
    const speedTeks = row.ws_ms !== null ? `${row.ws_ms.toFixed(2)} m/s` : "-";
    console.log(`${row.tanggal} | ${row.kabupaten} -> Asap ke ${arahTeks}, Kecepatan ${speedTeks}`);
  });

  return payload;
}
```

### Python (Backend FastAPI / Flask / Django)
```python
import json
from pathlib import Path

json_path = Path("machine_learning/hasil_prediksi_arah_asap_7hari.json")
with json_path.open("r", encoding="utf-8") as f:
    payload = json.load(f)

metadata = payload["metadata"]
predictions = payload["predictions"]

# Indeks cepat berdasarkan (kode_wilayah, tanggal)
by_region = {}
for item in predictions:
    kode = str(item["kode_wilayah"])  # pastikan string, mis. "14.10"
    by_region.setdefault(kode, []).append(item)

print("Total prediksi:", len(predictions), "| Wilayah 14.10:", len(by_region.get("14.10", [])))
```

---

## 6. Penanganan Nilai `null` & Kasus Wilayah Tidak Tersedia
- Pada eksekusi saat ini, seluruh `840` entri untuk `120` kabupaten memiliki nilai numerik valid (tidak ada `null`).
- Meskipun demikian, backend/frontend disarankan tetap menerapkan *defensive check* (`row.arah_asap_ke ?? null`):
  1. Jika nilai field bernilai `null`, tampilkan `"Tidak tersedia"` dan **jangan** menggantinya dengan `0` (karena `0°` berarti arah **Utara**, bukan kosong!).
  2. Jika website memiliki daftar 154 kab/kota Sumatra (termasuk 34 Kota seperti Kota Pekanbaru atau Kota Palembang) dan `kode_wilayah` kota tidak ditemukan dalam `predictions`, tampilkan status `"Data histori wilayah tidak tersedia di model"` (atau tampilkan data kabupaten tetangga terdekat secara eksplisit sebagai referensi).
