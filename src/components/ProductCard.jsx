import { ChevronLeft, ChevronRight, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import { useCart } from '../context/CartContext';
import { formatPrice } from '../utils/formatters';

export default function ProductCard({ product }) {
  const { addToCart } = useCart();

  const images = product.images?.length
    ? product.images
    : ['https://images.unsplash.com/photo-1523381210434-271e8be1f52b?auto=format&fit=crop&w=800&q=80'];

  const sizes = product.sizes?.length ? product.sizes : ['XS', 'S', 'M', 'L', 'XL'];
  const colors = Array.isArray(product.colors) ? product.colors : [];
  const stockBySize = product.stock_by_size || {};

  // Seleccionar la primera talla con stock disponible si existe
  const firstAvailableSize =
    sizes.find((sz) => (stockBySize[sz] ?? 1) > 0) || sizes[0];

  const [imageIndex, setImageIndex] = useState(0);
  const [selectedSize, setSelectedSize] = useState(firstAvailableSize);
  const [selectedColor, setSelectedColor] = useState(colors[0]?.name || '');

  const currentStock = stockBySize[selectedSize] ?? product.total_stock ?? 10;
  const isOutOfStock = currentStock <= 0;

  function prevImage(e) {
    e.stopPropagation();
    setImageIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1));
  }

  function nextImage(e) {
    e.stopPropagation();
    setImageIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1));
  }

  function handleAdd() {
    if (isOutOfStock) return;
    addToCart(product, {
      size: selectedSize,
      color: selectedColor,
      quantity: 1,
    });
  }

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-[#E5E5E0] bg-white transition-all duration-300 hover:border-[#D4C5B9] hover:shadow-sm">
      {/* Carrusel de imágenes */}
      <div className="relative aspect-[4/5] overflow-hidden bg-[#FAF9F6]">
        <img
          src={images[imageIndex]}
          alt={product.name}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />

        <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-medium text-[#2D2D2D] backdrop-blur-sm">
          {product.category}
        </span>

        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={prevImage}
              aria-label="Imagen anterior"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 rounded-full bg-white/85 p-1.5 text-[#2D2D2D] opacity-0 shadow-sm backdrop-blur-sm transition-opacity group-hover:opacity-100 hover:bg-white"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={nextImage}
              aria-label="Imagen siguiente"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full bg-white/85 p-1.5 text-[#2D2D2D] opacity-0 shadow-sm backdrop-blur-sm transition-opacity group-hover:opacity-100 hover:bg-white"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
              {images.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setImageIndex(idx)}
                  aria-label={`Ver imagen ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === imageIndex ? 'w-4 bg-[#2D2D2D]' : 'w-1.5 bg-white/80'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* Información y selectores */}
      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-base font-medium text-[#2D2D2D] leading-snug">
              {product.name}
            </h3>
            <span className="shrink-0 text-sm font-semibold text-[#2D2D2D]">
              {formatPrice(product.price)}
            </span>
          </div>
          {product.description && (
            <p className="mt-1.5 text-xs leading-relaxed text-[#2D2D2D]/65 line-clamp-2">
              {product.description}
            </p>
          )}
        </div>

        <div className="mt-4 space-y-3">
          {/* Colores */}
          {colors.length > 0 && (
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-wider text-[#2D2D2D]/55">
                Color: <strong className="font-medium text-[#2D2D2D]">{selectedColor}</strong>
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
                      onClick={() => setSelectedColor(colorName)}
                      title={colorName}
                      className={`h-5 w-5 rounded-full border transition-transform ${
                        active
                          ? 'scale-110 border-[#2D2D2D] ring-2 ring-[#2D2D2D]/20'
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
            <div className="mb-1.5 flex items-center justify-between text-[11px] text-[#2D2D2D]/55">
              <span className="uppercase tracking-wider">Talla</span>
              <span>
                {isOutOfStock ? 'Agotada' : `${currentStock} disponibles`}
              </span>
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
                    onClick={() => setSelectedSize(size)}
                    className={`rounded-lg border py-1.5 text-xs font-medium transition-all ${
                      active
                        ? 'border-[#2D2D2D] bg-[#2D2D2D] text-[#FAF9F6]'
                        : disabled
                        ? 'cursor-not-allowed border-[#E5E5E0]/60 bg-[#FAF9F6] text-[#2D2D2D]/30 line-through'
                        : 'border-[#E5E5E0] bg-white text-[#2D2D2D] hover:border-[#D4C5B9]'
                    }`}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            disabled={isOutOfStock}
            onClick={handleAdd}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-full bg-[#2D2D2D] px-4 py-2.5 text-xs font-medium text-[#FAF9F6] transition-all hover:bg-[#2D2D2D]/90 disabled:cursor-not-allowed disabled:bg-[#E5E5E0] disabled:text-[#2D2D2D]/40"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            {isOutOfStock ? 'Sin stock en esta talla' : 'Agregar a la bolsa'}
          </button>
        </div>
      </div>
    </article>
  );
}
