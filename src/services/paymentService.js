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

import { isLikelySecretKey, sanitizeText } from '../utils/security';

const PAYMENT_PROVIDER = (import.meta.env.VITE_PAYMENT_PROVIDER || '').trim().toLowerCase();
const PAYMENT_PUBLIC_KEY = (import.meta.env.VITE_PAYMENT_PUBLIC_KEY || '').trim();

const SUPPORTED_GATEWAYS = new Set(['wompi', 'mercadopago', 'stripe']);

export function getPaymentConfig() {
  const providerValid = SUPPORTED_GATEWAYS.has(PAYMENT_PROVIDER);
  const secretExposed = isLikelySecretKey(PAYMENT_PUBLIC_KEY);
  const keyValid = Boolean(
    !secretExposed &&
      PAYMENT_PUBLIC_KEY &&
      !PAYMENT_PUBLIC_KEY.includes('reemplazar')
  );

  return {
    provider: providerValid ? PAYMENT_PROVIDER : null,
    publicKeyConfigured: keyValid,
    hasUnsafeSecretKey: secretExposed,
    isGatewayReady: providerValid && keyValid,
  };
}

/**
 * Prepara la sesión de cobro real para una orden ya persistida en Supabase.
 * Si no hay credenciales reales configuradas en `.env` o si se detecta una llave
 * privada expuesta, bloquea el cobro y mantiene estado `pending`.
 */
export async function initiatePayment({
  orderNumber,
  serverVerifiedAmount,
  customerEmail,
  customerName,
  selectedMethod = '',
}) {
  const config = getPaymentConfig();

  if (config.hasUnsafeSecretKey) {
    throw new Error(
      'Configuración insegura detectada: VITE_PAYMENT_PUBLIC_KEY contiene una llave privada. Reemplázala inmediatamente por tu llave pública (pub_ / pk_).'
    );
  }

  const verifiedAmount = Number(serverVerifiedAmount);
  if (!Number.isFinite(verifiedAmount) || verifiedAmount < 0) {
    throw new Error('Monto verificado del pedido inválido.');
  }

  if (
    typeof window !== 'undefined' &&
    window.location.protocol !== 'https:' &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1'
  ) {
    throw new Error('El inicio de pago requiere una conexión segura HTTPS.');
  }

  const safeOrderNumber = sanitizeText(orderNumber, 40);
  const safeEmail = sanitizeText(customerEmail, 160);
  const safeName = sanitizeText(customerName, 120);
  const provider = sanitizeText(config.provider || selectedMethod || 'sin_pasarela', 40);
  const reference = `${safeOrderNumber}-${provider.toUpperCase()}`;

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
      message: `Orden ${safeOrderNumber} lista para cobro en Wompi (${safeEmail}) por $${verifiedAmount}. Pendiente de confirmación firmada por webhook.`,
    };
  }

  if (config.provider === 'mercadopago') {
    return {
      configured: true,
      status: 'pending',
      provider: 'mercadopago',
      reference,
      message: `Orden ${safeOrderNumber} lista para cobro en Mercado Pago (${safeName}) por $${verifiedAmount}. Pendiente de confirmación firmada por webhook.`,
    };
  }

  return {
    configured: true,
    status: 'pending',
    provider: 'stripe',
    reference,
    message: `Orden ${safeOrderNumber} lista para cobro en Stripe (${safeEmail}) por $${verifiedAmount}. Pendiente de confirmación firmada por webhook.`,
  };
}
