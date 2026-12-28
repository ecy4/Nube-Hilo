import L from 'leaflet';
import { AlertCircle, Loader2, LocateFixed } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { reverseGeocode } from '../services/geocodingService';

const customPinIcon = L.divIcon({
  className: 'custom-nube-pin',
  html: `<div style="
    width: 28px;
    height: 28px;
    border-radius: 50% 50% 50% 0;
    background: #2D2D2D;
    border: 3px solid #FAF9F6;
    box-shadow: 0 4px 12px rgba(0,0,0,0.28);
    transform: rotate(-45deg);
    display: flex;
    align-items: center;
    justify-content: center;
  "><div style="width: 8px; height: 8px; border-radius: 50%; background: #9CAF88; transform: rotate(45deg);"></div></div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 28],
  popupAnchor: [0, -28],
});

function FlyToLocation({ lat, lng, zoom }) {
  const map = useMap();
  const prevRef = useRef({ lat, lng });

  useEffect(() => {
    const moved =
      Math.abs(prevRef.current.lat - lat) > 0.00001 ||
      Math.abs(prevRef.current.lng - lng) > 0.00001;
    if (moved) {
      map.flyTo([lat, lng], zoom, { duration: 0.85 });
      prevRef.current = { lat, lng };
    }
  }, [lat, lng, zoom, map]);

  return null;
}

function DraggableMarker({ position, draggable, onPositionChange, popupText }) {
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
    >
      {popupText && <Popup>{popupText}</Popup>}
    </Marker>
  );
}

export default function LocationMap({
  latitude = 4.711,
  longitude = -74.0721,
  onChange,
  onAddressResolved,
  draggable = true,
  heightClass = 'h-[280px] sm:h-[360px]',
  popupText = 'Punto de entrega confirmado',
}) {
  const position = [Number(latitude) || 4.711, Number(longitude) || -74.0721];
  const [locatingGps, setLocatingGps] = useState(false);
  const [resolvingAddress, setResolvingAddress] = useState(false);
  const [mapNotice, setMapNotice] = useState('');
  const [targetZoom, setTargetZoom] = useState(15);

  const debounceRef = useRef(null);
  const abortRef = useRef(null);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (abortRef.current) abortRef.current.abort();
    };
  }, []);

  const triggerReverseGeocode = useCallback(
    (lat, lng, immediate = false) => {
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
          onAddressResolved(resolved);
        } catch (err) {
          if (err?.name !== 'AbortError') {
            setMapNotice('Ubicación marcada en el mapa. Puedes completar los campos manualmente.');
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
      triggerReverseGeocode(lat, lng, false);
    },
    [onChange, triggerReverseGeocode]
  );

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
        setTargetZoom(16);
        setLocatingGps(false);
        if (onChange) onChange(lat, lng);
        triggerReverseGeocode(lat, lng, true);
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

  return (
    <div className="space-y-2">
      <div
        className={`relative w-full overflow-hidden rounded-2xl border border-[#E5E5E0] ${heightClass}`}
      >
        <MapContainer
          center={position}
          zoom={15}
          scrollWheelZoom={false}
          className="h-full w-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <FlyToLocation lat={position[0]} lng={position[1]} zoom={targetZoom} />
          <DraggableMarker
            position={position}
            draggable={draggable}
            onPositionChange={handlePinMoved}
            popupText={popupText}
          />
        </MapContainer>

        {draggable && (
          <button
            type="button"
            disabled={locatingGps}
            onClick={handleLocateMe}
            className="absolute bottom-3 right-3 z-[400] inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#E5E5E0] bg-white/95 px-3.5 py-1.5 text-xs font-medium text-[#2D2D2D] shadow-md backdrop-blur-sm transition-colors hover:bg-[#FAF9F6] disabled:opacity-75"
          >
            {locatingGps ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#9CAF88]" />
                Ubicando...
              </>
            ) : (
              <>
                <LocateFixed className="h-3.5 w-3.5 text-[#9CAF88]" />
                Usar mi ubicación
              </>
            )}
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#2D2D2D]/60">
        <span className="inline-flex items-center gap-1.5">
          {resolvingAddress ? (
            <>
              <Loader2 className="h-3 w-3 animate-spin text-[#9CAF88]" />
              Completando dirección desde el mapa...
            </>
          ) : draggable ? (
            'Arrastra el pin, haz clic en el mapa o usa tu GPS para completar la dirección.'
          ) : (
            'Ubicación exacta registrada para el envío.'
          )}
        </span>
        <span className="font-mono">
          {position[0].toFixed(5)}, {position[1].toFixed(5)}
        </span>
      </div>

      {mapNotice && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{mapNotice}</span>
        </div>
      )}
    </div>
  );
}
