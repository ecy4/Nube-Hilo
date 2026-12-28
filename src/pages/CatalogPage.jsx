import { ArrowDownRight, SlidersHorizontal, Sparkles, Tag } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import SearchAutocomplete from '../components/SearchAutocomplete';
import { useAuth } from '../context/AuthContext';
import { HERO_EDITORIAL_IMAGE, POPULAR_SEARCH_TAGS, PRODUCT_CATEGORIES } from '../data/mockProducts';
import { getProducts } from '../services/productService';
import { formatPrice } from '../utils/formatters';
import { matchesProductSearch } from '../utils/search';

const DEFAULT_MAX_PRICE = 350000;

export default function CatalogPage({ autoFocusSearch = false }) {
  const { isAdmin } = useAuth();
  const [products, setProducts] = useState([]);
  const [source, setSource] = useState('supabase');
  const [loading, setLoading] = useState(true);

  const [searchParams, setSearchParams] = useSearchParams();
  const searchInputRef = useRef(null);
  const catalogSectionRef = useRef(null);

  // Estado derivado de la URL para sincronización real con botones Atrás / Adelante
  const search = searchParams.get('q') || '';
  const activeTag = searchParams.get('tag') || '';
  const category = PRODUCT_CATEGORIES.includes(searchParams.get('category'))
    ? searchParams.get('category')
    : 'Todas';
  const sortBy = ['featured', 'price-asc', 'price-desc'].includes(searchParams.get('sort'))
    ? searchParams.get('sort')
    : 'featured';
  const rawMax = Number(searchParams.get('max'));
  const maxPrice = Number.isFinite(rawMax) && rawMax >= 50000 ? rawMax : DEFAULT_MAX_PRICE;

  useEffect(() => {
    let active = true;
    getProducts().then(({ data, source: dataSource }) => {
      if (!active) return;
      setProducts(data);
      setSource(dataSource);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (autoFocusSearch && searchInputRef.current) {
      searchInputRef.current.focus();
      catalogSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [autoFocusSearch]);

  function updateQueryParam(updates, { replace = false } = {}) {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, value]) => {
      const isDefault =
        value === '' ||
        value == null ||
        (key === 'category' && value === 'Todas') ||
        (key === 'sort' && value === 'featured') ||
        (key === 'max' && Number(value) === DEFAULT_MAX_PRICE);

      if (isDefault) {
        next.delete(key);
      } else {
        next.set(key, String(value));
      }
    });
    setSearchParams(next, { replace });
  }

  function handleResetFilters() {
    setSearchParams({}, { replace: false });
  }

  function scrollToCatalog() {
    catalogSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  const filteredProducts = useMemo(() => {
    const list = products.filter((p) => {
      const matchesQueryAndTag = matchesProductSearch(p, search, activeTag);
      const matchesCategory = category === 'Todas' || p.category === category;
      const matchesPrice = Number(p.price) <= maxPrice;

      return matchesQueryAndTag && matchesCategory && matchesPrice;
    });

    if (sortBy === 'price-asc') {
      return [...list].sort((a, b) => Number(a.price) - Number(b.price));
    }
    if (sortBy === 'price-desc') {
      return [...list].sort((a, b) => Number(b.price) - Number(a.price));
    }
    return list;
  }, [products, search, activeTag, category, maxPrice, sortBy]);

  const hasActiveFilters =
    Boolean(search) ||
    Boolean(activeTag) ||
    category !== 'Todas' ||
    sortBy !== 'featured' ||
    maxPrice !== DEFAULT_MAX_PRICE;

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8 lg:px-10 xl:px-12">
      {/* Hero editorial dividido */}
      <section className="overflow-hidden rounded-[28px] border border-[#E5E5E0] bg-white shadow-[0_1px_3px_rgba(45,45,45,0.03)]">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Columna editorial izquierda */}
          <div className="flex flex-col justify-between p-6 sm:p-10 lg:col-span-6 lg:p-12 xl:p-16">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-1 text-[11px] font-medium uppercase tracking-[0.16em] text-[#2D2D2D]/80">
                <Sparkles className="h-3.5 w-3.5 text-[#9CAF88]" />
                Colección Esencial 2026
              </span>

              <h1 className="mt-5 text-3xl font-semibold tracking-tight text-[#2D2D2D] sm:text-5xl sm:leading-[1.1] xl:text-[54px]">
                Siluetas serenas para vestir todos los días.
              </h1>

              <p className="mt-5 max-w-xl text-sm leading-relaxed text-[#2D2D2D]/68 sm:text-base">
                Prendas confeccionadas en fibras naturales con paleta neutra, cortes limpios y
                texturas atemporales. Diseñadas para combinar sin esfuerzo y acompañarte por años.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <button
                  type="button"
                  onClick={scrollToCatalog}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#2D2D2D] px-6 py-3 text-xs font-medium tracking-wide text-[#FAF9F6] transition-all hover:bg-[#2D2D2D]/90"
                >
                  Explorar colección
                  <ArrowDownRight className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    updateQueryParam({ category: 'Abrigos' });
                    scrollToCatalog();
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[#D4C5B9] bg-[#FAF9F6] px-5 py-3 text-xs font-medium text-[#2D2D2D] transition-colors hover:border-[#2D2D2D] hover:bg-white"
                >
                  Ver abrigos &amp; capas
                </button>
              </div>
            </div>

            <div className="mt-8 grid grid-cols-3 gap-3 border-t border-[#E5E5E0]/80 pt-6 text-xs sm:mt-10 sm:gap-4">
              <div>
                <p className="font-semibold text-[#2D2D2D]">100% Fibras</p>
                <p className="mt-0.5 text-[#2D2D2D]/55">Lino y algodón</p>
              </div>
              <div>
                <p className="font-semibold text-[#2D2D2D]">Envío Gratis</p>
                <p className="mt-0.5 text-[#2D2D2D]/55">Desde $150.000</p>
              </div>
              <div>
                <p className="font-semibold text-[#2D2D2D]">Entrega Exacta</p>
                <p className="mt-0.5 text-[#2D2D2D]/55">Pin en mapa</p>
              </div>
            </div>
          </div>

          {/* Columna fotográfica editorial derecha */}
          <div className="relative min-h-[280px] bg-[#FAF9F6] sm:min-h-[380px] lg:col-span-6 lg:min-h-[500px]">
            <img
              src={HERO_EDITORIAL_IMAGE}
              alt="Colección minimalista Nube & Hilo en tonos neutros"
              className="h-full w-full object-cover object-center"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#2D2D2D]/20 via-transparent to-transparent lg:bg-gradient-to-r lg:from-white/15 lg:via-transparent lg:to-transparent" />
            <div className="absolute bottom-5 left-5 right-5 flex items-center justify-between rounded-2xl border border-white/60 bg-white/88 px-4 py-3 backdrop-blur-md">
              <div>
                <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#2D2D2D]/55">
                  Cápsula Neutros
                </p>
                <p className="text-xs font-semibold text-[#2D2D2D]">
                  Arena • Crema • Salvia • Carbón
                </p>
              </div>
              <div className="flex items-center -space-x-1">
                {['#FAF9F6', '#D4C5B9', '#9CAF88', '#2D2D2D'].map((hex) => (
                  <span
                    key={hex}
                    className="h-4 w-4 rounded-full border border-white shadow-xs"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {source === 'unconfigured' && (
        <div className="mt-6 rounded-2xl border border-[#D4C5B9]/70 bg-[#D4C5B9]/15 px-4 py-3 text-xs text-[#2D2D2D]/80">
          Mostrando catálogo editorial de demostración. Configura tu archivo <code>.env</code> y
          ejecuta <code>supabase/schema.sql</code> para conectar tu inventario real de Supabase.
        </div>
      )}

      {source === 'empty' && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D4C5B9]/70 bg-[#D4C5B9]/15 px-4 py-3 text-xs text-[#2D2D2D]/80">
          <span>
            Supabase está conectado correctamente, pero tu tabla <code>products</code> aún está
            vacía. Mostrando prendas de demostración hasta que cargues tu inventario real.
          </span>
          {isAdmin && (
            <Link
              to="/admin?tab=products"
              className="rounded-full bg-[#2D2D2D] px-3.5 py-1.5 text-[11px] font-medium text-[#FAF9F6] hover:bg-[#2D2D2D]/90"
            >
              Agregar prendas
            </Link>
          )}
        </div>
      )}

      {source === 'error' && (
        <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          No pudimos consultar la tabla <code>products</code> en Supabase. Verifica que hayas
          ejecutado <code>supabase/migration_update.sql</code> y las políticas RLS. Mostrando
          catálogo de respaldo.
        </div>
      )}

      {/* Barra de búsqueda y filtros sincronizados con la URL */}
      <section
        id="catalogo"
        ref={catalogSectionRef}
        className="mt-8 scroll-mt-20 space-y-4 rounded-3xl border border-[#E5E5E0] bg-white p-4 sm:mt-10 sm:p-6"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
          {/* Buscador con autocompletado e historial */}
          <div className="flex-1">
            <SearchAutocomplete
              products={products}
              value={search}
              onChange={(val) => updateQueryParam({ q: val }, { replace: true })}
              onSubmitQuery={(val) => updateQueryParam({ q: val }, { replace: false })}
              onSelectTag={(tag) =>
                updateQueryParam({ tag: activeTag === tag ? '' : tag }, { replace: false })
              }
              inputRef={searchInputRef}
            />
          </div>

          {/* Precio máximo y orden apilados en móvil */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between lg:justify-end">
            <div className="flex items-center justify-between gap-3 rounded-full border border-[#E5E5E0]/70 bg-[#FAF9F6] px-4 py-2 sm:border-0 sm:bg-transparent sm:p-0">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-[#2D2D2D]/50" />
                <label className="text-xs text-[#2D2D2D]/70 whitespace-nowrap">
                  Hasta <strong className="text-[#2D2D2D]">{formatPrice(maxPrice)}</strong>
                </label>
              </div>
              <input
                type="range"
                min={50000}
                max={400000}
                step={10000}
                value={maxPrice}
                onChange={(e) => updateQueryParam({ max: Number(e.target.value) })}
                className="w-28 accent-[#2D2D2D] sm:w-32"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => updateQueryParam({ sort: e.target.value })}
              className="min-h-[42px] w-full rounded-full border border-[#E5E5E0] bg-[#FAF9F6] px-4 py-2 text-xs font-medium text-[#2D2D2D] focus:border-[#2D2D2D] focus:outline-none sm:w-auto"
            >
              <option value="featured">Destacados</option>
              <option value="price-asc">Precio: menor a mayor</option>
              <option value="price-desc">Precio: mayor a menor</option>
            </select>
          </div>
        </div>

        {/* Chips rápidos de etiquetas populares */}
        <div className="flex flex-nowrap items-center gap-2 overflow-x-auto whitespace-nowrap pb-1 no-scrollbar sm:flex-wrap sm:overflow-visible sm:pb-0">
          <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[#2D2D2D]/50">
            <Tag className="h-3 w-3 text-[#9CAF88]" />
            Populares:
          </span>
          {POPULAR_SEARCH_TAGS.map(({ label, tag }) => {
            const selected = activeTag === tag;
            return (
              <button
                key={tag}
                type="button"
                onClick={() => updateQueryParam({ tag: selected ? '' : tag })}
                className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-medium transition-all ${
                  selected
                    ? 'border-[#9CAF88] bg-[#9CAF88]/25 text-[#2D2D2D]'
                    : 'border-[#E5E5E0]/80 bg-white text-[#2D2D2D]/70 hover:border-[#D4C5B9] hover:text-[#2D2D2D]'
                }`}
              >
                #{label}
              </button>
            );
          })}
        </div>

        {/* Categorías con scroll horizontal en móvil y contador */}
        <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-nowrap gap-2 overflow-x-auto whitespace-nowrap pb-1 no-scrollbar sm:flex-wrap sm:overflow-visible sm:pb-0">
            {PRODUCT_CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => updateQueryParam({ category: cat })}
                  className={`shrink-0 rounded-full px-4 py-2 text-xs font-medium transition-all ${
                    active
                      ? 'bg-[#2D2D2D] text-[#FAF9F6]'
                      : 'border border-[#E5E5E0] bg-[#FAF9F6] text-[#2D2D2D]/75 hover:border-[#D4C5B9] hover:text-[#2D2D2D]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="flex shrink-0 items-center justify-between gap-3 text-xs text-[#2D2D2D]/55 sm:justify-end">
            <span>
              {filteredProducts.length}{' '}
              {filteredProducts.length === 1 ? 'prenda' : 'prendas'}
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="font-medium text-[#2D2D2D] underline underline-offset-4 hover:text-[#9CAF88]"
              >
                Restablecer
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Grid de productos: 1 col móvil, 2 tablet, 3 desktop, 4 pantallas grandes */}
      <section className="mt-8">
        {loading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6 xl:grid-cols-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div
                key={i}
                className="h-[480px] animate-pulse rounded-3xl border border-[#E5E5E0] bg-white"
              />
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="rounded-3xl border border-[#E5E5E0] bg-white py-16 text-center">
            <p className="text-base font-medium text-[#2D2D2D]">
              No encontramos prendas con esos filtros
            </p>
            <p className="mt-1 text-xs text-[#2D2D2D]/60">
              Intenta ampliar el rango de precio o cambiar de categoría.
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-5 min-h-[44px] rounded-full border border-[#2D2D2D] px-5 py-2 text-xs font-medium text-[#2D2D2D] transition-colors hover:bg-[#2D2D2D] hover:text-[#FAF9F6]"
            >
              Limpiar filtros
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6 xl:grid-cols-4">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
