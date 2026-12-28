import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { sanitizeText } from '../utils/security';

export async function updateUserProfile(userId, payload) {
  if (!isSupabaseConfigured || !supabase || !userId) {
    throw new Error('Supabase no está configurado.');
  }

  const updateData = {
    full_name: sanitizeText(payload.full_name || '', 120),
    display_name: sanitizeText(payload.display_name || '', 80) || null,
    phone: sanitizeText(payload.phone || '', 30) || null,
    document_id: sanitizeText(payload.document_id || '', 40) || null,
    birth_date: payload.birth_date || null,
    preferences: payload.preferences || undefined,
    updated_at: new Date().toISOString(),
  };

  if (updateData.preferences === undefined) {
    delete updateData.preferences;
  }

  const { data, error } = await supabase
    .from('profiles')
    .update(updateData)
    .eq('id', userId)
    .select('id, email, full_name, display_name, phone, document_id, birth_date, preferences, role')
    .single();

  if (error) throw error;
  return data;
}

export async function getUserAddresses(userId) {
  if (!isSupabaseConfigured || !supabase || !userId) return [];
  const { data, error } = await supabase
    .from('user_addresses')
    .select('*')
    .eq('user_id', userId)
    .order('is_default', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function saveUserAddress(userId, address, existingId = null) {
  if (!isSupabaseConfigured || !supabase || !userId) {
    throw new Error('Supabase no está configurado.');
  }

  const lat = Number(address.lat);
  const lng = Number(address.lng);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    throw new Error('Las coordenadas de la dirección no son válidas.');
  }

  if (address.is_default) {
    await supabase
      .from('user_addresses')
      .update({ is_default: false })
      .eq('user_id', userId);
  }

  const row = {
    user_id: userId,
    label: sanitizeText(address.label, 50),
    recipient_name: sanitizeText(address.recipient_name, 120),
    phone: sanitizeText(address.phone, 30),
    country: sanitizeText(address.country || 'Colombia', 80),
    department: sanitizeText(address.department, 80),
    city: sanitizeText(address.city, 80),
    neighborhood: sanitizeText(address.neighborhood, 100),
    address_line: sanitizeText(address.address_line, 180),
    details: sanitizeText(address.details || '', 250),
    lat,
    lng,
    is_default: Boolean(address.is_default),
    updated_at: new Date().toISOString(),
  };

  if (existingId) {
    const { data, error } = await supabase
      .from('user_addresses')
      .update(row)
      .eq('id', existingId)
      .eq('user_id', userId)
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  const { data, error } = await supabase
    .from('user_addresses')
    .insert(row)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function setDefaultAddress(userId, addressId) {
  if (!isSupabaseConfigured || !supabase || !userId) return;
  await supabase
    .from('user_addresses')
    .update({ is_default: false })
    .eq('user_id', userId);

  const { error } = await supabase
    .from('user_addresses')
    .update({ is_default: true, updated_at: new Date().toISOString() })
    .eq('id', addressId)
    .eq('user_id', userId);

  if (error) throw error;
}

export async function deleteUserAddress(addressId) {
  if (!isSupabaseConfigured || !supabase) return;
  const { error } = await supabase
    .from('user_addresses')
    .delete()
    .eq('id', addressId);
  if (error) throw error;
}

export async function getUserPaymentMethods(userId) {
  if (!isSupabaseConfigured || !supabase || !userId) return [];
  const { data, error } = await supabase
    .from('user_payment_methods')
    .select('id, user_id, type, label, brand, last4, phone_account, is_default, created_at')
    .eq('user_id', userId)
    .order('is_default', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

/**
 * Guarda únicamente preferencias seguras o tokens de pasarela.
 * NUNCA almacena números completos de tarjeta, fechas de expiración ni CVV.
 */
export async function saveUserPaymentMethod(userId, method) {
  if (!isSupabaseConfigured || !supabase || !userId) {
    throw new Error('Supabase no está configurado.');
  }

  const allowedTypes = ['card', 'nequi', 'daviplata', 'pse'];
  if (!allowedTypes.includes(method.type)) {
    throw new Error('Tipo de método de pago no válido.');
  }

  let cleanLast4 = null;
  if (method.type === 'card') {
    const digitsOnly = String(method.last4 || '').replace(/\D/g, '');
    if (digitsOnly.length !== 4) {
      throw new Error('Ingresa únicamente los últimos 4 dígitos de tu tarjeta.');
    }
    cleanLast4 = digitsOnly;
  }

  if (method.is_default) {
    await supabase
      .from('user_payment_methods')
      .update({ is_default: false })
      .eq('user_id', userId);
  }

  const row = {
    user_id: userId,
    type: method.type,
    label: sanitizeText(method.label, 80),
    brand: method.type === 'card' ? sanitizeText(method.brand || 'Visa', 30) : null,
    last4: cleanLast4,
    phone_account:
      method.type !== 'card' ? sanitizeText(method.phone_account || '', 60) : null,
    gateway_token: null, // Listo para tokenización real con Wompi / Mercado Pago
    is_default: Boolean(method.is_default),
  };

  const { data, error } = await supabase
    .from('user_payment_methods')
    .insert(row)
    .select('id, user_id, type, label, brand, last4, phone_account, is_default, created_at')
    .single();

  if (error) throw error;
  return data;
}

export async function setDefaultPaymentMethod(userId, methodId) {
  if (!isSupabaseConfigured || !supabase || !userId) return;
  await supabase
    .from('user_payment_methods')
    .update({ is_default: false })
    .eq('user_id', userId);

  const { error } = await supabase
    .from('user_payment_methods')
    .update({ is_default: true, updated_at: new Date().toISOString() })
    .eq('id', methodId)
    .eq('user_id', userId);

  if (error) throw error;
}

export async function deleteUserPaymentMethod(methodId) {
  if (!isSupabaseConfigured || !supabase) return;
  const { error } = await supabase
    .from('user_payment_methods')
    .delete()
    .eq('id', methodId);
  if (error) throw error;
}

export async function updateUserPassword(newPassword) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase no está configurado.');
  }
  if (!newPassword || newPassword.length < 6) {
    throw new Error('La nueva contraseña debe tener al menos 6 caracteres.');
  }
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) throw error;
}
