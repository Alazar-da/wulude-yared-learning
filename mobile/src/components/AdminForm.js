import { Pressable, Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { api } from '../lib/api';
import { formatBytes, MAX_BYTES } from '../lib/files';
import { C } from '../lib/theme';
import { Button, Label, Select } from './ui';

export const AUDIENCE_OPTIONS = [
  { value: 'all', label: 'ለሁሉም አባላት' },
  { value: 'ordained', label: 'ዲቁና/ክህነት ላላቸው ብቻ' },
  { value: 'not_ordained', label: 'ዲቁና ለሌላቸው ብቻ' },
];

export async function pickFile(types) {
  const res = await DocumentPicker.getDocumentAsync({ type: types, copyToCacheDirectory: true });
  if (res.canceled) return null;
  const a = res.assets[0];
  if (a.size && a.size > MAX_BYTES) throw new Error(`ፋይሉ ${formatBytes(a.size)} ነው — ከ50MB መብለጥ የለበትም።`);
  return a;
}

// ፋይል መምረጫ ሳጥን (አዲስ የተመረጠ ወይም ቀድሞ የተጫነ ፋይል ያሳያል)
export function FileBox({ title, hint, types, file, existing, onPick, onError, onClear, required }) {
  return (
    <View style={{ padding: 14, borderRadius: 12, borderWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(15,32,66,0.4)', backgroundColor: C.slate50, gap: 8 }}>
      <Text style={{ fontSize: 13, fontWeight: '700', color: C.navy }}>
        {title}
        {required ? ' *' : ''}
      </Text>
      {!!hint && <Text style={{ fontSize: 11, color: C.slate500 }}>{hint}</Text>}
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Button
          small
          title="📁 ፋይል ምረጥ"
          onPress={async () => {
            try {
              const f = await pickFile(types);
              if (f) onPick(f);
            } catch (e) {
              onError?.(e.message);
            }
          }}
        />
        {(file || existing) && onClear && <Button small variant="danger" title="አስወግድ" onPress={onClear} />}
      </View>
      {file ? (
        <Text style={{ fontSize: 12, fontWeight: '600', color: '#047857' }}>
          ✅ {file.name} {file.size ? `(${formatBytes(file.size)})` : ''}
        </Text>
      ) : existing ? (
        <Text style={{ fontSize: 12, color: C.slate600 }}>📎 ያለው ፋይል፡ {existing.split('/').pop()}</Text>
      ) : null}
    </View>
  );
}

export function Toggle({ value, onChange, on, off, desc }) {
  return (
    <Pressable
      onPress={() => onChange(!value)}
      style={{ padding: 12, borderRadius: 12, borderWidth: 2, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: value ? C.greenBg : C.slate50, borderColor: value ? '#10b981' : C.slate300 }}
    >
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 13, fontWeight: '700', color: value ? '#064e3b' : '#1e293b' }}>{value ? on : off}</Text>
        {!!desc && <Text style={{ fontSize: 11, opacity: 0.8 }}>{desc}</Text>}
      </View>
      <View style={{ paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999, backgroundColor: value ? C.green : C.slate300 }}>
        <Text style={{ fontSize: 12, fontWeight: '800', color: value ? C.white : '#1e293b' }}>{value ? 'ON' : 'OFF'}</Text>
      </View>
    </Pressable>
  );
}

export const DOWNLOAD_OPTIONS = [
  { value: 'no', label: '🔒 በአፑ ውስጥ ብቻ (ማውረድ አይቻልም)' },
  { value: 'yes', label: '⬇️ ማውረድ / Offline ይቻላል' },
];

// ሁለተኛው መምረጫ፡ አባላት ፋይሉን ወደ ስልካቸው ማውረድ ይችላሉ ወይስ በአፑ ውስጥ ብቻ?
export function DownloadSelect({ value, onChange }) {
  return (
    <View>
      <Label>ማውረድ ይፈቀድ?</Label>
      <Select value={value ? 'yes' : 'no'} onChange={(v) => onChange(v === 'yes')} options={DOWNLOAD_OPTIONS} />
    </View>
  );
}

export function AudienceSelect({ value, onChange }) {
  return (
    <View>
      <Label>ለማን ይታይ?</Label>
      <Select value={value} onChange={onChange} options={AUDIENCE_OPTIONS} />
    </View>
  );
}

// ለአባላት ማሳወቂያ (በአፑ ውስጥ + push) ይልካል
export async function sendNotification({ createdBy, title, body, link, kind = 'general', audience = 'all', push = true }) {
  const { error } = await api.from('notifications').insert({
    created_by: createdBy,
    title,
    body: body || null,
    link: link || null,
    kind,
    audience,
    push,
  });
  if (error) throw error;
}

// የተጫኑ ፋይሎችን ከ Storage ያጠፋል (ስህተት ቢኖርም አያቆምም)
export async function removeFiles(bucket, paths) {
  const list = paths.filter(Boolean);
  if (list.length === 0) return;
  try {
    await api.storage.from(bucket).remove(list);
  } catch {
    // ignore
  }
}
