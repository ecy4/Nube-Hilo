import { ArrowUpRight, ChevronLeft, ChevronRight, Heart, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { formatPrice } from '../utils/formatters';
import { sanitizeImageUrl } from '../utils/security';

export default function ProductCard({ product }) {
  const { addToCart } = useCart();
  const { isFavorite, toggleFavorite } = useWishlist();
  const navigate = useNavigate();

  const detailPath = `/producto/${product.slug || product.id}`;
  const favorited = isFavorite(product.id);

  const rawImages = Array.isArray(product.images)
    ? product.images.map((url) => sanitizeImageUrl(url)).filter(Boolean)
    : [];
  const images = rawImages.length
    ? rawImages
    : ['https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=900&q=80'];

  const sizes = product.sizes?.length ? product.sizes : ['XS', 'S', 'M', 'L', 'XL'];
  const colors = Array.isArray(product.colors) ? product.colors : [];
  const stockBySize = product.stock_by_size || {};

  const firstAvailableSize =
    sizes.find((sz) => (stockBySize[sz] ?? 1) > 0) || sizes[0];

  const [imageIndex, setImageIndex] = useState(0);
  const [selectedSize, setSelectedSize] = useState(firstAvailableSize);
  const [selectedColor, setSelectedColor] = useState(colors[0]?.name || '');

  const currentStock = stockBySize[selectedSize] ?? product.total_stock ?? 10;
  const isOutOfStock = currentStock <= 0;

  function openDetail() {
    navigate(detailPath);
  }

  function prevImage(e) {
    e.stopPropagation();
    setImageIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1));
  }

  function nextImage(e) {
    e.stopPropagation();
    setImageIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1));
  }

  function handleAdd(e) {
    e.stopPropagation();
    if (isOutOfStock) return;
    addToCart(product, {
      size: selectedSize,
      color: selectedColor,
      quantity: 1,
    });
  }

  return (
    <article
      onClick={openDetail}
      className="group flex cursor-pointer flex-col overflow-hidden rounded-3xl border border-[#E5E5E0]/90 bg-white transition-all duration-300 hover:border-[#D4C5B9] hover:shadow-[0_12px_32px_rgba(45,45,45,0.06)]"
    >
      {/* Imagen editorial con carrusel limpio */}
      <div className="relative aspect-[4/5] overflow-hidden bg-[#F5F3EE]">
        <img
          src={images[imageIndex]}
          alt={product.name}
          loading="lazy"
          className="h-full w-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.04]"
        />

        <span className="absolute left-3.5 top-3.5 rounded-full border border-white/50 bg-white/85 px-3 py-1 text-[10px] font-medium uppercase tracking-[0.14em] text-[#2D2D2D]/80 backdrop-blur-md">
          {product.category}
        </span>

        <button
          type="button"
          onClick={async (e) => {
            e.stopPropagation();
            const res = await toggleFavorite(product);
            if (res?.requiresAuth) {
              navigate(`/auth?redirect=${encodeURIComponent(detailPath)}`);
            }
          }}
          aria-label={favorited ? 'Quitar de favoritos' : 'Agregar a favoritos'}
          className={`absolute right-3.5 top-3.5 flex h-8 w-8 items-center justify-center rounded-full border backdrop-blur-md transition-all ${
            favorited
              ? 'border-rose-200 bg-rose-50/95 text-rose-500'
              : 'border-white/50 bg-white/85 text-[#2D2D2D]/70 hover:bg-white hover:text-[#2D2D2D]'
          }`}
        >
          <Heart className={`h-4 w-4 ${favorited ? 'fill-rose-500' : ''}`} />
        </button>

        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={prevImage}
              aria-label="Imagen anterior"
              className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-1.5 text-[#2D2D2D] opacity-0 shadow-xs backdrop-blur-sm transition-all duration-200 group-hover:opacity-100 hover:bg-white"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={nextImage}
              aria-label="Imagen siguiente"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-1.5 text-[#2D2D2D] opacity-0 shadow-xs backdrop-blur-sm transition-all duration-200 group-hover:opacity-100 hover:bg-white"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5 rounded-full bg-white/65 px-2.5 py-1 backdrop-blur-sm"
            >
              {images.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setImageIndex(idx);
                  }}
                  aria-label={`Ver imagen ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === imageIndex ? 'w-4 bg-[#2D2D2D]' : 'w-1.5 bg-[#2D2D2D]/30'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* Contenido minimalista */}
      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="flex items-start justify-between gap-3">
            <Link
              to={detailPath}
              onClick={(e) => e.stopPropagation()}
              className="text-[15px] font-medium tracking-tight text-[#2D2D2D] leading-snug transition-colors hover:text-[#2D2D2D]/70"
            >
              {product.name}
            </Link>
            <span className="shrink-0 text-sm font-semibold text-[#2D2D2D]">
              {formatPrice(product.price)}
            </span>
          </div>
          {product.description && (
            <p className="mt-1.5 text-xs leading-relaxed text-[#2D2D2D]/60 line-clamp-2">
              {product.description}
            </p>
          )}
        </div>

        <div
          onClick={(e) => e.stopPropagation()}
          className="mt-5 space-y-3.5 border-t border-[#E5E5E0]/70 pt-4 cursor-default"
        >
          {/* Colores */}
          {colors.length > 0 && (
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-[#2D2D2D]/55">
                Tono <span className="font-medium text-[#2D2D2D]">{selectedColor}</span>
              </span>
              <div className="flex items-center gap-1.5">
                {colors.map((c) => {
                  const colorName = typeof c === 'string' ? c : c.name;
                  const colorHex = typeof c === 'string' ? '#D4C5B9' : c.hex;
                  const active = selectedColor === colorName;
                  return (
                    <button
                      key={colorName}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedColor(colorName);
                      }}
                      title={colorName}
                      className={`h-4 w-4 rounded-full border transition-all ${
                        active
                          ? 'scale-110 border-[#2D2D2D] ring-2 ring-[#D4C5B9]/70 ring-offset-1'
                          : 'border-[#E5E5E0] hover:scale-105'
                      }`}
                      style={{ backgroundColor: colorHex }}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {/* Tallas */}
          <div>
            <div className="mb-1.5 flex items-center justify-between text-[11px] text-[#2D2D2D]/50">
              <span>Talla</span>
              <span>{isOutOfStock ? 'Agotada' : `${currentStock} disp.`}</span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {sizes.map((size) => {
                const szStock = stockBySize[size] ?? 0;
                const disabled = Object.keys(stockBySize).length > 0 && szStock <= 0;
                const active = selectedSize === size;
                return (
                  <button
                    key={size}
                    type="button"
                    disabled={disabled}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedSize(size);
                    }}
                    className={`rounded-lg border py-1 text-[11px] font-medium transition-all ${
                      active
                        ? 'border-[#2D2D2D] bg-[#2D2D2D]/8 text-[#2D2D2D]'
                        : disabled
                        ? 'cursor-not-allowed border-transparent bg-[#FAF9F6] text-[#2D2D2D]/25 line-through'
                        : 'border-[#E5E5E0] bg-white text-[#2D2D2D]/75 hover:border-[#D4C5B9] hover:text-[#2D2D2D]'
                    }`}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Botón sutil + Ver detalle (táctiles >= 44px en móvil) */}
          <div className="flex items-center gap-2 pt-0.5">
            <button
              type="button"
              disabled={isOutOfStock}
              onClick={handleAdd}
              className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-full border border-[#D4C5B9] bg-[#FAF9F6] px-4 py-2.5 text-xs font-medium text-[#2D2D2D] transition-all duration-200 hover:border-[#2D2D2D] hover:bg-[#2D2D2D] hover:text-[#FAF9F6] disabled:cursor-not-allowed disabled:border-[#E5E5E0] disabled:bg-[#FAF9F6] disabled:text-[#2D2D2D]/35"
            >
              <Plus className="h-3.5 w-3.5" />
              {isOutOfStock ? 'Sin stock' : 'Agregar a la bolsa'}
            </button>

            <Link
              to={detailPath}
              onClick={(e) => e.stopPropagation()}
              title="Ver detalle de la prenda"
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-full border border-[#E5E5E0] bg-white px-3.5 py-2.5 text-[11px] font-medium text-[#2D2D2D]/75 transition-colors hover:border-[#2D2D2D] hover:text-[#2D2D2D]"
            >
              Ver detalle
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
