import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'nube_hilo_cart_v1';
const FREE_SHIPPING_THRESHOLD = 150000;
const FLAT_SHIPPING_COST = 12000;

const CartContext = createContext(null);

function loadInitialCart() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(loadInitialCart);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignorar errores de almacenamiento privado
    }
  }, [items]);

  function addToCart(product, { size, color, quantity = 1 }) {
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
        },
      ];
    });
    setIsDrawerOpen(true);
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

  function removeFromCart(key) {
    setItems((prev) => prev.filter((item) => item.key !== key));
  }

  function clearCart() {
    setItems([]);
  }

  const summary = useMemo(() => {
    const totalItems = items.reduce((acc, item) => acc + item.quantity, 0);
    const subtotal = items.reduce((acc, item) => acc + item.price * item.quantity, 0);
    const shippingCost =
      subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : FLAT_SHIPPING_COST;
    const total = subtotal + shippingCost;
    const missingForFreeShipping = Math.max(FREE_SHIPPING_THRESHOLD - subtotal, 0);

    return {
      totalItems,
      subtotal,
      shippingCost,
      total,
      missingForFreeShipping,
      freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
    };
  }, [items]);

  const value = {
    items,
    isDrawerOpen,
    openDrawer: () => setIsDrawerOpen(true),
    closeDrawer: () => setIsDrawerOpen(false),
    addToCart,
    updateQuantity,
    removeFromCart,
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
