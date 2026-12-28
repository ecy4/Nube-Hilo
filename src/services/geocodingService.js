const ARCGIS_GEOCODE_URL =
  'https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates';
const NOMINATIM_BASE = 'https://nominatim.openstreetmap.org';

function stripAccents(str = '') {
  return String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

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

export function parseColombianIntersection(raw = '') {
  if (typeof raw !== 'string') return '';
  const expanded = raw
    .replace(/\b(cra|krr|kr|cr)\.?\b/gi, 'Carrera')
    .replace(/\b(cll|cl)\.?\b/gi, 'Calle')
    .replace(/\b(diag|dg)\.?\b/gi, 'Diagonal')
    .replace(/\b(transv|tv|tr)\.?\b/gi, 'Transversal')
    .replace(/\s+/g, ' ')
    .trim();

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

/**
 * Geocodificación inversa (GPS / pin → campos del formulario) vía Nominatim.
 */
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

/**
 * Consulta directa a ArcGIS World Geocoder (gratuito, sin API key, excelente con direcciones colombianas # y -).
 */
async function queryArcGIS(singleLine, maxLocations = 5, signal) {
  const url = `${ARCGIS_GEOCODE_URL}?f=json&countryCode=COL&maxLocations=${maxLocations}&outFields=Match_addr,Addr_type,City,Region,Nbrhd,StAddr&SingleLine=${encodeURIComponent(
    singleLine
  )}`;

  const response = await fetch(url, {
    signal,
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) return [];
  const data = await response.json();
  return Array.isArray(data?.candidates) ? data.candidates : [];
}

function mapArcGisCandidateToResolved(candidate) {
  const attrs = candidate?.attributes || {};
  const addressParts = String(attrs.Match_addr || candidate?.address || '')
    .split(',')
    .map((s) => s.trim());

  return {
    country: 'Colombia',
    department: attrs.Region || '',
    city: cleanColombianCity(attrs.City || ''),
    neighborhood: cleanColombianNeighborhood(attrs.Nbrhd || ''),
    addressLine: attrs.StAddr || addressParts[0] || '',
    displayName: attrs.Match_addr || candidate?.address || '',
  };
}

function resolveArcGisLevel(addrType = '') {
  const exactTypes = new Set(['PointAddress', 'StreetAddress', 'Subaddress', 'StreetInt']);
  if (exactTypes.has(addrType)) return { level: 'exact', zoom: 17 };
  if (addrType === 'StreetName') return { level: 'street', zoom: 16 };
  if (['Locality', 'Neighborhood', 'Postal', 'POI'].includes(addrType)) {
    return { level: 'neighborhood', zoom: 15 };
  }
  return { level: 'city', zoom: 13 };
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

async function forwardGeocodeNominatimFallback(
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

  if (intersection && (cleanCity || cleanDept)) {
    attempts.push({
      level: 'intersection',
      zoom: 17,
      query: [intersection, cleanCity, cleanDept, cleanCountry].filter(Boolean).join(', '),
    });
  }

  if (normAddr && (cleanCity || cleanDept)) {
    attempts.push({
      level: 'exact',
      zoom: 17,
      query: [normAddr, cleanNeigh, cleanCity, cleanCountry].filter(Boolean).join(', '),
    });
  }

  if (cleanNeigh && (cleanCity || cleanDept)) {
    attempts.push({
      level: 'neighborhood',
      zoom: 15,
      query: [cleanNeigh, cleanCity, cleanDept, cleanCountry].filter(Boolean).join(', '),
    });
  }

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

/**
 * Motor principal para direcciones colombianas:
 * 1. ArcGIS World Geocoder conservando `#` y `-` (ej. "Carrera 48A #111-12, Andalucía, Medellín, Antioquia, Colombia")
 *    tomando el primer candidato con score >= 80 dentro de la ciudad seleccionada.
 * 2. Respaldo automático con Nominatim si ArcGIS no devuelve resultados o falla la red.
 */
export async function geocodeColombianAddress(
  { addressLine = '', neighborhood = '', city = '', department = '', country = 'Colombia' },
  signal
) {
  // Normalizar solo punto como guion en placa (#111.12 -> #111-12), conservando # y -
  const cleanAddr = String(addressLine || '')
    .trim()
    .replace(/(#\s*\d+[A-Za-z]?)\.(\d+)/g, '$1-$2');
  const cleanNeigh = String(neighborhood || '').trim();
  const cleanCity = String(city || '').trim();
  const cleanDept = String(department || '').trim();
  const cleanCountry = String(country || 'Colombia').trim();

  const fullQuery = [cleanAddr, cleanNeigh, cleanCity, cleanDept, cleanCountry]
    .filter(Boolean)
    .join(', ');

  if (fullQuery) {
    try {
      const candidates = await queryArcGIS(fullQuery, 5, signal);
      const valid = candidates.filter(
        (c) => Number(c.score || 0) >= 80 && c.location && Number.isFinite(c.location.y)
      );

      if (valid.length > 0) {
        const normTargetCity = stripAccents(cleanCity);
        const cityMatched = normTargetCity
          ? valid.find((c) => {
              const candCity = stripAccents(c.attributes?.City || '');
              const candAddr = stripAccents(c.attributes?.Match_addr || c.address || '');
              return (
                (candCity && (candCity.includes(normTargetCity) || normTargetCity.includes(candCity))) ||
                candAddr.includes(normTargetCity)
              );
            })
          : null;

        const best = cityMatched || valid[0];
        const { level, zoom } = resolveArcGisLevel(best.attributes?.Addr_type);

        return {
          lat: Number(best.location.y),
          lng: Number(best.location.x),
          level,
          zoom,
          displayName: best.attributes?.Match_addr || best.address || '',
          resolvedAddress: mapArcGisCandidateToResolved(best),
          fallbackNeighborhood: cleanNeigh,
          fallbackCity: cleanCity,
        };
      }
    } catch (err) {
      if (err?.name === 'AbortError') throw err;
      // Caer al respaldo de Nominatim si ArcGIS falla
    }
  }

  return forwardGeocodeNominatimFallback(
    {
      addressLine: cleanAddr,
      neighborhood: cleanNeigh,
      city: cleanCity,
      department: cleanDept,
      country: cleanCountry,
    },
    signal
  );
}

// Alias compatible con componentes existentes
export const forwardGeocodeCascade = geocodeColombianAddress;

/**
 * Sugerencias para el buscador superior del mapa usando ArcGIS (con respaldo Nominatim).
 */
export async function searchMapSuggestions(query, signal) {
  const cleanQuery = String(query || '')
    .trim()
    .replace(/(#\s*\d+[A-Za-z]?)\.(\d+)/g, '$1-$2');
  if (cleanQuery.length < 3) return [];

  try {
    const candidates = await queryArcGIS(cleanQuery, 5, signal);
    const filtered = candidates.filter(
      (c) => Number(c.score || 0) >= 75 && c.location && Number.isFinite(c.location.y)
    );

    if (filtered.length > 0) {
      return filtered.map((c, idx) => {
        const resolved = mapArcGisCandidateToResolved(c);
        const title =
          resolved.addressLine ||
          c.address?.split(',')[0]?.trim() ||
          resolved.neighborhood ||
          resolved.city ||
          'Ubicación';
        const subtitle = [resolved.neighborhood, resolved.city, resolved.department]
          .filter(Boolean)
          .join(', ');

        return {
          id: `arcgis-${idx}-${c.location.y}-${c.location.x}`,
          title,
          subtitle: subtitle || c.address || '',
          lat: Number(c.location.y),
          lng: Number(c.location.x),
          resolvedAddress: resolved,
        };
      });
    }
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
  }

  // Respaldo Nominatim
  const normalized = normalizeColombianAddress(cleanQuery);
  const url = `${NOMINATIM_BASE}/search?format=jsonv2&q=${encodeURIComponent(
    normalized
  )}&countrycodes=co&addressdetails=1&limit=5&accept-language=es`;

  const response = await fetch(url, {
    signal,
    headers: { Accept: 'application/json' },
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
