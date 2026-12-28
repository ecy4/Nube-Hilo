import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'nube_hilo_cart_v1';
const SAVED_KEY = 'nube_hilo_saved_v1';
const COUPON_KEY = 'nube_hilo_coupon_v1';

const FREE_SHIPPING_THRESHOLD = 150000;
const FLAT_SHIPPING_COST = 12000;

const AVAILABLE_COUPONS = {
  BIENVENIDA10: {
    code: 'BIENVENIDA10',
    percent: 10,
    minSubtotal: 0,
    label: '10% de descuento de bienvenida',
  },
  NUBE15: {
    code: 'NUBE15',
    percent: 15,
    minSubtotal: 200000,
    label: '15% en compras desde $200.000',
  },
};

const CartContext = createContext(null);

function loadStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => loadStorage(STORAGE_KEY, []));
  const [savedItems, setSavedItems] = useState(() => loadStorage(SAVED_KEY, []));
  const [appliedCoupon, setAppliedCoupon] = useState(() => loadStorage(COUPON_KEY, null));
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignorar errores de almacenamiento privado
    }
  }, [items]);

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify(savedItems));
    } catch {
      // Ignorar
    }
  }, [savedItems]);

  useEffect(() => {
    try {
      if (appliedCoupon) {
        localStorage.setItem(COUPON_KEY, JSON.stringify(appliedCoupon));
      } else {
        localStorage.removeItem(COUPON_KEY);
      }
    } catch {
      // Ignorar
    }
  }, [appliedCoupon]);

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

  function applyCoupon(rawCode) {
    const code = String(rawCode || '').trim().toUpperCase();
    if (!code) {
      return { ok: false, message: 'Ingresa un código de cupón.' };
    }
    const found = AVAILABLE_COUPONS[code];
    if (!found) {
      return { ok: false, message: 'Cupón no válido. Prueba con BIENVENIDA10.' };
    }
    const currentSubtotal = items.reduce((acc, item) => acc + item.price * item.quantity, 0);
    if (currentSubtotal < found.minSubtotal) {
      return {
        ok: false,
        message: `Este cupón requiere una compra mínima de $${found.minSubtotal.toLocaleString('es-CO')}.`,
      };
    }
    setAppliedCoupon(found);
    return { ok: true, message: `Cupón ${found.code} aplicado (${found.label}).` };
  }

  function removeCoupon() {
    setAppliedCoupon(null);
  }

  function clearCart() {
    setItems([]);
    setAppliedCoupon(null);
  }

  const summary = useMemo(() => {
    const totalItems = items.reduce((acc, item) => acc + item.quantity, 0);
    const subtotal = items.reduce((acc, item) => acc + item.price * item.quantity, 0);

    const isCouponEligible =
      appliedCoupon && subtotal > 0 && subtotal >= (appliedCoupon.minSubtotal || 0);
    const discountAmount = isCouponEligible
      ? Math.round((subtotal * appliedCoupon.percent) / 100)
      : 0;
    const discountedSubtotal = Math.max(subtotal - discountAmount, 0);

    const shippingCost =
      discountedSubtotal === 0 || discountedSubtotal >= FREE_SHIPPING_THRESHOLD
        ? 0
        : FLAT_SHIPPING_COST;
    const total = discountedSubtotal + shippingCost;
    const missingForFreeShipping = Math.max(FREE_SHIPPING_THRESHOLD - discountedSubtotal, 0);

    return {
      totalItems,
      subtotal,
      discountAmount,
      shippingCost,
      total,
      missingForFreeShipping,
      freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
    };
  }, [items, appliedCoupon]);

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
