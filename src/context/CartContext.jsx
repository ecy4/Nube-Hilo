import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { validateCouponCode } from '../services/couponService';
import { isValidUuid, sanitizeImageUrl, sanitizeText } from '../utils/security';
import { useStoreSettings } from './StoreSettingsContext';

const STORAGE_KEY = 'nube_hilo_cart_v1';
const SAVED_KEY = 'nube_hilo_saved_v1';
const FLAT_SHIPPING_COST = 12000;
const VALID_SIZES = new Set(['XS', 'S', 'M', 'L', 'XL']);

const CartContext = createContext(null);

function sanitizeStoredCartItem(raw) {
  if (!raw || typeof raw !== 'object' || !isValidUuid(raw.productId)) {
    return null;
  }
  const price = Number(raw.price);
  if (!Number.isFinite(price) || price < 0) {
    return null;
  }
  const size = VALID_SIZES.has(raw.size) ? raw.size : 'M';
  const color = sanitizeText(String(raw.color || ''), 60);
  const quantity = Math.max(1, Math.min(50, Math.round(Number(raw.quantity) || 1)));

  return {
    key: `${raw.productId}_${size}_${color || 'default'}`,
    productId: raw.productId.trim(),
    name: sanitizeText(String(raw.name || 'Prenda'), 140),
    price,
    image: sanitizeImageUrl(raw.image, ''),
    size,
    color,
    quantity,
    availableSizes: Array.isArray(raw.availableSizes)
      ? raw.availableSizes.filter((s) => VALID_SIZES.has(s))
      : ['XS', 'S', 'M', 'L', 'XL'],
    stockBySize:
      raw.stockBySize && typeof raw.stockBySize === 'object' ? raw.stockBySize : null,
  };
}

function loadStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return fallback;
    return parsed.map(sanitizeStoredCartItem).filter(Boolean).slice(0, 40);
  } catch {
    return fallback;
  }
}

export function CartProvider({ children }) {
  const { freeShippingThreshold, standardShippingCost } = useStoreSettings();
  const [items, setItems] = useState(() => loadStorage(STORAGE_KEY, []));
  const [savedItems, setSavedItems] = useState(() => loadStorage(SAVED_KEY, []));
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignorar
    }
  }, [items]);

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify(savedItems));
    } catch {
      // Ignorar
    }
  }, [savedItems]);

  function addToCart(product, { size, color, quantity = 1, openBag = true }) {
    const key = `${product.id}_${size}_${color || 'default'}`;
    setItems((prev) => {
      const existing = prev.find((item) => item.key === key);
      if (existing) {
        return prev.map((item) =>
          item.key === key ? { ...item, quantity: item.quantity + quantity } : item
        );
      }
      return [
        ...prev,
        {
          key,
          productId: product.id,
          name: product.name,
          price: Number(product.price),
          image: product.images?.[0] || '',
          size,
          color: color || '',
          quantity,
          availableSizes: product.sizes?.length ? product.sizes : ['XS', 'S', 'M', 'L', 'XL'],
          stockBySize: product.stock_by_size || null,
        },
      ];
    });
    if (openBag) setIsDrawerOpen(true);
  }

  function updateQuantity(key, nextQty) {
    if (nextQty <= 0) {
      removeFromCart(key);
      return;
    }
    setItems((prev) =>
      prev.map((item) => (item.key === key ? { ...item, quantity: nextQty } : item))
    );
  }

  function updateItemSize(key, newSize) {
    setItems((prev) => {
      const target = prev.find((i) => i.key === key);
      if (!target || target.size === newSize) return prev;
      const newKey = `${target.productId}_${newSize}_${target.color || 'default'}`;
      const existingNew = prev.find((i) => i.key === newKey);

      if (existingNew) {
        return prev
          .filter((i) => i.key !== key)
          .map((i) =>
            i.key === newKey ? { ...i, quantity: i.quantity + target.quantity } : i
          );
      }

      return prev.map((i) =>
        i.key === key ? { ...i, key: newKey, size: newSize } : i
      );
    });
  }

  function removeFromCart(key) {
    setItems((prev) => prev.filter((item) => item.key !== key));
  }

  function saveForLater(key) {
    const target = items.find((i) => i.key === key);
    if (!target) return;
    setItems((prev) => prev.filter((i) => i.key !== key));
    setSavedItems((prev) => {
      if (prev.some((s) => s.key === target.key)) return prev;
      return [target, ...prev];
    });
  }

  function moveToCart(key) {
    const target = savedItems.find((i) => i.key === key);
    if (!target) return;
    setSavedItems((prev) => prev.filter((i) => i.key !== key));
    setItems((prev) => {
      const existing = prev.find((i) => i.key === target.key);
      if (existing) {
        return prev.map((i) =>
          i.key === target.key ? { ...i, quantity: i.quantity + target.quantity } : i
        );
      }
      return [target, ...prev];
    });
  }

  function removeSavedItem(key) {
    setSavedItems((prev) => prev.filter((i) => i.key !== key));
  }

  async function applyCoupon(rawCode) {
    const currentSubtotal = items.reduce((acc, item) => acc + item.price * item.quantity, 0);
    try {
      const verified = await validateCouponCode(rawCode, currentSubtotal);
      setAppliedCoupon(verified);
      const label =
        verified.discountType === 'fixed'
          ? `-$${verified.discountValue.toLocaleString('es-CO')}`
          : `-${verified.discountValue}%`;
      return {
        ok: true,
        message: `Cupón ${verified.code} aplicado (${label}).`,
      };
    } catch (err) {
      return {
        ok: false,
        message: err.message || 'No se pudo validar el cupón en Supabase.',
      };
    }
  }

  function removeCoupon() {
    setAppliedCoupon(null);
  }

  function clearCart() {
    setItems([]);
    setAppliedCoupon(null);
  }

  const summary = useMemo(() => {
    const threshold = Number(freeShippingThreshold) || 150000;
    const flatShipping = Number(standardShippingCost ?? FLAT_SHIPPING_COST);
    const totalItems = items.reduce((acc, item) => acc + item.quantity, 0);
    const subtotal = items.reduce((acc, item) => acc + item.price * item.quantity, 0);

    const isCouponEligible =
      appliedCoupon && subtotal > 0 && subtotal >= (appliedCoupon.minSubtotal || 0);
    let discountAmount = 0;
    if (isCouponEligible) {
      if (appliedCoupon.discountType === 'fixed') {
        discountAmount = Math.min(Number(appliedCoupon.discountValue || 0), subtotal);
      } else {
        discountAmount = Math.round(
          (subtotal * Number(appliedCoupon.discountValue ?? appliedCoupon.percent ?? 0)) / 100
        );
      }
    }
    const discountedSubtotal = Math.max(subtotal - discountAmount, 0);

    const shippingCost =
      discountedSubtotal === 0 || discountedSubtotal >= threshold ? 0 : flatShipping;
    const total = discountedSubtotal + shippingCost;
    const missingForFreeShipping = Math.max(threshold - discountedSubtotal, 0);

    return {
      totalItems,
      subtotal,
      discountAmount,
      shippingCost,
      total,
      missingForFreeShipping,
      freeShippingThreshold: threshold,
    };
  }, [items, appliedCoupon, freeShippingThreshold, standardShippingCost]);

  const value = {
    items,
    savedItems,
    appliedCoupon,
    isDrawerOpen,
    openDrawer: () => setIsDrawerOpen(true),
    closeDrawer: () => setIsDrawerOpen(false),
    addToCart,
    updateQuantity,
    updateItemSize,
    removeFromCart,
    saveForLater,
    moveToCart,
    removeSavedItem,
    applyCoupon,
    removeCoupon,
    clearCart,
    ...summary,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart debe usarse dentro de un CartProvider');
  }
  return ctx;
}
