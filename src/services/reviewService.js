import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { isValidUuid, sanitizeText } from '../utils/security';

const VALID_SIZES = new Set(['XS', 'S', 'M', 'L', 'XL']);

function assertSupabase() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase no está configurado.');
  }
}

export async function getProductReviews(productId) {
  assertSupabase();
  if (!isValidUuid(productId)) {
    return [];
  }

  const { data, error } = await supabase
    .from('product_reviews')
    .select('id, product_id, user_id, author_name, rating, size_bought, comment, created_at')
    .eq('product_id', productId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function createProductReview({
  productId,
  userId,
  authorName,
  rating,
  sizeBought,
  comment,
}) {
  assertSupabase();
  if (!isValidUuid(productId)) {
    throw new Error('Identificador de prenda inválido.');
  }

  const cleanComment = sanitizeText(comment, 1000);
  if (cleanComment.length < 5) {
    throw new Error('Escribe un comentario de al menos 5 caracteres.');
  }

  const numericRating = Math.min(5, Math.max(1, Math.round(Number(rating) || 5)));
  const cleanAuthor =
    sanitizeText(authorName || 'Cliente Nube & Hilo', 80) || 'Cliente Nube & Hilo';
  const cleanSize = VALID_SIZES.has(sizeBought) ? sizeBought : null;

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

export async function deleteProductReview(reviewId) {
  assertSupabase();
  const { error } = await supabase.from('product_reviews').delete().eq('id', reviewId);
  if (error) throw error;
}

export async function getAllReviewsForAdmin() {
  assertSupabase();
  const { data, error } = await supabase
    .from('product_reviews')
    .select(
      'id, product_id, user_id, author_name, rating, size_bought, comment, created_at, products(id, name, slug)'
    )
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}
