import { ArrowLeft, Compass, Search } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <section className="mx-auto flex min-h-[72vh] max-w-2xl flex-col items-center justify-center px-4 py-16 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[#E5E5E0] bg-white shadow-xs">
        <Compass className="h-7 w-7 text-[#9CAF88]" />
      </div>

      <p className="mt-6 text-xs font-medium uppercase tracking-[0.22em] text-[#2D2D2D]/50">
        Error 404
      </p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#2D2D2D] sm:text-4xl">
        Prenda o página no encontrada
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-[#2D2D2D]/65">
        La ruta que buscas no existe o la prenda ya no está disponible en nuestra colección actual.
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-full bg-[#2D2D2D] px-6 py-3 text-xs font-medium text-[#FAF9F6] transition-colors hover:bg-[#2D2D2D]/90"
        >
          <ArrowLeft className="h-4 w-4" />
          Volver al inicio
        </Link>
        <Link
          to="/search"
          className="inline-flex items-center gap-2 rounded-full border border-[#E5E5E0] bg-white px-6 py-3 text-xs font-medium text-[#2D2D2D] transition-colors hover:border-[#2D2D2D]"
        >
          <Search className="h-4 w-4" />
          Buscar en el catálogo
        </Link>
      </div>
    </section>
  );
}
