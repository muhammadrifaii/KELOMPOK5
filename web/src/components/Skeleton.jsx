/**
 * Komponen skeleton loading bernuansa Deep Ocean saat data JSON dimuat.
 */

export function SkeletonBlok({ className = '' }) {
  return (
    <div
      className={`animate-pulse rounded-lg bg-slate-800/85 ${className}`}
      aria-hidden="true"
    />
  );
}

export function SkeletonKartuStatistik() {
  return (
    <div
      className="kartu-dashboard p-5 sm:p-6 flex flex-col justify-between gap-4"
      aria-hidden="true"
    >
      <div className="flex items-center justify-between gap-3">
        <SkeletonBlok className="h-3.5 w-24" />
        <SkeletonBlok className="h-9 w-9 rounded-full shrink-0" />
      </div>

      <div className="space-y-2.5">
        <SkeletonBlok className="h-8 w-28" />
        <SkeletonBlok className="h-3.5 w-36" />
      </div>
    </div>
  );
}

export function SkeletonBarisStatistik() {
  return (
    <div role="status" aria-live="polite" aria-label="Memuat ringkasan statistik">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <SkeletonKartuStatistik />
        <SkeletonKartuStatistik />
        <SkeletonKartuStatistik />
        <SkeletonKartuStatistik />
      </div>
      <span className="sr-only">Memuat data statistik harian...</span>
    </div>
  );
}

export function SkeletonKartu({ tinggi = 'h-64', label = 'Memuat konten...' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="kartu-dashboard p-5 sm:p-6 space-y-4"
    >
      <div className="flex items-center justify-between gap-3">
        <SkeletonBlok className="h-5 w-44" />
        <SkeletonBlok className="h-9 w-9 rounded-full" />
      </div>
      <SkeletonBlok className={`w-full rounded-xl ${tinggi}`} />
      <span className="sr-only">{label}</span>
    </div>
  );
}

export default SkeletonKartuStatistik;
