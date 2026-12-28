import { createContext, useContext, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';

const WishlistContext = createContext(null);

export function WishlistProvider({ children }) {
  const { user, isAuthenticated } = useAuth();
  const [wishlist, setWishlist] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !user?.id) {
      return undefined;
    }

    let active = true;
    supabase
      .from('user_favorites')
      .select('product_id, products(id, slug, name, category, price, images, is_active)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (!active || error) return;
        const mapped = (data || [])
          .filter((row) => row.products && row.products.is_active)
          .map((row) => ({
            id: row.products.id,
            slug: row.products.slug || '',
            name: row.products.name,
            category: row.products.category,
            price: Number(row.products.price),
            image: row.products.images?.[0] || '',
          }));
        setWishlist(mapped);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user?.id]);

  const effectiveWishlist = isAuthenticated ? wishlist : [];

  function isFavorite(productId) {
    return effectiveWishlist.some((item) => item.id === productId);
  }

  async function toggleFavorite(product) {
    if (!isAuthenticated || !user?.id || !supabase || !product?.id) {
      return { requiresAuth: !isAuthenticated };
    }

    const exists = wishlist.some((item) => item.id === product.id);
    if (exists) {
      const { error } = await supabase
        .from('user_favorites')
        .delete()
        .eq('user_id', user.id)
        .eq('product_id', product.id);
      if (error) throw error;
      setWishlist((prev) => prev.filter((item) => item.id !== product.id));
      return { added: false };
    }

    const { error } = await supabase.from('user_favorites').insert({
      user_id: user.id,
      product_id: product.id,
    });
    if (error) throw error;

    setWishlist((prev) => [
      {
        id: product.id,
        slug: product.slug || '',
        name: product.name,
        category: product.category,
        price: Number(product.price),
        image: product.images?.[0] || '',
      },
      ...prev,
    ]);
    return { added: true };
  }

  async function removeFavorite(productId) {
    if (!isAuthenticated || !user?.id || !supabase) return;
    const { error } = await supabase
      .from('user_favorites')
      .delete()
      .eq('user_id', user.id)
      .eq('product_id', productId);
    if (error) throw error;
    setWishlist((prev) => prev.filter((item) => item.id !== productId));
  }

  return (
    <WishlistContext.Provider
      value={{
        wishlist: effectiveWishlist,
        loading,
        isFavorite,
        toggleFavorite,
        removeFavorite,
      }}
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
