import { useCallback, useEffect, useRef, useState } from 'react';
import { forwardGeocodeCascade } from '../services/geocodingService';
import LocationMap from './LocationMap';

const LABEL_PRESETS = ['Casa', 'Oficina', 'Otro'];

export default function AddressFormWithMap({
  value,
  onChange,
  errors = {},
  showLabelChips = false,
  showDefaultCheckbox = false,
  showActions = false,
  onCancel,
  saving = false,
  submitLabel = 'Guardar dirección',
  mapHeightClass = 'min-h-[300px] sm:min-h-[380px] lg:h-full lg:min-h-[460px]',
}) {
  const [mapZoom, setMapZoom] = useState(15);
  const [cascadeNotice, setCascadeNotice] = useState('');
  const [syncingFromForm, setSyncingFromForm] = useState(false);

  const debounceRef = useRef(null);
  const abortRef = useRef(null);
  const skipNextAutoSyncRef = useRef(false);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (abortRef.current) abortRef.current.abort();
    };
  }, []);

  const scheduleForwardGeocode = useCallback(
    (nextVal) => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (abortRef.current) abortRef.current.abort();

      const hasEnoughInput =
        (nextVal.addressLine || '').trim().length >= 4 ||
        (nextVal.neighborhood || '').trim().length >= 3 ||
        (nextVal.city || '').trim().length >= 3;

      if (!hasEnoughInput) return;

      debounceRef.current = setTimeout(async () => {
        const controller = new AbortController();
        abortRef.current = controller;
        setSyncingFromForm(true);
        setCascadeNotice('');
        try {
          const result = await forwardGeocodeCascade(
            {
              addressLine: nextVal.addressLine,
              neighborhood: nextVal.neighborhood,
              city: nextVal.city,
              department: nextVal.department,
              country: nextVal.country,
            },
            controller.signal
          );

          if (!result) return;

          skipNextAutoSyncRef.current = true;
          setMapZoom(result.zoom || 15);
          onChange({
            ...nextVal,
            latitude: result.lat,
            longitude: result.lng,
          });

          if (result.level === 'neighborhood' && result.fallbackNeighborhood) {
            setCascadeNotice(
              `Ubicado en ${result.fallbackNeighborhood}. Arrastra el pin a tu dirección exacta.`
            );
          } else if (result.level === 'city' && result.fallbackCity) {
            setCascadeNotice(
              `Ubicado en ${result.fallbackCity}. Arrastra el pin a tu dirección exacta.`
            );
          }
        } catch (err) {
          if (err?.name !== 'AbortError') {
            // Silencioso en auto-sync; el usuario puede arrastrar el pin
          }
        } finally {
          setSyncingFromForm(false);
        }
      }, 800);
    },
    [onChange]
  );

  function updateField(field, fieldValue, triggerGeocode = false) {
    const next = { ...value, [field]: fieldValue };
    onChange(next);
    if (triggerGeocode) {
      scheduleForwardGeocode(next);
    }
  }

  const handleMapPinChange = useCallback(
    (lat, lng) => {
      setCascadeNotice('');
      onChange({ ...value, latitude: lat, longitude: lng });
    },
    [onChange, value]
  );

  const handleAddressResolved = useCallback(
    (resolved) => {
      skipNextAutoSyncRef.current = true;
      setCascadeNotice('');
      onChange({
        ...value,
        country: resolved.country || value.country || 'Colombia',
        department: resolved.department || value.department,
        city: resolved.city || value.city,
        neighborhood: resolved.neighborhood || value.neighborhood,
        addressLine: resolved.addressLine || value.addressLine,
      });
    },
    [onChange, value]
  );

  const isPresetLabel = value.label === 'Casa' || value.label === 'Oficina';
  const activeChip = isPresetLabel ? value.label : 'Otro';

  return (
    <div className="space-y-6">
      {/* Layout Mapa Primero: arriba en celular, 2 columnas igualadas en desktop */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
        {/* Columna izquierda: Mapa + Buscador unificado + GPS */}
        <div className="flex flex-col lg:col-span-6">
          <LocationMap
            latitude={value.latitude}
            longitude={value.longitude}
            zoomLevel={mapZoom}
            externalNotice={cascadeNotice}
            syncingFromForm={syncingFromForm}
            onChange={handleMapPinChange}
            onAddressResolved={handleAddressResolved}
            draggable={true}
            heightClass={mapHeightClass}
          />
        </div>

        {/* Columna derecha: 2 bloques visuales limpios */}
        <div className="space-y-6 lg:col-span-6">
          {/* Bloque 1: Detalles de la dirección */}
          <div className="space-y-3.5">
            <p className="text-xs font-medium uppercase tracking-wider text-neutral-500">
              1. Detalles de la dirección
            </p>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/80">
                  Dirección exacta <span className="text-red-500">*</span>
                </label>
                <input
                  required
                  value={value.addressLine || ''}
                  onChange={(e) => updateField('addressLine', e.target.value, true)}
                  placeholder="Ej. Carrera 48A # 111 - 12"
                  className={`w-full rounded-xl border bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#2D2D2D] placeholder:text-[#2D2D2D]/40 focus:bg-white focus:outline-none ${
                    errors.addressLine
                      ? 'border-red-400 focus:border-red-500'
                      : 'border-[#E5E5E0] focus:border-[#2D2D2D]'
                  }`}
                />
                {errors.addressLine && (
                  <p className="mt-1 text-[11px] text-red-600">{errors.addressLine}</p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/80">
                  Apto / Torre / Indicaciones
                </label>
                <input
                  value={value.addressDetails || ''}
                  onChange={(e) => updateField('addressDetails', e.target.value, false)}
                  placeholder="Ej. Apto 402, portería 24h"
                  className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#2D2D2D] placeholder:text-[#2D2D2D]/40 focus:border-[#2D2D2D] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/80">
                  Barrio <span className="text-red-500">*</span>
                </label>
                <input
                  required
                  value={value.neighborhood || ''}
                  onChange={(e) => updateField('neighborhood', e.target.value, true)}
                  placeholder="Ej. El Poblado"
                  className={`w-full rounded-xl border bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#2D2D2D] placeholder:text-[#2D2D2D]/40 focus:bg-white focus:outline-none ${
                    errors.neighborhood
                      ? 'border-red-400 focus:border-red-500'
                      : 'border-[#E5E5E0] focus:border-[#2D2D2D]'
                  }`}
                />
                {errors.neighborhood && (
                  <p className="mt-1 text-[11px] text-red-600">{errors.neighborhood}</p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/80">
                  Ciudad <span className="text-red-500">*</span>
                </label>
                <input
                  required
                  value={value.city || ''}
                  onChange={(e) => updateField('city', e.target.value, true)}
                  placeholder="Ej. Medellín / Bogotá"
                  className={`w-full rounded-xl border bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#2D2D2D] placeholder:text-[#2D2D2D]/40 focus:bg-white focus:outline-none ${
                    errors.city
                      ? 'border-red-400 focus:border-red-500'
                      : 'border-[#E5E5E0] focus:border-[#2D2D2D]'
                  }`}
                />
                {errors.city && (
                  <p className="mt-1 text-[11px] text-red-600">{errors.city}</p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/80">
                  Departamento <span className="text-red-500">*</span>
                </label>
                <input
                  required
                  value={value.department || ''}
                  onChange={(e) => updateField('department', e.target.value, true)}
                  placeholder="Ej. Antioquia / Cundinamarca"
                  className={`w-full rounded-xl border bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#2D2D2D] placeholder:text-[#2D2D2D]/40 focus:bg-white focus:outline-none ${
                    errors.department
                      ? 'border-red-400 focus:border-red-500'
                      : 'border-[#E5E5E0] focus:border-[#2D2D2D]'
                  }`}
                />
                {errors.department && (
                  <p className="mt-1 text-[11px] text-red-600">{errors.department}</p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/80">
                  País
                </label>
                <input
                  required
                  value={value.country || 'Colombia'}
                  onChange={(e) => updateField('country', e.target.value, false)}
                  className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#2D2D2D] focus:border-[#2D2D2D] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Bloque 2: Quién recibe */}
          <div className="space-y-3.5 border-t border-[#E5E5E0]/80 pt-5">
            <p className="text-xs font-medium uppercase tracking-wider text-neutral-500">
              2. Quién recibe
            </p>

            {showLabelChips && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#2D2D2D]/80">
                  Etiqueta
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {LABEL_PRESETS.map((preset) => {
                    const selected = activeChip === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() =>
                          updateField('label', preset === 'Otro' ? '' : preset, false)
                        }
                        className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                          selected
                            ? 'border-[#2D2D2D] bg-[#2D2D2D] text-[#FAF9F6]'
                            : 'border-[#E5E5E0] bg-[#FAF9F6] text-[#2D2D2D]/75 hover:border-[#D4C5B9]'
                        }`}
                      >
                        {preset}
                      </button>
                    );
                  })}
                </div>
                {activeChip === 'Otro' && (
                  <input
                    required
                    value={value.label || ''}
                    onChange={(e) => updateField('label', e.target.value, false)}
                    placeholder="Ej. Casa de mamá, Estudio..."
                    className="mt-2.5 w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2 text-sm text-[#2D2D2D] focus:border-[#2D2D2D] focus:bg-white focus:outline-none"
                  />
                )}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/80">
                  Nombre de quien recibe <span className="text-red-500">*</span>
                </label>
                <input
                  required
                  value={value.recipientName || ''}
                  onChange={(e) => updateField('recipientName', e.target.value, false)}
                  placeholder="Ej. Laura Gómez"
                  className={`w-full rounded-xl border bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#2D2D2D] placeholder:text-[#2D2D2D]/40 focus:bg-white focus:outline-none ${
                    errors.recipientName
                      ? 'border-red-400 focus:border-red-500'
                      : 'border-[#E5E5E0] focus:border-[#2D2D2D]'
                  }`}
                />
                {errors.recipientName && (
                  <p className="mt-1 text-[11px] text-red-600">{errors.recipientName}</p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/80">
                  Teléfono / WhatsApp <span className="text-red-500">*</span>
                </label>
                <input
                  required
                  value={value.phone || ''}
                  onChange={(e) => updateField('phone', e.target.value, false)}
                  placeholder="+57 300 000 0000"
                  className={`w-full rounded-xl border bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#2D2D2D] placeholder:text-[#2D2D2D]/40 focus:bg-white focus:outline-none ${
                    errors.phone
                      ? 'border-red-400 focus:border-red-500'
                      : 'border-[#E5E5E0] focus:border-[#2D2D2D]'
                  }`}
                />
                {errors.phone && (
                  <p className="mt-1 text-[11px] text-red-600">{errors.phone}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Barra inferior alineada (en /cuenta) */}
      {(showDefaultCheckbox || showActions) && (
        <div className="flex flex-col gap-4 border-t border-[#E5E5E0] pt-4 sm:flex-row sm:items-center sm:justify-between">
          {showDefaultCheckbox ? (
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#2D2D2D]">
              <input
                type="checkbox"
                checked={Boolean(value.isDefault)}
                onChange={(e) => updateField('isDefault', e.target.checked, false)}
                className="h-4 w-4 accent-[#2D2D2D]"
              />
              Usar como dirección predeterminada
            </label>
          ) : (
            <span />
          )}

          {showActions && (
            <div className="flex items-center justify-end gap-2.5">
              {onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="min-h-[42px] rounded-full border border-[#E5E5E0] bg-white px-5 py-2 text-xs font-medium text-[#2D2D2D]/80 transition-colors hover:border-[#2D2D2D] hover:text-[#2D2D2D]"
                >
                  Cancelar
                </button>
              )}
              <button
                type="submit"
                disabled={saving}
                className="min-h-[42px] rounded-full bg-[#2D2D2D] px-6 py-2 text-xs font-medium text-[#FAF9F6] transition-colors hover:bg-[#2D2D2D]/90 disabled:opacity-50"
              >
                {saving ? 'Guardando...' : submitLabel}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
