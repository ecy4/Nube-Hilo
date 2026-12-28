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

export function normalizeColombianAddress(raw = '') {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[#№°]/g, ' ')
    .replace(/\b(no\.?|nro\.?)\b/gi, ' ')
    .replace(/\b(cra|krr|kr|cr)\.?\b/gi, 'Carrera')
    .replace(/\b(cll|cl)\.?\b/gi, 'Calle')
    .replace(/\b(diag|dg)\.?\b/gi, 'Diagonal')
    .replace(/\b(transv|tv|tr)\.?\b/gi, 'Transversal')
    .replace(/\b(avda|av)\.?\b/gi, 'Avenida')
    .replace(/\b(circ|cq)\.?\b/gi, 'Circular')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractMainRoad(normalizedAddress = '') {
  if (!normalizedAddress) return '';
  // Extrae la vía principal (ej. "Carrera 48A 111-12" -> "Carrera 48A")
  const match = normalizedAddress.match(
    /^((?:Carrera|Calle|Diagonal|Transversal|Avenida|Circular)\s+[0-9]+[A-Za-z]?(?:\s+(?:Bis|Sur|Norte|Este|Oeste))?)/i
  );
  if (match) return match[1].trim();
  return normalizedAddress.split('-')[0].trim();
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

async function queryNominatimSingle(queryText, signal) {
  const url = `${NOMINATIM_BASE}/search?format=jsonv2&q=${encodeURIComponent(
    queryText
  )}&countrycodes=co&addressdetails=1&limit=1&accept-language=es`;

  const response = await fetch(url, {
    signal,
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) return null;
  const results = await response.json();
  if (!Array.isArray(results) || results.length === 0) return null;
  return results[0];
}

/**
 * Búsqueda en cascada inteligente para direcciones colombianas (prioriza barrio):
 * 1. Dirección normalizada + Barrio + Ciudad + País (o Dirección + Ciudad si no hay barrio)
 * 2. Si hay Barrio: Barrio + Ciudad + Departamento + País (evita caer en otro extremo de la vía)
 * 3. Solo si NO hay Barrio: Vía principal + Ciudad + País
 * 4. Ciudad + Departamento + País
 */
export async function forwardGeocodeCascade(
  { addressLine = '', neighborhood = '', city = '', department = '', country = 'Colombia' },
  signal
) {
  const normAddr = normalizeColombianAddress(addressLine);
  const mainRoad = extractMainRoad(normAddr);
  const cleanNeigh = String(neighborhood || '').trim();
  const cleanCity = String(city || '').trim();
  const cleanDept = String(department || '').trim();
  const cleanCountry = String(country || 'Colombia').trim();

  const attempts = [];

  // 1. Dirección exacta incluyendo barrio si está presente
  if (normAddr && cleanNeigh && (cleanCity || cleanDept)) {
    attempts.push({
      level: 'exact',
      zoom: 17,
      query: [normAddr, cleanNeigh, cleanCity, cleanCountry].filter(Boolean).join(', '),
    });
  } else if (normAddr && (cleanCity || cleanDept)) {
    attempts.push({
      level: 'exact',
      zoom: 17,
      query: [normAddr, cleanCity, cleanDept, cleanCountry].filter(Boolean).join(', '),
    });
  }

  // 2. Prioridad al barrio para caer en la zona correcta de la ciudad
  if (cleanNeigh && (cleanCity || cleanDept)) {
    attempts.push({
      level: 'neighborhood',
      zoom: 15,
      query: [cleanNeigh, cleanCity, cleanDept, cleanCountry].filter(Boolean).join(', '),
    });
  } else if (mainRoad && cleanCity) {
    // 3. Solo si no hay barrio, buscar la vía principal + ciudad
    attempts.push({
      level: 'street',
      zoom: 15,
      query: [mainRoad, cleanCity, cleanCountry].filter(Boolean).join(', '),
    });
  }

  // 4. Fallback final a ciudad + departamento
  if (cleanCity) {
    attempts.push({
      level: 'city',
      zoom: 13,
      query: [cleanCity, cleanDept, cleanCountry].filter(Boolean).join(', '),
    });
  }

  const seenQueries = new Set();

  for (const attempt of attempts) {
    if (!attempt.query || seenQueries.has(attempt.query)) continue;
    seenQueries.add(attempt.query);

    const hit = await queryNominatimSingle(attempt.query, signal);
    if (hit) {
      return {
        lat: Number(hit.lat),
        lng: Number(hit.lon),
        level: attempt.level,
        zoom: attempt.zoom,
        displayName: hit.display_name || '',
        resolvedAddress: extractCleanedAddress(hit.address || {}, hit.display_name || ''),
        fallbackNeighborhood: cleanNeigh,
        fallbackCity: cleanCity,
      };
    }
  }

  return null;
}

export async function searchMapSuggestions(query, signal) {
  const normalized = normalizeColombianAddress(query);
  if (normalized.length < 3) return [];

  const url = `${NOMINATIM_BASE}/search?format=jsonv2&q=${encodeURIComponent(
    normalized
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
