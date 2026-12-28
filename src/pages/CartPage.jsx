import {
  ArrowRight,
  Bookmark,
  Minus,
  Plus,
  ShoppingBag,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { getProducts } from '../services/productService';
import { formatPrice } from '../utils/formatters';
import { sanitizeImageUrl } from '../utils/security';

export default function CartPage() {
  const navigate = useNavigate();
  const {
    items,
    savedItems,
    appliedCoupon,
    addToCart,
    updateQuantity,
    updateItemSize,
    removeFromCart,
    saveForLater,
    moveToCart,
    removeSavedItem,
    applyCoupon,
    removeCoupon,
    subtotal,
    discountAmount,
    shippingCost,
    total,
    missingForFreeShipping,
    freeShippingThreshold,
  } = useCart();

  const [couponInput, setCouponInput] = useState('');
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [couponFeedback, setCouponFeedback] = useState(null);
  const [recommendations, setRecommendations] = useState([]);

  useEffect(() => {
    let active = true;
    getProducts()
      .then(({ data }) => {
        if (!active) return;
        const inCartIds = new Set(items.map((i) => i.productId));
        const recs = data.filter((p) => !inCartIds.has(p.id)).slice(0, 4);
        setRecommendations(recs.length > 0 ? recs : data.slice(0, 4));
      })
      .catch(() => {
        if (active) setRecommendations([]);
      });
    return () => {
      active = false;
    };
  }, [items]);

  const progress = Math.min(
    ((subtotal - discountAmount) / freeShippingThreshold) * 100,
    100
  );

  async function handleApplyCoupon(e) {
    e.preventDefault();
    setApplyingCoupon(true);
    const res = await applyCoupon(couponInput);
    setCouponFeedback(res);
    setApplyingCoupon(false);
    if (res.ok) setCouponInput('');
  }

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-6 lg:px-10 xl:px-12">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E5E0] pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#2D2D2D] sm:text-3xl">
            Tu Carrito de Compras
          </h1>
          <p className="mt-1 text-xs text-[#2D2D2D]/60 sm:text-sm">
            Revisa tus prendas, aplica cupones o guarda artículos para comprar después.
          </p>
        </div>
        <Link
          to="/"
          className="rounded-full border border-[#E5E5E0] bg-white px-4 py-2 text-xs font-medium text-[#2D2D2D] hover:border-[#2D2D2D]"
        >
          Seguir comprando
        </Link>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Columna izquierda: Productos + Guardado para después */}
        <div className="space-y-8 lg:col-span-8">
          {items.length === 0 ? (
            <div className="rounded-3xl border border-[#E5E5E0] bg-white py-16 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#FAF9F6] border border-[#E5E5E0]">
                <ShoppingBag className="h-7 w-7 text-[#2D2D2D]/40" />
              </div>
              <h2 className="mt-4 text-lg font-medium text-[#2D2D2D]">
                Tu carrito está vacío
              </h2>
              <p className="mt-1 text-xs text-[#2D2D2D]/60">
                Explora nuestras prendas esenciales o mueve artículos desde tu lista guardada.
              </p>
              <Link
                to="/"
                className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#2D2D2D] px-6 py-2.5 text-xs font-medium text-[#FAF9F6]"
              >
                Explorar colección
              </Link>
            </div>
          ) : (
            <ul className="space-y-4">
              {items.map((item) => {
                const sizes = item.availableSizes || ['XS', 'S', 'M', 'L', 'XL'];
                const stock = item.stockBySize?.[item.size];

                return (
                  <li
                    key={item.key}
                    className="flex flex-col gap-4 rounded-3xl border border-[#E5E5E0] bg-white p-4 sm:flex-row sm:p-5"
                  >
                    <Link
                      to={`/producto/${item.productId}`}
                      className="h-44 w-full shrink-0 overflow-hidden rounded-2xl bg-[#FAF9F6] sm:h-32 sm:w-28"
                    >
                      <img
                        src={sanitizeImageUrl(
                          item.image,
                          'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=240&q=75'
                        )}
                        alt={item.name}
                        className="h-full w-full object-cover object-center transition-transform duration-300 hover:scale-105"
                      />
                    </Link>

                    <div className="flex min-w-0 flex-1 flex-col justify-between">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            to={`/producto/${item.productId}`}
                            className="text-base font-medium text-[#2D2D2D] hover:underline"
                          >
                            {item.name}
                          </Link>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#2D2D2D]/60">
                            {item.color && <span>Tono: {item.color}</span>}
                            {stock !== undefined && (
                              <span className="rounded-full bg-[#9CAF88]/20 px-2.5 py-0.5 text-[11px] font-medium text-[#2D2D2D]">
                                {stock} disponibles
                              </span>
                            )}
                          </div>
                        </div>
                        <p className="text-base font-semibold text-[#2D2D2D]">
                          {formatPrice(item.price * item.quantity)}
                        </p>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E5E0]/70 pt-3">
                        <div className="flex flex-wrap items-center gap-3">
                          {/* Selector de talla */}
                          <label className="flex items-center gap-1.5 text-xs text-[#2D2D2D]/65">
                            Talla:
                            <select
                              value={item.size}
                              onChange={(e) => updateItemSize(item.key, e.target.value)}
                              className="rounded-lg border border-[#E5E5E0] bg-[#FAF9F6] px-2.5 py-1 text-xs font-medium text-[#2D2D2D] focus:border-[#2D2D2D] focus:outline-none"
                            >
                              {sizes.map((sz) => (
                                <option key={sz} value={sz}>
                                  {sz}
                                </option>
                              ))}
                            </select>
                          </label>

                          {/* Cantidad */}
                          <div className="inline-flex items-center rounded-full border border-[#E5E5E0] bg-[#FAF9F6]">
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.key, item.quantity - 1)}
                              aria-label="Disminuir cantidad"
                              className="p-2 text-[#2D2D2D]/70 hover:text-[#2D2D2D]"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="px-3 text-xs font-medium text-[#2D2D2D]">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.key, item.quantity + 1)}
                              aria-label="Aumentar cantidad"
                              className="p-2 text-[#2D2D2D]/70 hover:text-[#2D2D2D]"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center gap-4 text-xs">
                          <button
                            type="button"
                            onClick={() => saveForLater(item.key)}
                            className="inline-flex items-center gap-1 font-medium text-[#2D2D2D]/70 hover:text-[#2D2D2D]"
                          >
                            <Bookmark className="h-3.5 w-3.5 text-[#9CAF88]" />
                            Guardar para después
                          </button>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.key)}
                            className="inline-flex items-center gap-1 font-medium text-red-600/80 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Eliminar
                          </button>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Sección: Guardado para después */}
          {savedItems.length > 0 && (
            <section className="rounded-3xl border border-[#E5E5E0] bg-white p-6">
              <div className="flex items-center gap-2 border-b border-[#E5E5E0] pb-4">
                <Bookmark className="h-4 w-4 text-[#9CAF88]" />
                <h2 className="text-base font-semibold text-[#2D2D2D]">
                  Guardado para después ({savedItems.length})
                </h2>
              </div>

              <ul className="mt-4 divide-y divide-[#E5E5E0]">
                {savedItems.map((saved) => (
                  <li
                    key={saved.key}
                    className="flex flex-wrap items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
                  >
                    <div className="flex items-center gap-3.5">
                      <img
                        src={sanitizeImageUrl(
                          saved.image,
                          'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=120&q=70'
                        )}
                        alt={saved.name}
                        className="h-16 w-14 rounded-xl object-cover bg-[#FAF9F6]"
                      />
                      <div>
                        <Link
                          to={`/producto/${saved.productId}`}
                          className="text-sm font-medium text-[#2D2D2D] hover:underline"
                        >
                          {saved.name}
                        </Link>
                        <p className="text-xs text-[#2D2D2D]/60">
                          Talla {saved.size} {saved.color ? `• ${saved.color}` : ''} •{' '}
                          <strong className="text-[#2D2D2D]">{formatPrice(saved.price)}</strong>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => moveToCart(saved.key)}
                        className="rounded-full border border-[#2D2D2D] px-4 py-1.5 text-xs font-medium text-[#2D2D2D] transition-colors hover:bg-[#2D2D2D] hover:text-[#FAF9F6]"
                      >
                        Mover a la bolsa
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSavedItem(saved.key)}
                        className="rounded-full p-2 text-[#2D2D2D]/45 hover:text-red-600"
                        title="Eliminar"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {/* Columna derecha: Resumen de compra + Cupón */}
        <div className="lg:col-span-4">
          <div className="sticky top-24 rounded-3xl border border-[#E5E5E0] bg-white p-6">
            <h2 className="text-base font-semibold text-[#2D2D2D]">Resumen de Compra</h2>

            {/* Progreso envío gratis */}
            <div className="mt-4 rounded-2xl bg-[#FAF9F6] p-3.5 border border-[#E5E5E0]/70">
              <p className="text-xs text-[#2D2D2D]/80">
                {missingForFreeShipping > 0
                  ? `Agrega ${formatPrice(missingForFreeShipping)} más para envío gratis.`
                  : '¡Tienes envío gratis en este pedido!'}
              </p>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E5E5E0]">
                <div
                  className="h-full rounded-full bg-[#9CAF88] transition-all duration-300"
                  style={{ width: `${Math.max(0, progress)}%` }}
                />
              </div>
            </div>

            {/* Cupón de descuento */}
            <form onSubmit={handleApplyCoupon} className="mt-5">
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[#2D2D2D]/75">
                <Tag className="h-3.5 w-3.5 text-[#9CAF88]" />
                Código de cupón
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Ingresa tu código de cupón"
                  className="min-h-[42px] flex-1 rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 text-xs uppercase tracking-wider text-[#2D2D2D] focus:border-[#2D2D2D] focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={applyingCoupon}
                  className="rounded-xl border border-[#2D2D2D] px-4 text-xs font-medium text-[#2D2D2D] hover:bg-[#2D2D2D] hover:text-[#FAF9F6] disabled:opacity-50"
                >
                  {applyingCoupon ? '...' : 'Aplicar'}
                </button>
              </div>
              {appliedCoupon && (
                <div className="mt-2 flex items-center justify-between rounded-xl bg-[#9CAF88]/20 px-3 py-2 text-xs text-[#2D2D2D]">
                  <span>
                    Cupón <strong>{appliedCoupon.code}</strong> (-{appliedCoupon.percent}%)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      removeCoupon();
                      setCouponFeedback(null);
                    }}
                    className="text-[#2D2D2D]/60 hover:text-red-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
              {couponFeedback && !couponFeedback.ok && (
                <p className="mt-1.5 text-xs text-red-600">{couponFeedback.message}</p>
              )}
            </form>

            {/* Desglose */}
            <div className="mt-5 space-y-2.5 border-t border-[#E5E5E0] pt-4 text-sm">
              <div className="flex justify-between text-[#2D2D2D]/70">
                <span>Subtotal</span>
                <span>{formatPrice(subtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-[#6A8354]">
                  <span>Descuento</span>
                  <span>-{formatPrice(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#2D2D2D]/70">
                <span>Envío estimado</span>
                <span>{shippingCost === 0 ? 'Gratis' : formatPrice(shippingCost)}</span>
              </div>
              <div className="flex justify-between border-t border-[#E5E5E0] pt-3 text-base font-semibold text-[#2D2D2D]">
                <span>Total</span>
                <span>{formatPrice(total)}</span>
              </div>
            </div>

            <div className="mt-6 space-y-2.5">
              <button
                type="button"
                disabled={items.length === 0}
                onClick={() => navigate('/checkout')}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#2D2D2D] px-6 py-3 text-sm font-medium text-[#FAF9F6] transition-all hover:bg-[#2D2D2D]/90 disabled:cursor-not-allowed disabled:bg-[#E5E5E0] disabled:text-[#2D2D2D]/40"
              >
                Continuar compra
                <ArrowRight className="h-4 w-4" />
              </button>
              <Link
                to="/"
                className="flex min-h-[44px] w-full items-center justify-center rounded-full border border-[#E5E5E0] bg-[#FAF9F6] px-6 py-2.5 text-xs font-medium text-[#2D2D2D] hover:border-[#2D2D2D]"
              >
                Seguir comprando
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Recomendaciones: Te podría interesar */}
      {recommendations.length > 0 && (
        <section className="mt-16 border-t border-[#E5E5E0] pt-10">
          <h2 className="text-xl font-semibold tracking-tight text-[#2D2D2D]">
            Te podría interesar
          </h2>
          <p className="mt-1 text-xs text-[#2D2D2D]/60">
            Completa tu look con prendas esenciales de nuestra colección.
          </p>

          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {recommendations.map((product) => {
              const firstSize =
                (product.sizes || ['M']).find(
                  (sz) => (product.stock_by_size?.[sz] ?? 1) > 0
                ) || 'M';
              const firstColor =
                product.colors?.[0]?.name || product.colors?.[0] || '';

              return (
                <div
                  key={product.id}
                  className="flex flex-col overflow-hidden rounded-3xl border border-[#E5E5E0] bg-white"
                >
                  <Link
                    to={`/producto/${product.id}`}
                    className="aspect-[4/5] overflow-hidden bg-[#FAF9F6]"
                  >
                    <img
                      src={sanitizeImageUrl(
                        product.images?.[0],
                        'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=600&q=75'
                      )}
                      alt={product.name}
                      className="h-full w-full object-cover object-center transition-transform duration-500 hover:scale-105"
                    />
                  </Link>
                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <Link
                        to={`/producto/${product.id}`}
                        className="text-sm font-medium text-[#2D2D2D] line-clamp-1 hover:underline"
                      >
                        {product.name}
                      </Link>
                      <p className="mt-1 text-sm font-semibold text-[#2D2D2D]">
                        {formatPrice(product.price)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        addToCart(product, {
                          size: firstSize,
                          color: firstColor,
                          quantity: 1,
                          openBag: false,
                        })
                      }
                      className="mt-3 flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-full border border-[#D4C5B9] bg-[#FAF9F6] text-xs font-medium text-[#2D2D2D] transition-colors hover:border-[#2D2D2D] hover:bg-[#2D2D2D] hover:text-[#FAF9F6]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Agregar ({firstSize})
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
