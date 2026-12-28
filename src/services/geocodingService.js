const NOMINATIM_BASE = 'https://nominatim.openstreetmap.org';

export function cleanColombianCity(raw = '') {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(
      /^(Per[ií]metro\s+Urbano\s+(de\s+)?|Municipio\s+de\s+|Distrito\s+(Especial|Capital|Tur[ií]stico|Cultural|Industrial)\s+(e\s+Industrial\s+)?(de\s+)?|[ÁA]rea\s+Metropolitana\s+de\s+|Cabecera\s+Municipal\s+de\s+)/i,
      ''
    )
    .trim();
}

export function cleanColombianNeighborhood(raw = '') {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(
      /^(Comuna\s+\d+\s*[-–—:]\s*|Comuna\s+\d+\s+|Localidad\s+(\d+\s*[-–—:]\s*|de\s+)?|Barrio\s+)/i,
      ''
    )
    .trim();
}

export function extractCleanedAddress(addr = {}, displayName = '') {
  const road = addr.road || addr.pedestrian || addr.footway || addr.path || '';
  const houseNumber = addr.house_number || '';
  const addressLine = [road, houseNumber].filter(Boolean).join(' ').trim();

  const rawCity =
    addr.city || addr.town || addr.municipality || addr.village || addr.county || '';
  const city = cleanColombianCity(rawCity);

  const suburbIsComuna = /^(Comuna|Localidad)\b/i.test(addr.suburb || '');
  const rawNeighborhood =
    (suburbIsComuna && addr.neighbourhood) ||
    addr.neighbourhood ||
    addr.suburb ||
    addr.quarter ||
    addr.city_district ||
    '';
  const neighborhood = cleanColombianNeighborhood(rawNeighborhood);

  return {
    country: addr.country || 'Colombia',
    department: addr.state || addr.region || '',
    city,
    neighborhood,
    addressLine,
    displayName,
  };
}

export async function reverseGeocode(lat, lng, signal) {
  const url = `${NOMINATIM_BASE}/reverse?format=jsonv2&lat=${encodeURIComponent(
    lat
  )}&lon=${encodeURIComponent(lng)}&accept-language=es`;

  const response = await fetch(url, {
    signal,
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error('No se pudo consultar la dirección en el mapa.');
  }

  const data = await response.json();
  return extractCleanedAddress(data?.address || {}, data?.display_name || '');
}

export async function forwardGeocode(
  { addressLine = '', neighborhood = '', city = '', department = '', country = '' },
  signal
) {
  const queryParts = [addressLine, neighborhood, city, department, country]
    .map((p) => String(p || '').trim())
    .filter(Boolean);

  if (queryParts.length === 0) {
    throw new Error('Escribe al menos la dirección o la ciudad para buscar en el mapa.');
  }

  const url = `${NOMINATIM_BASE}/search?format=jsonv2&q=${encodeURIComponent(
    queryParts.join(', ')
  )}&countrycodes=co&addressdetails=1&limit=1&accept-language=es`;

  const response = await fetch(url, {
    signal,
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error('No se pudo buscar la dirección en el mapa.');
  }

  const results = await response.json();
  if (!Array.isArray(results) || results.length === 0) {
    return null;
  }

  const first = results[0];
  return {
    lat: Number(first.lat),
    lng: Number(first.lon),
    displayName: first.display_name || '',
    resolvedAddress: extractCleanedAddress(first.address || {}, first.display_name || ''),
  };
}

export async function searchMapSuggestions(query, signal) {
  const trimmed = String(query || '').trim();
  if (trimmed.length < 3) return [];

  const url = `${NOMINATIM_BASE}/search?format=jsonv2&q=${encodeURIComponent(
    trimmed
  )}&countrycodes=co&addressdetails=1&limit=5&accept-language=es`;

  const response = await fetch(url, {
    signal,
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) return [];

  const results = await response.json();
  if (!Array.isArray(results)) return [];

  return results.map((item) => {
    const resolved = extractCleanedAddress(item.address || {}, item.display_name || '');
    const title =
      resolved.addressLine ||
      item.name ||
      resolved.neighborhood ||
      resolved.city ||
      item.display_name?.split(',')[0] ||
      'Ubicación';
    const subtitle = [resolved.neighborhood, resolved.city, resolved.department]
      .filter(Boolean)
      .join(', ');

    return {
      id: item.place_id,
      title,
      subtitle: subtitle || item.display_name || '',
      lat: Number(item.lat),
      lng: Number(item.lon),
      resolvedAddress: resolved,
    };
  });
}
