import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  containsCardPanPattern,
  isValidUuid,
  maskColombianPhone,
  sanitizeText,
  validateStrongPassword,
} from '../utils/security';

const ALLOWED_CARD_BRANDS = new Set([
  'Visa',
  'Mastercard',
  'Amex',
  'Diners',
  'Codensa',
  'Otra',
]);

export async function updateUserProfile(userId, payload) {
  if (!isSupabaseConfigured || !supabase || !isValidUuid(userId)) {
    throw new Error('Sesión inválida o Supabase no configurado.');
  }

  const rawValues = [
    payload.full_name,
    payload.display_name,
    payload.phone,
    payload.document_id,
  ];
  if (rawValues.some((val) => containsCardPanPattern(String(val || '')))) {
    throw new Error('Por seguridad, no ingreses números de tarjeta en tus datos personales.');
  }

  const cleanDoc = sanitizeText(payload.document_id || '', 25);
  if (cleanDoc && !/^[A-Za-z0-9.\- ]{4,25}$/.test(cleanDoc)) {
    throw new Error('El documento de identidad contiene caracteres no permitidos.');
  }

  let cleanBirthDate = null;
  if (payload.birth_date) {
    const parsed = new Date(payload.birth_date);
    const now = new Date();
    if (
      Number.isNaN(parsed.getTime()) ||
      parsed > now ||
      parsed.getUTCFullYear() < 1900
    ) {
      throw new Error('Ingresa una fecha de nacimiento válida.');
    }
    cleanBirthDate = String(payload.birth_date).slice(0, 10);
  }

  const updateData = {
    full_name: sanitizeText(payload.full_name || '', 120),
    display_name: sanitizeText(payload.display_name || '', 80) || null,
    phone: sanitizeText(payload.phone || '', 30) || null,
    document_id: cleanDoc || null,
    birth_date: cleanBirthDate,
    updated_at: new Date().toISOString(),
  };

  if (payload.preferences && typeof payload.preferences === 'object') {
    updateData.preferences = {
      newsletter: Boolean(payload.preferences.newsletter),
      order_whatsapp: Boolean(payload.preferences.order_whatsapp),
      order_email: Boolean(payload.preferences.order_email),
    };
  }

  const { data, error } = await supabase
    .from('profiles')
    .update(updateData)
    .eq('id', userId)
    .select('*')
    .single();

  if (error) throw error;
  return data;
}

export async function getUserAddresses(userId) {
  if (!isSupabaseConfigured || !supabase || !isValidUuid(userId)) return [];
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
  if (!isSupabaseConfigured || !supabase || !isValidUuid(userId)) {
    throw new Error('Sesión inválida o Supabase no configurado.');
  }
  if (existingId && !isValidUuid(existingId)) {
    throw new Error('Identificador de dirección inválido.');
  }

  if (
    [
      address.label,
      address.recipient_name,
      address.address_line,
      address.details,
    ].some((v) => containsCardPanPattern(String(v || '')))
  ) {
    throw new Error('Por seguridad, no incluyas números de tarjeta en tu dirección.');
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
  if (!isSupabaseConfigured || !supabase || !isValidUuid(userId) || !isValidUuid(addressId)) {
    return;
  }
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

export async function deleteUserAddress(addressId, userId = null) {
  if (!isSupabaseConfigured || !supabase || !isValidUuid(addressId)) return;
  let query = supabase.from('user_addresses').delete().eq('id', addressId);
  if (userId && isValidUuid(userId)) {
    query = query.eq('user_id', userId);
  }
  const { error } = await query;
  if (error) throw error;
}

export async function getUserPaymentMethods(userId) {
  if (!isSupabaseConfigured || !supabase || !isValidUuid(userId)) return [];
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
 * Guarda únicamente preferencias seguras enmascaradas (cumplimiento PCI-DSS).
 * NUNCA acepta ni transmite números completos de tarjeta (PAN), fechas de expiración, CVV ni tokens desde cliente.
 */
export async function saveUserPaymentMethod(userId, method) {
  if (!isSupabaseConfigured || !supabase || !isValidUuid(userId)) {
    throw new Error('Sesión inválida o Supabase no configurado.');
  }

  if (
    method?.cardNumber ||
    method?.pan ||
    method?.cvv ||
    method?.cvc ||
    method?.expiry ||
    containsCardPanPattern(String(method?.label || '')) ||
    containsCardPanPattern(String(method?.phone_account || '')) ||
    containsCardPanPattern(String(method?.last4 || ''))
  ) {
    throw new Error(
      'Por seguridad PCI-DSS, nunca ingreses números completos de tarjeta, fechas ni códigos CVV.'
    );
  }

  const allowedTypes = ['card', 'nequi', 'daviplata', 'pse'];
  if (!allowedTypes.includes(method.type)) {
    throw new Error('Tipo de método de pago no válido.');
  }

  const cleanLabel = sanitizeText(method.label, 80);
  if (cleanLabel.length < 2) {
    throw new Error('Asigna un alias de al menos 2 caracteres para identificar este método.');
  }

  let cleanLast4 = null;
  let cleanBrand = null;
  let cleanAccountRef = null;

  if (method.type === 'card') {
    const digitsOnly = String(method.last4 || '').replace(/\D/g, '');
    if (digitsOnly.length !== 4) {
      throw new Error('Ingresa únicamente los últimos 4 dígitos de tu tarjeta.');
    }
    cleanLast4 = digitsOnly;
    const candidateBrand = sanitizeText(method.brand || 'Visa', 30);
    cleanBrand = ALLOWED_CARD_BRANDS.has(candidateBrand) ? candidateBrand : 'Otra';
  } else if (method.type === 'nequi' || method.type === 'daviplata') {
    const masked = maskColombianPhone(method.phone_account);
    if (!masked) {
      throw new Error(
        `Ingresa un número celular colombiano válido de 10 dígitos para ${method.type.toUpperCase()}.`
      );
    }
    cleanAccountRef = masked;
  } else if (method.type === 'pse') {
    const bankName = sanitizeText(method.phone_account || '', 60);
    if (bankName.length < 2 || /\d{6,}/.test(bankName.replace(/\D/g, ''))) {
      throw new Error('Ingresa únicamente el nombre de tu banco preferido para PSE.');
    }
    cleanAccountRef = bankName;
  }

  if (method.is_default) {
    await supabase
      .from('user_payment_methods')
      .update({ is_default: false })
      .eq('user_id', userId);
  }

  // Nota: NO se envía gateway_token desde el cliente (columna restringida solo al servidor)
  const row = {
    user_id: userId,
    type: method.type,
    label: cleanLabel,
    brand: cleanBrand,
    last4: cleanLast4,
    phone_account: cleanAccountRef,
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
  if (!isSupabaseConfigured || !supabase || !isValidUuid(userId) || !isValidUuid(methodId)) {
    return;
  }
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

export async function deleteUserPaymentMethod(methodId, userId = null) {
  if (!isSupabaseConfigured || !supabase || !isValidUuid(methodId)) return;
  let query = supabase.from('user_payment_methods').delete().eq('id', methodId);
  if (userId && isValidUuid(userId)) {
    query = query.eq('user_id', userId);
  }
  const { error } = await query;
  if (error) throw error;
}

export async function updateUserPassword(newPassword) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase no está configurado.');
  }
  const check = validateStrongPassword(newPassword);
  if (!check.valid) {
    throw new Error(check.error);
  }
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) throw error;
}
