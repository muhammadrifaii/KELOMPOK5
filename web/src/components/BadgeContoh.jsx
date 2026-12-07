import { Info } from 'lucide-react';

/**
 * Penanda visual yang jelas ketika prediksi.json masih menggunakan data contoh ("contoh": true).
 */
export default function BadgeContoh({ aktif, catatan = '' }) {
  if (!aktif) return null;

  return (
    <span
      role="status"
      title={catatan || 'Menggunakan data contoh'}
      className="inline-flex items-center gap-1 rounded-md border border-amber-400/35 bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-200"
    >
      <Info className="h-3 w-3 text-amber-300 shrink-0" aria-hidden="true" />
      <span>Data contoh</span>
    </span>
  );
}
