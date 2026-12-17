import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { supabase } from './supabase';

WebBrowser.maybeCompleteAuthSession();

// wuludeyared://auth/callback ወዘተ (Supabase Dashboard → Auth → URL Configuration ላይ
// "wuludeyared://**" መጨመር አለበት)
export const redirectUrl = (path = 'auth/callback') => Linking.createURL(path);

export function parseAuthParams(url) {
  const out = {};
  if (!url) return out;
  const [beforeHash, hash = ''] = url.split('#');
  const query = beforeHash.includes('?') ? beforeHash.split('?')[1] : '';
  for (const part of [query, hash]) {
    part.split('&').forEach((kv) => {
      if (!kv) return;
      const [k, v = ''] = kv.split('=');
      out[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' '));
    });
  }
  return out;
}

// ከኢሜይል ሊንክ ወይም ከGoogle የተመለሰ URL ውስጥ ያለውን session ያስገባል
export async function createSessionFromUrl(url) {
  const p = parseAuthParams(url);
  if (p.error_description || p.error) throw new Error(p.error_description || p.error);
  if (p.code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(p.code);
    if (error) throw error;
    return { session: data.session, type: p.type };
  }
  if (p.access_token) {
    const { data, error } = await supabase.auth.setSession({
      access_token: p.access_token,
      refresh_token: p.refresh_token,
    });
    if (error) throw error;
    return { session: data.session, type: p.type };
  }
  return { session: null, type: p.type };
}

export async function signInWithGoogle() {
  const redirectTo = redirectUrl('auth/callback');
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error) throw error;
  const res = await WebBrowser.openAuthSessionAsync(data?.url ?? '', redirectTo);
  if (res.type !== 'success') return null;
  const { session } = await createSessionFromUrl(res.url);
  return session;
}
