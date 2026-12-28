import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  COLOMBIA_DEPARTMENTS,
  COLOMBIA_LOCATIONS,
  extractColombianPhoneDigits,
  matchColombiaCity,
  matchColombiaDepartment,
} from '../data/colombiaLocations';
import { forwardGeocodeCascade } from '../services/geocodingService';
import LocationMap from './LocationMap';

const LABEL_PRESETS = ['Casa', 'Oficina', 'Otro'];

const BASE_INPUT_CLASS =
  'w-full rounded-xl border bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#2D2D2D] placeholder:text-[#2D2D2D]/40 transition-all focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D4C5B9] focus:border-[#2D2D2D]';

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

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (abortRef.current) abortRef.current.abort();
    };
  }, []);

  const scheduleForwardGeocode = useCallback(
    (nextVal, delayMs = 800) => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (abortRef.current) abortRef.current.abort();

      const hasEnoughInput =
        (nextVal.addressLine || '').trim().length >= 4 ||
        (nextVal.neighborhood || '').trim().length >= 3 ||
        (nextVal.city || '').trim().length >= 2 ||
        (nextVal.department || '').trim().length >= 3;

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
              country: 'Colombia',
            },
            controller.signal
          );

          if (!result) return;

          setMapZoom(result.zoom || 15);
          onChange({
            ...nextVal,
            latitude: result.lat,
            longitude: result.lng,
          });

          if (result.level === 'neighborhood' && result.fallbackNeighborhood) {
            setCascadeNotice(
              'Ubicación aproximada en el barrio, arrastra el pin al punto exacto.'
            );
          } else if (result.level === 'city' && result.fallbackCity) {
            setCascadeNotice(
              `Ubicación aproximada en ${result.fallbackCity}, arrastra el pin al punto exacto.`
            );
          }
        } catch (err) {
          if (err?.name !== 'AbortError') {
            // Silencioso en auto-sync
          }
        } finally {
          setSyncingFromForm(false);
        }
      }, delayMs);
    },
    [onChange]
  );

  function updateField(field, fieldValue, triggerGeocode = false) {
    const next = { ...value, country: 'Colombia', [field]: fieldValue };
    onChange(next);
    if (triggerGeocode) {
      scheduleForwardGeocode(next, 800);
    }
  }

  function handleDepartmentChange(nextDept) {
    const cities = COLOMBIA_LOCATIONS[nextDept] || [];
    const autoCity = cities.length === 1 ? cities[0] : '';
    const next = {
      ...value,
      country: 'Colombia',
      department: nextDept,
      city: autoCity,
    };
    onChange(next);
    if (!next.addressLine?.trim()) {
      scheduleForwardGeocode(next, 250);
    }
  }

  function handleCityChange(nextCity) {
    const next = {
      ...value,
      country: 'Colombia',
      city: nextCity,
    };
    onChange(next);
    scheduleForwardGeocode(next, 300);
  }

  function handlePhoneDigitsChange(rawInput) {
    const digits = extractColombianPhoneDigits(rawInput);
    const formatted = digits ? `+57 ${digits}` : '';
    updateField('phone', formatted, false);
  }

  const handleMapPinChange = useCallback(
    (lat, lng) => {
      setCascadeNotice('');
      onChange({ ...value, latitude: lat, longitude: lng });
    },
    [onChange, value]
  );

  const handleAddressResolved = useCallback(
    (resolved, { source = 'pin' } = {}) => {
      setCascadeNotice('');
      const matchedDept =
        matchColombiaDepartment(resolved.department, resolved.city) || value.department;
      const matchedCity =
        matchColombiaCity(matchedDept, resolved.city) || value.city;

      // Al arrastrar el pin manualmente, NO sobrescribir la dirección exacta que el usuario ya escribió
      const keepTypedAddress = source === 'pin' && Boolean(value.addressLine?.trim());

      onChange({
        ...value,
        country: 'Colombia',
        department: matchedDept,
        city: matchedCity,
        neighborhood:
          source === 'pin' && value.neighborhood?.trim()
            ? value.neighborhood
            : resolved.neighborhood || value.neighborhood,
        addressLine: keepTypedAddress
          ? value.addressLine
          : resolved.addressLine || value.addressLine,
      });
    },
    [onChange, value]
  );

  const citiesForSelectedDept = useMemo(() => {
    const base = COLOMBIA_LOCATIONS[value.department] || [];
    if (value.city && !base.includes(value.city)) {
      return [value.city, ...base];
    }
    return base;
  }, [value.department, value.city]);

  const phoneDigits = extractColombianPhoneDigits(value.phone);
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

        {/* Columna derecha: 2 bloques visuales limpios con orden lógico */}
        <div className="lg:col-span-6">
          {/* Bloque 1: Detalles de la dirección */}
          <div className="space-y-3.5">
            <p className="text-xs font-medium uppercase tracking-wider text-neutral-500">
              1. Detalles de la dirección
            </p>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {/* Departamento * */}
              <div>
                <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/80">
                  Departamento <span className="text-red-500">*</span>
                </label>
                <select
                  required
                  value={value.department || ''}
                  onChange={(e) => handleDepartmentChange(e.target.value)}
                  className={`${BASE_INPUT_CLASS} ${
                    errors.department ? 'border-red-400' : 'border-[#E5E5E0]'
                  }`}
                >
                  <option value="">Selecciona departamento</option>
                  {COLOMBIA_DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
                {errors.department && (
                  <p className="mt-1 text-[11px] text-red-600">{errors.department}</p>
                )}
              </div>

              {/* Ciudad * */}
              <div>
                <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/80">
                  Ciudad / Municipio <span className="text-red-500">*</span>
                </label>
                <select
                  required
                  disabled={!value.department}
                  value={value.city || ''}
                  onChange={(e) => handleCityChange(e.target.value)}
                  className={`${BASE_INPUT_CLASS} disabled:cursor-not-allowed disabled:opacity-60 ${
                    errors.city ? 'border-red-400' : 'border-[#E5E5E0]'
                  }`}
                >
                  <option value="">
                    {value.department ? 'Selecciona ciudad' : 'Elige departamento primero'}
                  </option>
                  {citiesForSelectedDept.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>
                {errors.city && (
                  <p className="mt-1 text-[11px] text-red-600">{errors.city}</p>
                )}
              </div>

              {/* Barrio * */}
              <div>
                <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/80">
                  Barrio <span className="text-red-500">*</span>
                </label>
                <input
                  required
                  value={value.neighborhood || ''}
                  onChange={(e) => updateField('neighborhood', e.target.value, true)}
                  placeholder="Ej. El Poblado"
                  className={`${BASE_INPUT_CLASS} ${
                    errors.neighborhood ? 'border-red-400' : 'border-[#E5E5E0]'
                  }`}
                />
                {errors.neighborhood && (
                  <p className="mt-1 text-[11px] text-red-600">{errors.neighborhood}</p>
                )}
              </div>

              {/* País (solo lectura discreto) */}
              <div>
                <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/60">
                  País
                </label>
                <input
                  readOnly
                  tabIndex={-1}
                  value="Colombia"
                  className="w-full cursor-default rounded-xl border border-[#E5E5E0]/80 bg-[#E5E5E0]/25 px-3.5 py-2.5 text-sm text-[#2D2D2D]/65 focus:outline-none"
                />
              </div>

              {/* Dirección exacta * */}
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/80">
                  Dirección exacta <span className="text-red-500">*</span>
                </label>
                <input
                  required
                  value={value.addressLine || ''}
                  onChange={(e) => updateField('addressLine', e.target.value, true)}
                  placeholder="Ej. Carrera 48A # 111 - 12"
                  className={`${BASE_INPUT_CLASS} ${
                    errors.addressLine ? 'border-red-400' : 'border-[#E5E5E0]'
                  }`}
                />
                {errors.addressLine && (
                  <p className="mt-1 text-[11px] text-red-600">{errors.addressLine}</p>
                )}
              </div>

              {/* Apto / Torre / Indicaciones */}
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/80">
                  Apto / Torre / Indicaciones
                </label>
                <input
                  value={value.addressDetails || ''}
                  onChange={(e) => updateField('addressDetails', e.target.value, false)}
                  placeholder="Ej. Apto 402, portería 24h"
                  className={`${BASE_INPUT_CLASS} border-[#E5E5E0]`}
                />
              </div>
            </div>
          </div>

          {/* Bloque 2: Quién recibe */}
          <div className="mt-5 space-y-3.5 border-t border-[#E5E5E0] pt-5">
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
                    className={`mt-2.5 ${BASE_INPUT_CLASS} border-[#E5E5E0]`}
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
                  className={`${BASE_INPUT_CLASS} ${
                    errors.recipientName ? 'border-red-400' : 'border-[#E5E5E0]'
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
                <div
                  className={`flex items-center overflow-hidden rounded-xl border bg-[#FAF9F6] transition-all focus-within:border-[#2D2D2D] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#D4C5B9] ${
                    errors.phone ? 'border-red-400' : 'border-[#E5E5E0]'
                  }`}
                >
                  <span className="select-none border-r border-[#E5E5E0] bg-[#E5E5E0]/30 px-3 py-2.5 text-xs font-semibold text-[#2D2D2D]/75">
                    +57
                  </span>
                  <input
                    required
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={phoneDigits}
                    onChange={(e) => handlePhoneDigitsChange(e.target.value)}
                    placeholder="300 000 0000"
                    className="w-full bg-transparent px-3 py-2.5 text-sm text-[#2D2D2D] placeholder:text-[#2D2D2D]/40 focus:outline-none"
                  />
                </div>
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
