import { MOCK_PRODUCTS } from '../data/mockProducts';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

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
    console.error('Error obteniendo productos de Supabase:', error.message);
    return { data: MOCK_PRODUCTS, source: 'mock', error };
  }

  if (!data || data.length === 0) {
    return { data: includeInactive ? [] : MOCK_PRODUCTS, source: includeInactive ? 'supabase' : 'mock' };
  }

  return { data, source: 'supabase' };
}

export async function createProduct(payload) {
  if (!supabase) throw new Error('Supabase no está configurado.');
  const { data, error } = await supabase
    .from('products')
    .insert(payload)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateProduct(id, payload) {
  if (!supabase) throw new Error('Supabase no está configurado.');
  const { data, error } = await supabase
    .from('products')
    .update(payload)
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
    const ext = file.name.split('.').pop();
    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const filePath = `prendas/${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from('product-images')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false,
      });

    if (uploadError) throw uploadError;

    const { data } = supabase.storage.from('product-images').getPublicUrl(filePath);
    if (data?.publicUrl) {
      uploadedUrls.push(data.publicUrl);
    }
  }

  return uploadedUrls;
}
