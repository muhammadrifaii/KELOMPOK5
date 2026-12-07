import { useEffect, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { formatTanggalIndonesia, formatTanggalRingkas } from '../utils/format.js';

const KECEPATAN_PUTAR = [
  { id: '1x', label: '1x', jedaMs: 1150 },
  { id: '2x', label: '2x', jedaMs: 600 },
];

/**
 * Kontrol slider tanggal bergaya Deep Ocean Satelit dengan animasi Play/Pause timeline 21 hari.
 */
export default function SliderTanggal({
  daftarTanggal = [],
  tanggalTerpilih,
  tanggalDefault,
  sedangPutar = false,
  varian = 'kartu',
  onUbahTanggal,
  onUbahSedangPutar,
}) {
  const [kecepatanId, setKecepatanId] = useState('1x');

  const indeksAktif = Math.max(
    0,
    daftarTanggal.findIndex((item) => item.tanggal === tanggalTerpilih)
  );
  const indeksMaks = Math.max(0, daftarTanggal.length - 1);

  const jedaMs =
    KECEPATAN_PUTAR.find((k) => k.id === kecepatanId)?.jedaMs ?? KECEPATAN_PUTAR[0].jedaMs;

  useEffect(() => {
    if (!sedangPutar || daftarTanggal.length <= 1) return undefined;

    const timer = window.setInterval(() => {
      if (indeksAktif >= indeksMaks) {
        onUbahSedangPutar?.(false);
        return;
      }
      const berikut = daftarTanggal[indeksAktif + 1];
      if (berikut) {
        onUbahTanggal?.(berikut.tanggal, { dariAnimasi: true });
      }
    }, jedaMs);

    return () => window.clearInterval(timer);
  }, [
    sedangPutar,
    indeksAktif,
    indeksMaks,
    daftarTanggal,
    jedaMs,
    onUbahTanggal,
    onUbahSedangPutar,
  ]);

  if (!Array.isArray(daftarTanggal) || daftarTanggal.length === 0) {
    return null;
  }

  const itemAktif = daftarTanggal[indeksAktif] ?? daftarTanggal[0];
  const indeksMulaiPrediksi = daftarTanggal.findIndex((item) => item.tipe === 'prediksi');
  const jumlahAktual =
    indeksMulaiPrediksi === -1 ? daftarTanggal.length : indeksMulaiPrediksi;
  const jumlahPrediksi = daftarTanggal.length - jumlahAktual;
  const persenAktual =
    indeksMaks > 0 && indeksMulaiPrediksi > 0
      ? ((indeksMulaiPrediksi - 0.5) / indeksMaks) * 100
      : indeksMulaiPrediksi === 0
        ? 0
        : 100;

  const adalahPrediksi = itemAktif.tipe === 'prediksi';
  const hariPrediksiKe =
    adalahPrediksi && indeksMulaiPrediksi !== -1 ? indeksAktif - indeksMulaiPrediksi + 1 : null;

  const bisaMundur = indeksAktif > 0;
  const bisaMaju = indeksAktif < indeksMaks;
  const diTanggalDefault = tanggalDefault && itemAktif.tanggal === tanggalDefault;
  const modeHud = varian === 'hud';

  const pilihIndeksManual = (indeksBaru) => {
    onUbahSedangPutar?.(false);
    const aman = Math.min(indeksMaks, Math.max(0, indeksBaru));
    const target = daftarTanggal[aman];
    if (target && onUbahTanggal) {
      onUbahTanggal(target.tanggal);
    }
  };

  const togglePutar = () => {
    if (sedangPutar) {
      onUbahSedangPutar?.(false);
      return;
    }
    if (indeksAktif >= indeksMaks && daftarTanggal[0]) {
      onUbahTanggal?.(daftarTanggal[0].tanggal, { dariAnimasi: true });
    }
    onUbahSedangPutar?.(true);
  };

  return (
    <div
      className={
        modeHud
          ? 'rounded-2xl border border-slate-600/40 bg-[#07111e]/82 backdrop-blur-md px-3.5 py-2.5 text-slate-100 shadow-xl space-y-2'
          : 'kartu-dashboard p-3.5 text-slate-100 space-y-2.5'
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={togglePutar}
            aria-label={sedangPutar ? 'Jeda animasi' : 'Putar animasi 21 hari'}
            aria-pressed={sedangPutar}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-400 px-2.5 py-1 text-xs font-semibold text-slate-950 hover:bg-teal-300 transisi-halus"
          >
            {sedangPutar ? (
              <>
                <Pause className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Jeda</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Putar</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setKecepatanId((s) => (s === '1x' ? '2x' : '1x'))}
            aria-label={`Kecepatan ${kecepatanId}`}
            className="inline-flex h-7 items-center rounded-lg border border-slate-700/80 bg-[#0e1b2d] px-2 text-[11px] font-semibold text-slate-200 hover:border-teal-400/50 tabular-nums transisi-halus"
          >
            {kecepatanId}
          </button>

          <div className="inline-flex items-center rounded-lg border border-slate-700/80 bg-[#0e1b2d] p-0.5">
            <button
              type="button"
              onClick={() => pilihIndeksManual(indeksAktif - 1)}
              disabled={!bisaMundur}
              aria-label="Tanggal sebelumnya"
              className="inline-flex h-6 w-6 items-center justify-center rounded-md text-slate-200 hover:bg-slate-700/70 disabled:opacity-35 transisi-halus"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => pilihIndeksManual(indeksAktif + 1)}
              disabled={!bisaMaju}
              aria-label="Tanggal berikutnya"
              className="inline-flex h-6 w-6 items-center justify-center rounded-md text-slate-200 hover:bg-slate-700/70 disabled:opacity-35 transisi-halus"
            >
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <span className="inline-flex items-center gap-1.5 pl-1 text-xs sm:text-sm font-semibold text-slate-100 tabular-nums">
            <CalendarDays className="h-3.5 w-3.5 shrink-0 text-teal-400" aria-hidden="true" />
            <span>{formatTanggalIndonesia(itemAktif.tanggal)}</span>
          </span>

          {adalahPrediksi ? (
            <span className="inline-flex items-center rounded-full border border-dashed border-teal-400/75 bg-teal-500/20 px-2 py-0.5 text-[10px] font-semibold text-teal-200">
              Prediksi{hariPrediksiKe ? ` H+${hariPrediksiKe}` : ''}
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full border border-slate-600/80 bg-slate-800/80 px-2 py-0.5 text-[10px] font-semibold text-slate-200">
              Aktual
            </span>
          )}
        </div>

        {tanggalDefault && !diTanggalDefault && (
          <button
            type="button"
            onClick={() => {
              onUbahSedangPutar?.(false);
              onUbahTanggal?.(tanggalDefault);
            }}
            aria-label="Kembali ke tanggal aktual terakhir"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-[#0e1b2d] px-2 py-1 text-[11px] font-medium text-slate-300 hover:border-teal-400/50 hover:text-white transisi-halus"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>Reset</span>
          </button>
        )}
      </div>

      {/* Lintasan slider Aktual vs Prediksi */}
      <div className="space-y-1">
        <div className="relative flex items-center h-5">
          <div
            className="pointer-events-none absolute inset-x-0 h-1.5 rounded-full overflow-hidden flex bg-slate-800"
            aria-hidden="true"
          >
            <div style={{ width: `${persenAktual}%` }} className="h-full bg-slate-500/60" />
            {jumlahPrediksi > 0 && (
              <div
                style={{ width: `${100 - persenAktual}%` }}
                className="h-full bg-teal-400/65 border-l-2 border-teal-300"
              />
            )}
          </div>

          <input
            type="range"
            min={0}
            max={indeksMaks}
            step={1}
            value={indeksAktif}
            onChange={(e) => pilihIndeksManual(Number(e.target.value))}
            aria-label="Pilih tanggal data aktual atau prediksi"
            aria-valuetext={`${formatTanggalIndonesia(itemAktif.tanggal)}, ${
              adalahPrediksi ? 'Prediksi' : 'Data aktual'
            }`}
            style={{
              '--warna-thumb-slider': adalahPrediksi ? '#2dd4bf' : '#94a3b8',
            }}
            className="slider-tanggal-input relative z-10 w-full h-5"
          />
        </div>

        <div className="flex items-center justify-between text-[10px] text-slate-400">
          <span className="tabular-nums">{formatTanggalRingkas(daftarTanggal[0].tanggal)}</span>
          <span className="text-slate-500">Aktual &middot; Prediksi</span>
          <span className="tabular-nums">
            {formatTanggalRingkas(daftarTanggal[indeksMaks].tanggal)}
          </span>
        </div>
      </div>
    </div>
  );
}
