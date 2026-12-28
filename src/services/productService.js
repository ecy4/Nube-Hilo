import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { isValidUuid, sanitizeImageUrl, sanitizeText, validateImageFile } from '../utils/security';

function assertSupabase() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase no está configurado. Verifica VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en tu archivo .env.');
  }
}

function generateSlug(name) {
  return String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function sanitizeProductPayload(payload) {
  const cleaned = { ...payload };
  if (typeof cleaned.name === 'string') {
    cleaned.name = sanitizeText(cleaned.name, 140);
    if (!cleaned.slug) {
      cleaned.slug = `${generateSlug(cleaned.name)}-${Math.random().toString(36).slice(2, 6)}`;
    }
  }
  if (typeof cleaned.description === 'string') {
    cleaned.description = sanitizeText(cleaned.description, 2000);
  }
  if (typeof cleaned.composition === 'string') {
    cleaned.composition = sanitizeText(cleaned.composition, 300);
  }
  if (typeof cleaned.fit_notes === 'string') {
    cleaned.fit_notes = sanitizeText(cleaned.fit_notes, 300);
  }
  if (typeof cleaned.care_instructions === 'string') {
    cleaned.care_instructions = sanitizeText(cleaned.care_instructions, 500);
  }
  if (Array.isArray(cleaned.images)) {
    cleaned.images = cleaned.images
      .map((url) => sanitizeImageUrl(url))
      .filter(Boolean);
  }
  if (Array.isArray(cleaned.tags)) {
    cleaned.tags = Array.from(
      new Set(
        cleaned.tags
          .map((t) => sanitizeText(String(t), 40).toLowerCase())
          .filter(Boolean)
      )
    );
  }
  return cleaned;
}

export async function getProducts({ includeInactive = false } = {}) {
  assertSupabase();

  let query = supabase
    .from('products')
    .select('*')
    .order('created_at', { ascending: false });

  if (!includeInactive) {
    query = query.eq('is_active', true);
  }

  const { data, error } = await query;
  if (error) throw error;

  return { data: data || [] };
}

export async function getProductById(idOrSlug) {
  assertSupabase();
  if (!idOrSlug || typeof idOrSlug !== 'string') {
    return { data: null };
  }

  const trimmed = idOrSlug.trim();
  const column = isValidUuid(trimmed) ? 'id' : 'slug';

  const { data, error } = await supabase
    .from('products')
    .select('*')
    .eq(column, trimmed)
    .eq('is_active', true)
    .maybeSingle();

  if (error) throw error;
  return { data: data || null };
}

export async function getRelatedProducts(category, excludeId, limit = 4) {
  assertSupabase();
  const { data } = await getProducts();
  const sameCategory = data.filter((p) => p.id !== excludeId && p.category === category);
  if (sameCategory.length >= limit) {
    return sameCategory.slice(0, limit);
  }
  const others = data.filter((p) => p.id !== excludeId && p.category !== category);
  return [...sameCategory, ...others].slice(0, limit);
}

export async function createProduct(payload) {
  assertSupabase();
  const { data, error } = await supabase
    .from('products')
    .insert(sanitizeProductPayload(payload))
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateProduct(id, payload) {
  assertSupabase();
  const { data, error } = await supabase
    .from('products')
    .update(sanitizeProductPayload(payload))
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteProduct(id) {
  assertSupabase();
  const { error } = await supabase.from('products').delete().eq('id', id);
  if (error) throw error;
}

export async function uploadProductImages(files) {
  assertSupabase();
  const uploadedUrls = [];

  for (const file of files) {
    const check = validateImageFile(file);
    if (!check.valid) {
      throw new Error(check.error);
    }

    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${check.ext}`;
    const filePath = `prendas/${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from('product-images')
      .upload(filePath, file, {
        cacheControl: '3600',
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) throw uploadError;

    const { data } = supabase.storage.from('product-images').getPublicUrl(filePath);
    const safeUrl = sanitizeImageUrl(data?.publicUrl);
    if (safeUrl) {
      uploadedUrls.push(safeUrl);
    }
  }

  return uploadedUrls;
}
