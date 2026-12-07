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
import { adalahMusimKarhutla } from '../utils/statistik.js';
import { formatAngka, formatBulanIndonesia } from '../utils/format.js';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  Filler
);

// Palet pembeda 3 provinsi dengan kontras tinggi pada latar Deep Ocean Satelit
export const GAYA_SERI_PROVINSI = [
  {
    borderColor: '#2dd4bf', // teal-400
    backgroundColor: 'rgba(45, 212, 191, 0.14)',
    borderDash: [],
    pointStyle: 'circle',
    labelPola: 'Garis solid',
    kelasGaris: 'border-t-2 border-solid border-teal-400',
    kelasChip: 'border-teal-400/75 bg-teal-500/15 text-teal-200',
    kelasTitik: 'bg-teal-400',
  },
  {
    borderColor: '#fb923c', // orange-400
    backgroundColor: 'rgba(251, 146, 60, 0.14)',
    borderDash: [6, 4],
    pointStyle: 'rect',
    labelPola: 'Garis putus-putus',
    kelasGaris: 'border-t-2 border-dashed border-orange-400',
    kelasChip: 'border-orange-400/75 bg-orange-500/15 text-orange-200',
    kelasTitik: 'bg-orange-400',
  },
  {
    borderColor: '#cbd5e1', // slate-300
    backgroundColor: 'rgba(203, 213, 225, 0.12)',
    borderDash: [2, 3],
    pointStyle: 'triangle',
    labelPola: 'Garis titik-titik',
    kelasGaris: 'border-t-2 border-dotted border-slate-300',
    kelasChip: 'border-slate-400/75 bg-slate-500/20 text-slate-100',
    kelasTitik: 'bg-slate-300',
  },
];

/**
 * Plugin Chart.js untuk menyorot musim puncak Karhutla (Juli–Oktober) pada tema Deep Ocean.
 */
const pluginSorotanMusiman = {
  id: 'sorotanMusimanJulOkt',
  beforeDatasetsDraw(chart, _args, opsi) {
    const { daftarBulan = [], aktif = true } = opsi || {};
    if (!aktif || daftarBulan.length === 0) return;

    const {
      ctx,
      chartArea: { top, bottom, left, right },
      scales: { x },
    } = chart;

    if (!x) return;

    const rentang = [];
    let awal = null;
    for (let i = 0; i < daftarBulan.length; i += 1) {
      if (adalahMusimKarhutla(daftarBulan[i])) {
        if (awal === null) awal = i;
      } else if (awal !== null) {
        rentang.push([awal, i - 1]);
        awal = null;
      }
    }
    if (awal !== null) {
      rentang.push([awal, daftarBulan.length - 1]);
    }

    const langkahPx =
      daftarBulan.length > 1
        ? Math.abs(x.getPixelForValue(1) - x.getPixelForValue(0))
        : 24;
    const setengahLangkah = langkahPx / 2;

    ctx.save();
    for (const [indeksMulai, indeksAkhir] of rentang) {
      const xKiri = Math.max(left, x.getPixelForValue(indeksMulai) - setengahLangkah);
      const xKanan = Math.min(right, x.getPixelForValue(indeksAkhir) + setengahLangkah);
      const lebar = xKanan - xKiri;
      if (lebar <= 0) continue;

      ctx.fillStyle = 'rgba(251, 146, 60, 0.13)';
      ctx.fillRect(xKiri, top, lebar, bottom - top);

      ctx.fillStyle = 'rgba(251, 146, 60, 0.65)';
      ctx.fillRect(xKiri, top, lebar, 2);

      if (lebar >= 44) {
        ctx.fillStyle = '#fdba74';
        ctx.font = '600 10px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText('Jul–Okt', xKiri + lebar / 2, top + 6);
      }
    }
    ctx.restore();
  },
};

export default function GrafikRiwayat({
  provinsiTerpilihObj = [],
  metrikInfo,
  filterTahun = 'semua',
  sorotMusiman = true,
}) {
  const kurangiGerak =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const { daftarBulan, dataGrafik } = useMemo(() => {
    if (!Array.isArray(provinsiTerpilihObj) || provinsiTerpilihObj.length === 0 || !metrikInfo) {
      return { daftarBulan: [], dataGrafik: null };
    }

    const himpunanBulan = new Set();
    for (const prov of provinsiTerpilihObj) {
      for (const item of prov.data ?? []) {
        if (!item?.bulan) continue;
        if (filterTahun !== 'semua' && !item.bulan.startsWith(`${filterTahun}-`)) continue;
        himpunanBulan.add(item.bulan);
      }
    }

    const bulanUrut = Array.from(himpunanBulan).sort((a, b) => a.localeCompare(b));

    const datasets = provinsiTerpilihObj.map((prov, indeks) => {
      const gaya = GAYA_SERI_PROVINSI[indeks % GAYA_SERI_PROVINSI.length];
      const petaNilai = new Map((prov.data ?? []).map((item) => [item.bulan, item[metrikInfo.kunci]]));

      return {
        label: prov.nama,
        data: bulanUrut.map((b) => {
          const v = petaNilai.get(b);
          return typeof v === 'number' && Number.isFinite(v) ? v : null;
        }),
        borderColor: gaya.borderColor,
        backgroundColor: gaya.backgroundColor,
        borderWidth: 2.25,
        borderDash: gaya.borderDash,
        pointStyle: gaya.pointStyle,
        tension: 0.25,
        fill: provinsiTerpilihObj.length === 1,
        pointRadius: bulanUrut.length > 24 ? 2 : 3.5,
        pointHoverRadius: 6,
        pointBackgroundColor: '#0e1b2d',
        pointBorderColor: gaya.borderColor,
        pointBorderWidth: 1.75,
      };
    });

    return {
      daftarBulan: bulanUrut,
      dataGrafik: {
        labels: bulanUrut.map((b) => formatBulanIndonesia(b)),
        datasets,
      },
    };
  }, [provinsiTerpilihObj, metrikInfo, filterTahun]);

  const opsiGrafik = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      animation: kurangiGerak ? false : { duration: 200 },
      interaction: {
        mode: 'index',
        intersect: false,
      },
      plugins: {
        legend: {
          display: false,
        },
        sorotanMusimanJulOkt: {
          daftarBulan,
          aktif: sorotMusiman,
        },
        tooltip: {
          backgroundColor: '#07111e',
          borderColor: '#1e3550',
          borderWidth: 1,
          titleColor: '#f8fafc',
          bodyColor: '#cbd5e1',
          padding: 12,
          cornerRadius: 10,
          callbacks: {
            title: (items) => {
              const idx = items[0]?.dataIndex;
              const bulan = daftarBulan[idx];
              if (!bulan) return '';
              const labelMusim = adalahMusimKarhutla(bulan) ? ' · Jul–Okt' : '';
              return `${formatBulanIndonesia(bulan, { panjang: true })}${labelMusim}`;
            },
            label: (ctx) => {
              const nilai = ctx.parsed?.y;
              return ` ${ctx.dataset.label}: ${formatAngka(nilai, metrikInfo?.desimal ?? 1)} ${
                metrikInfo?.satuan ?? ''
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
            autoSkipPadding: 18,
          },
        },
        y: {
          beginAtZero: true,
          grid: {
            color: 'rgba(148, 163, 184, 0.12)',
          },
          border: {
            display: false,
          },
          title: {
            display: true,
            text: `${metrikInfo?.label ?? ''} (${metrikInfo?.satuan ?? ''})`,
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
            callback: (val) => formatAngka(Number(val), metrikInfo?.desimalSumbu ?? 0),
          },
        },
      },
    }),
    [daftarBulan, kurangiGerak, metrikInfo, sorotMusiman]
  );

  if (!dataGrafik || daftarBulan.length === 0) {
    return (
      <div className="h-72 rounded-xl border border-dashed border-slate-700 bg-[#091423] flex items-center justify-center text-center p-6">
        <p className="text-sm text-slate-400">Pilih minimal 1 provinsi.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300">
        <div className="flex flex-wrap items-center gap-4">
          {provinsiTerpilihObj.map((prov, indeks) => {
            const gaya = GAYA_SERI_PROVINSI[indeks % GAYA_SERI_PROVINSI.length];
            return (
              <span key={prov.id} className="inline-flex items-center gap-2 font-medium text-slate-100">
                <span className={`inline-block w-6 ${gaya.kelasGaris}`} aria-hidden="true" />
                <span>{prov.nama}</span>
              </span>
            );
          })}
        </div>

        {sorotMusiman && (
          <span className="inline-flex items-center gap-2 text-orange-300 font-medium">
            <span
              className="inline-block h-3 w-5 rounded-xs bg-orange-400/20 border-t-2 border-orange-400/80"
              aria-hidden="true"
            />
            <span>Jul–Okt</span>
          </span>
        )}
      </div>

      <div className="relative h-[300px] sm:h-[360px] w-full">
        <Line
          data={dataGrafik}
          options={opsiGrafik}
          plugins={[pluginSorotanMusiman]}
          aria-label={`Grafik riwayat bulanan ${metrikInfo?.label} untuk ${provinsiTerpilihObj
            .map((p) => p.nama)
            .join(', ')}`}
        />
      </div>
    </div>
  );
}
