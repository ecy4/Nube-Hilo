const RECENT_SEARCHES_KEY = 'nube_hilo_recent_searches_v1';
const MAX_RECENT_SEARCHES = 6;

export function normalizeSearchText(value) {
  if (typeof value !== 'string') return '';
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function matchesProductSearch(product, rawQuery, rawTag = '') {
  const normTag = normalizeSearchText(rawTag);
  const normQuery = normalizeSearchText(rawQuery);

  const productTags = Array.isArray(product.tags) ? product.tags : [];
  const haystack = normalizeSearchText(
    [product.name, product.category, product.description, ...productTags].join(' ')
  );

  if (normTag) {
    const tagMatched =
      normalizeSearchText(product.category).includes(normTag) ||
      productTags.some((t) => normalizeSearchText(t).includes(normTag)) ||
      haystack.includes(normTag);
    if (!tagMatched) return false;
  }

  if (!normQuery) return true;

  const tokens = normQuery.split(/\s+/).filter(Boolean);
  return tokens.every((token) => haystack.includes(token));
}

export function getRecentSearches() {
  try {
    const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveRecentSearch(term) {
  const clean = typeof term === 'string' ? term.trim() : '';
  if (clean.length < 2) return getRecentSearches();

  const norm = normalizeSearchText(clean);
  const current = getRecentSearches().filter(
    (item) => normalizeSearchText(item) !== norm
  );
  const updated = [clean, ...current].slice(0, MAX_RECENT_SEARCHES);
  try {
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated));
  } catch {
    // Ignorar errores de almacenamiento privado
  }
  return updated;
}

export function removeRecentSearch(term) {
  const norm = normalizeSearchText(term);
  const updated = getRecentSearches().filter(
    (item) => normalizeSearchText(item) !== norm
  );
  try {
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated));
  } catch {
    // Ignorar
  }
  return updated;
}

export function clearRecentSearches() {
  try {
    localStorage.removeItem(RECENT_SEARCHES_KEY);
  } catch {
    // Ignorar
  }
  return [];
}
