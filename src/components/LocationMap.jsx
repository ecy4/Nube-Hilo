import L from 'leaflet';
import { LocateFixed } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';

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

function RecenterMap({ lat, lng }) {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng], map.getZoom(), { animate: true });
  }, [lat, lng, map]);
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
  draggable = true,
  heightClass = 'h-[280px] sm:h-[360px]',
  popupText = 'Punto de entrega confirmado',
}) {
  const position = [Number(latitude) || 4.711, Number(longitude) || -74.0721];

  function handleLocateMe() {
    if (!navigator.geolocation || !onChange) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onChange(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        // Si el usuario deniega permisos, mantenemos las coordenadas actuales
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  return (
    <div className="space-y-2">
      <div className={`relative w-full overflow-hidden rounded-2xl border border-[#E5E5E0] ${heightClass}`}>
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
          <RecenterMap lat={position[0]} lng={position[1]} />
          <DraggableMarker
            position={position}
            draggable={draggable}
            onPositionChange={onChange}
            popupText={popupText}
          />
        </MapContainer>

        {draggable && (
          <button
            type="button"
            onClick={handleLocateMe}
            className="absolute bottom-3 right-3 z-[400] inline-flex items-center gap-1.5 rounded-full border border-[#E5E5E0] bg-white/95 px-3 py-1.5 text-xs font-medium text-[#2D2D2D] shadow-md backdrop-blur-sm transition-colors hover:bg-[#FAF9F6]"
          >
            <LocateFixed className="h-3.5 w-3.5 text-[#9CAF88]" />
            Usar mi ubicación
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#2D2D2D]/60">
        <span>
          {draggable
            ? 'Arrastra el pin o haz clic en el mapa para ajustar la ubicación exacta.'
            : 'Ubicación exacta registrada para el envío.'}
        </span>
        <span className="font-mono">
          {position[0].toFixed(5)}, {position[1].toFixed(5)}
        </span>
      </div>
    </div>
  );
}
