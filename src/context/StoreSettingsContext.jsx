import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const EMPTY_SETTINGS = {
  payment_methods: [],
  free_shipping_threshold: 150000,
  whatsapp_number: '',
};

const StoreSettingsContext = createContext(null);

export function StoreSettingsProvider({ children }) {
  const [settings, setSettings] = useState(EMPTY_SETTINGS);
  const [loading, setLoading] = useState(Boolean(isSupabaseConfigured && supabase));
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return undefined;
    let active = true;

    supabase
      .from('store_settings')
      .select('payment_methods, free_shipping_threshold, whatsapp_number')
      .eq('key', 'general')
      .maybeSingle()
      .then(({ data, error: fetchError }) => {
        if (!active) return;
        if (fetchError) {
          setError(fetchError.message);
          return;
        }
        if (data) {
          setSettings({
            payment_methods: Array.isArray(data.payment_methods) ? data.payment_methods : [],
            free_shipping_threshold: Number(data.free_shipping_threshold) || 0,
            whatsapp_number: data.whatsapp_number || '',
          });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function saveStoreSettings(nextSettings) {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('Supabase no está configurado.');
    }

    const normalized = {
      payment_methods: nextSettings.payment_methods,
      free_shipping_threshold: Math.max(0, Number(nextSettings.free_shipping_threshold) || 0),
      whatsapp_number: String(nextSettings.whatsapp_number || '').trim(),
    };

    const { data, error: upsertError } = await supabase
      .from('store_settings')
      .upsert(
        {
          key: 'general',
          ...normalized,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'key' }
      )
      .select('payment_methods, free_shipping_threshold, whatsapp_number')
      .single();

    if (upsertError) throw upsertError;

    const saved = {
      payment_methods: Array.isArray(data.payment_methods) ? data.payment_methods : [],
      free_shipping_threshold: Number(data.free_shipping_threshold) || 0,
      whatsapp_number: data.whatsapp_number || '',
    };
    setSettings(saved);
    return saved;
  }

  const value = useMemo(() => {
    const enabledPaymentMethods = (settings.payment_methods || []).filter((m) => m.enabled);
    return {
      settings,
      paymentMethods: settings.payment_methods || [],
      enabledPaymentMethods,
      freeShippingThreshold: settings.free_shipping_threshold ?? 150000,
      whatsappNumber: settings.whatsapp_number || '',
      loading,
      error,
      saveStoreSettings,
    };
  }, [settings, loading, error]);

  return (
    <StoreSettingsContext.Provider value={value}>
      {children}
    </StoreSettingsContext.Provider>
  );
}

export function useStoreSettings() {
  const ctx = useContext(StoreSettingsContext);
  if (!ctx) {
    throw new Error('useStoreSettings debe usarse dentro de StoreSettingsProvider');
  }
  return ctx;
}
