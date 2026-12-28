import { createContext, useContext, useEffect, useState } from 'react';

const WISHLIST_KEY = 'nube_hilo_wishlist_v1';

const WishlistContext = createContext(null);

function loadWishlist() {
  try {
    const raw = localStorage.getItem(WISHLIST_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function WishlistProvider({ children }) {
  const [wishlist, setWishlist] = useState(loadWishlist);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlist));
    } catch {
      // Ignorar
    }
  }, [wishlist]);

  function isFavorite(productId) {
    return wishlist.some((item) => item.id === productId);
  }

  function toggleFavorite(product) {
    if (!product?.id) return;
    setWishlist((prev) => {
      if (prev.some((item) => item.id === product.id)) {
        return prev.filter((item) => item.id !== product.id);
      }
      return [
        {
          id: product.id,
          slug: product.slug || '',
          name: product.name,
          category: product.category,
          price: Number(product.price),
          image: product.images?.[0] || '',
        },
        ...prev,
      ];
    });
  }

  function removeFavorite(productId) {
    setWishlist((prev) => prev.filter((item) => item.id !== productId));
  }

  return (
    <WishlistContext.Provider
      value={{ wishlist, isFavorite, toggleFavorite, removeFavorite }}
    >
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) {
    throw new Error('useWishlist debe usarse dentro de WishlistProvider');
  }
  return ctx;
}
