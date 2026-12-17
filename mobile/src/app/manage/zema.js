import { useCallback, useEffect, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { supabase, ZEMA_BUCKET } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { uploadPicked } from '../../lib/files';
import { ZEMA_CATEGORIES, ZEMA_MODES, SEASONS, labelOf } from '../../lib/library';
import { C } from '../../lib/theme';
import { Button, Card, Chip, Input, Label, Notice, PageHeader, Screen, Select, confirmAsync } from '../../components/ui';
import { AudienceSelect, FileBox, Toggle, removeFiles, sendNotification } from '../../components/AdminForm';
import StaffGuard from '../../components/StaffGuard';

const EMPTY = {
  title: '',
  category: 'mezmur',
  mode: '',
  season: '',
  lyrics: '',
  notes: '',
  audience: 'all',
  published: true,
  audio_path: null,
  notation_path: null,
};

function ZemaManager() {
  const { member } = useAuth();
  const router = useRouter();
  const { edit } = useLocalSearchParams();
  const [list, setList] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [audio, setAudio] = useState(null);
  const [notation, setNotation] = useState(null);
  const [notify, setNotify] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const load = useCallback(async () => {
    const { data } = await supabase.from('zema').select('*').order('created_at', { ascending: false });
    if (data) setList(data);
    return data || [];
  }, []);

  function startEdit(z) {
    setEditingId(z.id);
    setForm({ ...EMPTY, ...z, mode: z.mode || '', season: z.season || '', lyrics: z.lyrics || '', notes: z.notes || '' });
    setAudio(null);
    setNotation(null);
    setNotify(false);
    setMsg('');
    setErr('');
  }

  useEffect(() => {
    load().then((data) => {
      const z = edit && data.find((x) => String(x.id) === String(edit));
      if (z) startEdit(z);
    });
  }, [load, edit]);

  function reset() {
    setEditingId(null);
    setForm(EMPTY);
    setAudio(null);
    setNotation(null);
    setNotify(true);
  }

  async function save() {
    setErr('');
    setMsg('');
    if (!form.title.trim()) return setErr('እባክዎ የዜማውን ርዕስ ያስገቡ።');
    if (!form.lyrics.trim() && !audio && !form.audio_path && !notation && !form.notation_path) {
      return setErr('ቢያንስ ግጥም፣ የድምፅ ፋይል ወይም የምልክት ፋይል ያስፈልጋል።');
    }
    setSaving(true);
    const uploaded = [];
    try {
      let audioPath = form.audio_path;
      let notationPath = form.notation_path;
      if (audio) {
        audioPath = (await uploadPicked(audio, ZEMA_BUCKET, 'audio')).path;
        uploaded.push(audioPath);
      }
      if (notation) {
        notationPath = (await uploadPicked(notation, ZEMA_BUCKET, 'notation', { imageMax: 2400 })).path;
        uploaded.push(notationPath);
      }
      const row = {
        title: form.title.trim(),
        category: form.category,
        mode: form.mode || null,
        season: form.season || null,
        lyrics: form.lyrics.trim() || null,
        notes: form.notes.trim() || null,
        audience: form.audience,
        published: form.published,
        audio_path: audioPath,
        notation_path: notationPath,
      };
      let saved;
      if (editingId) {
        const { data, error } = await supabase.from('zema').update(row).eq('id', editingId).select('*').single();
        if (error) throw error;
        saved = data;
        const old = list.find((x) => x.id === editingId);
        // የተተኩ ወይም የተወገዱ የድሮ ፋይሎችን ያጠፋል
        await removeFiles(ZEMA_BUCKET, [
          old?.audio_path !== audioPath && old?.audio_path,
          old?.notation_path !== notationPath && old?.notation_path,
        ]);
      } else {
        const { data, error } = await supabase.from('zema').insert({ ...row, created_by: member.id }).select('*').single();
        if (error) throw error;
        saved = data;
      }
      if (notify && saved.published) {
        await sendNotification({
          createdBy: member.id,
          title: `🎼 አዲስ ዜማ፡ ${saved.title}`,
          body: [labelOf(ZEMA_CATEGORIES, saved.category), saved.season].filter(Boolean).join(' • '),
          link: `/zema/${saved.id}`,
          kind: 'zema',
          audience: saved.audience,
        }).catch(() => {});
      }
      setMsg(editingId ? 'ዜማው ተስተካክሏል!' : 'ዜማው ወደ የዜማ ቤቱ ተጨምሯል!');
      reset();
      await load();
    } catch (e) {
      await removeFiles(ZEMA_BUCKET, uploaded);
      setErr(e?.message || 'ማስቀመጥ አልተቻለም። ኢንተርኔትዎን ያረጋግጡ።');
    } finally {
      setSaving(false);
    }
  }

  async function del(z) {
    if (!(await confirmAsync(`"${z.title}" ይጥፋ? ፋይሎቹም አብረው ይጠፋሉ።`, 'አጥፋ'))) return;
    const { error } = await supabase.from('zema').delete().eq('id', z.id);
    if (error) return setErr(error.message);
    await removeFiles(ZEMA_BUCKET, [z.audio_path, z.notation_path]);
    if (editingId === z.id) reset();
    setList((l) => l.filter((x) => x.id !== z.id));
  }

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? list.filter((z) => z.title.toLowerCase().includes(t)) : list;
  }, [list, q]);

  return (
    <Screen>
      <Card gold>
        <Text style={{ fontSize: 15, fontWeight: '800', color: C.navy }}>{editingId ? '✏️ ዜማ ማስተካከያ' : '➕ አዲስ ዜማ'}</Text>
        <Notice msg={msg} err={err} />
        <View>
          <Label>ርዕስ *</Label>
          <Input value={form.title} onChangeText={set('title')} placeholder="ለምሳሌ፡ ሃሌ ሉያ ..." />
        </View>
        <View>
          <Label>ዓይነት</Label>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {ZEMA_CATEGORIES.map((c) => (
              <Chip key={c.value} label={c.label} active={form.category === c.value} onPress={() => set('category')(c.value)} />
            ))}
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Label>የዜማ ስልት</Label>
            <Select value={form.mode} onChange={set('mode')} options={[{ value: '', label: '— አልተገለጸም —' }, ...ZEMA_MODES]} />
          </View>
          <View style={{ flex: 1 }}>
            <Label>ዘመን / በዓል</Label>
            <Select value={form.season} onChange={set('season')} options={[{ value: '', label: '— አልተገለጸም —' }, ...SEASONS]} />
          </View>
        </View>
        <View>
          <Label>ግጥም</Label>
          <Input multiline value={form.lyrics} onChangeText={set('lyrics')} placeholder="የዜማውን ግጥም እዚህ ይጻፉ..." style={{ minHeight: 160 }} />
        </View>
        <FileBox
          title="🎵 የዜማ ድምፅ"
          hint="MP3 ወይም M4A (እስከ 50MB) — ወደ 'zema' ማከማቻ ይጫናል"
          types={['audio/*']}
          file={audio}
          existing={form.audio_path}
          onPick={setAudio}
          onError={setErr}
          onClear={() => {
            setAudio(null);
            set('audio_path')(null);
          }}
        />
        <FileBox
          title="🎼 የዜማ ምልክት (ምስል ወይም PDF)"
          hint="ምልክት ያለው የዜማ ገጽ ፎቶ ወይም PDF"
          types={['image/*', 'application/pdf']}
          file={notation}
          existing={form.notation_path}
          onPick={setNotation}
          onError={setErr}
          onClear={() => {
            setNotation(null);
            set('notation_path')(null);
          }}
        />
        <View>
          <Label>ማብራሪያ / ማስታወሻ</Label>
          <Input multiline value={form.notes} onChangeText={set('notes')} placeholder="የሚዜምበት ጊዜ፣ መምህር፣ ልዩ ማስታወሻ..." />
        </View>
        <AudienceSelect value={form.audience} onChange={set('audience')} />
        <Toggle value={form.published} onChange={set('published')} on="✅ ለአባላት ይታያል" off="🙈 ረቂቅ (ለአስተዳዳሪ ብቻ)" />
        <Toggle value={notify} onChange={setNotify} on="🔔 ለአባላት ማሳወቂያ ይላክ" off="🔕 ማሳወቂያ አይላክ" />
        <Button title={saving ? 'በመጫን ላይ... እባክዎ ይጠብቁ' : editingId ? '💾 ለውጡን አስቀምጥ' : '🚀 ዜማውን ጨምር'} onPress={save} loading={saving} />
        {editingId && <Button variant="light" title="ተው (አዲስ ጀምር)" onPress={reset} />}
      </Card>

      <Text style={{ fontSize: 14, fontWeight: '800', color: C.navy }}>ያሉ ዜማዎች ({list.length})</Text>
      <Input value={q} onChangeText={setQ} placeholder="🔍 ፈልግ..." />
      {shown.map((z) => (
        <Card key={z.id} style={{ gap: 6 }}>
          <Text style={{ fontSize: 14, fontWeight: '700', color: C.navy }}>
            {z.published ? '' : '🙈 '}
            {z.title}
          </Text>
          <Text style={{ fontSize: 11, color: C.slate500 }}>
            {[labelOf(ZEMA_CATEGORIES, z.category), labelOf(ZEMA_MODES, z.mode), z.season, z.audio_path && '🎵', z.notation_path && '🎼'].filter(Boolean).join(' • ')}
          </Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button small variant="outline" title="✏️ አስተካክል" onPress={() => startEdit(z)} />
            <Button small variant="light" title="👁️ እይ" onPress={() => router.push(`/zema/${z.id}`)} />
            <Button small variant="danger" title="🗑️ አጥፋ" onPress={() => del(z)} />
          </View>
        </Card>
      ))}
    </Screen>
  );
}

export default function ManageZemaScreen() {
  return (
    <View style={{ flex: 1 }}>
      <PageHeader title="የዜማ ቤት አስተዳደር" subtitle="ዜማ፣ ግጥም፣ ድምፅ እና ምልክት" fallbackHref="/admin" />
      <StaffGuard>
        <ZemaManager />
      </StaffGuard>
    </View>
  );
}
