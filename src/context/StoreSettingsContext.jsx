import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { HERO_EDITORIAL_IMAGE } from '../constants/catalog';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const DEFAULT_HERO = {
  enabled: true,
  badge: 'Colección Esencial 2026',
  title: 'Siluetas serenas para vestir todos los días.',
  subtitle:
    'Prendas confeccionadas en fibras naturales con paleta neutra, cortes limpios y texturas atemporales. Diseñadas para combinar sin esfuerzo y acompañarte por años.',
  primary_cta_text: 'Explorar colección',
  primary_cta_target: '#catalogo',
  secondary_cta_enabled: true,
  secondary_cta_text: 'Ver abrigos & capas',
  secondary_cta_target: 'Abrigos',
  trust_items_enabled: true,
  trust_items: [
    { title: '100% Fibras', subtitle: 'Lino y algodón' },
    { title: 'Envío Gratis', subtitle: 'Desde $150.000' },
    { title: 'Entrega Exacta', subtitle: 'Pin en mapa' },
  ],
  image_url: HERO_EDITORIAL_IMAGE,
  floating_card_enabled: true,
  floating_card_title: 'Cápsula Neutros',
  floating_card_subtitle: 'Arena • Crema • Salvia • Carbón',
  floating_card_colors: ['#FAF9F6', '#D4C5B9', '#9CAF88', '#2D2D2D'],
};

const DEFAULT_BRANDING = {
  store_name: 'Nube & Hilo',
  initials: 'N&H',
  logo_url: '',
  announcement_enabled: false,
  announcement_text: '',
  footer_description:
    'Prendas esenciales diseñadas con calma, fibras naturales y siluetas atemporales.',
  instagram_url: '',
  tiktok_url: '',
};

const DEFAULT_CATEGORIES = [
  { name: 'Camisas', enabled: true },
  { name: 'Pantalones', enabled: true },
  { name: 'Abrigos', enabled: true },
  { name: 'Vestidos', enabled: true },
  { name: 'Tejidos', enabled: true },
  { name: 'Accesorios', enabled: true },
];

const EMPTY_SETTINGS = {
  payment_methods: [],
  free_shipping_threshold: 150000,
  standard_shipping_cost: 12000,
  shipping_policy: '',
  whatsapp_number: '',
  hero: DEFAULT_HERO,
  branding: DEFAULT_BRANDING,
  categories: DEFAULT_CATEGORIES,
};

function normalizeRow(data) {
  if (!data) return EMPTY_SETTINGS;
  return {
    payment_methods: Array.isArray(data.payment_methods) ? data.payment_methods : [],
    free_shipping_threshold: Number(data.free_shipping_threshold) || 0,
    standard_shipping_cost:
      data.standard_shipping_cost != null ? Number(data.standard_shipping_cost) : 12000,
    shipping_policy: data.shipping_policy || '',
    whatsapp_number: data.whatsapp_number || '',
    hero: {
      ...DEFAULT_HERO,
      ...(data.hero && typeof data.hero === 'object' ? data.hero : {}),
      trust_items:
        Array.isArray(data.hero?.trust_items) && data.hero.trust_items.length > 0
          ? data.hero.trust_items
          : DEFAULT_HERO.trust_items,
      floating_card_colors:
        Array.isArray(data.hero?.floating_card_colors) &&
        data.hero.floating_card_colors.length > 0
          ? data.hero.floating_card_colors
          : DEFAULT_HERO.floating_card_colors,
    },
    branding: {
      ...DEFAULT_BRANDING,
      ...(data.branding && typeof data.branding === 'object' ? data.branding : {}),
    },
    categories:
      Array.isArray(data.categories) && data.categories.length > 0
        ? data.categories
        : DEFAULT_CATEGORIES,
  };
}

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
      .select('*')
      .eq('key', 'general')
      .maybeSingle()
      .then(({ data, error: fetchError }) => {
        if (!active) return;
        if (fetchError) {
          setError(fetchError.message);
          return;
        }
        if (data) {
          setSettings(normalizeRow(data));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function saveStoreSettings(partialSettings) {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('Supabase no está configurado.');
    }

    const merged = {
      payment_methods: partialSettings.payment_methods ?? settings.payment_methods,
      free_shipping_threshold: Math.max(
        0,
        Number(
          partialSettings.free_shipping_threshold ?? settings.free_shipping_threshold
        ) || 0
      ),
      standard_shipping_cost: Math.max(
        0,
        Number(
          partialSettings.standard_shipping_cost ?? settings.standard_shipping_cost
        ) || 0
      ),
      shipping_policy: String(
        partialSettings.shipping_policy ?? settings.shipping_policy ?? ''
      ).trim(),
      whatsapp_number: String(
        partialSettings.whatsapp_number ?? settings.whatsapp_number ?? ''
      ).trim(),
      hero: partialSettings.hero ?? settings.hero,
      branding: partialSettings.branding ?? settings.branding,
      categories: partialSettings.categories ?? settings.categories,
    };

    const { data, error: upsertError } = await supabase
      .from('store_settings')
      .upsert(
        {
          key: 'general',
          ...merged,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'key' }
      )
      .select('*')
      .single();

    if (upsertError) throw upsertError;

    const saved = normalizeRow(data);
    setSettings(saved);
    return saved;
  }

  const value = useMemo(() => {
    const enabledPaymentMethods = (settings.payment_methods || []).filter((m) => m.enabled);
    const activeCategories = (settings.categories || [])
      .filter((c) => c.enabled && c.name)
      .map((c) => c.name);

    return {
      settings,
      hero: settings.hero || DEFAULT_HERO,
      branding: settings.branding || DEFAULT_BRANDING,
      categories: settings.categories || DEFAULT_CATEGORIES,
      activeCategories: activeCategories.length > 0 ? activeCategories : DEFAULT_CATEGORIES.map((c) => c.name),
      paymentMethods: settings.payment_methods || [],
      enabledPaymentMethods,
      freeShippingThreshold: settings.free_shipping_threshold ?? 150000,
      standardShippingCost: settings.standard_shipping_cost ?? 12000,
      shippingPolicy: settings.shipping_policy || '',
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
