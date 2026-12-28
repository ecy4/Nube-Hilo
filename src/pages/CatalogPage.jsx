import { AlertCircle, ArrowDownRight, Plus, ShoppingBag, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import SearchAutocomplete from '../components/SearchAutocomplete';
import { useAuth } from '../context/AuthContext';
import { useStoreSettings } from '../context/StoreSettingsContext';
import { AVAILABLE_SIZES } from '../constants/catalog';
import { getProducts } from '../services/productService';
import { formatPrice } from '../utils/formatters';
import { matchesProductSearch, normalizeSearchText } from '../utils/search';
import { getFriendlyErrorMessage, sanitizeImageUrl } from '../utils/security';

const DEFAULT_MAX_PRICE = 350000;
const FILTER_PANEL_TAGS = [
  { label: 'Lino', tag: 'lino' },
  { label: 'Básicos', tag: 'basicos' },
  { label: 'Algodón', tag: 'algodon' },
  { label: 'Zapatos', tag: 'zapatos' },
  { label: 'Joyería', tag: 'joyeria' },
  { label: 'Oficina', tag: 'oficina' },
];

export default function CatalogPage({ autoFocusSearch = false }) {
  const { isAdmin } = useAuth();
  const { hero, activeCategories, freeShippingThreshold } = useStoreSettings();
  const categoryTabs = useMemo(() => ['Todas', ...activeCategories], [activeCategories]);

  const [products, setProducts] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);

  const [searchParams, setSearchParams] = useSearchParams();
  const searchInputRef = useRef(null);
  const catalogSectionRef = useRef(null);
  const filterPopoverRef = useRef(null);

  const [filtersOpen, setFiltersOpen] = useState(false);

  // Estado derivado de la URL para sincronización real con botones Atrás / Adelante
  const search = searchParams.get('q') || '';
  const activeTag = searchParams.get('tag') || '';
  const activeSize = AVAILABLE_SIZES.includes(searchParams.get('size'))
    ? searchParams.get('size')
    : '';
  const activeColor = searchParams.get('color') || '';
  const category = categoryTabs.includes(searchParams.get('category'))
    ? searchParams.get('category')
    : 'Todas';
  const sortBy = ['featured', 'price-asc', 'price-desc', 'newest'].includes(
    searchParams.get('sort')
  )
    ? searchParams.get('sort')
    : 'featured';
  const rawMax = Number(searchParams.get('max'));
  const maxPrice = Number.isFinite(rawMax) && rawMax >= 50000 ? rawMax : DEFAULT_MAX_PRICE;

  // Estado borrador dentro del panel/drawer de filtros
  const [draftMaxPrice, setDraftMaxPrice] = useState(maxPrice);
  const [draftSize, setDraftSize] = useState(activeSize);
  const [draftColor, setDraftColor] = useState(activeColor);
  const [draftTag, setDraftTag] = useState(activeTag);

  useEffect(() => {
    let active = true;
    getProducts()
      .then(({ data }) => {
        if (!active) return;
        setProducts(data);
        setLoadError('');
      })
      .catch((err) => {
        if (!active) return;
        setProducts([]);
        setLoadError(
          getFriendlyErrorMessage(
            err,
            'No pudimos conectar con el inventario en Supabase.'
          )
        );
      })
      .finally(() => {
        if (active) setLoading(false);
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

  useEffect(() => {
    function handleOutside(e) {
      if (filterPopoverRef.current && !filterPopoverRef.current.contains(e.target)) {
        setFiltersOpen(false);
      }
    }
    if (filtersOpen) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [filtersOpen]);

  function openFiltersPanel() {
    setDraftMaxPrice(maxPrice);
    setDraftSize(activeSize);
    setDraftColor(activeColor);
    setDraftTag(activeTag);
    setFiltersOpen((prev) => !prev);
  }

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

  function handleApplyPanelFilters() {
    updateQueryParam(
      {
        max: draftMaxPrice,
        size: draftSize,
        color: draftColor,
        tag: draftTag,
      },
      { replace: false }
    );
    setFiltersOpen(false);
  }

  function handleClearPanelFilters() {
    setDraftMaxPrice(DEFAULT_MAX_PRICE);
    setDraftSize('');
    setDraftColor('');
    setDraftTag('');
    updateQueryParam(
      {
        max: DEFAULT_MAX_PRICE,
        size: '',
        color: '',
        tag: '',
      },
      { replace: false }
    );
    setFiltersOpen(false);
  }

  function handleResetAllFilters() {
    setSearchParams({}, { replace: false });
  }

  function scrollToCatalog() {
    catalogSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // Colores únicos disponibles en el catálogo
  const availableColors = useMemo(() => {
    const map = new Map();
    products.forEach((p) => {
      (Array.isArray(p.colors) ? p.colors : []).forEach((c) => {
        const name = typeof c === 'string' ? c : c.name;
        const hex = typeof c === 'string' ? '#D4C5B9' : c.hex;
        if (name && !map.has(name)) {
          map.set(name, hex);
        }
      });
    });
    return Array.from(map.entries()).map(([name, hex]) => ({ name, hex }));
  }, [products]);

  const filteredProducts = useMemo(() => {
    const normColor = normalizeSearchText(activeColor);

    const list = products.filter((p) => {
      const matchesQueryAndTag = matchesProductSearch(p, search, activeTag);
      const matchesCategory = category === 'Todas' || p.category === category;
      const matchesPrice = Number(p.price) <= maxPrice;

      const matchesSize =
        !activeSize ||
        (p.stock_by_size
          ? (p.stock_by_size[activeSize] ?? 0) > 0
          : (p.sizes || []).includes(activeSize));

      const matchesColor =
        !normColor ||
        (Array.isArray(p.colors) &&
          p.colors.some((c) =>
            normalizeSearchText(typeof c === 'string' ? c : c.name).includes(normColor)
          ));

      return matchesQueryAndTag && matchesCategory && matchesPrice && matchesSize && matchesColor;
    });

    if (sortBy === 'price-asc') {
      return [...list].sort((a, b) => Number(a.price) - Number(b.price));
    }
    if (sortBy === 'price-desc') {
      return [...list].sort((a, b) => Number(b.price) - Number(a.price));
    }
    if (sortBy === 'newest') {
      return [...list].sort(
        (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
      );
    }
    return list;
  }, [products, search, activeTag, activeSize, activeColor, category, maxPrice, sortBy]);

  const panelActiveCount =
    (maxPrice !== DEFAULT_MAX_PRICE ? 1 : 0) +
    (activeSize ? 1 : 0) +
    (activeColor ? 1 : 0) +
    (activeTag ? 1 : 0);

  const activeChips = useMemo(() => {
    const chips = [];
    if (search) chips.push({ key: 'q', label: `"${search}"` });
    if (category !== 'Todas') chips.push({ key: 'category', label: category });
    if (activeTag) chips.push({ key: 'tag', label: `#${activeTag}` });
    if (activeSize) chips.push({ key: 'size', label: `Talla ${activeSize}` });
    if (activeColor) chips.push({ key: 'color', label: activeColor });
    if (maxPrice !== DEFAULT_MAX_PRICE) {
      chips.push({ key: 'max', label: `Hasta ${formatPrice(maxPrice)}` });
    }
    return chips;
  }, [search, category, activeTag, activeSize, activeColor, maxPrice]);

  function handleHeroCta(target) {
    if (!target || target === '#catalogo') {
      scrollToCatalog();
      return;
    }
    updateQueryParam({ category: target });
    scrollToCatalog();
  }

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8 lg:px-10 xl:px-12">
      {/* Hero editorial dividido (gestionado 100% desde CMS en Supabase) */}
      {hero?.enabled !== false && (
        <section className="overflow-hidden rounded-[28px] border border-[#E5E5E0] bg-white shadow-[0_1px_3px_rgba(45,45,45,0.03)]">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Columna editorial izquierda */}
            <div className="flex flex-col justify-between p-6 sm:p-10 lg:col-span-6 lg:p-12 xl:p-16">
              <div>
                {hero.badge && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-1 text-[11px] font-medium uppercase tracking-[0.16em] text-[#2D2D2D]/80">
                    <Sparkles className="h-3.5 w-3.5 text-[#9CAF88]" />
                    {hero.badge}
                  </span>
                )}

                <h1 className="mt-5 text-3xl font-semibold tracking-tight text-[#2D2D2D] sm:text-5xl sm:leading-[1.1] xl:text-[54px]">
                  {hero.title}
                </h1>

                {hero.subtitle && (
                  <p className="mt-5 max-w-xl text-sm leading-relaxed text-[#2D2D2D]/68 sm:text-base">
                    {hero.subtitle}
                  </p>
                )}

                <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                  {hero.primary_cta_text && (
                    <button
                      type="button"
                      onClick={() => handleHeroCta(hero.primary_cta_target)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#2D2D2D] px-6 py-3 text-xs font-medium tracking-wide text-[#FAF9F6] transition-all hover:bg-[#2D2D2D]/90"
                    >
                      {hero.primary_cta_text}
                      <ArrowDownRight className="h-4 w-4" />
                    </button>
                  )}

                  {hero.secondary_cta_enabled && hero.secondary_cta_text && (
                    <button
                      type="button"
                      onClick={() => handleHeroCta(hero.secondary_cta_target)}
                      className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[#D4C5B9] bg-[#FAF9F6] px-5 py-3 text-xs font-medium text-[#2D2D2D] transition-colors hover:border-[#2D2D2D] hover:bg-white"
                    >
                      {hero.secondary_cta_text}
                    </button>
                  )}
                </div>
              </div>

              {hero.trust_items_enabled && Array.isArray(hero.trust_items) && (
                <div className="mt-8 grid grid-cols-3 gap-3 border-t border-[#E5E5E0]/80 pt-6 text-xs sm:mt-10 sm:gap-4">
                  {hero.trust_items.slice(0, 3).map((item, idx) => (
                    <div key={idx}>
                      <p className="font-semibold text-[#2D2D2D]">{item.title}</p>
                      <p className="mt-0.5 text-[#2D2D2D]/55">
                        {idx === 1 && item.title?.toLowerCase().includes('envío')
                          ? `Desde ${formatPrice(freeShippingThreshold)}`
                          : item.subtitle}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Columna fotográfica editorial derecha */}
            <div className="relative min-h-[280px] bg-[#FAF9F6] sm:min-h-[380px] lg:col-span-6 lg:min-h-[500px]">
              {hero.image_url && (
                <img
                  src={sanitizeImageUrl(hero.image_url)}
                  alt={hero.title || 'Banner principal'}
                  className="h-full w-full object-cover object-center"
                />
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#2D2D2D]/20 via-transparent to-transparent lg:bg-gradient-to-r lg:from-white/15 lg:via-transparent lg:to-transparent" />
              {hero.floating_card_enabled && (
                <div className="absolute bottom-5 left-5 right-5 flex items-center justify-between rounded-2xl border border-white/60 bg-white/88 px-4 py-3 backdrop-blur-md">
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#2D2D2D]/55">
                      {hero.floating_card_title}
                    </p>
                    <p className="text-xs font-semibold text-[#2D2D2D]">
                      {hero.floating_card_subtitle}
                    </p>
                  </div>
                  <div className="flex items-center -space-x-1">
                    {(hero.floating_card_colors || []).slice(0, 4).map((hex, i) => (
                      <span
                        key={i}
                        className="h-4 w-4 rounded-full border border-white shadow-xs"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {loadError && (
        <div className="mt-6 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {/* Barra minimalista integrada sobre #FAF9F6 (sin caja pesada) */}
      <section
        id="catalogo"
        ref={catalogSectionRef}
        className="mt-10 scroll-mt-20 border-b border-[#E5E5E0] pb-4"
      >
        {/* Fila 1: Pestañas de categorías (izquierda) + Buscador, Filtros, Orden (derecha) */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          {/* Pestañas de categorías minimalistas */}
          <nav
            aria-label="Categorías"
            className="flex flex-nowrap items-center gap-6 overflow-x-auto whitespace-nowrap pb-1 no-scrollbar lg:pb-0"
          >
            {categoryTabs.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => updateQueryParam({ category: cat })}
                  className={`relative shrink-0 pb-2 text-xs tracking-wide transition-colors sm:text-[13px] ${
                    active
                      ? 'font-semibold text-[#2D2D2D] after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[2px] after:rounded-full after:bg-[#2D2D2D]'
                      : 'font-normal text-[#2D2D2D]/55 hover:text-[#2D2D2D]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </nav>

          {/* Controles derechos */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center lg:shrink-0">
            <div className="w-full sm:w-64 xl:w-72">
              <SearchAutocomplete
                products={products}
                value={search}
                onChange={(val) => updateQueryParam({ q: val }, { replace: true })}
                onSubmitQuery={(val) => updateQueryParam({ q: val }, { replace: false })}
                onSelectTag={(tag) =>
                  updateQueryParam({ tag: activeTag === tag ? '' : tag }, { replace: false })
                }
                inputRef={searchInputRef}
                placeholder="Buscar prendas..."
              />
            </div>

            <div className="flex items-center gap-2">
              {/* Botón Filtros + Popover / Drawer */}
              <div ref={filterPopoverRef} className="relative flex-1 sm:flex-initial">
                <button
                  type="button"
                  onClick={openFiltersPanel}
                  className={`inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-full border px-4 text-xs font-medium transition-colors sm:w-auto ${
                    filtersOpen || panelActiveCount > 0
                      ? 'border-[#2D2D2D] bg-white text-[#2D2D2D]'
                      : 'border-[#E5E5E0] bg-white/80 text-[#2D2D2D]/80 hover:border-[#D4C5B9] hover:text-[#2D2D2D]'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>Filtros</span>
                  {panelActiveCount > 0 && (
                    <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#2D2D2D] px-1 text-[10px] font-semibold text-[#FAF9F6]">
                      {panelActiveCount}
                    </span>
                  )}
                </button>

                {/* Panel de filtros: Drawer en móvil, Popover limpio en desktop */}
                {filtersOpen && (
                  <>
                    <div
                      onClick={() => setFiltersOpen(false)}
                      className="fixed inset-0 z-40 bg-[#2D2D2D]/30 backdrop-blur-[1px] lg:hidden"
                    />
                    <div className="fixed inset-x-0 bottom-0 z-50 max-h-[82vh] overflow-y-auto rounded-t-3xl border border-[#E5E5E0] bg-white p-5 shadow-2xl lg:absolute lg:inset-x-auto lg:bottom-auto lg:right-0 lg:top-[calc(100%+10px)] lg:w-[360px] lg:rounded-2xl">
                      <div className="flex items-center justify-between border-b border-[#E5E5E0] pb-3">
                        <span className="text-xs font-semibold uppercase tracking-wider text-[#2D2D2D]">
                          Filtrar prendas
                        </span>
                        <button
                          type="button"
                          onClick={() => setFiltersOpen(false)}
                          aria-label="Cerrar filtros"
                          className="rounded-full p-1 text-[#2D2D2D]/55 hover:bg-[#FAF9F6] hover:text-[#2D2D2D]"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="mt-4 space-y-5">
                        {/* Precio */}
                        <div>
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-[#2D2D2D]/75">Precio máximo</span>
                            <span className="font-semibold text-[#2D2D2D]">
                              {formatPrice(draftMaxPrice)}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={50000}
                            max={400000}
                            step={10000}
                            value={draftMaxPrice}
                            onChange={(e) => setDraftMaxPrice(Number(e.target.value))}
                            className="mt-2 w-full accent-[#2D2D2D]"
                          />
                        </div>

                        {/* Talla */}
                        <div>
                          <span className="mb-2 block text-xs font-medium text-[#2D2D2D]/75">
                            Talla
                          </span>
                          <div className="grid grid-cols-5 gap-1.5">
                            {AVAILABLE_SIZES.map((sz) => {
                              const selected = draftSize === sz;
                              return (
                                <button
                                  key={sz}
                                  type="button"
                                  onClick={() => setDraftSize(selected ? '' : sz)}
                                  className={`rounded-lg border py-1.5 text-xs font-medium transition-colors ${
                                    selected
                                      ? 'border-[#2D2D2D] bg-[#2D2D2D] text-[#FAF9F6]'
                                      : 'border-[#E5E5E0] bg-[#FAF9F6] text-[#2D2D2D]/75 hover:border-[#D4C5B9]'
                                  }`}
                                >
                                  {sz}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Color */}
                        {availableColors.length > 0 && (
                          <div>
                            <span className="mb-2 block text-xs font-medium text-[#2D2D2D]/75">
                              Color
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {availableColors.map((c) => {
                                const selected = draftColor === c.name;
                                return (
                                  <button
                                    key={c.name}
                                    type="button"
                                    onClick={() => setDraftColor(selected ? '' : c.name)}
                                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                                      selected
                                        ? 'border-[#2D2D2D] bg-[#FAF9F6] font-medium text-[#2D2D2D]'
                                        : 'border-[#E5E5E0] bg-white text-[#2D2D2D]/70 hover:border-[#D4C5B9]'
                                    }`}
                                  >
                                    <span
                                      className="h-3 w-3 rounded-full border border-[#E5E5E0]"
                                      style={{ backgroundColor: c.hex }}
                                    />
                                    {c.name}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* Etiquetas */}
                        <div>
                          <span className="mb-2 block text-xs font-medium text-[#2D2D2D]/75">
                            Etiquetas
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {FILTER_PANEL_TAGS.map(({ label, tag }) => {
                              const selected = draftTag === tag;
                              return (
                                <button
                                  key={tag}
                                  type="button"
                                  onClick={() => setDraftTag(selected ? '' : tag)}
                                  className={`rounded-full border px-3 py-1 text-[11px] font-medium transition-colors ${
                                    selected
                                      ? 'border-[#9CAF88] bg-[#9CAF88]/25 text-[#2D2D2D]'
                                      : 'border-[#E5E5E0] bg-[#FAF9F6] text-[#2D2D2D]/70 hover:border-[#D4C5B9]'
                                  }`}
                                >
                                  #{label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      <div className="mt-6 flex items-center gap-2 border-t border-[#E5E5E0] pt-4">
                        <button
                          type="button"
                          onClick={handleClearPanelFilters}
                          className="min-h-[40px] flex-1 rounded-full border border-[#E5E5E0] bg-white text-xs font-medium text-[#2D2D2D]/75 hover:border-[#2D2D2D] hover:text-[#2D2D2D]"
                        >
                          Limpiar
                        </button>
                        <button
                          type="button"
                          onClick={handleApplyPanelFilters}
                          className="min-h-[40px] flex-1 rounded-full bg-[#2D2D2D] text-xs font-medium text-[#FAF9F6] hover:bg-[#2D2D2D]/90"
                        >
                          Aplicar
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Selector de orden */}
              <select
                aria-label="Ordenar prendas"
                value={sortBy}
                onChange={(e) => updateQueryParam({ sort: e.target.value })}
                className="min-h-[40px] flex-1 rounded-full border border-[#E5E5E0] bg-white/80 px-3.5 text-xs font-medium text-[#2D2D2D]/85 transition-colors hover:border-[#D4C5B9] focus:border-[#D4C5B9] focus:outline-none sm:flex-initial"
              >
                <option value="featured">Destacados</option>
                <option value="price-asc">Menor precio</option>
                <option value="price-desc">Mayor precio</option>
                <option value="newest">Novedades</option>
              </select>
            </div>
          </div>
        </div>

        {/* Fila 2: Solo aparece cuando hay filtros activos */}
        {activeChips.length > 0 && (
          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {activeChips.map((chip) => (
                <span
                  key={chip.key}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E5E0] bg-white px-2.5 py-1 text-[11px] text-[#2D2D2D]"
                >
                  {chip.label}
                  <button
                    type="button"
                    onClick={() => updateQueryParam({ [chip.key]: '' })}
                    aria-label={`Quitar filtro ${chip.label}`}
                    className="text-[#2D2D2D]/45 hover:text-[#2D2D2D]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>

            <div className="flex items-center gap-3 text-xs text-[#2D2D2D]/55">
              <span>
                {filteredProducts.length}{' '}
                {filteredProducts.length === 1 ? 'prenda' : 'prendas'}
              </span>
              <button
                type="button"
                onClick={handleResetAllFilters}
                className="font-medium text-[#2D2D2D] underline underline-offset-4 hover:text-[#9CAF88]"
              >
                Limpiar todo
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Grid de productos: 1 col móvil, 2 tablet, 3 desktop, 4 pantallas grandes */}
      <section className="mt-7">
        {loading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6 xl:grid-cols-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div
                key={i}
                className="h-[480px] animate-pulse rounded-3xl border border-[#E5E5E0] bg-white"
              />
            ))}
          </div>
        ) : products.length === 0 && !loadError ? (
          <div className="rounded-3xl border border-[#E5E5E0] bg-white py-20 text-center">
            <ShoppingBag className="mx-auto h-9 w-9 text-[#D4C5B9]" />
            <p className="mt-4 text-base font-medium text-[#2D2D2D]">
              Aún no hay prendas publicadas
            </p>
            <p className="mt-1 text-xs text-[#2D2D2D]/60">
              {isAdmin
                ? 'Agrega tu primera prenda desde el Panel Admin para inaugurar el catálogo.'
                : 'Muy pronto estará disponible nuestra nueva colección.'}
            </p>
            {isAdmin && (
              <Link
                to="/admin?tab=products"
                className="mt-6 inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#2D2D2D] px-6 py-2.5 text-xs font-medium text-[#FAF9F6] hover:bg-[#2D2D2D]/90"
              >
                <Plus className="h-4 w-4" />
                Crear primera prenda
              </Link>
            )}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="rounded-3xl border border-[#E5E5E0] bg-white py-16 text-center">
            <p className="text-base font-medium text-[#2D2D2D]">
              No encontramos prendas con esos filtros
            </p>
            <p className="mt-1 text-xs text-[#2D2D2D]/60">
              Intenta ampliar el rango de precio o limpiar los filtros seleccionados.
            </p>
            <button
              type="button"
              onClick={handleResetAllFilters}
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
