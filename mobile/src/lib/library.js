import { Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as Sharing from 'expo-sharing';
import * as IntentLauncher from 'expo-intent-launcher';
import { Directory, File, Paths } from 'expo-file-system';
import { signedUrl } from './supabase';
import { fileExt, mimeFor } from './files';

// ---------- የዜማ ቤት ምድቦች ----------
export const ZEMA_CATEGORIES = [
  { value: 'mezmur', label: 'መዝሙር' },
  { value: 'wereb', label: 'ወረብ' },
  { value: 'kidase', label: 'ቅዳሴ' },
  { value: 'seatat', label: 'ሰዓታት' },
  { value: 'kidan', label: 'ኪዳን' },
  { value: 'mahlet', label: 'ማኅሌት' },
  { value: 'mesbak', label: 'ምስባክ' },
  { value: 'other', label: 'ሌላ' },
];

// የቅዱስ ያሬድ ሦስቱ የዜማ ስልቶች
export const ZEMA_MODES = [
  { value: 'geez', label: 'ግዕዝ' },
  { value: 'ezel', label: 'ዕዝል' },
  { value: 'araray', label: 'አራራይ' },
];

export const SEASONS = [
  'ዘመነ ዮሐንስ',
  'ዘመነ ጽጌ',
  'ዘመነ ስብከት',
  'ዘመነ ልደት',
  'ዘመነ አስተርእዮ',
  'ዐቢይ ጾም',
  'ዘመነ ትንሣኤ',
  'ዘመነ ጰራቅሊጦስ',
  'ዘመነ ክረምት',
  'የእመቤታችን በዓላት',
  'ዘወትር',
];

export const labelOf = (list, v) => list.find((x) => x.value === v)?.label || '';

// ---------- ቤተ መጻሕፍት ዓይነቶች እና ተቀባይነት ያላቸው ፋይሎች ----------
export const LIBRARY_KINDS = [
  { value: 'book', label: 'መጻሕፍት', icon: '📖', types: ['application/pdf', 'application/epub+zip'], hint: 'PDF ወይም EPUB' },
  { value: 'audio', label: 'ድምፅ', icon: '🎧', types: ['audio/*'], hint: 'MP3, M4A, WAV...' },
  { value: 'video', label: 'ቪዲዮ', icon: '🎬', types: ['video/mp4'], hint: 'MP4 (እስከ 50MB)' },
  {
    value: 'document',
    label: 'ሰነዶች',
    icon: '📄',
    types: [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'text/plain',
    ],
    hint: 'PDF, Word, PowerPoint, Excel, TXT',
  },
  { value: 'other', label: 'ሌሎች', icon: '📦', types: ['*/*'], hint: 'ZIP, ምስል ወይም ሌላ ፋይል' },
];

export const kindInfo = (v) => LIBRARY_KINDS.find((k) => k.value === v) || LIBRARY_KINDS[4];

// ---------- የተወደዱ ዜማዎች (በስልኩ ላይ ብቻ) ----------
const FAV_KEY = 'wy_zema_favorites';
export function getFavorites() {
  try {
    return JSON.parse(globalThis.localStorage?.getItem(FAV_KEY) || '[]');
  } catch {
    return [];
  }
}
export function toggleFavorite(id) {
  const favs = getFavorites();
  const next = favs.includes(id) ? favs.filter((x) => x !== id) : [...favs, id];
  try {
    globalThis.localStorage?.setItem(FAV_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

// ---------- የወረዱ የቤተ መጻሕፍት ፋይሎች (ያለ ኢንተርኔት ለማንበብ) ----------
function libDir() {
  const dir = new Directory(Paths.document, 'library-files');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}
const localName = (bucket, path) => encodeURIComponent(`${bucket}/${path}`).replace(/%/g, '_');

export function getDownloaded(bucket, path) {
  if (Platform.OS === 'web' || !path) return null;
  try {
    const f = new File(libDir(), localName(bucket, path));
    return f.exists ? f : null;
  } catch {
    return null;
  }
}

export function removeDownloaded(bucket, path) {
  const f = getDownloaded(bucket, path);
  if (f) f.delete();
}

async function ensureLocal(bucket, path) {
  const existing = getDownloaded(bucket, path);
  if (existing) return existing;
  const url = await signedUrl(path, 3600, bucket);
  if (!url) throw new Error('ፋይሉን ለማውረድ ኢንተርኔት ያስፈልጋል።');
  return await File.downloadFileAsync(url, new File(libDir(), localName(bucket, path)));
}

// ፋይሉን በስልኩ ውስጥ አውርዶ ያስቀምጣል (Offline)
export async function downloadForOffline(bucket, path) {
  if (Platform.OS === 'web') throw new Error('Offline ማስቀመጥ በስልክ አፑ ላይ ብቻ ይሠራል።');
  await ensureLocal(bucket, path);
}

// PDF/ሰነድ/ቪዲዮ ይከፍታል፡ Android ላይ በስልኩ ባለው መክፈቻ (PDF reader...)፣ iPhone ላይ በውስጥ ማሳያ
export async function openDocument(bucket, path, mime) {
  const type = mimeFor(path, mime);
  if (Platform.OS === 'web' || Platform.OS === 'ios') {
    const local = Platform.OS === 'ios' ? getDownloaded(bucket, path) : null;
    if (local && (await Sharing.isAvailableAsync())) return Sharing.shareAsync(local.uri, { mimeType: type });
    const url = await signedUrl(path, 3600, bucket);
    if (!url) throw new Error('ፋይሉን ለመክፈት ኢንተርኔት ያስፈልጋል።');
    if (Platform.OS === 'web') return window.open(url, '_blank');
    return WebBrowser.openBrowserAsync(url);
  }
  const file = await ensureLocal(bucket, path);
  try {
    await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
      data: file.contentUri,
      type,
      flags: 1, // FLAG_GRANT_READ_URI_PERMISSION
    });
  } catch {
    // ተስማሚ መክፈቻ ከሌለ የ Share መስኮት ይታያል
    if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(file.uri, { mimeType: type });
    else throw new Error('ይህን ፋይል የሚከፍት መተግበሪያ በስልክዎ ላይ የለም።');
  }
}

// አውርዶ ወደ ሌላ ቦታ (Telegram፣ Files...) ለማስቀመጥ/ለማጋራት
export async function shareFile(bucket, path, title, mime) {
  if (Platform.OS === 'web') {
    const url = await signedUrl(path, 3600, bucket);
    if (url) window.open(url, '_blank');
    return;
  }
  const local = await ensureLocal(bucket, path);
  const named = new File(Paths.cache, `${(title || 'file').replace(/[^\wሀ-፿.\-]+/g, '_')}.${fileExt(path)}`);
  if (named.exists) named.delete();
  await local.copy(named);
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(named.uri, { mimeType: mimeFor(path, mime) });
}
