import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { useMap } from 'react-leaflet';
import { arahKeVektorLayar, hitungTitikTujuan } from '../utils/arah.js';

/**
 * Membuat sprite kepulan asap lembut (offscreen canvas 128x128) dengan beberapa gumpalan
 * gradien radial asimetris agar aliran asap tampak organik.
 * @param {string} warnaInti - RGB tanpa alpha
 * @param {string} warnaTepi - RGB tanpa alpha
 */
function buatSpriteKepulan(warnaInti, warnaTepi) {
  const ukuran = 128;
  const kanvas = document.createElement('canvas');
  kanvas.width = ukuran;
  kanvas.height = ukuran;
  const ctx = kanvas.getContext('2d');
  if (!ctx) return kanvas;

  const gumpalan = [
    { x: 64, y: 64, r: 58, alpha: 0.34 },
    { x: 50, y: 58, r: 40, alpha: 0.28 },
    { x: 78, y: 68, r: 38, alpha: 0.26 },
    { x: 62, y: 49, r: 34, alpha: 0.24 },
    { x: 56, y: 76, r: 30, alpha: 0.2 },
  ];

  for (const g of gumpalan) {
    const grad = ctx.createRadialGradient(g.x, g.y, 2, g.x, g.y, g.r);
    grad.addColorStop(0, `rgba(${warnaInti}, ${g.alpha})`);
    grad.addColorStop(0.42, `rgba(${warnaTepi}, ${g.alpha * 0.65})`);
    grad.addColorStop(0.78, `rgba(${warnaTepi}, ${g.alpha * 0.2})`);
    grad.addColorStop(1, `rgba(${warnaTepi}, 0)`);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2);
    ctx.fill();
  }

  return kanvas;
}

/**
 * Membangun daftar sumber aliran asap berdasarkan arah_asap_ke dan kecepatan angin ws_ms.
 * Saat modePadat aktif (banyak kabupaten tampil bersamaan), ukuran kepulan dibuat lebih ringkas.
 */
function susunSumberAsap(daftarWilayah, wilayahTerpilih, modePeta, modePadat) {
  const daftarSumber = [];
  const modeGelap = modePeta !== 'terang';

  for (const w of daftarWilayah) {
    if (typeof w.lat !== 'number' || typeof w.lon !== 'number') continue;
    const vektor = arahKeVektorLayar(w.arah_asap_ke);
    if (!vektor) continue;

    const terpilih = w.id === wilayahTerpilih;
    const ws = typeof w.ws_ms === 'number' && Number.isFinite(w.ws_ms) ? Math.max(0.8, w.ws_ms) : 2.5;

    daftarSumber.push({
      lat: w.lat,
      lon: w.lon,
      vx: vektor.vx,
      vy: vektor.vy,
      ws,
      panjangDasarPx: modePadat && !terpilih ? 28 + ws * 10 : 50 + ws * 16,
      jumlahPartikel: terpilih ? 22 : modePadat ? 9 : 16,
      opasitasDasar: terpilih
        ? modeGelap
          ? 0.62
          : 0.56
        : modePadat
          ? modeGelap
            ? 0.34
            : 0.3
          : modeGelap
            ? 0.42
            : 0.38,
      skalaUkuran: terpilih ? 1.15 : modePadat ? 0.68 : 0.94,
      faseAwal: ((w.lat * 19.7 + w.lon * 7.3) % 1 + 1) % 1,
    });
  }

  return daftarSumber;
}

/**
 * Lapisan kanvas HTML5 di atas peta Leaflet yang merender animasi kepulan aliran asap
 * mengikuti arah_asap_ke dan ws_ms. Menghormati prefers-reduced-motion.
 */
export default function LapisanAsapCanvas({
  daftarWilayah = [],
  provinsiTerpilih,
  modePeta = 'satelit',
  modePadat = false,
  aktif = true,
}) {
  const map = useMap();
  const sumberRef = useRef([]);

  useEffect(() => {
    sumberRef.current = susunSumberAsap(daftarWilayah, provinsiTerpilih, modePeta, modePadat);
  }, [daftarWilayah, provinsiTerpilih, modePeta, modePadat]);

  useEffect(() => {
    if (!aktif) return undefined;

    const overlayPane = map.getPanes().overlayPane;
    if (!overlayPane) return undefined;

    const kanvas = document.createElement('canvas');
    kanvas.style.pointerEvents = 'none';
    kanvas.style.position = 'absolute';
    kanvas.style.top = '0';
    kanvas.style.left = '0';
    kanvas.style.zIndex = '450';
    overlayPane.appendChild(kanvas);

    const ctx = kanvas.getContext('2d');
    if (!ctx) {
      kanvas.remove();
      return undefined;
    }

    const modeGelap = modePeta !== 'terang';
    const spriteKabutTeal = modeGelap
      ? buatSpriteKepulan('94, 234, 212', '45, 212, 191')   // kabut aliran asap toska cerah di peta satelit/gelap
      : buatSpriteKepulan('15, 118, 110', '64, 160, 152');  // kabut aliran asap toska di peta terang

    const kurangiGerak =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let sedangZoom = false;
    let rafId = null;
    let waktuAnimasi = 0;
    let stempelTerakhir = performance.now();

    const sesuaikanUkuran = () => {
      const ukuran = map.getSize();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      kanvas.width = Math.max(1, Math.round(ukuran.x * dpr));
      kanvas.height = Math.max(1, Math.round(ukuran.y * dpr));
      kanvas.style.width = `${ukuran.x}px`;
      kanvas.style.height = `${ukuran.y}px`;
      const pojokKiriAtas = map.containerPointToLayerPoint([0, 0]);
      L.DomUtil.setPosition(kanvas, pojokKiriAtas);
    };

    const gambarSatuBingkai = (waktuDetik) => {
      if (sedangZoom) return;

      const ukuran = map.getSize();
      const pojokKiriAtas = map.containerPointToLayerPoint([0, 0]);
      L.DomUtil.setPosition(kanvas, pojokKiriAtas);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, ukuran.x, ukuran.y);

      const daftarSumber = sumberRef.current;
      if (!daftarSumber || daftarSumber.length === 0) return;

      const pusat = map.getCenter();
      const titikAcuan = hitungTitikTujuan(pusat.lat, pusat.lng, 90, 20);
      let pikselPerKm = 0.32;
      if (titikAcuan) {
        const p1 = map.latLngToContainerPoint(pusat);
        const p2 = map.latLngToContainerPoint(titikAcuan);
        pikselPerKm = Math.max(0.18, Math.hypot(p2.x - p1.x, p2.y - p1.y) / 20);
      }
      const faktorZoom = Math.min(2.8, Math.max(0.75, Math.pow(pikselPerKm / 0.32, 0.68)));

      for (const sumber of daftarSumber) {
        const asalPx = map.latLngToContainerPoint([sumber.lat, sumber.lon]);
        const panjangPx = Math.min(340, sumber.panjangDasarPx * faktorZoom);

        const margin = panjangPx + 120;
        if (
          asalPx.x < -margin ||
          asalPx.x > ukuran.x + margin ||
          asalPx.y < -margin ||
          asalPx.y > ukuran.y + margin
        ) {
          continue;
        }

        const perpX = -sumber.vy;
        const perpY = sumber.vx;
        const laju = 0.15 + sumber.ws * 0.036;
        const jumlah = sumber.jumlahPartikel;

        for (let i = 0; i < jumlah; i += 1) {
          const fraksiDasar = (i / jumlah + sumber.faseAwal) % 1;
          const t = kurangiGerak ? fraksiDasar : (fraksiDasar + waktuDetik * laju) % 1;
          const jarakT = panjangPx * Math.pow(t, 0.9);

          const benih = i * 2.39996 + sumber.faseAwal * 17.3;
          const amplitudo = (4 + panjangPx * 0.16) * Math.pow(t, 1.15);
          const goyang =
            Math.sin(t * 5.6 + benih) * amplitudo * 0.65 +
            Math.cos(benih * 1.9 + waktuDetik * 0.45) * amplitudo * 0.38;

          const x = asalPx.x + sumber.vx * jarakT + perpX * goyang;
          const y = asalPx.y + sumber.vy * jarakT + perpY * goyang;

          const radiusDasarPx = Math.max(11, Math.min(32, 15.5 * faktorZoom));
          const radius =
            radiusDasarPx *
            sumber.skalaUkuran *
            (0.46 + t * 2.25) *
            (0.88 + 0.24 * Math.sin(benih));

          let kurvaAlpha;
          if (t < 0.12) {
            kurvaAlpha = t / 0.12;
          } else {
            kurvaAlpha = Math.pow(1 - (t - 0.12) / 0.88, 1.3);
          }

          const alpha = sumber.opasitasDasar * kurvaAlpha;
          if (alpha <= 0.01) continue;

          const sudutPutar = benih + t * 1.25;
          ctx.save();
          ctx.globalAlpha = Math.min(1, alpha);
          ctx.translate(x, y);
          ctx.rotate(sudutPutar);
          ctx.drawImage(spriteKabutTeal, -radius, -radius, radius * 2, radius * 2);
          ctx.restore();
        }
      }
    };

    const loop = (sekarang) => {
      if (!document.hidden) {
        const dt = Math.min(0.08, (sekarang - stempelTerakhir) / 1000);
        waktuAnimasi += dt;
        gambarSatuBingkai(waktuAnimasi);
      }
      stempelTerakhir = sekarang;

      if (!kurangiGerak) {
        rafId = window.requestAnimationFrame(loop);
      }
    };

    const onZoomStart = () => {
      sedangZoom = true;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, kanvas.width, kanvas.height);
    };

    const onZoomEnd = () => {
      sedangZoom = false;
      sesuaikanUkuran();
      gambarSatuBingkai(waktuAnimasi);
    };

    const onMoveOrResize = () => {
      sesuaikanUkuran();
      gambarSatuBingkai(waktuAnimasi);
    };

    sesuaikanUkuran();
    map.on('zoomstart', onZoomStart);
    map.on('zoomend', onZoomEnd);
    map.on('move', onMoveOrResize);
    map.on('resize', onMoveOrResize);

    if (kurangiGerak) {
      gambarSatuBingkai(0);
    } else {
      stempelTerakhir = performance.now();
      rafId = window.requestAnimationFrame(loop);
    }

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      map.off('zoomstart', onZoomStart);
      map.off('zoomend', onZoomEnd);
      map.off('move', onMoveOrResize);
      map.off('resize', onMoveOrResize);
      kanvas.remove();
    };
  }, [map, aktif, modePeta]);

  useEffect(() => {
    const kurangiGerak =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (aktif && kurangiGerak) {
      map.fire('move');
    }
  }, [map, aktif, modePeta, modePadat, daftarWilayah, provinsiTerpilih]);

  return null;
}
