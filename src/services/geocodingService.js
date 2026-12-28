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

export function parseColombianIntersection(raw = '') {
  if (typeof raw !== 'string') return '';
  const expanded = raw
    .replace(/\b(cra|krr|kr|cr)\.?\b/gi, 'Carrera')
    .replace(/\b(cll|cl)\.?\b/gi, 'Calle')
    .replace(/\b(diag|dg)\.?\b/gi, 'Diagonal')
    .replace(/\b(transv|tv|tr)\.?\b/gi, 'Transversal')
    .replace(/\s+/g, ' ')
    .trim();

  // Patrón colombiano: Carrera 48A #111-12 | Carrera 48A #111.12 | Calle 111 #48A-12
  const match = expanded.match(
    /^(Carrera|Calle|Diagonal|Transversal)\s+([0-9]+[A-Za-z]?(?:\s+(?:Bis|Sur|Norte|Este|Oeste))?)\s*(?:#|No\.?|Nro\.?|N°)\s*([0-9]+[A-Za-z]?(?:\s+(?:Sur|Norte|Este|Oeste))?)(?:\s*[-–—.\s]\s*[0-9]+)?/i
  );

  if (!match) return '';

  const primaryTypeRaw = match[1].toLowerCase();
  const primaryNum = match[2].trim();
  const crossNum = match[3].trim();

  const typeMap = {
    carrera: { primary: 'Carrera', cross: 'Calle' },
    calle: { primary: 'Calle', cross: 'Carrera' },
    diagonal: { primary: 'Diagonal', cross: 'Transversal' },
    transversal: { primary: 'Transversal', cross: 'Diagonal' },
  };

  const pair = typeMap[primaryTypeRaw];
  if (!pair) return '';

  return `${pair.primary} ${primaryNum} & ${pair.cross} ${crossNum}`;
}

/**
 * Búsqueda en cascada inteligente para direcciones colombianas:
 * 1. Intersección exacta (Vía principal & Vía secundaria, Ciudad, Departamento, Colombia)
 * 2. Dirección completa normalizada + Barrio + Ciudad + Colombia
 * 3. Barrio + Ciudad + Departamento + Colombia (aviso de aproximación)
 * 4. Ciudad + Departamento + Colombia
 */
export async function forwardGeocodeCascade(
  { addressLine = '', neighborhood = '', city = '', department = '', country = 'Colombia' },
  signal
) {
  const intersection = parseColombianIntersection(addressLine);
  const normAddr = normalizeColombianAddress(addressLine);
  const cleanNeigh = String(neighborhood || '').trim();
  const cleanCity = String(city || '').trim();
  const cleanDept = String(department || '').trim();
  const cleanCountry = String(country || 'Colombia').trim();

  const attempts = [];

  // 1. Intersección exacta de vías colombianas (ej. Carrera 48A & Calle 111, Medellín, Antioquia, Colombia)
  if (intersection && (cleanCity || cleanDept)) {
    attempts.push({
      level: 'intersection',
      zoom: 17,
      query: [intersection, cleanCity, cleanDept, cleanCountry].filter(Boolean).join(', '),
    });
  }

  // 2. Dirección completa normalizada + Barrio + Ciudad
  if (normAddr && (cleanCity || cleanDept)) {
    attempts.push({
      level: 'exact',
      zoom: 17,
      query: [normAddr, cleanNeigh, cleanCity, cleanCountry].filter(Boolean).join(', '),
    });
  }

  // 3. Respaldo por barrio
  if (cleanNeigh && (cleanCity || cleanDept)) {
    attempts.push({
      level: 'neighborhood',
      zoom: 15,
      query: [cleanNeigh, cleanCity, cleanDept, cleanCountry].filter(Boolean).join(', '),
    });
  }

  // 4. Respaldo final por ciudad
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
