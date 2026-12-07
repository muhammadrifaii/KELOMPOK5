"""
Mengolah dataset mentah Excel cuaca & hotspot Sumatra 2020-2025 per kabupaten
menjadi berkas JSON statis untuk dashboard React di public/data/:

  1. public/data/prediksi.json          (120 kabupaten: 14h aktual asli + 7h prediksi contoh)
  2. public/data/riwayat_kabupaten.json (120 kabupaten: agregat bulanan 2020-01 s.d. 2025-12)

Hanya memakai pustaka standar Python (tanpa perlu pip install).
Jalankan dari akar proyek:
    python scripts/olah_excel.py
"""

from collections import defaultdict
from datetime import date, timedelta
import json
import math
from pathlib import Path
import random
import xml.etree.ElementTree as ET
import zipfile

AKAR_PROYEK = Path(__file__).resolve().parent.parent
PATH_EXCEL = AKAR_PROYEK / "dataset_cuaca_sumatra_2020_2025_valid (2).xlsx"
DIR_DATA = AKAR_PROYEK / "public" / "data"

NS_MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
TAG_ROW = f"{{{NS_MAIN}}}row"
TAG_V = f"{{{NS_MAIN}}}v"
TAG_IS = f"{{{NS_MAIN}}}is"
TAG_T = f"{{{NS_MAIN}}}t"
TAG_SI = f"{{{NS_MAIN}}}si"

HARI_AKTUAL = 14
HARI_PREDIKSI = 7


def serial_excel_ke_tanggal(serial_str: str) -> date:
    return date(1899, 12, 30) + timedelta(days=int(float(serial_str)))


def format_kode_wilayah(raw) -> str:
    if raw is None:
        return ""
    teks = str(raw).strip()
    if "." in teks:
        bagian_prov, bagian_kab = teks.split(".", 1)
        if len(bagian_kab) == 1:
            bagian_kab = f"{bagian_kab}0"
        return f"{bagian_prov}.{bagian_kab}"
    return teks


def indeks_kolom(ref: str) -> int:
    huruf = "".join(ch for ch in ref if ch.isalpha())
    idx = 0
    for ch in huruf:
        idx = idx * 26 + (ord(ch) - ord("A") + 1)
    return idx - 1


def rata_rata_vektor_derajat(daftar_derajat: list[float]) -> float:
    sin_total = sum(math.sin(math.radians(d)) for d in daftar_derajat)
    cos_total = sum(math.cos(math.radians(d)) for d in daftar_derajat)
    if abs(sin_total) < 1e-9 and abs(cos_total) < 1e-9:
        return daftar_derajat[-1] % 360
    return (math.degrees(math.atan2(sin_total, cos_total)) + 360) % 360


def buat_prediksi_contoh(kode: str, aktual_list: list[dict], tanggal_terakhir: date) -> list[dict]:
    """
    Membuat 7 hari data contoh per kabupaten yang meneruskan pola akhir Desember
    kabupaten tersebut. Ditandai tegas "contoh": true sampai diganti keluaran AutoGluon.
    """
    rng = random.Random(f"sumatra-{kode}-2026")
    akhir_7 = aktual_list[-7:] if len(aktual_list) >= 7 else aktual_list

    rata_ws = sum(x["ws_ms"] for x in akhir_7) / len(akhir_7)
    std_ws = math.sqrt(sum((x["ws_ms"] - rata_ws) ** 2 for x in akhir_7) / len(akhir_7))
    std_ws = max(0.25, min(std_ws, 0.9))

    arah_dasar = rata_rata_vektor_derajat([x["arah_angin_dari"] for x in akhir_7])
    ws_sekarang = aktual_list[-1]["ws_ms"]
    arah_sekarang = float(aktual_list[-1]["arah_angin_dari"])

    hasil = []
    for langkah in range(1, HARI_PREDIKSI + 1):
        tgl = (tanggal_terakhir + timedelta(days=langkah)).isoformat()

        # Gerak mean-reverting halus di sekitar pola lokal kabupaten
        ws_sekarang = 0.55 * ws_sekarang + 0.45 * rata_ws + rng.uniform(-std_ws, std_ws)
        ws_nilai = round(max(0.4, min(12.0, ws_sekarang)), 2)

        selisih_sudut = ((arah_dasar - arah_sekarang + 540) % 360) - 180
        arah_sekarang = (arah_sekarang + 0.4 * selisih_sudut + rng.uniform(-18, 18)) % 360
        arah_angin = int(round(arah_sekarang)) % 360
        arah_asap = (arah_angin + 180) % 360

        hasil.append(
            {
                "tanggal": tgl,
                "ws_ms": ws_nilai,
                "arah_angin_dari": arah_angin,
                "arah_asap_ke": arah_asap,
            }
        )
    return hasil


def olah_excel() -> None:
    if not PATH_EXCEL.exists():
        raise FileNotFoundError(f"Berkas Excel tidak ditemukan: {PATH_EXCEL}")

    kab_meta: dict[str, dict] = {}
    # Simpan agregat bulanan per kabupaten: (kode, "YYYY-MM") -> [sum_hs, sum_frp, sum_hujan, sum_pm25, count]
    agregat_bulanan: dict[str, dict[str, list[float]]] = defaultdict(dict)
    # Simpan catatan harian 14 hari terakhir (2025-12-18..2025-12-31) — batas ditentukan dinamis dari maks serial
    harian_akhir: dict[str, list[tuple[int, float, float]]] = defaultdict(list)

    # Excel serial 46022 = 2025-12-31; ambil buffer 30 hari terakhir agar aman bila tanggal akhir bergeser
    serial_maks = 0
    buffer_harian: dict[str, list[tuple[int, float, float]]] = defaultdict(list)

    print(f"Membaca {PATH_EXCEL.name}...")
    with zipfile.ZipFile(PATH_EXCEL, "r") as z:
        shared: list[str] = []
        if "xl/sharedStrings.xml" in z.namelist():
            for _, elem in ET.iterparse(z.open("xl/sharedStrings.xml"), events=("end",)):
                if elem.tag == TAG_SI:
                    shared.append("".join(t.text or "" for t in elem.iter(TAG_T)))
                    elem.clear()

        baris_ke = 0
        # Peta cepat serial -> "YYYY-MM"
        cache_bulan: dict[int, str] = {}

        with z.open("xl/worksheets/sheet1.xml") as f:
            for _, elem in ET.iterparse(f, events=("end",)):
                if elem.tag != TAG_ROW:
                    continue
                baris_ke += 1
                if baris_ke == 1:
                    elem.clear()
                    continue

                vals: dict[int, str] = {}
                for c in elem:
                    ref = c.attrib.get("r", "")
                    t = c.attrib.get("t", "")
                    v_el = c.find(TAG_V)
                    val = None
                    if v_el is not None and v_el.text is not None:
                        val = shared[int(v_el.text)] if t == "s" else v_el.text
                    else:
                        is_el = c.find(TAG_IS)
                        if is_el is not None:
                            val = "".join(x.text or "" for x in is_el.iter(TAG_T))
                    if ref and val is not None:
                        vals[indeks_kolom(ref)] = val
                elem.clear()

                serial_int = int(float(vals[0]))
                if serial_int > serial_maks:
                    serial_maks = serial_int

                kode = format_kode_wilayah(vals[1])
                if kode not in kab_meta:
                    kab_meta[kode] = {
                        "id": kode,
                        "kode": kode,
                        "nama": vals[2].strip(),
                        "provinsi": vals[3].strip(),
                        "lat": round(float(vals[4]), 4),
                        "lon": round(float(vals[5]), 4),
                    }

                hujan = float(vals[6])
                ws_ms = float(vals[9])
                arah_angin = float(vals[10])
                pm25 = float(vals[11])
                hs = int(round(float(vals[12])))
                frp = float(vals[13])

                bulan = cache_bulan.get(serial_int)
                if bulan is None:
                    tgl_obj = date(1899, 12, 30) + timedelta(days=serial_int)
                    bulan = f"{tgl_obj.year:04d}-{tgl_obj.month:02d}"
                    cache_bulan[serial_int] = bulan

                bucket = agregat_bulanan[kode].get(bulan)
                if bucket is None:
                    agregat_bulanan[kode][bulan] = [hs, frp, hujan, pm25, 1]
                else:
                    bucket[0] += hs
                    bucket[1] += frp
                    bucket[2] += hujan
                    bucket[3] += pm25
                    bucket[4] += 1

                # Simpan 40 hari terakhir untuk jendela aktual 14 hari
                if serial_int >= 45980:
                    buffer_harian[kode].append((serial_int, ws_ms, arah_angin))

    batas_awal_aktual = serial_maks - (HARI_AKTUAL - 1)
    tanggal_akhir_obj = date(1899, 12, 30) + timedelta(days=serial_maks)

    # Susun urutan kabupaten berdasarkan provinsi lalu kode wilayah
    daftar_kode_urut = sorted(
        kab_meta.keys(),
        key=lambda k: (kab_meta[k]["provinsi"], k),
    )

    wilayah_prediksi = []
    for kode in daftar_kode_urut:
        meta = kab_meta[kode]
        entri_harian = sorted(
            (x for x in buffer_harian[kode] if x[0] >= batas_awal_aktual),
            key=lambda x: x[0],
        )

        aktual_list = []
        for s_int, ws, arah in entri_harian:
            tgl_str = (date(1899, 12, 30) + timedelta(days=s_int)).isoformat()
            arah_dari = int(round(arah)) % 360
            aktual_list.append(
                {
                    "tanggal": tgl_str,
                    "ws_ms": round(ws, 2),
                    "arah_angin_dari": arah_dari,
                    "arah_asap_ke": (arah_dari + 180) % 360,
                }
            )

        prediksi_list = buat_prediksi_contoh(kode, aktual_list, tanggal_akhir_obj)

        wilayah_prediksi.append(
            {
                **meta,
                "aktual": aktual_list,
                "prediksi": prediksi_list,
            }
        )

    prediksi_json = {
        "contoh": True,
        "level": "kabupaten",
        "catatan": (
            "Prediksi 7 hari masih DATA CONTOH (bukan hasil model). "
            "Data aktual 14 hari bersumber dari dataset cuaca Sumatra per kabupaten. "
            "Ganti bagian prediksi dengan keluaran model AutoGluon-TimeSeries."
        ),
        "dibuat_pada": f"{tanggal_akhir_obj.isoformat()}T00:00:00Z",
        "kecepatan_angin": "kecepatan angin maksimum harian per kabupaten (m/s)",
        "arah_angin_dari": "derajat arah ASAL angin (0-360)",
        "arah_asap_ke": "derajat arah TUJUAN asap = (arah_angin_dari + 180) % 360",
        "wilayah": wilayah_prediksi,
    }

    riwayat_kab_list = []
    for kode in daftar_kode_urut:
        meta = kab_meta[kode]
        bulan_dict = agregat_bulanan[kode]
        data_bulanan = []
        for bulan in sorted(bulan_dict.keys()):
            hs, frp, hujan, pm25, n = bulan_dict[bulan]
            data_bulanan.append(
                {
                    "bulan": bulan,
                    "hotspot": int(hs),
                    "total_frp": round(frp, 1) if frp > 0 else 0,
                    "curah_hujan_rata2": round(hujan / n, 2),
                    "pm25_rata2": round(pm25 / n, 2),
                }
            )
        riwayat_kab_list.append(
            {
                "id": meta["id"],
                "kode": meta["kode"],
                "nama": meta["nama"],
                "provinsi": meta["provinsi"],
                "data": data_bulanan,
            }
        )

    riwayat_kab_json = {
        "sumber": "Dataset Cuaca Sumatra 2020-2025 (120 Kabupaten)",
        "kabupaten": riwayat_kab_list,
    }

    DIR_DATA.mkdir(parents=True, exist_ok=True)
    path_pred = DIR_DATA / "prediksi.json"
    path_riw = DIR_DATA / "riwayat_kabupaten.json"

    path_pred.write_text(
        json.dumps(prediksi_json, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    path_riw.write_text(
        json.dumps(riwayat_kab_json, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    print(f"Selesai! Total baris diproses: {baris_ke - 1:,}")
    print(f"  -> {path_pred.relative_to(AKAR_PROYEK)} ({path_pred.stat().st_size / 1024:.1f} KB, {len(wilayah_prediksi)} kabupaten)")
    print(f"  -> {path_riw.relative_to(AKAR_PROYEK)} ({path_riw.stat().st_size / 1024:.1f} KB, {len(riwayat_kab_list)} kabupaten)")


if __name__ == "__main__":
    olah_excel()
