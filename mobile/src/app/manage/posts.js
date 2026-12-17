import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { compressImage, uploadUri, fileExt } from '../../lib/files';
import { C } from '../../lib/theme';
import { Button, Card, Input, Label, Notice, PageHeader, Screen, Select } from '../../components/ui';
import StaffGuard from '../../components/StaffGuard';

const KINDS = [
  { key: 'poster', label: '📢 ፖስተር (Auto-Slide)', desc: 'ከላይ ራሱ የሚዞር ባነር (16:9)' },
  { key: 'photo', label: '🖼️ ፎቶ / PDF', desc: 'ምስል ወይም የሚነበብ PDF' },
  { key: 'audio', label: '🎧 የድምፅ ትምህርት', desc: 'ድምፅ + አማራጭ ከቨር ፎቶ' },
  { key: 'text', label: '📝 ጽሑፍ ብቻ', desc: 'መልዕክት ወይም ማስታወቂያ' },
];

async function pick(types) {
  const res = await DocumentPicker.getDocumentAsync({ type: types, copyToCacheDirectory: true });
  return res.canceled ? null : res.assets[0];
}

async function uploadAsset(asset, folder) {
  const isImg = (asset.mimeType || '').startsWith('image/');
  const uri = isImg ? await compressImage(asset.uri, 1280, 0.78) : asset.uri;
  const ext = isImg ? 'jpg' : fileExt(asset.name);
  const path = `${folder}/${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;
  return uploadUri(uri, path, isImg ? 'image/jpeg' : asset.mimeType || 'application/octet-stream');
}

function PostsForm() {
  const { member } = useAuth();
  const [kind, setKind] = useState('poster');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState('all');
  const [allowDownload, setAllowDownload] = useState(false);
  const [mediaFile, setMediaFile] = useState(null);
  const [coverFile, setCoverFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function handleSubmit() {
    setErr('');
    setMsg('');
    if (!member?.id) return;
    if (!title.trim()) return setErr('እባክዎ የልጥፉን ርዕስ ያስገቡ።');
    if (kind !== 'text' && !mediaFile) {
      return setErr(kind === 'audio' ? 'እባክዎ የድምፅ ፋይል (MP3/M4A) ይምረጡ።' : 'እባክዎ ፎቶ፣ ፖስተር ወይም PDF ይምረጡ።');
    }
    setSubmitting(true);
    try {
      const filePath = mediaFile && kind !== 'text' ? await uploadAsset(mediaFile, 'posts') : null;
      const coverPath = coverFile && kind === 'audio' ? await uploadAsset(coverFile, 'covers') : null;
      const { error } = await supabase.from('posts').insert({
        author_id: member.id,
        kind,
        title: title.trim(),
        body: body.trim() || null,
        audience,
        file_path: filePath,
        cover_path: coverPath,
        allow_download: allowDownload,
      });
      if (error) throw error;
      setTitle('');
      setBody('');
      setMediaFile(null);
      setCoverFile(null);
      setMsg('ልጥፉ (ከፋይሉ ጋር) በትክክል ተለቋል!');
    } catch (e) {
      setErr(e?.message || 'ልጥፉን መልቀቅ አልተቻለም። ኢንተርኔትዎን ያረጋግጡ።');
    } finally {
      setSubmitting(false);
    }
  }

  const mediaTypes = kind === 'audio' ? ['audio/*'] : kind === 'poster' ? ['image/*'] : ['image/*', 'application/pdf'];

  return (
    <Screen>
      <Card gold>
        <Notice msg={msg} err={err} />
        <Label style={{ color: C.navy, fontWeight: '700' }}>1. የልጥፍ ዓይነት ይምረጡ *</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {KINDS.map((k) => {
            const active = kind === k.key;
            return (
              <Pressable
                key={k.key}
                onPress={() => {
                  setKind(k.key);
                  setMediaFile(null);
                  setCoverFile(null);
                  setErr('');
                }}
                style={{ width: '48%', padding: 12, borderRadius: 12, borderWidth: 2, backgroundColor: active ? C.navy : C.white, borderColor: active ? C.gold : C.slate300 }}
              >
                <Text style={{ fontSize: 13, fontWeight: '700', color: active ? C.gold : '#1e293b' }}>{k.label}</Text>
                <Text style={{ fontSize: 11, marginTop: 2, color: active ? C.slate200 : C.slate500 }}>{k.desc}</Text>
              </Pressable>
            );
          })}
        </View>

        <View>
          <Label style={{ color: C.navy, fontWeight: '700' }}>2. ርዕስ *</Label>
          <Input value={title} onChangeText={setTitle} placeholder="የትምህርቱ ወይም የፖስተሩ ርዕስ" />
        </View>
        <View>
          <Label style={{ color: C.navy, fontWeight: '700' }}>3. መግለጫ / ጽሑፍ</Label>
          <Input multiline value={body} onChangeText={setBody} placeholder="ዝርዝር ጽሑፍ እዚህ ይጻፉ..." style={{ minHeight: 110 }} />
        </View>

        {kind !== 'text' && (
          <View style={{ padding: 14, borderRadius: 12, borderWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(15,32,66,0.4)', backgroundColor: C.slate50, gap: 10 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: C.navy }}>
              {kind === 'audio' ? '🎧 የድምፅ ፋይል ይምረጡ (MP3 / M4A) *' : kind === 'poster' ? '📢 የፖስተር ምስል ይምረጡ *' : '🖼️ ፎቶ ወይም PDF ይምረጡ *'}
            </Text>
            <Button small title="📁 ፋይል ምረጥ" onPress={async () => setMediaFile(await pick(mediaTypes))} style={{ alignSelf: 'flex-start' }} />
            {mediaFile && <Text style={{ fontSize: 12, fontWeight: '600', color: '#047857' }}>✅ የተመረጠ ፋይል፡ {mediaFile.name}</Text>}
            {kind === 'audio' && (
              <View style={{ borderTopWidth: 1, borderTopColor: C.slate200, paddingTop: 8, gap: 6 }}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: C.slate700 }}>🖼️ ለድምፅ ትምህርቱ ከቨር ፎቶ (አማራጭ)</Text>
                <Button small variant="light" title="ከቨር ምረጥ" onPress={async () => setCoverFile(await pick(['image/*']))} style={{ alignSelf: 'flex-start' }} />
                {coverFile && <Text style={{ fontSize: 12, color: '#047857' }}>✅ ከቨር፡ {coverFile.name}</Text>}
              </View>
            )}
          </View>
        )}

        <View>
          <Label>ለማን ይታይ?</Label>
          <Select
            value={audience}
            onChange={setAudience}
            options={[
              { value: 'all', label: 'ለሁሉም አባላት' },
              { value: 'ordained', label: 'ዲቁና/ክህነት ላላቸው ብቻ' },
              { value: 'not_ordained', label: 'ዲቁና ለሌላቸው ብቻ' },
            ]}
          />
        </View>

        <Pressable
          onPress={() => setAllowDownload((v) => !v)}
          style={{ padding: 14, borderRadius: 12, borderWidth: 2, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: allowDownload ? C.greenBg : C.slate50, borderColor: allowDownload ? '#10b981' : C.slate300 }}
        >
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: allowDownload ? '#064e3b' : '#1e293b' }}>
              {allowDownload ? '✅ ማውረድ / Offline ተፈቅዷል (ON)' : '🔒 በአፑ ውስጥ ብቻ (ማውረድ OFF)'}
            </Text>
            <Text style={{ fontSize: 12, opacity: 0.8 }}>
              {allowDownload
                ? 'አባላት ይህን ፋይል ወደ ስልካቸው ማውረድ እና ያለ ኢንተርኔት መስማት ይችላሉ'
                : 'አባላት ማውረድ አይችሉም — በመተግበሪያው ውስጥ ብቻ ይመለከታሉ/ያዳምጣሉ'}
            </Text>
          </View>
          <View style={{ paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999, backgroundColor: allowDownload ? C.green : C.slate300 }}>
            <Text style={{ fontSize: 12, fontWeight: '800', color: allowDownload ? C.white : '#1e293b' }}>{allowDownload ? 'ON' : 'OFF'}</Text>
          </View>
        </Pressable>

        <Button title={submitting ? 'በመጫን ላይ... እባክዎ ይጠብቁ' : '🚀 ልጥፉን አሁን ልቀቅ'} onPress={handleSubmit} loading={submitting} />
      </Card>
    </Screen>
  );
}

export default function AdminPostsScreen() {
  return (
    <View style={{ flex: 1 }}>
      <PageHeader title="አዲስ ልጥፍ / ትምህርት መልቀቂያ" subtitle="ፖስተር፣ ፎቶ/PDF፣ የድምፅ ትምህርት ወይም ጽሑፍ" fallbackHref="/admin" />
      <StaffGuard>
        <PostsForm />
      </StaffGuard>
    </View>
  );
}
