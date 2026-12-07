# Panduan Setup Environment Project (V2)

Panduan ini menjelaskan cara menyiapkan lingkungan Python dan menjalankan pipeline Machine Learning AutoGluon-TimeSeries pada project ini.

## 1. Prasyarat
- **OS:** Windows 10/11 (atau Linux/macOS dengan penyesuaian path aktivasi `.venv`).
- **Python:** Versi **3.12** (disarankan `3.12.x`; AutoGluon-TimeSeries 1.6.x mendukung Python `3.10`–`3.13`, tidak mendukung Python `3.14+`).

## 2. Aktivasi Virtual Environment yang Sudah Tersedia
Project ini sudah dilengkapi virtual environment di `machine_learning/.venv` (Python `3.12.6`, `autogluon.timeseries 1.6.3`).

### PowerShell (Windows)
```powershell
.\machine_learning\.venv\Scripts\Activate.ps1
```

Jika ingin membuat ulang `.venv` dari awal:
```powershell
py -3.12 -m venv machine_learning\.venv
.\machine_learning\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r machine_learning\requirements.txt
```

## 3. Pengaturan VS Code
File `.vscode/settings.json` sudah diarahkan ke interpreter:
```json
{
    "python.defaultInterpreterPath": "${workspaceFolder}\\machine_learning\\.venv\\Scripts\\python.exe"
}
```
Saat membuka `machine_learning/prediksi_arah_asap_autogluon.ipynb` di VS Code, pilih kernel **Python 3.12 (.venv)** (`machine_learning/.venv/Scripts/python.exe`).

## 4. Urutan Menjalankan Pipeline
1. **Preprocessing (Read-Only terhadap data sumber):**
   ```powershell
   .\machine_learning\.venv\Scripts\python.exe machine_learning\prepare_dataset.py
   ```
   Output: `data/processed/dataset_sumatra_master.csv` dan `data/processed/preprocessing_summary.json`.  
   *(File asli `data/dataset_cuaca_sumatra_2020_2025.xlsx` tidak pernah dimodifikasi.)*

2. **Training, Evaluasi, & Ekspor Prediksi via Notebook:**
   Buka `machine_learning/prediksi_arah_asap_autogluon.ipynb` lalu klik **Run All**, atau jalankan lewat terminal:
   ```powershell
   .\machine_learning\.venv\Scripts\python.exe -m jupyter nbconvert --to notebook --execute --inplace machine_learning\prediksi_arah_asap_autogluon.ipynb
   ```
   Output prediksi 7 hari ke depan:
   - `machine_learning/hasil_prediksi_arah_asap_7hari.csv`
   - `machine_learning/hasil_prediksi_arah_asap_7hari.xlsx`
   - `machine_learning/hasil_prediksi_arah_asap_7hari.json`
