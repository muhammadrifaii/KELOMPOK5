"""
Preprocessing dataset cuaca & karhutla Pulau Sumatra (READ-ONLY terhadap file sumber).

Skrip ini membaca `data/dataset_cuaca_sumatra_2020_2025.xlsx` tanpa mengubahnya,
melakukan validasi integritas, memformat `kode_wilayah` sebagai string 2 desimal
(misal "14.10"), memotong periode sebelum 2022-08-04 pada salinan olahan agar
terbebas dari artefak backward-fill PM2.5, menghitung komponen vektor angin/gerak
asap (`u_wind`, `v_wind`, `arah_asap_ke`), serta menyimpan hasilnya ke
`data/processed/dataset_sumatra_master.csv`.
"""

from __future__ import annotations

import json
from pathlib import Path
import numpy as np
import pandas as pd


PM25_VALID_START = "2022-08-04"


def resolve_project_root() -> Path:
    """Menentukan root direktori project secara relatif terhadap lokasi skrip."""
    return Path(__file__).resolve().parent.parent


def format_kode_wilayah(series: pd.Series) -> pd.Series:
    """Mengonversi kode wilayah numerik/teks menjadi format string 'XX.YY'."""
    def _fmt(val: object) -> str:
        if pd.isna(val):
            raise ValueError("Ditemukan kode_wilayah bernilai null.")
        if isinstance(val, str):
            text = val.strip()
            if "." in text:
                parts = text.split(".", 1)
                if len(parts[1]) == 1:
                    return f"{parts[0]}.{parts[1]}0"
                return text
        return f"{float(val):.2f}"

    return series.map(_fmt).astype(str)


def prepare_master_dataset(project_root: Path | None = None) -> pd.DataFrame:
    """Membaca dataset sumber (read-only), memvalidasi, dan menghasilkan dataset master."""
    root = project_root or resolve_project_root()
    raw_path = root / "data" / "dataset_cuaca_sumatra_2020_2025.xlsx"
    processed_dir = root / "data" / "processed"
    processed_dir.mkdir(parents=True, exist_ok=True)
    out_csv_path = processed_dir / "dataset_sumatra_master.csv"
    out_meta_path = processed_dir / "preprocessing_summary.json"

    if not raw_path.exists():
        raise FileNotFoundError(f"Dataset sumber tidak ditemukan: {raw_path}")

    print(f"[1/4] Membaca dataset sumber (read-only): {raw_path}")
    raw_df = pd.read_excel(raw_path)

    required_cols = [
        "tanggal",
        "kode_wilayah",
        "kabupaten",
        "provinsi",
        "latitude",
        "longitude",
        "curah_hujan_mm",
        "suhu_rata_rata_c",
        "kelembapan_rata_rata_persen",
        "kecepatan_angin_maks_ms",
        "arah_angin_dominan_derajat",
        "pm25",
        "jumlah_hotspot",
        "total_frp",
    ]
    missing_cols = [c for c in required_cols if c not in raw_df.columns]
    if missing_cols:
        raise ValueError(f"Kolom wajib tidak ditemukan pada dataset sumber: {missing_cols}")

    df = raw_df.copy()
    df["tanggal"] = pd.to_datetime(df["tanggal"])
    df["kode_wilayah"] = format_kode_wilayah(df["kode_wilayah"])

    # Validasi dasar dataset sumber
    null_counts = df.isna().sum().to_dict()
    dup_rows = int(df.duplicated(subset=["kode_wilayah", "tanggal"]).sum())
    n_wilayah = int(df["kode_wilayah"].nunique())
    n_provinsi = int(df["provinsi"].nunique())

    # Deteksi periode backward-fill pm25 sebelum 2022-08-04
    pre_pm25 = df[df["tanggal"] < PM25_VALID_START]
    pre_pm25_max_nunique = int(pre_pm25.groupby("kode_wilayah")["pm25"].nunique().max())

    print(
        f"[2/4] Dataset sumber: {len(df):,} baris, {df.shape[1]} kolom, "
        f"{n_wilayah} kabupaten pada {n_provinsi} provinsi "
        f"({df['tanggal'].min().date()} s.d. {df['tanggal'].max().date()}), "
        f"duplikasi={dup_rows}, total_null={sum(null_counts.values())}"
    )
    print(
        f"      Catatan pm25 < {PM25_VALID_START}: max nilai unik per kabupaten = {pre_pm25_max_nunique} "
        f"(konstan/backward-fill). Memfilter salinan olahan mulai {PM25_VALID_START}."
    )

    # Filter periode valid (tanpa mengubah file Excel asli)
    master = df[df["tanggal"] >= PM25_VALID_START].copy()
    master = master.sort_values(["kode_wilayah", "tanggal"]).reset_index(drop=True)

    # Normalisasi arah angin asal (0-359.99; 360 == 0) dan arah tujuan gerak asap
    master["arah_angin_dari"] = master["arah_angin_dominan_derajat"].astype(float) % 360.0
    master["arah_asap_ke"] = (master["arah_angin_dari"] + 180.0) % 360.0

    # Komponen vektor gerak asap/angin permukaan (arah TUJUAN: +u ke Timur, +v ke Utara)
    rad_to = np.deg2rad(master["arah_asap_ke"])
    master["u_wind"] = master["kecepatan_angin_maks_ms"].astype(float) * np.sin(rad_to)
    master["v_wind"] = master["kecepatan_angin_maks_ms"].astype(float) * np.cos(rad_to)

    # Verifikasi konsistensi trigonometri invers
    recon_ws = np.hypot(master["u_wind"], master["v_wind"])
    max_ws_err = float(np.max(np.abs(recon_ws - master["kecepatan_angin_maks_ms"])))
    if max_ws_err > 1e-9:
        raise AssertionError(f"Error rekonstruksi kecepatan angin terlalu besar: {max_ws_err}")

    # Fitur kalender deterministik (known_covariates)
    doy = master["tanggal"].dt.dayofyear
    master["bulan"] = master["tanggal"].dt.month.astype(int)
    master["sin_doy"] = np.sin(2.0 * np.pi * doy / 365.25)
    master["cos_doy"] = np.cos(2.0 * np.pi * doy / 365.25)

    # Format tanggal YYYY-MM-DD saat ekspor CSV
    export_df = master.copy()
    export_df["tanggal"] = export_df["tanggal"].dt.strftime("%Y-%m-%d")

    print(f"[3/4] Menyimpan dataset master ke: {out_csv_path}")
    export_df.to_csv(out_csv_path, index=False, encoding="utf-8")

    summary = {
        "source_file": str(raw_path.relative_to(root)),
        "source_rows": int(len(raw_df)),
        "source_cols": int(raw_df.shape[1]),
        "source_date_min": str(df["tanggal"].min().date()),
        "source_date_max": str(df["tanggal"].max().date()),
        "processed_file": str(out_csv_path.relative_to(root)),
        "processed_rows": int(len(export_df)),
        "processed_cols": int(export_df.shape[1]),
        "processed_date_min": str(master["tanggal"].min().date()),
        "processed_date_max": str(master["tanggal"].max().date()),
        "days_per_region": int(master.groupby("kode_wilayah")["tanggal"].nunique().iloc[0]),
        "num_regions": n_wilayah,
        "num_provinces": n_provinsi,
        "note_missing_cities": "34 Kota administratif di Sumatra tidak terdapat pada dataset sumber; hanya 120 Kabupaten yang tersedia.",
        "note_pm25_cutoff": f"Baris sebelum {PM25_VALID_START} disaring pada output olahan karena nilai pm25 konstan (backward-fill).",
        "note_wind_convention": "arah_angin_dari adalah arah asal datangnya angin (meteorologi); arah_asap_ke = (arah_angin_dari + 180) % 360 adalah estimasi arah tujuan pergerakan angin/asap permukaan.",
    }
    out_meta_path.write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"[4/4] Selesai! Ringkasan tersimpan di: {out_meta_path}")
    return master


if __name__ == "__main__":
    prepare_master_dataset()
