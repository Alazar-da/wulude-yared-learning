const CACHE_NAME = 'wulude-yared-offline-v1';

function cacheKey(filePath) {
  return `/offline-media/${encodeURIComponent(filePath)}`;
}

export async function isCachedOffline(filePath) {
  if (typeof window === 'undefined' || !('caches' in window) || !filePath) return false;
  const cache = await caches.open(CACHE_NAME);
  const match = await cache.match(cacheKey(filePath));
  return Boolean(match);
}

export async function saveFileOffline(filePath, signedUrl) {
  if (typeof window === 'undefined' || !('caches' in window)) {
    throw new Error('ይህ ብራውዘር Offline ማስቀመጥን አይደግፍም።');
  }
  const res = await fetch(signedUrl);
  if (!res.ok) throw new Error('ፋይሉን ማውረድ አልተቻለም።');
  const cache = await caches.open(CACHE_NAME);
  await cache.put(cacheKey(filePath), res);
  return true;
}

export async function getOfflineObjectUrl(filePath) {
  if (typeof window === 'undefined' || !('caches' in window) || !filePath) return null;
  const cache = await caches.open(CACHE_NAME);
  const match = await cache.match(cacheKey(filePath));
  if (!match) return null;
  const blob = await match.blob();
  return URL.createObjectURL(blob);
}

export async function removeOfflineFile(filePath) {
  if (typeof window === 'undefined' || !('caches' in window) || !filePath) return;
  const cache = await caches.open(CACHE_NAME);
  await cache.delete(cacheKey(filePath));
}
