import { Clock, Search, Tag, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { POPULAR_SEARCH_TAGS } from '../constants/catalog';
import { formatPrice } from '../utils/formatters';
import {
  clearRecentSearches,
  getRecentSearches,
  matchesProductSearch,
  normalizeSearchText,
  removeRecentSearch,
  saveRecentSearch,
} from '../utils/search';
import { sanitizeImageUrl } from '../utils/security';

export default function SearchAutocomplete({
  products = [],
  value,
  onChange,
  onSelectTag,
  onSubmitQuery,
  inputRef: externalRef,
  placeholder = 'Buscar camisas, lino, abrigos, etiquetas...',
  compact = false,
}) {
  const navigate = useNavigate();
  const containerRef = useRef(null);
  const internalRef = useRef(null);
  const inputElRef = externalRef || internalRef;

  const [internalQuery, setInternalQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [recentSearches, setRecentSearches] = useState(() => getRecentSearches());

  const query = value !== undefined ? value : internalQuery;

  function setQuery(next) {
    if (onChange) {
      onChange(next);
    } else {
      setInternalQuery(next);
    }
  }

  useEffect(() => {
    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const suggestions = useMemo(() => {
    const q = query.trim();
    if (!q) return { products: [], tags: [] };

    const normQ = normalizeSearchText(q);
    const matchingProducts = products
      .filter((p) => matchesProductSearch(p, q))
      .slice(0, 5);

    const tagSet = new Set();
    POPULAR_SEARCH_TAGS.forEach((t) => {
      if (normalizeSearchText(t.label).includes(normQ) || t.tag.includes(normQ)) {
        tagSet.add(t.tag);
      }
    });
    products.forEach((p) => {
      (p.tags || []).forEach((t) => {
        if (normalizeSearchText(t).includes(normQ)) {
          tagSet.add(t);
        }
      });
    });

    return {
      products: matchingProducts,
      tags: Array.from(tagSet).slice(0, 6),
    };
  }, [products, query]);

  function handleSubmit(e) {
    e.preventDefault();
    const clean = query.trim();
    if (clean) {
      setRecentSearches(saveRecentSearch(clean));
    }
    setIsOpen(false);
    if (onSubmitQuery) {
      onSubmitQuery(clean);
    } else {
      navigate(clean ? `/search?q=${encodeURIComponent(clean)}` : '/search');
    }
  }

  function handleSelectRecent(term) {
    setQuery(term);
    setRecentSearches(saveRecentSearch(term));
    setIsOpen(false);
    if (onSubmitQuery) {
      onSubmitQuery(term);
    } else {
      navigate(`/search?q=${encodeURIComponent(term)}`);
    }
  }

  function handlePickTag(tag) {
    setIsOpen(false);
    if (onSelectTag) {
      onSelectTag(tag);
    } else {
      navigate(`/search?tag=${encodeURIComponent(tag)}`);
    }
  }

  function handlePickProduct(product) {
    setRecentSearches(saveRecentSearch(product.name));
    setIsOpen(false);
    navigate(`/producto/${product.id}`);
  }

  const showDropdown = isOpen;

  return (
    <div ref={containerRef} className="relative w-full">
      <form onSubmit={handleSubmit} className="relative">
        <Search
          className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-[#2D2D2D]/40 ${
            compact ? 'left-3.5 h-3.5 w-3.5' : 'left-3.5 h-4 w-4'
          }`}
        />
        <input
          ref={inputElRef}
          type="text"
          value={query}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          placeholder={placeholder}
          className={`w-full rounded-full border border-[#E5E5E0] bg-white/80 text-[#2D2D2D] placeholder:text-[#2D2D2D]/40 transition-colors focus:border-[#D4C5B9] focus:bg-white focus:outline-none ${
            compact
              ? 'h-9 pl-9 pr-8 text-xs'
              : 'min-h-[40px] py-2 pl-10 pr-9 text-xs sm:text-sm'
          }`}
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              if (onSubmitQuery) onSubmitQuery('');
              inputElRef.current?.focus();
            }}
            aria-label="Limpiar búsqueda"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#2D2D2D]/45 hover:bg-[#E5E5E0]/50 hover:text-[#2D2D2D]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </form>

      {showDropdown && (
        <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-50 overflow-hidden rounded-2xl border border-[#E5E5E0] bg-white shadow-xl">
          {/* Sin texto: búsquedas recientes + etiquetas populares */}
          {!query.trim() && (
            <div className="divide-y divide-[#E5E5E0]/70">
              {recentSearches.length > 0 && (
                <div className="p-3.5">
                  <div className="mb-2 flex items-center justify-between text-[10px] font-medium uppercase tracking-wider text-[#2D2D2D]/50">
                    <span>Búsquedas recientes</span>
                    <button
                      type="button"
                      onClick={() => setRecentSearches(clearRecentSearches())}
                      className="inline-flex items-center gap-1 normal-case tracking-normal text-[#2D2D2D]/60 hover:text-red-600"
                    >
                      <Trash2 className="h-3 w-3" />
                      Borrar
                    </button>
                  </div>
                  <ul className="space-y-0.5">
                    {recentSearches.map((term) => (
                      <li key={term} className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleSelectRecent(term)}
                          className="flex flex-1 items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-xs text-[#2D2D2D] hover:bg-[#FAF9F6]"
                        >
                          <Clock className="h-3.5 w-3.5 text-[#2D2D2D]/40" />
                          <span className="truncate">{term}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setRecentSearches(removeRecentSearch(term))}
                          aria-label={`Eliminar ${term}`}
                          className="rounded-full p-1 text-[#2D2D2D]/35 hover:text-[#2D2D2D]"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="p-3.5">
                <p className="mb-2 text-[10px] font-medium uppercase tracking-wider text-[#2D2D2D]/50">
                  Etiquetas populares
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {POPULAR_SEARCH_TAGS.map(({ label, tag }) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => handlePickTag(tag)}
                      className="inline-flex items-center gap-1 rounded-full border border-[#E5E5E0] bg-[#FAF9F6] px-2.5 py-1 text-[11px] text-[#2D2D2D]/80 transition-colors hover:border-[#D4C5B9] hover:text-[#2D2D2D]"
                    >
                      <Tag className="h-3 w-3 text-[#9CAF88]" />
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Con texto: sugerencias de etiquetas y productos */}
          {query.trim() && (
            <div className="divide-y divide-[#E5E5E0]/80">
              {suggestions.tags.length > 0 && (
                <div className="p-3.5">
                  <p className="mb-2 text-[10px] font-medium uppercase tracking-wider text-[#2D2D2D]/50">
                    Etiquetas relacionadas
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {suggestions.tags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => handlePickTag(tag)}
                        className="inline-flex items-center gap-1 rounded-full border border-[#E5E5E0] bg-[#FAF9F6] px-3 py-1 text-xs text-[#2D2D2D] hover:border-[#2D2D2D]"
                      >
                        <Tag className="h-3 w-3 text-[#9CAF88]" />
                        #{tag}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="p-2.5">
                {suggestions.products.length === 0 ? (
                  <p className="px-2 py-3 text-center text-xs text-[#2D2D2D]/55">
                    Sin coincidencias directas para &ldquo;{query}&rdquo;. Presiona Enter para buscar.
                  </p>
                ) : (
                  <ul className="space-y-1">
                    {suggestions.products.map((product) => (
                      <li key={product.id}>
                        <button
                          type="button"
                          onClick={() => handlePickProduct(product)}
                          className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-[#FAF9F6]"
                        >
                          <img
                            src={sanitizeImageUrl(
                              product.images?.[0],
                              'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=120&q=70'
                            )}
                            alt={product.name}
                            className="h-11 w-9 rounded-lg object-cover bg-[#FAF9F6]"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-medium text-[#2D2D2D]">
                              {product.name}
                            </p>
                            <p className="text-[11px] text-[#2D2D2D]/55">{product.category}</p>
                          </div>
                          <span className="shrink-0 text-xs font-semibold text-[#2D2D2D]">
                            {formatPrice(product.price)}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
