import { useMemo } from 'react';
import {
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import { derajatKeMataAngin } from '../utils/arah.js';
import { msKeKmJam } from '../utils/statistik.js';
import {
  formatAngka,
  formatDerajat,
  formatTanggalIndonesia,
  formatTanggalRingkas,
} from '../utils/format.js';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  Filler
);

/**
 * Plugin Chart.js untuk area pembeda antara data aktual dan prediksi (tema Deep Ocean).
 */
const pluginAreaPrediksi = {
  id: 'areaPembedaPrediksi',
  beforeDatasetsDraw(chart, _args, opsi) {
    const { indeksMulaiPrediksi, indeksTanggalTerpilih } = opsi || {};
    const {
      ctx,
      chartArea: { top, bottom, right },
      scales: { x },
    } = chart;

    if (!x) return;
    ctx.save();

    if (typeof indeksMulaiPrediksi === 'number' && indeksMulaiPrediksi > 0) {
      const xBatas =
        (x.getPixelForValue(indeksMulaiPrediksi - 1) +
          x.getPixelForValue(indeksMulaiPrediksi)) /
        2;

      const gradArea = ctx.createLinearGradient(0, top, 0, bottom);
      gradArea.addColorStop(0, 'rgba(45, 212, 191, 0.14)');
      gradArea.addColorStop(1, 'rgba(45, 212, 191, 0.02)');
      ctx.fillStyle = gradArea;
      ctx.fillRect(xBatas, top, right - xBatas, bottom - top);

      ctx.beginPath();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.moveTo(xBatas, top);
      ctx.lineTo(xBatas, bottom);
      ctx.stroke();
      ctx.setLineDash([]);

      if (right - xBatas > 64) {
        ctx.fillStyle = '#5eead4';
        ctx.font = '600 10px Inter, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText('Prediksi', xBatas + 8, top + 8);
      }
    }

    if (typeof indeksTanggalTerpilih === 'number' && indeksTanggalTerpilih >= 0) {
      const xAktif = x.getPixelForValue(indeksTanggalTerpilih);
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(241, 245, 249, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.moveTo(xAktif, top);
      ctx.lineTo(xAktif, bottom);
      ctx.stroke();
    }

    ctx.restore();
  },
};

/**
 * Kartu grafik kecepatan angin harian provinsi terpilih (tema Deep Ocean Satelit).
 * Aktual = garis slate solid, prediksi = garis teal putus-putus, dilengkapi area pembeda.
 */
export default function GrafikAngin({
  detailProvinsi,
  tanggalTerpilih,
  onPilihTanggal,
  ringkas = false,
}) {
  const kurangiGerak =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const {
    daftarGabungan,
    indeksMulaiPrediksi,
    indeksTanggalTerpilih,
    rataAktual,
    rataPrediksi,
    dataGrafik,
  } = useMemo(() => {
    if (!detailProvinsi) {
      return {
        daftarGabungan: [],
        indeksMulaiPrediksi: -1,
        indeksTanggalTerpilih: -1,
        rataAktual: null,
        rataPrediksi: null,
        dataGrafik: null,
      };
    }

    const gabungan = detailProvinsi.daftarGabungan;
    const jumlahAktual = detailProvinsi.daftarAktual.length;
    const indeksPred = detailProvinsi.daftarPrediksi.length > 0 ? jumlahAktual : -1;
    const indeksAktif = gabungan.findIndex((item) => item.tanggal === tanggalTerpilih);

    const nilaiAktual = detailProvinsi.daftarAktual
      .map((d) => d.ws_ms)
      .filter((v) => typeof v === 'number' && Number.isFinite(v));
    const nilaiPrediksi = detailProvinsi.daftarPrediksi
      .map((d) => d.ws_ms)
      .filter((v) => typeof v === 'number' && Number.isFinite(v));

    const hitungRata = (arr) =>
      arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : null;

    const labelSumbuX = gabungan.map((item) => formatTanggalRingkas(item.tanggal));
    const seriAktual = gabungan.map((item, idx) => (idx < jumlahAktual ? item.ws_ms : null));
    const seriPrediksi = gabungan.map((item, idx) => {
      if (idx >= jumlahAktual) return item.ws_ms;
      if (idx === jumlahAktual - 1 && detailProvinsi.daftarPrediksi.length > 0) {
        return item.ws_ms;
      }
      return null;
    });

    const indeksTransisi = jumlahAktual - 1;

    return {
      daftarGabungan: gabungan,
      indeksMulaiPrediksi: indeksPred,
      indeksTanggalTerpilih: indeksAktif,
      rataAktual: hitungRata(nilaiAktual),
      rataPrediksi: hitungRata(nilaiPrediksi),
      dataGrafik: {
        labels: labelSumbuX,
        datasets: [
          {
            label: 'Aktual (m/s)',
            data: seriAktual,
            borderColor: '#94a3b8', // slate-400 solid
            backgroundColor: (context) => {
              const { ctx, chartArea } = context.chart;
              if (!chartArea) return 'rgba(148, 163, 184, 0.12)';
              const grad = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
              grad.addColorStop(0, 'rgba(148, 163, 184, 0.24)');
              grad.addColorStop(1, 'rgba(148, 163, 184, 0.01)');
              return grad;
            },
            borderWidth: 2.5,
            tension: 0.3,
            fill: true,
            pointRadius: (ctx) => (ctx.dataIndex === indeksAktif ? 5.5 : 3),
            pointHoverRadius: 6,
            pointBackgroundColor: (ctx) =>
              ctx.dataIndex === indeksAktif ? '#f1f5f9' : '#0e1b2d',
            pointBorderColor: '#94a3b8',
            pointBorderWidth: 2,
          },
          {
            label: 'Prediksi (m/s)',
            data: seriPrediksi,
            borderColor: '#2dd4bf', // teal-400 putus-putus
            backgroundColor: (context) => {
              const { ctx, chartArea } = context.chart;
              if (!chartArea) return 'rgba(45, 212, 191, 0.14)';
              const grad = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
              grad.addColorStop(0, 'rgba(45, 212, 191, 0.28)');
              grad.addColorStop(1, 'rgba(45, 212, 191, 0.02)');
              return grad;
            },
            borderWidth: 2.5,
            borderDash: [6, 4],
            tension: 0.3,
            fill: true,
            pointRadius: (ctx) => {
              if (ctx.dataIndex === indeksTransisi) return 0;
              return ctx.dataIndex === indeksAktif ? 5.5 : 3.5;
            },
            pointHoverRadius: (ctx) => (ctx.dataIndex === indeksTransisi ? 0 : 6),
            pointBackgroundColor: (ctx) =>
              ctx.dataIndex === indeksAktif ? '#2dd4bf' : '#0e1b2d',
            pointBorderColor: '#2dd4bf',
            pointBorderWidth: 2,
          },
        ],
      },
    };
  }, [detailProvinsi, tanggalTerpilih]);

  const opsiGrafik = useMemo(() => {
    const indeksTransisi = indeksMulaiPrediksi > 0 ? indeksMulaiPrediksi - 1 : -1;

    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: kurangiGerak ? false : { duration: 200 },
      interaction: {
        mode: 'index',
        intersect: false,
      },
      onClick: (_event, elemen) => {
        if (elemen.length > 0) {
          const item = daftarGabungan[elemen[0].index];
          if (item?.tanggal) {
            onPilihTanggal?.(item.tanggal);
          }
        }
      },
      plugins: {
        legend: {
          display: false,
        },
        areaPembedaPrediksi: {
          indeksMulaiPrediksi,
          indeksTanggalTerpilih,
        },
        tooltip: {
          backgroundColor: '#07111e',
          borderColor: '#1e3550',
          borderWidth: 1,
          titleColor: '#f8fafc',
          bodyColor: '#cbd5e1',
          padding: 12,
          cornerRadius: 10,
          displayColors: true,
          filter: (tooltipItem) =>
            !(tooltipItem.datasetIndex === 1 && tooltipItem.dataIndex === indeksTransisi),
          callbacks: {
            title: (items) => {
              const idx = items[0]?.dataIndex;
              const entri = daftarGabungan[idx];
              if (!entri) return '';
              const status = entri.tipe === 'prediksi' ? 'Prediksi' : 'Aktual';
              return `${formatTanggalIndonesia(entri.tanggal)} (${status})`;
            },
            label: (ctx) => {
              const entri = daftarGabungan[ctx.dataIndex];
              if (!entri) return '';
              const kmj = msKeKmJam(entri.ws_ms);
              return ` Angin: ${formatAngka(entri.ws_ms, 2)} m/s (${formatAngka(kmj, 1)} km/j)`;
            },
            afterLabel: (ctx) => {
              const entri = daftarGabungan[ctx.dataIndex];
              if (!entri) return '';
              const mata = derajatKeMataAngin(entri.arah_asap_ke);
              return ` Arah asap: ${formatDerajat(entri.arah_asap_ke)}${
                mata ? ` ${mata.nama}` : ''
              }`;
            },
          },
        },
      },
      scales: {
        x: {
          grid: {
            display: false,
          },
          ticks: {
            color: '#94a3b8',
            font: {
              family: 'Inter, sans-serif',
              size: 11,
            },
            maxRotation: 0,
            autoSkip: true,
            autoSkipPadding: 14,
          },
        },
        y: {
          beginAtZero: true,
          suggestedMax: 6.5,
          grid: {
            color: 'rgba(148, 163, 184, 0.12)',
          },
          border: {
            display: false,
          },
          title: {
            display: true,
            text: 'm/s',
            color: '#94a3b8',
            font: {
              family: 'Inter, sans-serif',
              size: 11,
              weight: '600',
            },
          },
          ticks: {
            color: '#94a3b8',
            font: {
              family: 'Inter, sans-serif',
              size: 11,
            },
            callback: (val) => formatAngka(Number(val), 1),
          },
        },
      },
    };
  }, [
    daftarGabungan,
    indeksMulaiPrediksi,
    indeksTanggalTerpilih,
    kurangiGerak,
    onPilihTanggal,
  ]);

  if (!detailProvinsi || !dataGrafik) {
    return null;
  }

  return (
    <section
      aria-label={`Grafik kecepatan angin harian provinsi ${detailProvinsi.nama}`}
      className={`kartu-dashboard h-full flex flex-col ${ringkas ? 'p-3.5 gap-3' : 'p-5 sm:p-6 gap-5'}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <h2
          className={`font-semibold tracking-tight text-slate-100 ${
            ringkas ? 'text-xs sm:text-sm' : 'text-base'
          }`}
        >
          Angin &middot; {detailProvinsi.nama}
        </h2>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-[#091423] px-2.5 py-0.5 text-slate-300">
            <span className="inline-block w-4 h-0.5 bg-slate-400 rounded-full" aria-hidden="true" />
            <span>
              Aktual{' '}
              <strong className="font-semibold text-slate-100 tabular-nums">
                {formatAngka(rataAktual, 2)}
              </strong>
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-400/35 bg-teal-500/15 px-2.5 py-0.5 text-teal-200">
            <span
              className="inline-block w-4 border-t-2 border-dashed border-teal-400"
              aria-hidden="true"
            />
            <span>
              Prediksi{' '}
              <strong className="font-semibold text-teal-200 tabular-nums">
                {formatAngka(rataPrediksi, 2)}
              </strong>
            </span>
          </span>
        </div>
      </div>

      <div
        className={`relative w-full ${
          ringkas ? 'h-[210px]' : 'flex-1 min-h-[270px] sm:min-h-[320px]'
        }`}
      >
        <Line
          data={dataGrafik}
          options={opsiGrafik}
          plugins={[pluginAreaPrediksi]}
          aria-label={`Grafik garis kecepatan angin harian aktual dan prediksi untuk ${detailProvinsi.nama}`}
        />
      </div>
    </section>
  );
}
