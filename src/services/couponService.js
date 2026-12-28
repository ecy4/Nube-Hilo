import { isSupabaseConfigured, supabase } from '../lib/supabase';

function assertSupabase() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase no está configurado.');
  }
}

export async function validateCouponCode(rawCode, currentSubtotal) {
  assertSupabase();
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) {
    throw new Error('Ingresa un código de cupón.');
  }

  const { data, error } = await supabase
    .from('coupons')
    .select('id, code, discount_percent, min_subtotal, is_active, expires_at')
    .eq('code', code)
    .eq('is_active', true)
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new Error('El cupón no existe o ya no está activo.');
  }

  if (data.expires_at && new Date(data.expires_at).getTime() < Date.now()) {
    throw new Error('Este cupón ha expirado.');
  }

  if (Number(currentSubtotal) < Number(data.min_subtotal || 0)) {
    throw new Error(
      `Este cupón requiere una compra mínima de $${Number(data.min_subtotal).toLocaleString('es-CO')}.`
    );
  }

  return {
    id: data.id,
    code: data.code,
    percent: Number(data.discount_percent),
    minSubtotal: Number(data.min_subtotal || 0),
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

export async function createCoupon({ code, discountPercent, minSubtotal = 0 }) {
  assertSupabase();
  const cleanCode = String(code || '').trim().toUpperCase();
  const { data, error } = await supabase
    .from('coupons')
    .insert({
      code: cleanCode,
      discount_percent: Number(discountPercent),
      min_subtotal: Number(minSubtotal) || 0,
      is_active: true,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteCoupon(id) {
  assertSupabase();
  const { error } = await supabase.from('coupons').delete().eq('id', id);
  if (error) throw error;
}
