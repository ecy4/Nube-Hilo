import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const SETTINGS_CACHE_KEY = 'nube_hilo_store_settings_v1';

const DEFAULT_PAYMENT_METHODS = [
  {
    id: 'wompi',
    label: 'Wompi',
    enabled: true,
    description: 'Tarjetas, PSE, Nequi y Bancolombia',
  },
  {
    id: 'mercadopago',
    label: 'Mercado Pago',
    enabled: true,
    description: 'Pagos con tarjeta o saldo Mercado Pago',
  },
  {
    id: 'pse',
    label: 'PSE',
    enabled: true,
    description: 'Débito directo desde tu banco en Colombia',
  },
  {
    id: 'nequi',
    label: 'Nequi',
    enabled: true,
    description: 'Pago rápido desde tu cuenta Nequi',
  },
  {
    id: 'daviplata',
    label: 'Daviplata',
    enabled: true,
    description: 'Pago desde tu celular con Daviplata',
  },
  {
    id: 'cards',
    label: 'Tarjetas Débito / Crédito',
    enabled: true,
    description: 'Visa, Mastercard y American Express',
  },
  {
    id: 'cash_on_delivery',
    label: 'Pago contra entrega',
    enabled: false,
    description: 'Paga en efectivo al recibir tu pedido',
  },
  {
    id: 'bank_transfer',
    label: 'Transferencia bancaria',
    enabled: false,
    description: 'Transferencia directa con comprobante',
  },
];

const DEFAULT_SETTINGS = {
  payment_methods: DEFAULT_PAYMENT_METHODS,
  free_shipping_threshold: 150000,
  whatsapp_number: '',
};

function loadCachedSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_CACHE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      payment_methods:
        Array.isArray(parsed.payment_methods) && parsed.payment_methods.length > 0
          ? parsed.payment_methods
          : DEFAULT_PAYMENT_METHODS,
      free_shipping_threshold: Number(parsed.free_shipping_threshold) || 150000,
      whatsapp_number: parsed.whatsapp_number || '',
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

const StoreSettingsContext = createContext(null);

export function StoreSettingsProvider({ children }) {
  const [settings, setSettings] = useState(loadCachedSettings);
  const [loading, setLoading] = useState(Boolean(isSupabaseConfigured && supabase));

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return undefined;
    let active = true;

    supabase
      .from('store_settings')
      .select('payment_methods, free_shipping_threshold, whatsapp_number')
      .eq('key', 'general')
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active || error || !data) return;
        const normalized = {
          payment_methods:
            Array.isArray(data.payment_methods) && data.payment_methods.length > 0
              ? data.payment_methods
              : DEFAULT_PAYMENT_METHODS,
          free_shipping_threshold: Number(data.free_shipping_threshold) || 150000,
          whatsapp_number: data.whatsapp_number || '',
        };
        setSettings(normalized);
        try {
          localStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify(normalized));
        } catch {
          // Ignorar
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
    const normalized = {
      payment_methods: nextSettings.payment_methods,
      free_shipping_threshold: Math.max(0, Number(nextSettings.free_shipping_threshold) || 0),
      whatsapp_number: String(nextSettings.whatsapp_number || '').trim(),
    };

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('store_settings').upsert(
        {
          key: 'general',
          ...normalized,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'key' }
      );
      if (error) throw error;
    }

    setSettings(normalized);
    try {
      localStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify(normalized));
    } catch {
      // Ignorar
    }
    return normalized;
  }

  const value = useMemo(() => {
    const enabledPaymentMethods = (settings.payment_methods || []).filter((m) => m.enabled);
    return {
      settings,
      paymentMethods: settings.payment_methods || DEFAULT_PAYMENT_METHODS,
      enabledPaymentMethods,
      freeShippingThreshold: settings.free_shipping_threshold ?? 150000,
      whatsappNumber: settings.whatsapp_number || '',
      loading,
      saveStoreSettings,
    };
  }, [settings, loading]);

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
