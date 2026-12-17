import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { supabase, LIBRARY_BUCKET } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { uploadPicked, formatBytes } from '../../lib/files';
import { LIBRARY_KINDS, kindInfo } from '../../lib/library';
import { C } from '../../lib/theme';
import { Button, Card, Input, Label, Notice, PageHeader, Screen, confirmAsync } from '../../components/ui';
import { AudienceSelect, FileBox, Toggle, removeFiles, sendNotification } from '../../components/AdminForm';
import StaffGuard from '../../components/StaffGuard';

function LibraryManager() {
  const { member } = useAuth();
  const router = useRouter();
  const [list, setList] = useState([]);
  const [kind, setKind] = useState('book');
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [audience, setAudience] = useState('all');
  const [allowDownload, setAllowDownload] = useState(true);
  const [notify, setNotify] = useState(true);
  const [file, setFile] = useState(null);
  const [cover, setCover] = useState(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    const { data } = await supabase.from('library_items').select('*').order('created_at', { ascending: false });
    if (data) setList(data);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const info = kindInfo(kind);

  async function save() {
    setErr('');
    setMsg('');
    if (!title.trim()) return setErr('እባክዎ ርዕስ ያስገቡ።');
    if (!file) return setErr('እባክዎ የሚጫነውን ፋይል ይምረጡ።');
    setSaving(true);
    const uploaded = [];
    try {
      const main = await uploadPicked(file, LIBRARY_BUCKET, kind === 'book' ? 'books' : kind);
      uploaded.push(main.path);
      let coverPath = null;
      if (cover) {
        coverPath = (await uploadPicked(cover, LIBRARY_BUCKET, 'covers', { imageMax: 900 })).path;
        uploaded.push(coverPath);
      }
      const { data, error } = await supabase
        .from('library_items')
        .insert({
          title: title.trim(),
          author: author.trim() || null,
          category: category.trim() || null,
          description: description.trim() || null,
          kind,
          file_path: main.path,
          cover_path: coverPath,
          mime_type: main.mime,
          file_size: main.size,
          allow_download: allowDownload,
          audience,
          created_by: member.id,
        })
        .select('*')
        .single();
      if (error) throw error;
      if (notify) {
        await sendNotification({
          createdBy: member.id,
          title: `${info.icon} አዲስ በቤተ መጻሕፍት፡ ${data.title}`,
          body: data.author ? `✍️ ${data.author}` : info.label,
          link: `/library/${data.id}`,
          kind: 'library',
          audience,
        }).catch(() => {});
      }
      setTitle('');
      setAuthor('');
      setDescription('');
      setFile(null);
      setCover(null);
      setMsg('በቤተ መጻሕፍቱ ውስጥ ተጨምሯል!');
      await load();
    } catch (e) {
      await removeFiles(LIBRARY_BUCKET, uploaded);
      setErr(e?.message || 'መጫን አልተቻለም። ኢንተርኔትዎን ያረጋግጡ።');
    } finally {
      setSaving(false);
    }
  }

  async function del(it) {
    if (!(await confirmAsync(`"${it.title}" ይጥፋ? ፋይሉም አብሮ ይጠፋል።`, 'አጥፋ'))) return;
    const { error } = await supabase.from('library_items').delete().eq('id', it.id);
    if (error) return setErr(error.message);
    await removeFiles(LIBRARY_BUCKET, [it.file_path, it.cover_path]);
    setList((l) => l.filter((x) => x.id !== it.id));
  }

  async function toggleDownload(it) {
    const { error } = await supabase.from('library_items').update({ allow_download: !it.allow_download }).eq('id', it.id);
    if (!error) setList((l) => l.map((x) => (x.id === it.id ? { ...x, allow_download: !x.allow_download } : x)));
  }

  return (
    <Screen>
      <Card gold>
        <Text style={{ fontSize: 15, fontWeight: '800', color: C.navy }}>➕ ወደ ቤተ መጻሕፍት ጨምር</Text>
        <Notice msg={msg} err={err} />
        <Label style={{ color: C.navy, fontWeight: '700' }}>1. ዓይነት</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {LIBRARY_KINDS.map((k) => {
            const active = kind === k.value;
            return (
              <Pressable
                key={k.value}
                onPress={() => {
                  setKind(k.value);
                  setFile(null);
                }}
                style={{ width: '31%', padding: 10, borderRadius: 12, borderWidth: 2, alignItems: 'center', backgroundColor: active ? C.navy : C.white, borderColor: active ? C.gold : C.slate300 }}
              >
                <Text style={{ fontSize: 20 }}>{k.icon}</Text>
                <Text style={{ fontSize: 12, fontWeight: '700', color: active ? C.gold : C.navy }}>{k.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <View>
          <Label>2. ርዕስ *</Label>
          <Input value={title} onChangeText={setTitle} placeholder="የመጽሐፉ / የፋይሉ ርዕስ" />
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Label>ደራሲ / አቅራቢ</Label>
            <Input value={author} onChangeText={setAuthor} placeholder="አማራጭ" />
          </View>
          <View style={{ flex: 1 }}>
            <Label>ምድብ</Label>
            <Input value={category} onChangeText={setCategory} placeholder="ለምሳሌ፡ ግዕዝ፣ ትርጓሜ" />
          </View>
        </View>
        <View>
          <Label>መግለጫ</Label>
          <Input multiline value={description} onChangeText={setDescription} placeholder="ስለ ፋይሉ አጭር መግለጫ..." />
        </View>
        <FileBox
          title={`${info.icon} ${info.label} ፋይል`}
          hint={`${info.hint} — ወደ 'library' ማከማቻ ይጫናል (እስከ 50MB)`}
          types={info.types}
          file={file}
          onPick={setFile}
          onError={setErr}
          onClear={() => setFile(null)}
          required
        />
        <FileBox
          title="🖼️ የሽፋን ምስል (አማራጭ)"
          hint="የመጽሐፉ ሽፋን ፎቶ — በራሱ ይሳነሳል"
          types={['image/*']}
          file={cover}
          onPick={setCover}
          onError={setErr}
          onClear={() => setCover(null)}
        />
        <AudienceSelect value={audience} onChange={setAudience} />
        <Toggle
          value={allowDownload}
          onChange={setAllowDownload}
          on="✅ ማጋራት / ማውረድ ተፈቅዷል"
          off="🔒 በአፑ ውስጥ ብቻ"
          desc="ሲጠፋ አባላት ፋይሉን በአፑ ውስጥ ብቻ ይከፍታሉ (ማጋራት አይችሉም)"
        />
        <Toggle value={notify} onChange={setNotify} on="🔔 ለአባላት ማሳወቂያ ይላክ" off="🔕 ማሳወቂያ አይላክ" />
        <Button title={saving ? 'በመጫን ላይ... እባክዎ ይጠብቁ' : '🚀 ጫን'} onPress={save} loading={saving} />
      </Card>

      <Text style={{ fontSize: 14, fontWeight: '800', color: C.navy }}>ያሉ ፋይሎች ({list.length})</Text>
      {list.map((it) => (
        <Card key={it.id} style={{ gap: 6 }}>
          <Text style={{ fontSize: 14, fontWeight: '700', color: C.navy }}>
            {kindInfo(it.kind).icon} {it.title}
          </Text>
          <Text style={{ fontSize: 11, color: C.slate500 }}>
            {[it.author, it.category, formatBytes(it.file_size), it.allow_download ? '⬇️ ይወርዳል' : '🔒 በአፑ ብቻ'].filter(Boolean).join(' • ')}
          </Text>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Button small variant="light" title="👁️ እይ" onPress={() => router.push(`/library/${it.id}`)} />
            <Button small variant="outline" title={it.allow_download ? '🔒 ማውረድ ዝጋ' : '⬇️ ማውረድ ፍቀድ'} onPress={() => toggleDownload(it)} />
            <Button small variant="danger" title="🗑️ አጥፋ" onPress={() => del(it)} />
          </View>
        </Card>
      ))}
    </Screen>
  );
}

export default function ManageLibraryScreen() {
  return (
    <View style={{ flex: 1 }}>
      <PageHeader title="ቤተ መጻሕፍት አስተዳደር" subtitle="መጻሕፍት፣ ድምፆች፣ ቪዲዮ እና ሰነዶች" fallbackHref="/admin" />
      <StaffGuard>
        <LibraryManager />
      </StaffGuard>
    </View>
  );
}
