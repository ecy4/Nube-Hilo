const NOMINATIM_BASE = 'https://nominatim.openstreetmap.org';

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
  const addr = data?.address || {};

  const road = addr.road || addr.pedestrian || addr.footway || addr.path || '';
  const houseNumber = addr.house_number || '';
  const addressLine = [road, houseNumber].filter(Boolean).join(' ').trim();

  return {
    country: addr.country || '',
    department: addr.state || addr.region || '',
    city: addr.city || addr.town || addr.municipality || addr.village || addr.county || '',
    neighborhood:
      addr.suburb || addr.neighbourhood || addr.quarter || addr.city_district || '',
    addressLine,
    displayName: data?.display_name || '',
  };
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
  )}&limit=1&accept-language=es`;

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
  };
}
