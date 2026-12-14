export const BUCKET = 'media';
export const MAX_BYTES = 50 * 1024 * 1024;

export const KINDS = [
  ['lesson', 'ትምህርት'],
  ['podcast', 'የድምፅ ትምህርት'],
  ['pdf', 'PDF'],
  ['poster', 'ፖስተር'],
  ['photo', 'ፎቶ'],
];
export const KIND_LABEL = {
  ...Object.fromEntries(KINDS),
  announcement: 'ማስታወቂያ',
};

const AUDIO = ['mp3', 'm4a', 'wav', 'ogg', 'oga', 'aac', 'opus', 'weba'];
const VIDEO = ['mp4', 'webm', 'mov', 'm4v'];
const IMAGE = ['jpg', 'jpeg', 'png', 'webp', 'gif'];

export function fileExt(name) {
  const m = /\.([a-zA-Z0-9]+)$/.exec(name || '');
  return m ? m[1].toLowerCase() : 'bin';
}

export function fileKind(path) {
  const e = fileExt(path);
  if (AUDIO.includes(e)) return 'audio';
  if (VIDEO.includes(e)) return 'video';
  if (IMAGE.includes(e)) return 'image';
  if (e === 'pdf') return 'pdf';
  return 'other';
}

// ፋይልን በዘፈቀደ ስም (ASCII) ይጭናል፤ ስም አልባ ጥያቄዎች ማንነት እንዳይታወቅ ይረዳል
export async function uploadMedia(supabase, file, folder) {
  if (file.size > MAX_BYTES) throw new Error('ፋይሉ ከ50MB በላይ ነው።');
  const path = `${folder}/${crypto.randomUUID()}.${fileExt(file.name)}`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, { contentType: file.type || undefined, upsert: false });
  if (error) throw error;
  return path;
}
