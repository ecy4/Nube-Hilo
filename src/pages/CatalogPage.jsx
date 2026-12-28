import { Search, SlidersHorizontal, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import ProductCard from '../components/ProductCard';
import { PRODUCT_CATEGORIES } from '../data/mockProducts';
import { getProducts } from '../services/productService';
import { formatPrice } from '../utils/formatters';

export default function CatalogPage() {
  const [products, setProducts] = useState([]);
  const [source, setSource] = useState('supabase');
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Todas');
  const [maxPrice, setMaxPrice] = useState(350000);
  const [sortBy, setSortBy] = useState('featured');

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

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    const list = products.filter((p) => {
      const matchesQuery =
        !query ||
        p.name.toLowerCase().includes(query) ||
        (p.description || '').toLowerCase().includes(query) ||
        p.category.toLowerCase().includes(query);

      const matchesCategory = category === 'Todas' || p.category === category;
      const matchesPrice = Number(p.price) <= maxPrice;

      return matchesQuery && matchesCategory && matchesPrice;
    });

    if (sortBy === 'price-asc') {
      return [...list].sort((a, b) => Number(a.price) - Number(b.price));
    }
    if (sortBy === 'price-desc') {
      return [...list].sort((a, b) => Number(b.price) - Number(a.price));
    }
    return list;
  }, [products, search, category, maxPrice, sortBy]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Hero minimalista */}
      <section className="relative overflow-hidden rounded-3xl border border-[#E5E5E0] bg-white px-6 py-12 sm:px-12 sm:py-16">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D4C5B9]/30 px-3 py-1 text-xs font-medium text-[#2D2D2D]">
            <Sparkles className="h-3.5 w-3.5 text-[#9CAF88]" />
            Nueva Colección Esencial
          </span>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-[#2D2D2D] sm:text-5xl">
            Siluetas serenas para vestir todos los días.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-[#2D2D2D]/70 sm:text-base">
            Prendas confeccionadas en fibras naturales con tonos neutros y cortes atemporales.
            Diseñadas para durar y combinar sin esfuerzo.
          </p>
        </div>

        <div className="pointer-events-none absolute -right-12 -top-12 h-64 w-64 rounded-full bg-[#D4C5B9]/20 blur-3xl" />
        <div className="pointer-events-none absolute bottom-0 right-16 h-48 w-48 rounded-full bg-[#9CAF88]/20 blur-3xl" />
      </section>

      {source === 'mock' && (
        <div className="mt-6 rounded-2xl border border-[#D4C5B9] bg-[#D4C5B9]/15 px-4 py-3 text-xs text-[#2D2D2D]/80">
          Mostrando catálogo de demostración. Configura tu archivo <code>.env</code> y ejecuta{' '}
          <code>supabase/schema.sql</code> para conectar tu inventario real de Supabase.
        </div>
      )}

      {/* Barra de búsqueda y filtros */}
      <section className="mt-8 space-y-4 rounded-2xl border border-[#E5E5E0] bg-white p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          {/* Buscador */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#2D2D2D]/45" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar camisas, lino, abrigos..."
              className="w-full rounded-full border border-[#E5E5E0] bg-[#FAF9F6] py-2.5 pl-10 pr-4 text-sm text-[#2D2D2D] placeholder:text-[#2D2D2D]/40 focus:border-[#2D2D2D] focus:outline-none"
            />
          </div>

          {/* Precio máximo y orden */}
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-3">
              <SlidersHorizontal className="h-4 w-4 text-[#2D2D2D]/50" />
              <label className="text-xs text-[#2D2D2D]/70">
                Hasta <strong className="text-[#2D2D2D]">{formatPrice(maxPrice)}</strong>
              </label>
              <input
                type="range"
                min={50000}
                max={400000}
                step={10000}
                value={maxPrice}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                className="w-28 accent-[#2D2D2D]"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rounded-full border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2 text-xs font-medium text-[#2D2D2D] focus:border-[#2D2D2D] focus:outline-none"
            >
              <option value="featured">Destacados</option>
              <option value="price-asc">Precio: menor a mayor</option>
              <option value="price-desc">Precio: mayor a menor</option>
            </select>
          </div>
        </div>

        {/* Categorías */}
        <div className="flex flex-wrap gap-2 pt-1">
          {PRODUCT_CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-full px-4 py-1.5 text-xs font-medium transition-all ${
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
      </section>

      {/* Grid de productos */}
      <section className="mt-8">
        {loading ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className="h-[460px] animate-pulse rounded-2xl border border-[#E5E5E0] bg-white"
              />
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="rounded-2xl border border-[#E5E5E0] bg-white py-16 text-center">
            <p className="text-base font-medium text-[#2D2D2D]">
              No encontramos prendas con esos filtros
            </p>
            <p className="mt-1 text-xs text-[#2D2D2D]/60">
              Intenta ampliar el rango de precio o cambiar de categoría.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCategory('Todas');
                setMaxPrice(400000);
              }}
              className="mt-4 rounded-full border border-[#2D2D2D] px-5 py-2 text-xs font-medium text-[#2D2D2D] hover:bg-[#2D2D2D] hover:text-white"
            >
              Limpiar filtros
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
