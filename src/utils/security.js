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
  if (lower.includes('stock insuficiente') || lower.includes('no está disponible')) {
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
