import { Platform } from 'react-native';
import { File, Directory, Paths } from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import { SaveFormat } from 'expo-image-manipulator';
import { supabase, MEDIA_BUCKET } from './supabase';

export const MAX_BYTES = 50 * 1024 * 1024;

export function fileExt(name) {
  const m = /\.([a-zA-Z0-9]+)(\?|$)/.exec(name || '');
  return m ? m[1].toLowerCase() : 'bin';
}

export const isImagePath = (p = '') => /\.(png|jpe?g|webp|gif|svg)$/i.test(p);
export const isAudioPath = (p = '') => /\.(mp3|m4a|wav|ogg|oga|aac|opus|weba|webm|3gp|amr)$/i.test(p);
export const isPdfPath = (p = '') => /\.pdf$/i.test(p);

// ፎቶን ከ maxDim በላይ ከሆነ ያሳንሳል፤ JPEG አድርጎ ይመልሳል (ድሮ በ canvas ይሠራ የነበረው)
export async function compressImage(uri, maxDim = 1280, quality = 0.78) {
  try {
    const ctx = ImageManipulator.manipulate(uri);
    const probe = await ctx.renderAsync();
    const { width, height } = probe;
    if (width > maxDim || height > maxDim) {
      if (width >= height) ctx.resize({ width: maxDim, height: null });
      else ctx.resize({ width: null, height: maxDim });
    }
    const img = await ctx.renderAsync();
    const out = await img.saveAsync({ format: SaveFormat.JPEG, compress: quality });
    return out.uri;
  } catch {
    return uri;
  }
}

async function readBytes(uri) {
  if (Platform.OS === 'web') {
    const res = await fetch(uri);
    return await res.arrayBuffer();
  }
  return await new File(uri).arrayBuffer();
}

// የአካባቢ ፋይልን (uri) ወደ Supabase Storage 'media' ይጭናል
export async function uploadUri(uri, path, contentType) {
  const body = await readBytes(uri);
  if (body.byteLength > MAX_BYTES) throw new Error('ፋይሉ ከ50MB በላይ ነው።');
  const { error } = await supabase.storage
    .from(MEDIA_BUCKET)
    .upload(path, body, { contentType: contentType || 'application/octet-stream', upsert: false });
  if (error) throw error;
  return path;
}

// ---------- Offline የድምፅ ትምህርቶች (በስልኩ ማኅደረ ትውስታ) ----------
function offlineDir() {
  const dir = new Directory(Paths.document, 'offline-audio');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

function offlineName(storagePath) {
  return encodeURIComponent(storagePath).replace(/%/g, '_');
}

export function getOfflineUri(storagePath) {
  if (Platform.OS === 'web' || !storagePath) return null;
  try {
    const f = new File(offlineDir(), offlineName(storagePath));
    return f.exists ? f.uri : null;
  } catch {
    return null;
  }
}

export async function saveOffline(storagePath, url) {
  if (Platform.OS === 'web') throw new Error('Offline ማስቀመጥ በስልክ አፑ ላይ ብቻ ይሠራል።');
  const target = new File(offlineDir(), offlineName(storagePath));
  if (target.exists) return target.uri;
  const out = await File.downloadFileAsync(url, target);
  return out.uri;
}

export function removeOffline(storagePath) {
  try {
    const f = new File(offlineDir(), offlineName(storagePath));
    if (f.exists) f.delete();
  } catch {
    // ignore
  }
}
