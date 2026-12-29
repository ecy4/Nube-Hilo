import { ArrowRight, Bookmark, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { formatPrice } from '../utils/formatters';
import { sanitizeImageUrl } from '../utils/security';

export default function CartDrawer() {
  const navigate = useNavigate();
  const {
    items,
    isDrawerOpen,
    closeDrawer,
    updateQuantity,
    removeFromCart,
    saveForLater,
    subtotal,
    discountAmount,
    appliedCoupon,
    shippingCost,
    total,
    missingForFreeShipping,
    freeShippingThreshold,
  } = useCart();

  if (!isDrawerOpen) return null;

  const progress = Math.min(
    ((subtotal - discountAmount) / freeShippingThreshold) * 100,
    100
  );

  function goTo(path) {
    closeDrawer();
    navigate(path);
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        onClick={closeDrawer}
        className="fixed inset-0 bg-[#2D2D2D]/35 backdrop-blur-[2px] transition-opacity"
      />

      {/* Drawer */}
      <aside className="relative z-10 flex h-full w-full flex-col bg-[#FAF9F6] shadow-2xl sm:w-[420px]">
        <div className="flex items-center justify-between border-b border-[#E5E5E0] bg-white px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#2D2D2D]" />
            <h2 className="text-base font-semibold text-[#2D2D2D]">Tu Bolsa</h2>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            aria-label="Cerrar bolsa"
            className="rounded-full p-1.5 text-[#2D2D2D]/60 transition-colors hover:bg-[#FAF9F6] hover:text-[#2D2D2D]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Barra de envío gratis */}
        <div className="border-b border-[#E5E5E0] bg-white/70 px-6 py-3">
          <p className="text-xs text-[#2D2D2D]/80">
            {missingForFreeShipping > 0
              ? `Te faltan ${formatPrice(missingForFreeShipping)} para obtener envío gratis.`
              : '¡Genial! Tu pedido califica para envío gratuito.'}
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E5E5E0]">
            <div
              className="h-full rounded-full bg-[#9CAF88] transition-all duration-300"
              style={{ width: `${Math.max(0, progress)}%` }}
            />
          </div>
        </div>

        {/* Lista de prendas */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#E5E5E0]/50">
                <ShoppingBag className="h-7 w-7 text-[#2D2D2D]/40" />
              </div>
              <p className="mt-4 text-sm font-medium text-[#2D2D2D]">Tu bolsa está vacía</p>
              <p className="mt-1 max-w-[220px] text-xs text-[#2D2D2D]/60">
                Explora nuestra colección minimalista y elige tus prendas favoritas.
              </p>
              <button
                type="button"
                onClick={() => goTo('/carrito')}
                className="mt-5 rounded-full border border-[#E5E5E0] bg-white px-4 py-2 text-xs font-medium text-[#2D2D2D] hover:border-[#2D2D2D]"
              >
                Ir al carrito
              </button>
            </div>
          ) : (
            <ul className="space-y-3.5">
              {items.map((item) => (
                <li
                  key={item.key}
                  className="flex gap-3.5 rounded-2xl border border-[#E5E5E0] bg-white p-3.5"
                >
                  <Link
                    to={`/producto/${item.productId}`}
                    onClick={closeDrawer}
                    className="shrink-0"
                  >
                    <img
                      src={sanitizeImageUrl(
                        item.image,
                        'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=160&q=70'
                      )}
                      alt={item.name}
                      className="h-24 w-20 rounded-xl object-cover bg-[#FAF9F6]"
                    />
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          to={`/producto/${item.productId}`}
                          onClick={closeDrawer}
                          className="block truncate text-sm font-medium text-[#2D2D2D] hover:underline"
                        >
                          {item.name}
                        </Link>
                        <p className="mt-0.5 text-xs text-[#2D2D2D]/60">
                          Talla: <span className="font-medium text-[#2D2D2D]">{item.size}</span>
                          {item.color ? ` • ${item.color}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.key)}
                        className="text-[#2D2D2D]/40 transition-colors hover:text-red-500"
                        title="Eliminar"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between">
                      <div className="inline-flex items-center rounded-full border border-[#E5E5E0] bg-[#FAF9F6]">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.key, item.quantity - 1)}
                          className="p-1.5 text-[#2D2D2D]/70 hover:text-[#2D2D2D]"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="px-2.5 text-xs font-medium text-[#2D2D2D]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.key, item.quantity + 1)}
                          className="p-1.5 text-[#2D2D2D]/70 hover:text-[#2D2D2D]"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <span className="text-sm font-semibold text-[#2D2D2D]">
                        {formatPrice(item.price * item.quantity)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => saveForLater(item.key)}
                      className="mt-2 inline-flex w-fit items-center gap-1 text-[11px] font-medium text-[#2D2D2D]/55 hover:text-[#2D2D2D]"
                    >
                      <Bookmark className="h-3 w-3" />
                      Guardar para después
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Resumen */}
        {items.length > 0 && (
          <div className="border-t border-[#E5E5E0] bg-white px-6 py-5">
            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-[#2D2D2D]/70">
                <span>Subtotal</span>
                <span>{formatPrice(subtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-[#6A8354]">
                  <span>Descuento ({appliedCoupon?.code})</span>
                  <span>-{formatPrice(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#2D2D2D]/70">
                <span>Envío</span>
                <span>{shippingCost === 0 ? 'Gratis' : formatPrice(shippingCost)}</span>
              </div>
              <div className="flex justify-between border-t border-[#E5E5E0] pt-2 text-base font-semibold text-[#2D2D2D]">
                <span>Total</span>
                <span>{formatPrice(total)}</span>
              </div>
            </div>

            <div className="mt-4 space-y-2">
              <button
                type="button"
                onClick={() => goTo('/checkout')}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#2D2D2D] px-6 py-3 text-sm font-medium text-[#FAF9F6] transition-all hover:bg-[#2D2D2D]/90"
              >
                Continuar compra
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => goTo('/carrito')}
                className="flex min-h-[42px] w-full items-center justify-center rounded-full border border-[#E5E5E0] bg-[#FAF9F6] px-6 py-2.5 text-xs font-medium text-[#2D2D2D] transition-colors hover:border-[#2D2D2D]"
              >
                Ver carrito completo y cupones
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
