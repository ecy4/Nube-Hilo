import { createClient } from '@supabase/supabase-js';
import { isLikelySecretKey } from '../utils/security';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

// Guardia fail-closed: nunca inicializar el cliente del navegador si por error se puso service_role / sb_secret_
export const hasForbiddenSecretInClient = isLikelySecretKey(supabaseAnonKey);

export const isSupabaseConfigured = Boolean(
  !hasForbiddenSecretInClient &&
    supabaseUrl &&
    supabaseUrl.startsWith('https://') &&
    supabaseAnonKey &&
    !supabaseUrl.includes('tu-proyecto.supabase.co') &&
    !supabaseAnonKey.includes('tu-clave-anon')
);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
