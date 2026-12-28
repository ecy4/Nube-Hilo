import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Heart,
  Link2,
  MessageCircle,
  Minus,
  Plus,
  RefreshCw,
  Ruler,
  ShieldCheck,
  ShoppingBag,
  Truck,
  Zap,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import ProductReviews from '../components/ProductReviews';
import SizeGuideModal from '../components/SizeGuideModal';
import { useCart } from '../context/CartContext';
import { useStoreSettings } from '../context/StoreSettingsContext';
import { useWishlist } from '../context/WishlistContext';
import { getProductById, getRelatedProducts } from '../services/productService';
import { formatPrice } from '../utils/formatters';
import { sanitizeImageUrl } from '../utils/security';
import NotFoundPage from './NotFoundPage';

const FALLBACK_IMG =
  'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=900&q=80';

export default function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { enabledPaymentMethods, freeShippingThreshold, shippingPolicy } = useStoreSettings();
  const { isFavorite, toggleFavorite } = useWishlist();

  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copiedLink, setCopiedLink] = useState(false);

  const [imageIndex, setImageIndex] = useState(0);
  const [selectedSize, setSelectedSize] = useState('M');
  const [selectedColor, setSelectedColor] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [openAccordion, setOpenAccordion] = useState('details');

  useEffect(() => {
    let active = true;
    window.scrollTo({ top: 0, behavior: 'smooth' });

    getProductById(id)
      .then(async ({ data }) => {
        if (!active) return;
        setProduct(data);

        if (data) {
          const sizes = data.sizes?.length ? data.sizes : ['XS', 'S', 'M', 'L', 'XL'];
          const stockBySize = data.stock_by_size || {};
          const firstSize = sizes.find((sz) => (stockBySize[sz] ?? 1) > 0) || sizes[0];
          const colors = Array.isArray(data.colors) ? data.colors : [];

          setSelectedSize(firstSize);
          setSelectedColor(
            colors[0] ? (typeof colors[0] === 'string' ? colors[0] : colors[0].name) : ''
          );
          setImageIndex(0);
          setQuantity(1);
          setAddedFeedback(false);

          const rel = await getRelatedProducts(data.category, data.id, 3);
          if (active) setRelated(rel);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  function handleBack() {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/');
    }
  }

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-6 lg:px-10 xl:px-12">
        <div className="h-6 w-48 animate-pulse rounded-full bg-[#E5E5E0]/70" />
        <div className="mt-8 flex flex-col gap-8 lg:grid lg:grid-cols-2 lg:gap-12">
          <div className="aspect-[3/4] animate-pulse rounded-3xl border border-[#E5E5E0] bg-white" />
          <div className="h-[520px] animate-pulse rounded-3xl border border-[#E5E5E0] bg-white" />
        </div>
      </div>
    );
  }

  if (!product) {
    return <NotFoundPage />;
  }

  const rawImages = Array.isArray(product.images)
    ? product.images.map((url) => sanitizeImageUrl(url)).filter(Boolean)
    : [];
  const images = rawImages.length ? rawImages : [FALLBACK_IMG];
  const sizes = product.sizes?.length ? product.sizes : ['XS', 'S', 'M', 'L', 'XL'];
  const colors = Array.isArray(product.colors) ? product.colors : [];
  const stockBySize = product.stock_by_size || {};

  const currentStock = stockBySize[selectedSize] ?? product.total_stock ?? 10;
  const isOutOfStock = currentStock <= 0;
  const maxQty = Math.max(1, Math.min(currentStock, 10));

  const compositionText = (product.composition || '').trim();
  const fitNotesText = (product.fit_notes || '').trim();
  const careInstructionsText = (product.care_instructions || '').trim();
  const hasFabricDetails = Boolean(compositionText || fitNotesText || careInstructionsText);

  function handleSelectColor(colorName, idx) {
    setSelectedColor(colorName);
    if (idx < images.length) {
      setImageIndex(idx);
    }
  }

  function handleSelectSize(size) {
    setSelectedSize(size);
    const nextStock = stockBySize[size] ?? 10;
    if (quantity > nextStock) {
      setQuantity(Math.max(1, nextStock));
    }
  }

  function handleAddToBag() {
    if (isOutOfStock) return;
    addToCart(product, {
      size: selectedSize,
      color: selectedColor,
      quantity,
    });
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 2000);
  }

  function handleBuyNow() {
    if (isOutOfStock) return;
    addToCart(product, {
      size: selectedSize,
      color: selectedColor,
      quantity,
      openBag: false,
    });
    navigate('/checkout');
  }

  async function handleCopyLink() {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // Ignorar si el navegador bloquea clipboard
    }
  }

  function handleShareWhatsApp() {
    const url = window.location.href;
    const text = `Mira esta prenda en Nube & Hilo: ${product.name} (${formatPrice(product.price)}) — ${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  }

  const favorited = isFavorite(product.id);

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 sm:py-10 lg:px-10 xl:px-12">
      {/* Breadcrumb y botón Volver */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={handleBack}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#E5E5E0] bg-white px-4 py-1.5 text-xs font-medium text-[#2D2D2D] transition-colors hover:border-[#2D2D2D]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Volver
        </button>

        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-2 text-xs text-[#2D2D2D]/55"
        >
          <Link to="/" className="hover:text-[#2D2D2D]">
            Inicio
          </Link>
          <span>/</span>
          <Link
            to={`/?category=${encodeURIComponent(product.category)}`}
            className="hover:text-[#2D2D2D]"
          >
            {product.category}
          </Link>
          <span>/</span>
          <span className="font-medium text-[#2D2D2D]">{product.name}</span>
        </nav>
      </div>

      {/* Layout principal: apilado en móvil, 2 columnas en desktop */}
      <div className="mt-6 flex flex-col gap-8 sm:mt-8 lg:grid lg:grid-cols-2 lg:gap-12">
        {/* Columna izquierda: Galería editorial 4:5 */}
        <div>
          <div className="group relative aspect-[4/5] w-full overflow-hidden rounded-[28px] bg-[#F5F3EE] ring-1 ring-[#E5E5E0]">
            <img
              src={images[imageIndex]}
              alt={product.name}
              className="absolute inset-0 block h-full w-full object-cover object-top transition-transform duration-700 ease-out group-hover:scale-105"
            />

            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setImageIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1))
                  }
                  aria-label="Imagen anterior"
                  className="absolute left-4 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-2 text-[#2D2D2D] shadow-sm backdrop-blur-sm transition-all hover:bg-white"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setImageIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1))
                  }
                  aria-label="Imagen siguiente"
                  className="absolute right-4 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-2 text-[#2D2D2D] shadow-sm backdrop-blur-sm transition-all hover:bg-white"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            )}
          </div>

          {images.length > 1 && (
            <div className="mt-4 grid grid-cols-4 gap-3 sm:grid-cols-5">
              {images.map((imgUrl, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setImageIndex(idx)}
                  className={`aspect-[3/4] overflow-hidden rounded-2xl border transition-all ${
                    idx === imageIndex
                      ? 'border-[#2D2D2D] ring-2 ring-[#D4C5B9]/70 ring-offset-1'
                      : 'border-[#E5E5E0] opacity-75 hover:opacity-100'
                  }`}
                >
                  <img
                    src={imgUrl}
                    alt={`${product.name} vista ${idx + 1}`}
                    className="block h-full w-full object-cover object-top"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Columna derecha: Compra y detalles */}
        <div>
          <div className="rounded-[28px] border border-[#E5E5E0] bg-white p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full border border-[#E5E5E0] bg-[#FAF9F6] px-3 py-1 text-[11px] font-medium uppercase tracking-[0.16em] text-[#2D2D2D]/75">
                {product.category}
              </span>
              <span
                className={`rounded-full px-3 py-1 text-[11px] font-medium ${
                  isOutOfStock
                    ? 'bg-red-50 text-red-700'
                    : 'bg-[#9CAF88]/20 text-[#2D2D2D]'
                }`}
              >
                {isOutOfStock ? 'Agotado en esta talla' : `${currentStock} unidades disponibles`}
              </span>
            </div>

            <h1 className="mt-4 text-2xl font-semibold tracking-tight text-[#2D2D2D] sm:text-3xl">
              {product.name}
            </h1>

            <p className="mt-2 text-2xl font-semibold text-[#2D2D2D]">
              {formatPrice(product.price)}
            </p>

            {product.description && (
              <p className="mt-4 text-sm leading-relaxed text-[#2D2D2D]/72">
                {product.description}
              </p>
            )}

            {/* Selector de color */}
            {colors.length > 0 && (
              <div className="mt-6 border-t border-[#E5E5E0]/80 pt-5">
                <p className="text-xs text-[#2D2D2D]/60">
                  Tono seleccionado:{' '}
                  <strong className="font-medium text-[#2D2D2D]">{selectedColor}</strong>
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                  {colors.map((c, idx) => {
                    const colorName = typeof c === 'string' ? c : c.name;
                    const colorHex = typeof c === 'string' ? '#D4C5B9' : c.hex;
                    const active = selectedColor === colorName;
                    return (
                      <button
                        key={colorName}
                        type="button"
                        onClick={() => handleSelectColor(colorName, idx)}
                        className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition-all ${
                          active
                            ? 'border-[#2D2D2D] bg-[#FAF9F6] font-medium text-[#2D2D2D]'
                            : 'border-[#E5E5E0] bg-white text-[#2D2D2D]/70 hover:border-[#D4C5B9]'
                        }`}
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-[#E5E5E0]"
                          style={{ backgroundColor: colorHex }}
                        />
                        {colorName}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Selector de talla + Guía */}
            <div className="mt-6">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#2D2D2D]">Selecciona tu talla</span>
                <button
                  type="button"
                  onClick={() => setSizeGuideOpen(true)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#2D2D2D]/70 underline underline-offset-4 hover:text-[#2D2D2D]"
                >
                  <Ruler className="h-3.5 w-3.5 text-[#9CAF88]" />
                  Guía de tallas
                </button>
              </div>

              <div className="mt-2.5 grid grid-cols-5 gap-2">
                {sizes.map((size) => {
                  const szStock = stockBySize[size] ?? 0;
                  const disabled = Object.keys(stockBySize).length > 0 && szStock <= 0;
                  const active = selectedSize === size;
                  return (
                    <button
                      key={size}
                      type="button"
                      disabled={disabled}
                      onClick={() => handleSelectSize(size)}
                      className={`rounded-xl border py-2.5 text-xs font-medium transition-all ${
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

            {/* Cantidad + Agregar a la bolsa + Comprar ahora */}
            <div className="mt-6 space-y-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="inline-flex items-center justify-between rounded-full border border-[#E5E5E0] bg-[#FAF9F6] px-2 py-1 sm:w-32">
                  <button
                    type="button"
                    disabled={quantity <= 1}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Disminuir cantidad"
                    className="rounded-full p-2 text-[#2D2D2D]/70 hover:text-[#2D2D2D] disabled:opacity-35"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="text-sm font-medium text-[#2D2D2D]">{quantity}</span>
                  <button
                    type="button"
                    disabled={quantity >= maxQty}
                    onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                    aria-label="Aumentar cantidad"
                    className="rounded-full p-2 text-[#2D2D2D]/70 hover:text-[#2D2D2D] disabled:opacity-35"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={isOutOfStock}
                  onClick={handleAddToBag}
                  className={`flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-full px-6 py-3.5 text-xs font-medium tracking-wide transition-all ${
                    addedFeedback
                      ? 'bg-[#9CAF88] text-[#2D2D2D]'
                      : 'bg-[#2D2D2D] text-[#FAF9F6] hover:bg-[#2D2D2D]/90'
                  } disabled:cursor-not-allowed disabled:bg-[#E5E5E0] disabled:text-[#2D2D2D]/40`}
                >
                  {addedFeedback ? (
                    <>
                      <Check className="h-4 w-4" />
                      Agregado a tu bolsa
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="h-4 w-4" />
                      {isOutOfStock ? 'Sin stock disponible' : 'Agregar a la bolsa'}
                    </>
                  )}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={isOutOfStock}
                  onClick={handleBuyNow}
                  className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-full border border-[#2D2D2D] bg-[#FAF9F6] px-6 py-3 text-xs font-medium text-[#2D2D2D] transition-colors hover:bg-[#2D2D2D] hover:text-[#FAF9F6] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Zap className="h-3.5 w-3.5" />
                  Comprar ahora
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    const res = await toggleFavorite(product);
                    if (res?.requiresAuth) {
                      navigate(`/auth?redirect=${encodeURIComponent(`/producto/${product.slug || product.id}`)}`);
                    }
                  }}
                  aria-label={favorited ? 'Quitar de favoritos' : 'Guardar en favoritos'}
                  title={favorited ? 'Quitar de favoritos' : 'Guardar en favoritos'}
                  className={`flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-full border transition-colors ${
                    favorited
                      ? 'border-rose-200 bg-rose-50 text-rose-500'
                      : 'border-[#E5E5E0] bg-white text-[#2D2D2D]/70 hover:border-[#2D2D2D] hover:text-[#2D2D2D]'
                  }`}
                >
                  <Heart className={`h-4 w-4 ${favorited ? 'fill-rose-500' : ''}`} />
                </button>

                <button
                  type="button"
                  onClick={handleCopyLink}
                  title="Copiar enlace"
                  className="inline-flex h-[46px] items-center gap-1.5 rounded-full border border-[#E5E5E0] bg-white px-3.5 text-xs font-medium text-[#2D2D2D]/75 transition-colors hover:border-[#2D2D2D] hover:text-[#2D2D2D]"
                >
                  {copiedLink ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#9CAF88]" />
                      Enlace copiado
                    </>
                  ) : (
                    <>
                      <Link2 className="h-3.5 w-3.5" />
                      Copiar
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleShareWhatsApp}
                  title="Compartir por WhatsApp"
                  className="inline-flex h-[46px] items-center gap-1.5 rounded-full border border-[#E5E5E0] bg-white px-3.5 text-xs font-medium text-[#2D2D2D]/75 transition-colors hover:border-[#9CAF88] hover:text-[#2D2D2D]"
                >
                  <MessageCircle className="h-3.5 w-3.5 text-[#9CAF88]" />
                  WhatsApp
                </button>
              </div>
            </div>

            {/* Barra de confianza de pago dinámica */}
            <div className="mt-5 rounded-2xl border border-[#E5E5E0]/80 bg-[#FAF9F6] p-4">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-[#2D2D2D]">
                <ShieldCheck className="h-4 w-4 text-[#9CAF88]" />
                <span>Pago seguro y envío asegurado</span>
                <span className="text-[#2D2D2D]/45">•</span>
                <span className="text-[#2D2D2D]/70">
                  Envío gratis desde {formatPrice(freeShippingThreshold)}
                </span>
              </div>
              {enabledPaymentMethods.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {enabledPaymentMethods.map((pm) => (
                    <span
                      key={pm.id}
                      className="rounded-full border border-[#E5E5E0] bg-white px-2.5 py-0.5 text-[11px] text-[#2D2D2D]/75"
                    >
                      {pm.label}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Acordeones de Composición/Cuidados y Envío/Cambios */}
            <div className="mt-8 divide-y divide-[#E5E5E0] border-t border-[#E5E5E0]">
              {hasFabricDetails && (
                <div>
                  <button
                    type="button"
                    onClick={() =>
                      setOpenAccordion(openAccordion === 'details' ? '' : 'details')
                    }
                    className="flex w-full items-center justify-between py-4 text-left text-xs font-semibold uppercase tracking-wider text-[#2D2D2D]"
                  >
                    <span>Tela, Calce y Cuidados</span>
                    {openAccordion === 'details' ? (
                      <ChevronUp className="h-4 w-4 text-[#2D2D2D]/60" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-[#2D2D2D]/60" />
                    )}
                  </button>
                  {openAccordion === 'details' && (
                    <div className="space-y-2.5 pb-4 text-xs leading-relaxed text-[#2D2D2D]/75">
                      {compositionText && (
                        <p>
                          <strong className="text-[#2D2D2D]">Composición:</strong>{' '}
                          {compositionText}
                        </p>
                      )}
                      {fitNotesText && (
                        <p>
                          <strong className="text-[#2D2D2D]">Calce:</strong> {fitNotesText}
                        </p>
                      )}
                      {careInstructionsText && (
                        <p>
                          <strong className="text-[#2D2D2D]">Cuidados de lavado:</strong>{' '}
                          {careInstructionsText}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div>
                <button
                  type="button"
                  onClick={() =>
                    setOpenAccordion(openAccordion === 'shipping' ? '' : 'shipping')
                  }
                  className="flex w-full items-center justify-between py-4 text-left text-xs font-semibold uppercase tracking-wider text-[#2D2D2D]"
                >
                  <span>Envíos y Cambios</span>
                  {openAccordion === 'shipping' ? (
                    <ChevronUp className="h-4 w-4 text-[#2D2D2D]/60" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-[#2D2D2D]/60" />
                  )}
                </button>
                {openAccordion === 'shipping' && (
                  <div className="space-y-2.5 pb-4 text-xs leading-relaxed text-[#2D2D2D]/75">
                    <p className="flex items-start gap-2">
                      <Truck className="mt-0.5 h-4 w-4 shrink-0 text-[#9CAF88]" />
                      <span>
                        {freeShippingThreshold > 0
                          ? `Envío gratuito en compras superiores a ${formatPrice(freeShippingThreshold)}.`
                          : 'Envío gratuito en todas tus compras.'}
                      </span>
                    </p>
                    {shippingPolicy && (
                      <p className="flex items-start gap-2 whitespace-pre-line">
                        <RefreshCw className="mt-0.5 h-4 w-4 shrink-0 text-[#9CAF88]" />
                        <span>{shippingPolicy}</span>
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Reseñas y comentarios */}
      <ProductReviews productId={product.id} />

      {/* Prendas relacionadas */}
      {related.length > 0 && (
        <section className="mt-16 border-t border-[#E5E5E0] pt-12">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#2D2D2D]/50">
                También te puede gustar
              </p>
              <h2 className="mt-1 text-2xl font-semibold tracking-tight text-[#2D2D2D]">
                Prendas Relacionadas
              </h2>
            </div>
            <Link
              to={`/?category=${encodeURIComponent(product.category)}`}
              className="text-xs font-medium text-[#2D2D2D]/70 underline underline-offset-4 hover:text-[#2D2D2D]"
            >
              Ver toda la categoría
            </Link>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6 xl:grid-cols-4">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}

      <SizeGuideModal
        isOpen={sizeGuideOpen}
        onClose={() => setSizeGuideOpen(false)}
        category={product.category}
      />
    </div>
  );
}
