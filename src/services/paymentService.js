/**
 * Servicio desacoplado de pasarela de pagos para Nube & Hilo.
 *
 * Arquitectura segura (anti-manipulación de precios):
 * 1. El pedido se crea primero mediante el RPC `public.create_order`, que recalcula
 *    subtotal, envío y total desde `public.products` y guarda `payment_status = 'pending'`.
 * 2. Este servicio inicia el intento de pago usando el `order.total` y `order.order_number`
 *    devueltos por el servidor (nunca montos calculados en el cliente).
 * 3. En producción (Wompi / Mercado Pago / Stripe), la transición de `payment_status`
 *    de `'pending'` a `'paid'` se realiza exclusivamente desde una Supabase Edge Function
 *    que valida la firma criptográfica del webhook de la pasarela usando `service_role`.
 */

const PAYMENT_PROVIDER = import.meta.env.VITE_PAYMENT_PROVIDER || 'mock';
const PAYMENT_PUBLIC_KEY = import.meta.env.VITE_PAYMENT_PUBLIC_KEY || '';

export function getPaymentConfig() {
  return {
    provider: PAYMENT_PROVIDER,
    publicKeyConfigured: Boolean(
      PAYMENT_PUBLIC_KEY && !PAYMENT_PUBLIC_KEY.includes('reemplazar')
    ),
  };
}

/**
 * Inicia una sesión de pago para una orden ya validada y creada en el servidor.
 * @param {Object} params
 * @param {string} params.orderNumber Número de orden generado por el servidor
 * @param {number} params.serverVerifiedAmount Monto total devuelto por public.create_order
 * @param {string} params.customerEmail Correo del cliente
 * @param {string} params.customerName Nombre del cliente
 * @param {'paid'|'pending'} [params.simulatedOutcome='pending'] Resultado visual en modo simulación
 * @returns {Promise<{ status: 'paid'|'pending'|'failed', provider: string, reference: string, message: string }>}
 */
export async function initiatePayment({
  orderNumber,
  serverVerifiedAmount,
  customerEmail,
  customerName,
  simulatedOutcome = 'pending',
}) {
  const reference = `${orderNumber || 'NH'}-${PAYMENT_PROVIDER.toUpperCase()}`;

  // Simulación de latencia de red hacia la pasarela
  await new Promise((resolve) => setTimeout(resolve, 500));

  if (PAYMENT_PROVIDER === 'wompi') {
    // Integración producción: abrir Widget de Wompi con firma de integridad generada en Edge Function
    return {
      status: 'pending',
      provider: 'wompi',
      reference,
      message: `Checkout Wompi preparado para ${customerEmail} por monto verificado ($${serverVerifiedAmount}).`,
    };
  }

  if (PAYMENT_PROVIDER === 'mercadopago') {
    // Integración producción: solicitar preference_id a Edge Function usando order_id
    return {
      status: 'pending',
      provider: 'mercadopago',
      reference,
      message: `Preferencia Mercado Pago preparada para ${customerName}.`,
    };
  }

  if (PAYMENT_PROVIDER === 'stripe') {
    // Integración producción: solicitar client_secret de PaymentIntent a Edge Function
    return {
      status: 'pending',
      provider: 'stripe',
      reference,
      message: `Sesión Stripe preparada para ${customerEmail}.`,
    };
  }

  return {
    status: simulatedOutcome === 'paid' ? 'paid' : 'pending',
    provider: 'mock',
    reference,
    message:
      simulatedOutcome === 'paid'
        ? 'Simulación de pago completada. En producción el estado pasa a pagado vía webhook verificado.'
        : 'Pedido registrado en estado pendiente de confirmación de pago.',
  };
}
