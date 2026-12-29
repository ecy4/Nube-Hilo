import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { containsCardPanPattern, isValidUuid, sanitizeText } from '../utils/security';

export async function createOrder({
  customerName,
  customerEmail,
  shippingAddress,
  paymentProvider = 'Por confirmar',
  paymentReference = '',
  couponCode = null,
  items,
}) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Supabase no está configurado. Configura tu archivo .env para guardar pedidos reales.'
    );
  }

  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('Tu bolsa está vacía.');
  }

  for (const item of items) {
    if (!isValidUuid(item?.productId)) {
      throw new Error('Uno de los artículos de la bolsa tiene un identificador inválido. Vacía la bolsa e intenta de nuevo.');
    }
  }

  if (
    containsCardPanPattern(shippingAddress?.addressDetails || '') ||
    containsCardPanPattern(shippingAddress?.addressLine || '')
  ) {
    throw new Error('Por tu seguridad, no incluyas números de tarjeta en los campos de dirección.');
  }

  const lat = Number(shippingAddress.latitude);
  const lng = Number(shippingAddress.longitude);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    throw new Error('Las coordenadas de envío no son válidas. Ajusta el pin en el mapa.');
  }

  // Nota de seguridad: el frontend NO envía precios, totales ni payment_status.
  // El RPC create_order recalcula precios reales desde public.products y crea la orden en 'pending'.
  const rpcPayload = {
    p_customer_name: sanitizeText(customerName, 120),
    p_customer_email: sanitizeText(customerEmail, 160),
    p_country: sanitizeText(shippingAddress.country, 80),
    p_department: sanitizeText(shippingAddress.department, 80),
    p_city: sanitizeText(shippingAddress.city, 80),
    p_neighborhood: sanitizeText(shippingAddress.neighborhood, 100),
    p_address_line: sanitizeText(shippingAddress.addressLine, 180),
    p_address_details: sanitizeText(shippingAddress.addressDetails || '', 250),
    p_contact_phone: sanitizeText(shippingAddress.contactPhone, 30),
    p_latitude: lat,
    p_longitude: lng,
    p_payment_provider: sanitizeText(paymentProvider || 'Por confirmar', 60),
    p_payment_reference: sanitizeText(paymentReference, 120),
    p_coupon_code: couponCode ? sanitizeText(String(couponCode).toUpperCase(), 40) : null,
    p_items: items.map((item) => ({
      product_id: item.productId,
      size: sanitizeText(item.size, 10),
      color: sanitizeText(item.color || '', 60),
      quantity: Math.max(1, Math.min(50, Number(item.quantity) || 1)),
    })),
  };

  const { data, error } = await supabase.rpc('create_order', rpcPayload);
  if (error) throw error;
  return data;
}

export async function getMyOrders(userId) {
  if (!isSupabaseConfigured || !supabase || !userId) return [];
  const { data, error } = await supabase
    .from('orders')
    .select('*, order_items(*)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function getAllOrders() {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase
    .from('orders')
    .select('*, order_items(*)')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function updateOrderStatus(orderId, payload) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase no está configurado.');
  }

  const updates =
    typeof payload === 'string'
      ? { status: payload }
      : {
          ...(payload.status !== undefined ? { status: payload.status } : {}),
          ...(payload.trackingNumber !== undefined
            ? { tracking_number: sanitizeText(payload.trackingNumber, 120) }
            : {}),
          ...(payload.adminNotes !== undefined
            ? { admin_notes: sanitizeText(payload.adminNotes, 500) }
            : {}),
        };

  const { data, error } = await supabase
    .from('orders')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', orderId)
    .select('*, order_items(*)')
    .single();

  if (error) throw error;
  return data;
}

export async function cancelMyOrder(orderId) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase no está configurado.');
  }

  const { data, error } = await supabase.rpc('cancel_my_order', {
    p_order_id: orderId,
  });

  if (error) throw error;
  return data;
}

export async function deleteOrder(orderId) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase no está configurado.');
  }

  const { error: itemsError } = await supabase
    .from('order_items')
    .delete()
    .eq('order_id', orderId);
  if (itemsError) throw itemsError;

  const { error: orderError } = await supabase
    .from('orders')
    .delete()
    .eq('id', orderId);
  if (orderError) throw orderError;
}
