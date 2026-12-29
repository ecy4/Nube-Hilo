import { isSupabaseConfigured, supabase } from '../lib/supabase';

function assertSupabase() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase no está configurado.');
  }
}

export async function validateCouponCode(rawCode, currentSubtotal) {
  assertSupabase();
  const code = String(rawCode || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 40);

  if (code.length < 3) {
    throw new Error('Ingresa un código de cupón válido.');
  }

  // Usar RPC seguro para validar coincidencia exacta sin exponer la tabla public.coupons al público
  const { data, error } = await supabase.rpc('validate_coupon', {
    p_code: code,
    p_subtotal: Math.max(0, Number(currentSubtotal) || 0),
  });

  if (error) throw error;
  if (!data) {
    throw new Error('El cupón no existe o ya no está activo.');
  }

  const discountType = data.discountType === 'fixed' ? 'fixed' : 'percent';
  const discountValue = Number(data.discountValue ?? 0);

  return {
    id: data.id,
    code: data.code,
    discountType,
    discountValue,
    percent: discountType === 'percent' ? discountValue : 0,
    minSubtotal: Number(data.minSubtotal ?? 0),
  };
}

export async function getAllCoupons() {
  assertSupabase();
  const { data, error } = await supabase
    .from('coupons')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function saveCoupon(payload, existingId = null) {
  assertSupabase();
  const cleanCode = String(payload.code || '').trim().toUpperCase();
  if (cleanCode.length < 3) {
    throw new Error('El código debe tener al menos 3 caracteres.');
  }

  const discountType = payload.discount_type === 'fixed' ? 'fixed' : 'percent';
  const discountValue = Math.max(1, Number(payload.discount_value) || 1);
  if (discountType === 'percent' && discountValue > 90) {
    throw new Error('El descuento porcentual no puede superar el 90%.');
  }

  const minPurchase = Math.max(0, Number(payload.min_purchase) || 0);
  const maxUses =
    payload.max_uses === '' || payload.max_uses == null
      ? null
      : Math.max(1, Number(payload.max_uses));

  const row = {
    code: cleanCode,
    discount_type: discountType,
    discount_value: discountValue,
    discount_percent: discountType === 'percent' ? Math.round(discountValue) : 0,
    min_subtotal: minPurchase,
    min_purchase: minPurchase,
    max_uses: maxUses,
    is_active: payload.is_active ?? true,
    expires_at: payload.expires_at ? new Date(payload.expires_at).toISOString() : null,
  };

  if (existingId) {
    const { data, error } = await supabase
      .from('coupons')
      .update(row)
      .eq('id', existingId)
      .select('*')
      .single();
    if (error) throw error;
    return data;
  }

  const { data, error } = await supabase
    .from('coupons')
    .insert(row)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function toggleCouponActive(id, nextActive) {
  assertSupabase();
  const { data, error } = await supabase
    .from('coupons')
    .update({ is_active: Boolean(nextActive) })
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function deleteCoupon(id) {
  assertSupabase();
  const { error } = await supabase.from('coupons').delete().eq('id', id);
  if (error) throw error;
}
