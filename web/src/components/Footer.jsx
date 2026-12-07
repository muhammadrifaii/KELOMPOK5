/**
 * Footer ringkas bernuansa Deep Ocean berisi atribusi sumber data dan catatan perkiraan model.
 */
export default function Footer() {
  return (
    <footer className="mt-10 border-t border-slate-800/80 bg-[#050d18]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 text-xs text-slate-500">
        <p className="text-orange-400">Sumber: NASA FIRMS, BMKG, ERA5, Esri</p>
        <p className="sm:text-right">Perkiraan model, bukan peringatan resmi.</p>
      </div>
    </footer>
  );
}
