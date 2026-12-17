import { AppState, Platform } from 'react-native';
import { createClient } from '@supabase/supabase-js';

// በስልክ ላይ localStorage የለም፤ expo-sqlite ቀጥታ (sync) የሚሠራ localStorage ይሰጠናል።
// ብራውዘር (web) ላይ የራሱ localStorage ስላለው አያስፈልግም።
if (Platform.OS !== 'web') {
  require('expo-sqlite/localStorage/install');
}

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && key);

export const supabase = createClient(url || 'https://example.supabase.co', key || 'missing-key', {
  auth: {
    storage: globalThis.localStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// አፑ ፊት ለፊት ሲሆን ብቻ ቶክኑን ያድሳል
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

// ለእያንዳንዱ ዓይነት ፋይል የራሱ bucket (features_2026_12.sql ይፈጥራቸዋል)
export const MEDIA_BUCKET = 'media'; // ፖስተሮች፣ ማስታወቂያ ምስሎች፣ ቻት፣ ፕሮፋይል
export const ZEMA_BUCKET = 'zema'; // የዜማ ድምፅ እና የምልክት ምስል/PDF
export const LIBRARY_BUCKET = 'library'; // መጻሕፍት፣ ድምፆች፣ ሰነዶች

export async function signedUrl(path, seconds = 3600, bucket = MEDIA_BUCKET) {
  if (!path) return '';
  try {
    const { data } = await supabase.storage.from(bucket).createSignedUrl(path, seconds);
    return data?.signedUrl || '';
  } catch {
    return '';
  }
}

export const STAFF_ROLES = ['admin', 'main_admin', 'staff', 'teacher'];
export const isStaffRole = (role) => STAFF_ROLES.includes(role);
export const isAdminRole = (role) => ['admin', 'main_admin'].includes(role);
