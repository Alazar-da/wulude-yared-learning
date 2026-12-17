// ቀላል የOffline ዳታ ማስቀመጫ (ከድሮው web ስሪት ጋር ተመሳሳይ ቁልፎች)።
// በስልክ ላይ expo-sqlite የሚሰጠው localStorage ይጠቀማል፤ sync ስለሆነ
// ገጾች ልክ እንደከፈቱ የተቀመጠውን መረጃ ወዲያው ያሳያሉ (zero-flicker)።
const PREFIX = 'wy_cache_v2_';

function store() {
  return globalThis.localStorage;
}

export function saveCache(key, data) {
  try {
    store()?.setItem(PREFIX + key, JSON.stringify({ ts: Date.now(), data }));
  } catch {
    // ignore
  }
}

export function loadCache(key, fallback = null) {
  try {
    const raw = store()?.getItem(PREFIX + key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed && parsed.data !== undefined ? parsed.data : fallback;
  } catch {
    return fallback;
  }
}

export function clearAllCache() {
  try {
    const s = store();
    if (!s) return;
    const keys = [];
    for (let i = 0; i < s.length; i++) {
      const k = s.key(i);
      if (k && k.startsWith(PREFIX)) keys.push(k);
    }
    keys.forEach((k) => s.removeItem(k));
  } catch {
    // ignore
  }
}
