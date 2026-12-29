const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
]);

const MIME_TO_EXT = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value) {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

export function sanitizeRedirectPath(rawPath, fallback = '/') {
  if (typeof rawPath !== 'string') return fallback;
  const trimmed = rawPath.trim();
  // Solo permitir rutas internas relativas (evita open redirect como //evil.com o https://...)
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return fallback;
  }
  return trimmed;
}

export function sanitizeImageUrl(url, fallback = '') {
  if (typeof url !== 'string') return fallback;
  const trimmed = url.trim();
  if (!trimmed) return fallback;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export function validateImageFile(file) {
  if (!file) {
    return { valid: false, error: 'Archivo inválido.' };
  }
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    return {
      valid: false,
      error: `Formato no permitido (${file.name}). Usa JPG, PNG, WebP o AVIF.`,
    };
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return {
      valid: false,
      error: `La imagen ${file.name} supera el límite de 5 MB.`,
    };
  }
  return { valid: true, ext: MIME_TO_EXT[file.type] || 'jpg' };
}

export function sanitizeText(value, maxLength = 250) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLength);
}

/**
 * Detecta si un texto contiene secuencias de 12 a 19 dígitos (posible PAN de tarjeta),
 * incluso separadas por espacios o guiones, para evitar almacenamiento accidental PCI-DSS.
 */
export function containsCardPanPattern(value) {
  if (typeof value !== 'string' || !value) return false;
  const digitsOnly = value.replace(/\D/g, '');
  if (digitsOnly.length >= 12 && digitsOnly.length <= 19) {
    return true;
  }
  return /(?:\d[ -]*?){12,19}/.test(value);
}

/**
 * Enmascara un celular colombiano de 10 dígitos dejando solo prefijo y últimos 4 (ej. "300 ••• 4567").
 */
export function maskColombianPhone(rawPhone) {
  const trimmed = String(rawPhone || '').trim();
  if (/^3\d{2} ••• \d{4}$/.test(trimmed)) return trimmed;
  let digits = trimmed.replace(/\D/g, '');
  if (digits.startsWith('57') && digits.length === 12) {
    digits = digits.slice(2);
  }
  if (!/^3\d{9}$/.test(digits)) {
    return null;
  }
  return `${digits.slice(0, 3)} ••• ${digits.slice(-4)}`;
}

/**
 * Detecta si por error se configuró una llave privada/secreta en una variable pública VITE_*.
 */
export function isLikelySecretKey(rawKey) {
  if (typeof rawKey !== 'string' || !rawKey.trim()) return false;
  const key = rawKey.trim();

  // Prefijos estándar de llaves secretas (Supabase, Wompi, Stripe, webhooks)
  if (/^(sb_secret_|prv_test_|prv_prod_|sk_test_|sk_live_|rk_live_|rk_test_|whsec_)/i.test(key)) {
    return true;
  }

  // Verificar si es un JWT de Supabase con rol service_role
  const parts = key.split('.');
  if (parts.length === 3) {
    try {
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const payload = JSON.parse(atob(base64));
      if (payload?.role === 'service_role') {
        return true;
      }
    } catch {
      // No es JWT decodificable, continuar
    }
  }

  return false;
}

export function generateSecureReference(prefix = 'NH') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  const randomPart = Math.random().toString(36).slice(2, 10).toUpperCase();
  return `${prefix}-${Date.now()}-${randomPart}`;
}

export function validateStrongPassword(password) {
  if (typeof password !== 'string' || password.length < 8) {
    return {
      valid: false,
      error: 'La contraseña debe tener al menos 8 caracteres.',
    };
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return {
      valid: false,
      error: 'La contraseña debe incluir al menos una letra y un número.',
    };
  }
  return { valid: true, error: '' };
}

export function getFriendlyErrorMessage(
  error,
  fallback = 'Ocurrió un problema inesperado. Intenta de nuevo.'
) {
  const msg = typeof error?.message === 'string' ? error.message : '';
  const lower = msg.toLowerCase();

  if (lower.includes('invalid login credentials')) {
    return 'Correo o contraseña incorrectos.';
  }
  if (lower.includes('user already registered')) {
    return 'Ya existe una cuenta registrada con este correo.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Debes confirmar tu correo electrónico antes de iniciar sesión.';
  }
  if (
    lower.includes('stock insuficiente') ||
    lower.includes('no está disponible') ||
    lower.includes('cupón') ||
    lower.includes('método de pago seleccionado') ||
    lower.includes('pci-dss') ||
    lower.includes('solo puedes cancelar') ||
    lower.includes('contraseña')
  ) {
    return msg;
  }
  if (lower.includes('row-level security') || lower.includes('permission denied')) {
    return 'No tienes permisos para realizar esta acción.';
  }
  if (lower.includes('jwt') || lower.includes('debes iniciar sesión')) {
    return 'Tu sesión ha expirado. Inicia sesión nuevamente.';
  }
  if (lower.includes('failed to fetch') || lower.includes('network')) {
    return 'Error de conexión. Verifica tu internet e intenta nuevamente.';
  }

  return fallback;
}
