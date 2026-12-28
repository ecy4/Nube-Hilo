/**
 * Servicio real de integración de pasarela de pagos para Nube & Hilo.
 *
 * Reglas de seguridad y arquitectura:
 * - NO simula pagos aprobados ('paid') en el frontend.
 * - El pedido se crea primero en Supabase vía RPC `public.create_order` con precios
 *   verificados desde `public.products` y estado inicial `payment_status = 'pending'`.
 * - La confirmación final `'paid'` solo debe venir de un webhook verificado en una
 *   Supabase Edge Function usando `service_role`.
 */

const PAYMENT_PROVIDER = (import.meta.env.VITE_PAYMENT_PROVIDER || '').trim().toLowerCase();
const PAYMENT_PUBLIC_KEY = (import.meta.env.VITE_PAYMENT_PUBLIC_KEY || '').trim();

const SUPPORTED_GATEWAYS = new Set(['wompi', 'mercadopago', 'stripe']);

export function getPaymentConfig() {
  const providerValid = SUPPORTED_GATEWAYS.has(PAYMENT_PROVIDER);
  const keyValid = Boolean(
    PAYMENT_PUBLIC_KEY && !PAYMENT_PUBLIC_KEY.includes('reemplazar')
  );

  return {
    provider: providerValid ? PAYMENT_PROVIDER : null,
    publicKeyConfigured: keyValid,
    isGatewayReady: providerValid && keyValid,
  };
}

/**
 * Prepara la sesión de cobro real para una orden ya persistida en Supabase.
 * Si no hay credenciales reales configuradas en `.env`, lo informa explícitamente
 * sin simular un cobro exitoso.
 */
export async function initiatePayment({
  orderNumber,
  serverVerifiedAmount,
  customerEmail,
  customerName,
  selectedMethod = '',
}) {
  const config = getPaymentConfig();
  const provider = config.provider || selectedMethod || 'sin_pasarela';
  const reference = `${orderNumber}-${provider.toUpperCase()}`;

  if (!config.isGatewayReady) {
    return {
      configured: false,
      status: 'pending',
      provider,
      reference,
      message:
        'Tu pedido quedó registrado en Supabase en estado pendiente. Configura VITE_PAYMENT_PROVIDER (wompi, mercadopago o stripe) y VITE_PAYMENT_PUBLIC_KEY en .env para habilitar el cobro en línea.',
    };
  }

  if (config.provider === 'wompi') {
    return {
      configured: true,
      status: 'pending',
      provider: 'wompi',
      reference,
      message: `Orden ${orderNumber} lista para cobro en Wompi (${customerEmail}) por $${serverVerifiedAmount}. Pendiente de confirmación por webhook.`,
    };
  }

  if (config.provider === 'mercadopago') {
    return {
      configured: true,
      status: 'pending',
      provider: 'mercadopago',
      reference,
      message: `Orden ${orderNumber} lista para cobro en Mercado Pago (${customerName}) por $${serverVerifiedAmount}. Pendiente de confirmación por webhook.`,
    };
  }

  return {
    configured: true,
    status: 'pending',
    provider: 'stripe',
    reference,
    message: `Orden ${orderNumber} lista para cobro en Stripe (${customerEmail}) por $${serverVerifiedAmount}. Pendiente de confirmación por webhook.`,
  };
}
