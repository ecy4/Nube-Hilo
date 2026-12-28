import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { sanitizeImageUrl, validateImageFile } from '../utils/security';

export async function uploadStoreAsset(file, folder = 'banner') {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase no está configurado.');
  }

  const check = validateImageFile(file);
  if (!check.valid) {
    throw new Error(check.error);
  }

  const safeFolder = folder === 'branding' ? 'branding' : 'banner';
  const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${check.ext}`;
  const filePath = `${safeFolder}/${fileName}`;

  const { error: uploadError } = await supabase.storage
    .from('store-assets')
    .upload(filePath, file, {
      cacheControl: '3600',
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) throw uploadError;

  const { data } = supabase.storage.from('store-assets').getPublicUrl(filePath);
  const safeUrl = sanitizeImageUrl(data?.publicUrl);
  if (!safeUrl) {
    throw new Error('No se pudo obtener la URL pública del archivo.');
  }

  return safeUrl;
}
