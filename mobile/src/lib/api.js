import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { createApiClient } from './apiClient';

// በስልክ ላይ localStorage የለም፤ expo-sqlite ቀጥታ (sync) የሚሠራ localStorage ይሰጠናል።
// ብራውዘር (web) ላይ የራሱ localStorage ስላለው አያስፈልግም።
if (Platform.OS !== 'web') {
  require('expo-sqlite/localStorage/install');
}

// የድረ-ገጹ አድራሻ (API የሚገኘው እዚያ /api ስር ነው)፣ ለምሳሌ https://wulude-yared.vercel.app
// It comes from EXPO_PUBLIC_API_URL (mobile/.env.local, or eas.json for APK builds).
const url = (process.env.EXPO_PUBLIC_API_URL || Constants.expoConfig?.extra?.apiUrl || '').replace(/\/+$/, '');

export const isApiConfigured = Boolean(url);
export const API_URL = url;

export const api = createApiClient({
  url: url || 'https://example.invalid',
  storage: globalThis.localStorage,
  detectSessionInUrl: false,
});

// ለእያንዳንዱ ዓይነት ፋይል የራሱ ማኅደር (bucket)
export const MEDIA_BUCKET = 'media'; // ፖስተሮች፣ ማስታወቂያ ምስሎች፣ ቻት፣ ፕሮፋይል
export const ZEMA_BUCKET = 'zema'; // የዜማ ድምፅ እና የምልክት ምስል/PDF
export const LIBRARY_BUCKET = 'library'; // መጻሕፍት፣ ድምፆች፣ ሰነዶች

export async function signedUrl(path, seconds = 3600, bucket = MEDIA_BUCKET) {
  if (!path) return '';
  try {
    const { data } = await api.storage.from(bucket).createSignedUrl(path, seconds);
    return data?.signedUrl || '';
  } catch {
    return '';
  }
}

export const STAFF_ROLES = ['admin', 'main_admin', 'staff', 'teacher'];
export const isStaffRole = (role) => STAFF_ROLES.includes(role);
export const isAdminRole = (role) => ['admin', 'main_admin'].includes(role);
