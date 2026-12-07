"""
Menggabungkan hasil prediksi 7 hari model AutoGluon-TimeSeries
(hasil_prediksi_arah_asap_7hari.json) ke public/data/prediksi.json
sambil mempertahankan koordinat dan data aktual 14 hari per kabupaten.

Jalankan dari akar proyek:
    python scripts/gabung_prediksi.py
"""

from collections import defaultdict
import json
import math
from pathlib import Path
import sys

AKAR_PROYEK = Path(__file__).resolve().parent.parent
PATH_MODEL_DEFAULT = AKAR_PROYEK / "hasil_prediksi_arah_asap_7hari (1).json"
PATH_MODEL_CADANGAN = AKAR_PROYEK / "hasil_prediksi_arah_asap_7hari.json"
PATH_PREDIKSI = AKAR_PROYEK / "public" / "data" / "prediksi.json"


def format_kode(raw) -> str:
    teks = str(raw).strip()
    if "." in teks:
        a, b = teks.split(".", 1)
        if len(b) == 1:
            b = f"{b}0"
        return f"{a}.{b}"
    return teks


def angka_valid(val) -> float | None:
    if val is None:
        return None
    try:
        num = float(val)
    except (TypeError, ValueError):
        return None
    return num if math.isfinite(num) else None


def gabung(path_model_arg: str | None = None) -> None:
    if path_model_arg:
        path_model = Path(path_model_arg)
        if not path_model.is_absolute():
            path_model = AKAR_PROYEK / path_model
    elif PATH_MODEL_DEFAULT.exists():
        path_model = PATH_MODEL_DEFAULT
    else:
        path_model = PATH_MODEL_CADANGAN

    if not path_model.exists():
        raise FileNotFoundError(f"Berkas hasil model tidak ditemukan: {path_model}")
    if not PATH_PREDIKSI.exists():
        raise FileNotFoundError(
            f"Berkas dasar tidak ditemukan: {PATH_PREDIKSI}. Jalankan scripts/olah_excel.py dahulu."
        )

    data_model = json.loads(path_model.read_text(encoding="utf-8"))
    data_web = json.loads(PATH_PREDIKSI.read_text(encoding="utf-8"))

    meta_model = data_model.get("metadata", {})
    daftar_pred = data_model.get("predictions", [])
    if not isinstance(daftar_pred, list) or len(daftar_pred) == 0:
        raise ValueError("Properti 'predictions' kosong atau tidak valid.")

    pred_per_kode: dict[str, list[dict]] = defaultdict(list)
    for item in daftar_pred:
        kode = format_kode(item.get("kode_wilayah", ""))
        tanggal = str(item.get("tanggal", "")).strip()
        ws = angka_valid(item.get("ws_ms"))
        arah_dari = angka_valid(item.get("arah_angin_dari"))
        arah_asap = angka_valid(item.get("arah_asap_ke"))

        if not kode or not tanggal or ws is None:
            raise ValueError(f"Baris prediksi tidak lengkap: {item}")

        if arah_asap is None and arah_dari is not None:
            arah_asap = (arah_dari + 180.0) % 360.0
        if arah_dari is None and arah_asap is not None:
            arah_dari = (arah_asap + 180.0) % 360.0
        if arah_dari is None or arah_asap is None:
            raise ValueError(f"Arah angin/asap kosong pada baris: {item}")

        entri = {
            "tanggal": tanggal,
            "ws_ms": round(ws, 2),
            "arah_angin_dari": round(arah_dari % 360.0, 2),
            "arah_asap_ke": round(arah_asap % 360.0, 2),
        }

        # Simpan quantile jika tersedia pada revisi model mendatang
        ws_p10 = angka_valid(item.get("ws_p10"))
        ws_p90 = angka_valid(item.get("ws_p90"))
        if ws_p10 is not None:
            entri["ws_p10"] = round(ws_p10, 2)
        if ws_p90 is not None:
            entri["ws_p90"] = round(ws_p90, 2)

        pred_per_kode[kode].append(entri)

    wilayah_baru = []
    hilang = []
    for w in data_web.get("wilayah", []):
        kode = format_kode(w.get("kode") or w.get("id"))
        daftar_baru = sorted(pred_per_kode.get(kode, []), key=lambda x: x["tanggal"])
        if not daftar_baru:
            hilang.append(kode)
            continue
        wilayah_baru.append(
            {
                **w,
                "prediksi": daftar_baru,
            }
        )

    if hilang:
        raise ValueError(f"Ada {len(hilang)} kabupaten tanpa prediksi di berkas model: {hilang[:5]}")

    keluaran = {
        "contoh": False,
        "level": "kabupaten",
        "model": meta_model.get("model", "AutoGluon-TimeSeries"),
        "catatan": meta_model.get(
            "methodology_note",
            "Prediksi arah asap dan kecepatan angin 7 hari oleh AutoGluon-TimeSeries (120 kabupaten Sumatra).",
        ),
        "dibuat_pada": meta_model.get("generated_at", data_web.get("dibuat_pada")),
        "kecepatan_angin": data_web.get(
            "kecepatan_angin", "kecepatan angin maksimum harian per kabupaten (m/s)"
        ),
        "arah_angin_dari": data_web.get("arah_angin_dari", "derajat arah ASAL angin (0-360)"),
        "arah_asap_ke": data_web.get(
            "arah_asap_ke", "derajat arah TUJUAN asap = (arah_angin_dari + 180) % 360"
        ),
        "evaluasi": meta_model.get("evaluation_test_window"),
        "wilayah": wilayah_baru,
    }

    PATH_PREDIKSI.write_text(
        json.dumps(keluaran, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    total_pred = sum(len(w["prediksi"]) for w in wilayah_baru)
    print(f"Berhasil menggabungkan hasil model AutoGluon ke {PATH_PREDIKSI.relative_to(AKAR_PROYEK)}")
    print(f"  -> contoh: {keluaran['contoh']}")
    print(f"  -> kabupaten: {len(wilayah_baru)}, total prediksi: {total_pred}")
    print(f"  -> ukuran file: {PATH_PREDIKSI.stat().st_size / 1024:.1f} KB")


if __name__ == "__main__":
    gabung(sys.argv[1] if len(sys.argv) > 1 else None)
