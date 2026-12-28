import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Image as ImageIcon,
  LayoutTemplate,
  ListTree,
  Loader2,
  Palette,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useStoreSettings } from '../../context/StoreSettingsContext';
import { uploadStoreAsset } from '../../services/storeAssetService';
import { formatPrice } from '../../utils/formatters';
import { getFriendlyErrorMessage, sanitizeImageUrl } from '../../utils/security';

const CMS_SUBTABS = [
  { id: 'hero', label: 'Banner Principal (Hero)', icon: LayoutTemplate },
  { id: 'branding', label: 'Marca, Header y Footer', icon: Palette },
  { id: 'categories', label: 'Categorías del Catálogo', icon: ListTree },
];

export default function StorefrontCmsPanel() {
  const { settings, saveStoreSettings } = useStoreSettings();
  const [subtab, setSubtab] = useState('hero');

  const [heroDraft, setHeroDraft] = useState(settings.hero);
  const [brandingDraft, setBrandingDraft] = useState(settings.branding);
  const [categoriesDraft, setCategoriesDraft] = useState(settings.categories);
  const [freeShippingDraft, setFreeShippingDraft] = useState(
    settings.free_shipping_threshold ?? 150000
  );
  const [whatsappDraft, setWhatsappDraft] = useState(settings.whatsapp_number || '');

  const [newCategoryName, setNewCategoryName] = useState('');
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  useEffect(() => {
    setHeroDraft(settings.hero);
    setBrandingDraft(settings.branding);
    setCategoriesDraft(settings.categories);
    setFreeShippingDraft(settings.free_shipping_threshold ?? 150000);
    setWhatsappDraft(settings.whatsapp_number || '');
  }, [settings]);

  async function handleBannerUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFeedback({ type: '', text: '' });
    setUploadingBanner(true);
    try {
      const url = await uploadStoreAsset(file, 'banner');
      setHeroDraft((prev) => ({ ...prev, image_url: url }));
      setFeedback({
        type: 'success',
        text: 'Imagen del banner subida a Supabase Storage. Pulsa "Guardar cambios" para publicarla.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: getFriendlyErrorMessage(err, 'No se pudo subir la imagen del banner.'),
      });
    } finally {
      setUploadingBanner(false);
    }
  }

  async function handleLogoUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFeedback({ type: '', text: '' });
    setUploadingLogo(true);
    try {
      const url = await uploadStoreAsset(file, 'branding');
      setBrandingDraft((prev) => ({ ...prev, logo_url: url }));
      setFeedback({
        type: 'success',
        text: 'Logo subido a Supabase Storage. Pulsa "Guardar cambios" para aplicarlo.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: getFriendlyErrorMessage(err, 'No se pudo subir el logo.'),
      });
    } finally {
      setUploadingLogo(false);
    }
  }

  function handleTrustItemChange(idx, field, value) {
    setHeroDraft((prev) => {
      const next = [...(prev.trust_items || [])];
      next[idx] = { ...next[idx], [field]: value };
      return { ...prev, trust_items: next };
    });
  }

  function handleFloatingColorChange(idx, hex) {
    setHeroDraft((prev) => {
      const next = [...(prev.floating_card_colors || ['#FAF9F6', '#D4C5B9', '#9CAF88', '#2D2D2D'])];
      next[idx] = hex;
      return { ...prev, floating_card_colors: next };
    });
  }

  function handleAddCategory(e) {
    e.preventDefault();
    const clean = newCategoryName.trim();
    if (!clean) return;
    if (categoriesDraft.some((c) => c.name.toLowerCase() === clean.toLowerCase())) {
      setNewCategoryName('');
      return;
    }
    setCategoriesDraft((prev) => [...prev, { name: clean, enabled: true }]);
    setNewCategoryName('');
  }

  function handleRenameCategory(idx, name) {
    setCategoriesDraft((prev) =>
      prev.map((c, i) => (i === idx ? { ...c, name } : c))
    );
  }

  function handleToggleCategory(idx) {
    setCategoriesDraft((prev) =>
      prev.map((c, i) => (i === idx ? { ...c, enabled: !c.enabled } : c))
    );
  }

  function handleMoveCategory(idx, direction) {
    const target = idx + direction;
    if (target < 0 || target >= categoriesDraft.length) return;
    setCategoriesDraft((prev) => {
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
  }

  function handleDeleteCategory(idx) {
    setCategoriesDraft((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSaveAll(e) {
    if (e) e.preventDefault();
    setFeedback({ type: '', text: '' });
    setSaving(true);
    try {
      const cleanCategories = categoriesDraft
        .map((c) => ({ name: String(c.name || '').trim(), enabled: Boolean(c.enabled) }))
        .filter((c) => c.name.length > 0);

      await saveStoreSettings({
        hero: heroDraft,
        branding: brandingDraft,
        categories: cleanCategories,
        free_shipping_threshold: Number(freeShippingDraft) || 0,
        whatsapp_number: whatsappDraft,
      });
      setFeedback({
        type: 'success',
        text: 'Cambios de apariencia y contenido guardados en Supabase y aplicados en toda la tienda.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: getFriendlyErrorMessage(
          err,
          'No pudimos guardar los cambios en Supabase. Verifica haber ejecutado migration_update.sql.'
        ),
      });
    } finally {
      setSaving(false);
    }
  }

  const enabledCategoryNames = categoriesDraft.filter((c) => c.enabled).map((c) => c.name);

  return (
    <div className="mt-8 space-y-6">
      {/* Sub-navegación CMS */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-nowrap gap-2 overflow-x-auto pb-1 no-scrollbar">
          {CMS_SUBTABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setSubtab(id);
                setFeedback({ type: '', text: '' });
              }}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium transition-colors ${
                subtab === id
                  ? 'bg-[#2D2D2D] text-[#FAF9F6]'
                  : 'border border-[#E5E5E0] bg-white text-[#2D2D2D]/80 hover:border-[#D4C5B9]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={saving || uploadingBanner || uploadingLogo}
          onClick={handleSaveAll}
          className="min-h-[42px] rounded-full bg-[#2D2D2D] px-6 py-2 text-xs font-medium text-[#FAF9F6] transition-colors hover:bg-[#2D2D2D]/90 disabled:opacity-50"
        >
          {saving ? 'Guardando...' : 'Guardar cambios'}
        </button>
      </div>

      {feedback.text && (
        <div
          className={`flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-xs ${
            feedback.type === 'success'
              ? 'border-[#9CAF88] bg-[#9CAF88]/20 text-[#2D2D2D]'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* A. BANNER PRINCIPAL (HERO) */}
      {subtab === 'hero' && (
        <div className="space-y-6">
          {/* Vista previa rápida */}
          <div className="rounded-3xl border border-[#E5E5E0] bg-[#FAF9F6] p-4 sm:p-5">
            <p className="mb-3 text-[11px] font-medium uppercase tracking-wider text-[#2D2D2D]/50">
              Vista previa en vivo del Banner Principal
            </p>
            {!heroDraft.enabled ? (
              <div className="rounded-2xl border border-dashed border-[#D4C5B9] bg-white p-8 text-center text-xs text-[#2D2D2D]/60">
                El banner principal está oculto. Activa el interruptor para mostrarlo en la tienda.
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-[#E5E5E0] bg-white">
                <div className="grid grid-cols-1 md:grid-cols-12">
                  <div className="flex flex-col justify-between p-5 md:col-span-6">
                    <div>
                      {heroDraft.badge && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#E5E5E0] bg-[#FAF9F6] px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-[#2D2D2D]/75">
                          <Sparkles className="h-3 w-3 text-[#9CAF88]" />
                          {heroDraft.badge}
                        </span>
                      )}
                      <h3 className="mt-3 text-xl font-semibold leading-tight text-[#2D2D2D]">
                        {heroDraft.title || 'Título del banner'}
                      </h3>
                      <p className="mt-2 text-xs text-[#2D2D2D]/65 line-clamp-3">
                        {heroDraft.subtitle}
                      </p>
                      <div className="mt-4 flex flex-wrap gap-2">
                        <span className="rounded-full bg-[#2D2D2D] px-4 py-1.5 text-[11px] font-medium text-[#FAF9F6]">
                          {heroDraft.primary_cta_text || 'Explorar colección'}
                        </span>
                        {heroDraft.secondary_cta_enabled && (
                          <span className="rounded-full border border-[#D4C5B9] bg-[#FAF9F6] px-4 py-1.5 text-[11px] font-medium text-[#2D2D2D]">
                            {heroDraft.secondary_cta_text || 'Botón secundario'}
                          </span>
                        )}
                      </div>
                    </div>

                    {heroDraft.trust_items_enabled && (
                      <div className="mt-5 grid grid-cols-3 gap-2 border-t border-[#E5E5E0]/70 pt-3 text-[10px]">
                        {(heroDraft.trust_items || []).slice(0, 3).map((item, idx) => (
                          <div key={idx}>
                            <p className="font-semibold text-[#2D2D2D]">{item.title}</p>
                            <p className="text-[#2D2D2D]/55">{item.subtitle}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="relative min-h-[200px] bg-[#FAF9F6] md:col-span-6">
                    {heroDraft.image_url ? (
                      <img
                        src={sanitizeImageUrl(heroDraft.image_url)}
                        alt="Vista previa Hero"
                        className="h-full w-full object-cover object-center"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-[#2D2D2D]/40">
                        Sin imagen
                      </div>
                    )}
                    {heroDraft.floating_card_enabled && (
                      <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between rounded-xl border border-white/60 bg-white/90 px-3 py-2 backdrop-blur-sm">
                        <div>
                          <p className="text-[9px] uppercase tracking-wider text-[#2D2D2D]/55">
                            {heroDraft.floating_card_title}
                          </p>
                          <p className="text-[11px] font-semibold text-[#2D2D2D]">
                            {heroDraft.floating_card_subtitle}
                          </p>
                        </div>
                        <div className="flex -space-x-1">
                          {(heroDraft.floating_card_colors || []).map((hex, i) => (
                            <span
                              key={i}
                              className="h-3.5 w-3.5 rounded-full border border-white"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Formulario del Hero */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="space-y-5 rounded-3xl border border-[#E5E5E0] bg-white p-6 lg:col-span-7">
              <div className="flex items-center justify-between border-b border-[#E5E5E0] pb-4">
                <div>
                  <h3 className="text-sm font-semibold text-[#2D2D2D]">Textos y Botones</h3>
                  <p className="text-xs text-[#2D2D2D]/55">
                    Controla visibilidad, titular y llamados a la acción.
                  </p>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#2D2D2D]">
                  <input
                    type="checkbox"
                    checked={Boolean(heroDraft.enabled)}
                    onChange={(e) =>
                      setHeroDraft((prev) => ({ ...prev, enabled: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[#2D2D2D]"
                  />
                  Mostrar Hero
                </label>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                    Etiqueta superior (Badge)
                  </label>
                  <input
                    value={heroDraft.badge || ''}
                    onChange={(e) =>
                      setHeroDraft((prev) => ({ ...prev, badge: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                    Título principal
                  </label>
                  <input
                    value={heroDraft.title || ''}
                    onChange={(e) =>
                      setHeroDraft((prev) => ({ ...prev, title: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                    Descripción / Subtítulo
                  </label>
                  <textarea
                    rows={3}
                    value={heroDraft.subtitle || ''}
                    onChange={(e) =>
                      setHeroDraft((prev) => ({ ...prev, subtitle: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                    Texto botón principal
                  </label>
                  <input
                    value={heroDraft.primary_cta_text || ''}
                    onChange={(e) =>
                      setHeroDraft((prev) => ({ ...prev, primary_cta_text: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2 text-xs focus:border-[#2D2D2D] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                    Destino botón principal
                  </label>
                  <select
                    value={heroDraft.primary_cta_target || '#catalogo'}
                    onChange={(e) =>
                      setHeroDraft((prev) => ({ ...prev, primary_cta_target: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2 text-xs focus:border-[#2D2D2D] focus:outline-none"
                  >
                    <option value="#catalogo">Ir al catálogo completo</option>
                    {enabledCategoryNames.map((cat) => (
                      <option key={cat} value={cat}>
                        Categoría: {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2 flex items-center justify-between pt-2">
                  <span className="text-xs font-medium text-[#2D2D2D]">Botón secundario</span>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#2D2D2D]/75">
                    <input
                      type="checkbox"
                      checked={Boolean(heroDraft.secondary_cta_enabled)}
                      onChange={(e) =>
                        setHeroDraft((prev) => ({
                          ...prev,
                          secondary_cta_enabled: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-[#2D2D2D]"
                    />
                    Visible
                  </label>
                </div>

                {heroDraft.secondary_cta_enabled && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                        Texto botón secundario
                      </label>
                      <input
                        value={heroDraft.secondary_cta_text || ''}
                        onChange={(e) =>
                          setHeroDraft((prev) => ({
                            ...prev,
                            secondary_cta_text: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2 text-xs focus:border-[#2D2D2D] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                        Destino botón secundario
                      </label>
                      <select
                        value={heroDraft.secondary_cta_target || 'Abrigos'}
                        onChange={(e) =>
                          setHeroDraft((prev) => ({
                            ...prev,
                            secondary_cta_target: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2 text-xs focus:border-[#2D2D2D] focus:outline-none"
                      >
                        <option value="#catalogo">Catálogo completo</option>
                        {enabledCategoryNames.map((cat) => (
                          <option key={cat} value={cat}>
                            Categoría: {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}
              </div>

              {/* 3 Bloques de confianza */}
              <div className="border-t border-[#E5E5E0] pt-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#2D2D2D]">
                    Bloques de confianza inferiores (3 ítems)
                  </span>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#2D2D2D]/75">
                    <input
                      type="checkbox"
                      checked={Boolean(heroDraft.trust_items_enabled)}
                      onChange={(e) =>
                        setHeroDraft((prev) => ({
                          ...prev,
                          trust_items_enabled: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-[#2D2D2D]"
                    />
                    Mostrar bloques
                  </label>
                </div>

                {heroDraft.trust_items_enabled && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {(heroDraft.trust_items || []).slice(0, 3).map((item, idx) => (
                      <div
                        key={idx}
                        className="space-y-2 rounded-2xl border border-[#E5E5E0] bg-[#FAF9F6] p-3"
                      >
                        <input
                          value={item.title || ''}
                          onChange={(e) => handleTrustItemChange(idx, 'title', e.target.value)}
                          placeholder="Título"
                          className="w-full rounded-lg border border-[#E5E5E0] bg-white px-2.5 py-1.5 text-xs font-medium focus:border-[#2D2D2D] focus:outline-none"
                        />
                        <input
                          value={item.subtitle || ''}
                          onChange={(e) => handleTrustItemChange(idx, 'subtitle', e.target.value)}
                          placeholder={
                            idx === 1
                              ? `Desde ${formatPrice(freeShippingDraft)}`
                              : 'Subtítulo'
                          }
                          className="w-full rounded-lg border border-[#E5E5E0] bg-white px-2.5 py-1.5 text-xs focus:border-[#2D2D2D] focus:outline-none"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Imagen del Hero + Tarjeta flotante */}
            <div className="space-y-5 rounded-3xl border border-[#E5E5E0] bg-white p-6 lg:col-span-5">
              <div>
                <h3 className="text-sm font-semibold text-[#2D2D2D]">Imagen del Banner</h3>
                <p className="mt-0.5 text-xs text-[#2D2D2D]/55">
                  Sube una fotografía editorial directamente a Supabase Storage (`store-assets`).
                </p>

                <label className="mt-3 flex min-h-[110px] cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-[#D4C5B9] bg-[#FAF9F6] p-4 text-center text-xs text-[#2D2D2D]/70 hover:border-[#2D2D2D]">
                  {uploadingBanner ? (
                    <Loader2 className="mb-1.5 h-5 w-5 animate-spin text-[#9CAF88]" />
                  ) : (
                    <Upload className="mb-1.5 h-5 w-5 text-[#9CAF88]" />
                  )}
                  <span className="font-medium text-[#2D2D2D]">
                    {uploadingBanner ? 'Subiendo imagen...' : 'Subir nueva foto del banner'}
                  </span>
                  <span className="mt-0.5 text-[11px] text-[#2D2D2D]/50">
                    JPG, PNG, WebP o AVIF (máx. 5 MB)
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    disabled={uploadingBanner}
                    onChange={handleBannerUpload}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="border-t border-[#E5E5E0] pt-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#2D2D2D]">
                    Tarjeta flotante sobre la foto
                  </span>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#2D2D2D]/75">
                    <input
                      type="checkbox"
                      checked={Boolean(heroDraft.floating_card_enabled)}
                      onChange={(e) =>
                        setHeroDraft((prev) => ({
                          ...prev,
                          floating_card_enabled: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-[#2D2D2D]"
                    />
                    Visible
                  </label>
                </div>

                {heroDraft.floating_card_enabled && (
                  <div className="space-y-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                        Título pequeño
                      </label>
                      <input
                        value={heroDraft.floating_card_title || ''}
                        onChange={(e) =>
                          setHeroDraft((prev) => ({
                            ...prev,
                            floating_card_title: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3 py-2 text-xs focus:border-[#2D2D2D] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                        Subtítulo
                      </label>
                      <input
                        value={heroDraft.floating_card_subtitle || ''}
                        onChange={(e) =>
                          setHeroDraft((prev) => ({
                            ...prev,
                            floating_card_subtitle: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3 py-2 text-xs focus:border-[#2D2D2D] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[#2D2D2D]/75">
                        Colores de los 4 puntos
                      </label>
                      <div className="flex items-center gap-3">
                        {(heroDraft.floating_card_colors || []).slice(0, 4).map((hex, idx) => (
                          <input
                            key={idx}
                            type="color"
                            value={hex}
                            onChange={(e) => handleFloatingColorChange(idx, e.target.value)}
                            className="h-9 w-11 cursor-pointer rounded-xl border border-[#E5E5E0] bg-white p-1"
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* B. MARCA, HEADER Y FOOTER */}
      {subtab === 'branding' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-5 rounded-3xl border border-[#E5E5E0] bg-white p-6 lg:col-span-7">
            <h3 className="text-sm font-semibold text-[#2D2D2D]">Identidad de Marca</h3>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                  Nombre de la tienda
                </label>
                <input
                  value={brandingDraft.store_name || ''}
                  onChange={(e) =>
                    setBrandingDraft((prev) => ({ ...prev, store_name: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                  Iniciales del isotipo (si no usas logo)
                </label>
                <input
                  maxLength={5}
                  value={brandingDraft.initials || ''}
                  onChange={(e) =>
                    setBrandingDraft((prev) => ({ ...prev, initials: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                  Descripción en Footer
                </label>
                <textarea
                  rows={2}
                  value={brandingDraft.footer_description || ''}
                  onChange={(e) =>
                    setBrandingDraft((prev) => ({
                      ...prev,
                      footer_description: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                  Instagram (URL)
                </label>
                <input
                  value={brandingDraft.instagram_url || ''}
                  onChange={(e) =>
                    setBrandingDraft((prev) => ({ ...prev, instagram_url: e.target.value }))
                  }
                  placeholder="https://instagram.com/nubeyhilo"
                  className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2 text-xs focus:border-[#2D2D2D] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                  TikTok (URL)
                </label>
                <input
                  value={brandingDraft.tiktok_url || ''}
                  onChange={(e) =>
                    setBrandingDraft((prev) => ({ ...prev, tiktok_url: e.target.value }))
                  }
                  placeholder="https://tiktok.com/@nubeyhilo"
                  className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2 text-xs focus:border-[#2D2D2D] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                  WhatsApp soporte (ej. 573001234567)
                </label>
                <input
                  value={whatsappDraft}
                  onChange={(e) => setWhatsappDraft(e.target.value)}
                  placeholder="573001234567"
                  className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2 text-xs focus:border-[#2D2D2D] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                  Monto mínimo para envío gratis (COP)
                </label>
                <input
                  type="number"
                  min={0}
                  step={5000}
                  value={freeShippingDraft}
                  onChange={(e) => setFreeShippingDraft(e.target.value)}
                  className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2 text-xs focus:border-[#2D2D2D] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="space-y-5 rounded-3xl border border-[#E5E5E0] bg-white p-6 lg:col-span-5">
            <div>
              <h3 className="text-sm font-semibold text-[#2D2D2D]">Logo en Imagen</h3>
              <div className="mt-3 flex items-center gap-4">
                {brandingDraft.logo_url ? (
                  <img
                    src={sanitizeImageUrl(brandingDraft.logo_url)}
                    alt="Logo"
                    className="h-14 w-14 rounded-2xl border border-[#E5E5E0] object-contain bg-[#FAF9F6] p-1"
                  />
                ) : (
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#E5E5E0] bg-[#FAF9F6]">
                    <ImageIcon className="h-5 w-5 text-[#2D2D2D]/35" />
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full border border-[#2D2D2D] px-4 py-1.5 text-xs font-medium text-[#2D2D2D] hover:bg-[#2D2D2D] hover:text-[#FAF9F6]">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingLogo ? 'Subiendo...' : 'Subir logo'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      disabled={uploadingLogo}
                      onChange={handleLogoUpload}
                      className="hidden"
                    />
                  </label>
                  {brandingDraft.logo_url && (
                    <button
                      type="button"
                      onClick={() =>
                        setBrandingDraft((prev) => ({ ...prev, logo_url: '' }))
                      }
                      className="rounded-full border border-[#E5E5E0] px-3 py-1.5 text-xs text-red-600 hover:bg-red-50"
                    >
                      Quitar
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="border-t border-[#E5E5E0] pt-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-semibold text-[#2D2D2D]">
                  Barra de anuncio superior
                </span>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#2D2D2D]/75">
                  <input
                    type="checkbox"
                    checked={Boolean(brandingDraft.announcement_enabled)}
                    onChange={(e) =>
                      setBrandingDraft((prev) => ({
                        ...prev,
                        announcement_enabled: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-[#2D2D2D]"
                  />
                  Activar
                </label>
              </div>
              <input
                value={brandingDraft.announcement_text || ''}
                onChange={(e) =>
                  setBrandingDraft((prev) => ({
                    ...prev,
                    announcement_text: e.target.value,
                  }))
                }
                placeholder="Ej. Envío gratis en toda Colombia por compras desde $150.000"
                className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-xs focus:border-[#2D2D2D] focus:outline-none"
              />
            </div>
          </div>
        </div>
      )}

      {/* C. GESTOR DE CATEGORÍAS */}
      {subtab === 'categories' && (
        <div className="space-y-5 rounded-3xl border border-[#E5E5E0] bg-white p-6">
          <div>
            <h3 className="text-sm font-semibold text-[#2D2D2D]">
              Categorías del Catálogo y Formulario de Prendas
            </h3>
            <p className="mt-0.5 text-xs text-[#2D2D2D]/60">
              Crea, renombra, reordena o desactiva categorías. Al guardar se actualizarán al
              instante en la tienda.
            </p>
          </div>

          <form onSubmit={handleAddCategory} className="flex flex-col gap-2 sm:flex-row">
            <input
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="Nueva categoría (ej. Zapatos, Joyería, Lino)"
              className="min-h-[42px] flex-1 rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 text-xs focus:border-[#2D2D2D] focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#2D2D2D] px-5 text-xs font-medium text-[#2D2D2D] hover:bg-[#2D2D2D] hover:text-[#FAF9F6]"
            >
              <Plus className="h-4 w-4" />
              Agregar categoría
            </button>
          </form>

          <ul className="divide-y divide-[#E5E5E0] rounded-2xl border border-[#E5E5E0]">
            {categoriesDraft.map((cat, idx) => (
              <li
                key={idx}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div className="flex flex-1 items-center gap-3">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMoveCategory(idx, -1)}
                      aria-label="Subir"
                      className="rounded-lg p-1 text-[#2D2D2D]/50 hover:bg-[#FAF9F6] hover:text-[#2D2D2D] disabled:opacity-25"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === categoriesDraft.length - 1}
                      onClick={() => handleMoveCategory(idx, 1)}
                      aria-label="Bajar"
                      className="rounded-lg p-1 text-[#2D2D2D]/50 hover:bg-[#FAF9F6] hover:text-[#2D2D2D] disabled:opacity-25"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <input
                    value={cat.name}
                    onChange={(e) => handleRenameCategory(idx, e.target.value)}
                    className="w-full max-w-xs rounded-lg border border-transparent bg-transparent px-2 py-1 text-sm font-medium text-[#2D2D2D] hover:border-[#E5E5E0] focus:border-[#2D2D2D] focus:bg-[#FAF9F6] focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={cat.enabled}
                    onClick={() => handleToggleCategory(idx)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      cat.enabled ? 'bg-[#9CAF88]' : 'bg-[#E5E5E0]'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                        cat.enabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCategory(idx)}
                    title="Eliminar categoría"
                    className="rounded-lg p-1.5 text-[#2D2D2D]/45 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
