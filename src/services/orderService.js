import { isSupabaseConfigured, supabase } from '../lib/supabase';

export async function createOrder({
  customerName,
  customerEmail,
  shippingAddress,
  paymentResult,
  items,
}) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Supabase no está configurado. Configura tu archivo .env para guardar pedidos reales.'
    );
  }

  const rpcPayload = {
    p_customer_name: customerName,
    p_customer_email: customerEmail,
    p_country: shippingAddress.country,
    p_department: shippingAddress.department,
    p_city: shippingAddress.city,
    p_neighborhood: shippingAddress.neighborhood,
    p_address_line: shippingAddress.addressLine,
    p_address_details: shippingAddress.addressDetails || '',
    p_contact_phone: shippingAddress.contactPhone,
    p_latitude: Number(shippingAddress.latitude),
    p_longitude: Number(shippingAddress.longitude),
    p_payment_provider: paymentResult.provider,
    p_payment_status: paymentResult.status,
    p_payment_reference: paymentResult.reference,
    p_items: items.map((item) => ({
      product_id: item.productId,
      size: item.size,
      color: item.color,
      quantity: item.quantity,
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

export async function updateOrderStatus(orderId, status) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase no está configurado.');
  }
  const { data, error } = await supabase
    .from('orders')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', orderId)
    .select('*, order_items(*)')
    .single();

  if (error) throw error;
  return data;
}
