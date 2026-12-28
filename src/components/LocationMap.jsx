import L from 'leaflet';
import { AlertCircle, CheckCircle2, ExternalLink, Loader2, LocateFixed, MapPin, Search, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import {
  forwardGeocodeCascade,
  reverseGeocode,
  searchMapSuggestions,
} from '../services/geocodingService';

const customPinIcon = L.divIcon({
  className: 'custom-nube-pin',
  html: `<div style="position: relative; width: 32px; height: 38px; display: flex; flex-direction: column; align-items: center;">
    <div style="
      width: 30px;
      height: 30px;
      border-radius: 50% 50% 50% 0;
      background: #2D2D2D;
      border: 3px solid #FAF9F6;
      box-shadow: 0 8px 18px rgba(45,45,45,0.26);
      transform: rotate(-45deg);
      display: flex;
      align-items: center;
      justify-content: center;
    "><div style="width: 9px; height: 9px; border-radius: 50%; background: #9CAF88; transform: rotate(45deg);"></div></div>
    <div style="width: 12px; height: 4px; border-radius: 999px; background: rgba(45,45,45,0.22); margin-top: 2px; filter: blur(1px);"></div>
  </div>`,
  iconSize: [32, 38],
  iconAnchor: [16, 34],
  popupAnchor: [0, -34],
});

function FlyToLocation({ lat, lng, zoom }) {
  const map = useMap();
  const prevRef = useRef({ lat, lng, zoom });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 120);
    return () => window.clearTimeout(timer);
  }, [map]);

  useEffect(() => {
    const moved =
      Math.abs(prevRef.current.lat - lat) > 0.00001 ||
      Math.abs(prevRef.current.lng - lng) > 0.00001 ||
      prevRef.current.zoom !== zoom;
    if (moved) {
      map.flyTo([lat, lng], zoom, { duration: 0.85 });
      prevRef.current = { lat, lng, zoom };
    }
  }, [lat, lng, zoom, map]);

  return null;
}

function DraggableMarker({ position, draggable, onPositionChange }) {
  const markerRef = useRef(null);

  useMapEvents({
    click(e) {
      if (draggable && onPositionChange) {
        onPositionChange(e.latlng.lat, e.latlng.lng);
      }
    },
  });

  const eventHandlers = useMemo(
    () => ({
      dragend() {
        const marker = markerRef.current;
        if (marker != null && onPositionChange) {
          const { lat, lng } = marker.getLatLng();
          onPositionChange(lat, lng);
        }
      },
    }),
    [onPositionChange]
  );

  return (
    <Marker
      draggable={draggable}
      eventHandlers={eventHandlers}
      position={position}
      ref={markerRef}
      icon={customPinIcon}
    />
  );
}

export default function LocationMap({
  latitude = 4.711,
  longitude = -74.0721,
  zoomLevel = 15,
  externalNotice = '',
  syncingFromForm = false,
  onChange,
  onAddressResolved,
  draggable = true,
  heightClass = 'min-h-[300px] sm:min-h-[380px] lg:min-h-[460px]',
  showGoogleMapsLink = false,
}) {
  const position = [Number(latitude) || 4.711, Number(longitude) || -74.0721];
  const [locatingGps, setLocatingGps] = useState(false);
  const [resolvingAddress, setResolvingAddress] = useState(false);
  const [mapNotice, setMapNotice] = useState('');
  const [internalZoom, setInternalZoom] = useState(zoomLevel);

  const effectiveZoom = zoomLevel !== 15 ? zoomLevel : internalZoom;

  // Buscador autocomplete en el mapa (Colombia, soporta #)
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [searchingPlace, setSearchingPlace] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const debounceRef = useRef(null);
  const abortRef = useRef(null);
  const searchDebounceRef = useRef(null);
  const searchAbortRef = useRef(null);
  const searchBoxRef = useRef(null);

  useEffect(() => {
    function handleOutside(e) {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (abortRef.current) abortRef.current.abort();
      if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
      if (searchAbortRef.current) searchAbortRef.current.abort();
    };
  }, []);

  const triggerReverseGeocode = useCallback(
    (lat, lng, { immediate = false, source = 'pin' } = {}) => {
      if (!onAddressResolved) return;

      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (abortRef.current) abortRef.current.abort();

      const runLookup = async () => {
        const controller = new AbortController();
        abortRef.current = controller;
        setResolvingAddress(true);
        setMapNotice('');
        try {
          const resolved = await reverseGeocode(lat, lng, controller.signal);
          onAddressResolved(resolved, { source });
        } catch (err) {
          if (err?.name !== 'AbortError') {
            setMapNotice('Ubicación marcada en el mapa. Puedes ajustar los campos manualmente.');
          }
        } finally {
          setResolvingAddress(false);
        }
      };

      if (immediate) {
        runLookup();
      } else {
        debounceRef.current = setTimeout(runLookup, 450);
      }
    },
    [onAddressResolved]
  );

  const handlePinMoved = useCallback(
    (lat, lng) => {
      setMapNotice('');
      if (onChange) onChange(lat, lng);
      triggerReverseGeocode(lat, lng, { immediate: false, source: 'pin' });
    },
    [onChange, triggerReverseGeocode]
  );

  function handleSearchChange(val) {
    setSearchQuery(val);
    setDropdownOpen(true);

    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    if (searchAbortRef.current) searchAbortRef.current.abort();

    if (val.trim().length < 3) {
      setSuggestions([]);
      setSearchingPlace(false);
      return;
    }

    searchDebounceRef.current = setTimeout(async () => {
      const controller = new AbortController();
      searchAbortRef.current = controller;
      setSearchingPlace(true);
      try {
        const items = await searchMapSuggestions(val, controller.signal);
        setSuggestions(items);
      } catch (err) {
        if (err?.name !== 'AbortError') setSuggestions([]);
      } finally {
        setSearchingPlace(false);
      }
    }, 400);
  }

  async function handleSearchKeyDown(e) {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (suggestions.length > 0) {
      handlePickSuggestion(suggestions[0]);
      return;
    }
    if (searchQuery.trim().length < 3) return;
    setSearchingPlace(true);
    setDropdownOpen(false);
    try {
      const hit = await forwardGeocodeCascade({ addressLine: searchQuery });
      if (hit) {
        setInternalZoom(hit.zoom || 16);
        if (onChange) onChange(hit.lat, hit.lng);
        if (onAddressResolved && hit.resolvedAddress) {
          onAddressResolved(hit.resolvedAddress, { source: 'search' });
        }
      } else {
        setMapNotice('No encontramos esa dirección. Intenta añadir la ciudad o arrastra el pin.');
      }
    } finally {
      setSearchingPlace(false);
    }
  }

  function handlePickSuggestion(item) {
    setSearchQuery(item.title);
    setDropdownOpen(false);
    setSuggestions([]);
    setInternalZoom(16);
    setMapNotice('');
    if (onChange) onChange(item.lat, item.lng);
    if (onAddressResolved && item.resolvedAddress) {
      onAddressResolved(item.resolvedAddress, { source: 'search' });
    }
  }

  function handleLocateMe() {
    setMapNotice('');
    if (!navigator.geolocation) {
      setMapNotice('Tu navegador no soporta geolocalización. Arrastra el pin manualmente.');
      return;
    }

    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude: lat, longitude: lng } = pos.coords;
        setInternalZoom(16);
        setLocatingGps(false);
        if (onChange) onChange(lat, lng);
        triggerReverseGeocode(lat, lng, { immediate: true, source: 'gps' });
      },
      (err) => {
        setLocatingGps(false);
        if (err.code === err.PERMISSION_DENIED) {
          setMapNotice(
            'Permiso de ubicación denegado. Activa el GPS en tu navegador o arrastra el pin manualmente.'
          );
        } else if (err.code === err.TIMEOUT) {
          setMapNotice('Tiempo de espera agotado al obtener tu GPS. Intenta nuevamente.');
        } else {
          setMapNotice('No pudimos obtener tu ubicación actual. Puedes mover el pin en el mapa.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }

  const displayedNotice = mapNotice || externalNotice;
  const isBusy = resolvingAddress || syncingFromForm;

  return (
    <div className="flex h-full flex-col gap-2.5">
      {/* Barra superior unificada: Buscador amplio + botón compacto GPS */}
      {draggable && (
        <div className="flex items-center gap-2">
          <div ref={searchBoxRef} className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#2D2D2D]/45" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setDropdownOpen(true)}
              onChange={(e) => handleSearchChange(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder="Buscar dirección o barrio..."
              className="min-h-[40px] w-full rounded-full border border-[#E5E5E0] bg-[#FAF9F6] py-2 pl-9 pr-9 text-xs text-[#2D2D2D] placeholder:text-[#2D2D2D]/45 transition-colors focus:border-[#D4C5B9] focus:bg-white focus:outline-none"
            />
            {searchingPlace ? (
              <Loader2 className="absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-[#9CAF88]" />
            ) : (
              searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSuggestions([]);
                  }}
                  aria-label="Limpiar búsqueda en mapa"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#2D2D2D]/40 hover:text-[#2D2D2D]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )
            )}

            {dropdownOpen && searchQuery.trim().length >= 3 && (
              <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-[450] overflow-hidden rounded-2xl border border-[#E5E5E0] bg-white shadow-xl">
                {searchingPlace && suggestions.length === 0 ? (
                  <p className="px-4 py-3 text-xs text-[#2D2D2D]/55">Buscando ubicaciones...</p>
                ) : suggestions.length === 0 ? (
                  <p className="px-4 py-3 text-xs text-[#2D2D2D]/55">
                    Presiona Enter para buscar o añade la ciudad (ej. &ldquo;El Poblado, Medellín&rdquo;).
                  </p>
                ) : (
                  <ul className="divide-y divide-[#E5E5E0]/70">
                    {suggestions.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => handlePickSuggestion(item)}
                          className="flex w-full items-start gap-2.5 px-3.5 py-2.5 text-left transition-colors hover:bg-[#FAF9F6]"
                        >
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9CAF88]" />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium text-[#2D2D2D]">
                              {item.title}
                            </p>
                            <p className="truncate text-[11px] text-[#2D2D2D]/55">
                              {item.subtitle}
                            </p>
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={locatingGps}
            onClick={handleLocateMe}
            title="Usar mi ubicación actual"
            aria-label="Usar mi ubicación actual"
            className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-full border border-[#E5E5E0] bg-white px-3.5 py-2 text-xs font-medium text-[#2D2D2D] transition-colors hover:border-[#2D2D2D] hover:bg-[#FAF9F6] disabled:opacity-70"
          >
            {locatingGps ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#9CAF88]" />
            ) : (
              <LocateFixed className="h-3.5 w-3.5 text-[#9CAF88]" />
            )}
            <span>{locatingGps ? '...' : 'GPS'}</span>
          </button>
        </div>
      )}

      {/* Mapa OpenStreetMap con filtro suave */}
      <div
        className={`relative w-full ${
          draggable ? 'flex-1' : 'shrink-0'
        } overflow-hidden rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] ${heightClass}`}
      >
        <MapContainer
          center={position}
          zoom={15}
          scrollWheelZoom={true}
          doubleClickZoom={true}
          zoomSnap={0.5}
          wheelPxPerZoomLevel={60}
          className="h-full min-h-[inherit] w-full"
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <FlyToLocation lat={position[0]} lng={position[1]} zoom={effectiveZoom} />
          <DraggableMarker
            position={position}
            draggable={draggable}
            onPositionChange={handlePinMoved}
          />
        </MapContainer>

        {isBusy && (
          <div className="pointer-events-none absolute left-1/2 top-3 z-[400] inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-[#E5E5E0] bg-white/95 px-3.5 py-1.5 text-[11px] font-medium text-[#2D2D2D] shadow-sm backdrop-blur-sm">
            <Loader2 className="h-3 w-3 animate-spin text-[#9CAF88]" />
            Actualizando ubicación...
          </div>
        )}
      </div>

      {/* Estado / aviso discreto debajo del mapa (sin contradecir el estado de carga) */}
      {isBusy ? (
        <div className="flex items-center justify-between gap-2 text-[11px] text-[#2D2D2D]/60">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#2D2D2D]">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#9CAF88]" />
            Buscando dirección...
          </span>
        </div>
      ) : displayedNotice ? (
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/90 px-3 py-2 text-xs text-amber-800">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{displayedNotice}</span>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#2D2D2D]/60">
          <span>
            {draggable
              ? 'Arrastra el pin o haz clic en el mapa para afinar el punto exacto.'
              : 'Ubicación registrada para el envío.'}
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1 font-medium text-[#2D2D2D]">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#9CAF88]" />
              Ubicación fijada
            </span>
            {showGoogleMapsLink &&
              latitude !== null &&
              latitude !== undefined &&
              longitude !== null &&
              longitude !== undefined &&
              Number.isFinite(Number(latitude)) &&
              Number.isFinite(Number(longitude)) && (
                <a
                  href={`https://www.google.com/maps?q=${Number(latitude)},${Number(longitude)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-[#2D2D2D]/80 underline underline-offset-4 transition-colors hover:text-[#2D2D2D]"
                >
                  <span>Ver en Google Maps</span>
                  <ExternalLink className="h-3 w-3 text-[#9CAF88]" />
                </a>
              )}
          </div>
        </div>
      )}
    </div>
  );
}
