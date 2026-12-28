import { MOCK_REVIEWS } from '../data/mockProducts';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { isValidUuid, sanitizeText } from '../utils/security';

const DEMO_REVIEWS_KEY = 'nube_hilo_demo_reviews_v1';
const VALID_SIZES = new Set(['XS', 'S', 'M', 'L', 'XL']);

function loadDemoReviewsMap() {
  try {
    const raw = localStorage.getItem(DEMO_REVIEWS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveDemoReviewsMap(map) {
  try {
    localStorage.setItem(DEMO_REVIEWS_KEY, JSON.stringify(map));
  } catch {
    // Ignorar errores de almacenamiento privado
  }
}

export async function getProductReviews(productId) {
  if (!isValidUuid(productId)) {
    return { data: [], source: 'demo' };
  }

  if (!isSupabaseConfigured || !supabase) {
    const custom = loadDemoReviewsMap()[productId] || [];
    const base = MOCK_REVIEWS[productId] || [];
    return { data: [...custom, ...base], source: 'demo' };
  }

  const { data, error } = await supabase
    .from('product_reviews')
    .select('id, product_id, user_id, author_name, rating, size_bought, comment, created_at')
    .eq('product_id', productId)
    .order('created_at', { ascending: false });

  if (error) {
    const custom = loadDemoReviewsMap()[productId] || [];
    const base = MOCK_REVIEWS[productId] || [];
    return { data: [...custom, ...base], source: 'demo', error };
  }

  return { data: data || [], source: 'supabase' };
}

export async function createProductReview({
  productId,
  userId,
  authorName,
  rating,
  sizeBought,
  comment,
}) {
  if (!isValidUuid(productId)) {
    throw new Error('Identificador de prenda inválido.');
  }

  const cleanComment = sanitizeText(comment, 1000);
  if (cleanComment.length < 5) {
    throw new Error('Escribe un comentario de al menos 5 caracteres.');
  }

  const numericRating = Math.min(5, Math.max(1, Math.round(Number(rating) || 5)));
  const cleanAuthor = sanitizeText(authorName || 'Cliente Nube & Hilo', 80) || 'Cliente Nube & Hilo';
  const cleanSize = VALID_SIZES.has(sizeBought) ? sizeBought : null;

  if (!isSupabaseConfigured || !supabase) {
    const demoReview = {
      id: `demo-${Date.now()}`,
      product_id: productId,
      user_id: userId || 'demo-user',
      author_name: cleanAuthor,
      rating: numericRating,
      size_bought: cleanSize,
      comment: cleanComment,
      created_at: new Date().toISOString(),
    };
    const map = loadDemoReviewsMap();
    map[productId] = [demoReview, ...(map[productId] || [])];
    saveDemoReviewsMap(map);
    return demoReview;
  }

  const { data, error } = await supabase
    .from('product_reviews')
    .insert({
      product_id: productId,
      user_id: userId,
      author_name: cleanAuthor,
      rating: numericRating,
      size_bought: cleanSize,
      comment: cleanComment,
    })
    .select('id, product_id, user_id, author_name, rating, size_bought, comment, created_at')
    .single();

  if (error) throw error;
  return data;
}

export async function deleteProductReview(reviewId, productId) {
  if (!isSupabaseConfigured || !supabase) {
    const map = loadDemoReviewsMap();
    if (map[productId]) {
      map[productId] = map[productId].filter((r) => r.id !== reviewId);
      saveDemoReviewsMap(map);
    }
    return;
  }

  const { error } = await supabase.from('product_reviews').delete().eq('id', reviewId);
  if (error) throw error;
}
