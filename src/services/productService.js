import { MOCK_PRODUCTS } from '../data/mockProducts';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { sanitizeImageUrl, sanitizeText, validateImageFile } from '../utils/security';

function sanitizeProductPayload(payload) {
  const cleaned = { ...payload };
  if (typeof cleaned.name === 'string') {
    cleaned.name = sanitizeText(cleaned.name, 140);
  }
  if (typeof cleaned.description === 'string') {
    cleaned.description = sanitizeText(cleaned.description, 2000);
  }
  if (Array.isArray(cleaned.images)) {
    cleaned.images = cleaned.images
      .map((url) => sanitizeImageUrl(url))
      .filter(Boolean);
  }
  return cleaned;
}

export async function getProducts({ includeInactive = false } = {}) {
  if (!isSupabaseConfigured || !supabase) {
    return { data: MOCK_PRODUCTS, source: 'mock' };
  }

  let query = supabase
    .from('products')
    .select('*')
    .order('created_at', { ascending: false });

  if (!includeInactive) {
    query = query.eq('is_active', true);
  }

  const { data, error } = await query;
  if (error) {
    return { data: MOCK_PRODUCTS, source: 'mock', error };
  }

  if (!data || data.length === 0) {
    return {
      data: includeInactive ? [] : MOCK_PRODUCTS,
      source: includeInactive ? 'supabase' : 'mock',
    };
  }

  return { data, source: 'supabase' };
}

export async function createProduct(payload) {
  if (!supabase) throw new Error('Supabase no está configurado.');
  const { data, error } = await supabase
    .from('products')
    .insert(sanitizeProductPayload(payload))
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateProduct(id, payload) {
  if (!supabase) throw new Error('Supabase no está configurado.');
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
  if (!supabase) throw new Error('Supabase no está configurado.');
  const { error } = await supabase.from('products').delete().eq('id', id);
  if (error) throw error;
}

export async function uploadProductImages(files) {
  if (!supabase) throw new Error('Supabase no está configurado.');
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
