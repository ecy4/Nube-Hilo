const CURRENT_YEAR = new Date().getFullYear();

export default function Footer() {
  return (
    <footer className="mt-20 border-t border-[#E5E5E0] bg-white">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col items-center justify-between gap-4 px-4 py-10 text-center sm:flex-row sm:px-6 sm:text-left lg:px-10 xl:px-12">
        <div>
          <p className="text-sm font-semibold tracking-tight text-[#2D2D2D]">Nube &amp; Hilo</p>
          <p className="mt-1 text-xs text-[#2D2D2D]/60">
            Prendas esenciales diseñadas con calma, fibras naturales y siluetas atemporales.
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-[#2D2D2D]/60">
          <span>Envío gratis desde $150.000</span>
          <span>•</span>
          <span>© {CURRENT_YEAR} Nube &amp; Hilo</span>
        </div>
      </div>
    </footer>
  );
}
