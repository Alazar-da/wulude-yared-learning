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

// አንዳንድ ስልኮች ትክክለኛውን MIME አይሰጡም — ከቅጥያው (extension) እንገምታለን
const MIME = {
  pdf: 'application/pdf',
  epub: 'application/epub+zip',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  oga: 'audio/ogg',
  opus: 'audio/ogg',
  amr: 'audio/amr',
  '3gp': 'audio/3gpp',
  mp4: 'video/mp4',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  txt: 'text/plain',
  zip: 'application/zip',
};

export function mimeFor(name, given) {
  const byExt = MIME[fileExt(name)];
  if (given && given !== 'application/octet-stream') return given;
  return byExt || 'application/octet-stream';
}

export function formatBytes(n) {
  if (!n || n < 0) return '';
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export const uniqueName = (ext) => `${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;

// ከ DocumentPicker የተመረጠን ፋይል ወደ ተገቢው bucket ይጭናል፤ ምስል ከሆነ ያሳንሰዋል
export async function uploadPicked(asset, bucket, folder, { imageMax = 1280 } = {}) {
  const mime = mimeFor(asset.name, asset.mimeType);
  const isImg = mime.startsWith('image/');
  const uri = isImg ? await compressImage(asset.uri, imageMax, 0.8) : asset.uri;
  const ext = isImg ? 'jpg' : fileExt(asset.name);
  const contentType = isImg ? 'image/jpeg' : mime;
  const path = `${folder}/${uniqueName(ext)}`;
  await uploadUri(uri, path, contentType, bucket);
  return { path, mime: contentType, size: asset.size || null };
}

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

// የአካባቢ ፋይልን (uri) ወደ Supabase Storage ይጭናል (bucket ካልተሰጠ 'media')
export async function uploadUri(uri, path, contentType, bucket = MEDIA_BUCKET) {
  const body = await readBytes(uri);
  if (body.byteLength > MAX_BYTES) throw new Error('ፋይሉ ከ50MB በላይ ነው።');
  const { error } = await supabase.storage
    .from(bucket)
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
