/**
 * Servicio desacoplado de pasarela de pagos para Nube & Hilo.
 * Listo para conectar con Wompi, Mercado Pago o Stripe usando variables de entorno (.env).
 */

const PAYMENT_PROVIDER = import.meta.env.VITE_PAYMENT_PROVIDER || 'mock';
const PAYMENT_PUBLIC_KEY = import.meta.env.VITE_PAYMENT_PUBLIC_KEY || 'pk_test_demo';

export function getPaymentConfig() {
  return {
    provider: PAYMENT_PROVIDER,
    publicKeyConfigured: Boolean(
      PAYMENT_PUBLIC_KEY && !PAYMENT_PUBLIC_KEY.includes('reemplazar')
    ),
  };
}

/**
 * Procesa o inicia una transacción de pago.
 * @param {Object} params
 * @param {number} params.amount Total a cobrar
 * @param {string} params.customerEmail Correo del cliente
 * @param {string} params.customerName Nombre del cliente
 * @param {'paid'|'pending'} [params.simulatedOutcome='paid'] Estado simulado en modo mock
 * @returns {Promise<{ status: 'paid'|'pending'|'failed', provider: string, reference: string, message: string }>}
 */
export async function processPayment({
  amount,
  customerEmail,
  customerName,
  simulatedOutcome = 'paid',
}) {
  const reference = `NH-${PAYMENT_PROVIDER.toUpperCase()}-${Date.now()}`;

  // Simulación de latencia de red hacia la pasarela
  await new Promise((resolve) => setTimeout(resolve, 650));

  if (PAYMENT_PROVIDER === 'wompi') {
    // Punto de integración futuro: Wompi Widget / Checkout Web
    // https://docs.wompi.co/docs/colombia/widget-checkout-web/
    return {
      status: simulatedOutcome,
      provider: 'wompi',
      reference,
      message: `Transacción preparada con Wompi (${customerEmail}) por $${amount}.`,
    };
  }

  if (PAYMENT_PROVIDER === 'mercadopago') {
    // Punto de integración futuro: Mercado Pago Checkout Pro / Bricks
    return {
      status: simulatedOutcome,
      provider: 'mercadopago',
      reference,
      message: `Preferencia creada en Mercado Pago para ${customerName}.`,
    };
  }

  if (PAYMENT_PROVIDER === 'stripe') {
    // Punto de integración futuro: Stripe Elements / Checkout Session
    return {
      status: simulatedOutcome,
      provider: 'stripe',
      reference,
      message: `PaymentIntent preparado con Stripe para ${customerEmail}.`,
    };
  }

  // Modo Mock por defecto (desarrollo / pruebas)
  return {
    status: simulatedOutcome === 'pending' ? 'pending' : 'paid',
    provider: 'mock',
    reference,
    message:
      simulatedOutcome === 'pending'
        ? 'Pago registrado en estado pendiente de confirmación.'
        : 'Pago aprobado exitosamente en modo simulación.',
  };
}
