const PREFIX = 'wy_cache_v2_';

export function saveCache(key, data) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      PREFIX + key,
      JSON.stringify({ ts: Date.now(), data })
    );
  } catch {
    // Storage full or unavailable
  }
}

export function loadCache(key, fallback = null) {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed && parsed.data !== undefined ? parsed.data : fallback;
  } catch {
    return fallback;
  }
}

export function clearAllCache() {
  if (typeof window === 'undefined') return;
  try {
    const keys = Object.keys(window.localStorage).filter((k) => k.startsWith(PREFIX));
    keys.forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // ignore
  }
}
