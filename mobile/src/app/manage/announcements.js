import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { supabase, MEDIA_BUCKET } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { uploadPicked } from '../../lib/files';
import { formatEthiopianDate } from '../../lib/ethiopianDate';
import { C } from '../../lib/theme';
import { Button, Card, Chip, Input, Label, Notice, PageHeader, Screen, Select, confirmAsync } from '../../components/ui';
import { AudienceSelect, FileBox, Toggle, removeFiles, sendNotification } from '../../components/AdminForm';
import { PRIORITY } from '../../components/Announcements';
import StaffGuard from '../../components/StaffGuard';

const EXPIRY = [
  { value: '0', label: 'አያልቅም' },
  { value: '1', label: '1 ቀን' },
  { value: '3', label: '3 ቀን' },
  { value: '7', label: '1 ሳምንት' },
  { value: '14', label: '2 ሳምንት' },
  { value: '30', label: '1 ወር' },
];

function AnnouncementsManager() {
  const { member } = useAuth();
  const [list, setList] = useState([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [priority, setPriority] = useState('normal');
  const [pinned, setPinned] = useState(false);
  const [audience, setAudience] = useState('all');
  const [expiry, setExpiry] = useState('0');
  const [image, setImage] = useState(null);
  const [push, setPush] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    const { data } = await supabase.from('announcements').select('*').order('created_at', { ascending: false }).limit(100);
    if (data) setList(data);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function publish() {
    setErr('');
    setMsg('');
    if (!title.trim()) return setErr('እባክዎ የማስታወቂያውን ርዕስ ያስገቡ።');
    setSaving(true);
    let imagePath = null;
    try {
      if (image) imagePath = (await uploadPicked(image, MEDIA_BUCKET, 'announcements')).path;
      const days = Number(expiry);
      const { data, error } = await supabase
        .from('announcements')
        .insert({
          title: title.trim(),
          body: body.trim() || null,
          priority,
          pinned,
          audience,
          image_path: imagePath,
          expires_at: days ? new Date(Date.now() + days * 86400000).toISOString() : null,
          created_by: member.id,
        })
        .select('*')
        .single();
      if (error) throw error;
      // ማሳወቂያ ሳጥን ውስጥ ሁልጊዜ ይገባል፤ push የሚላከው ሲፈቀድ ብቻ
      await sendNotification({
        createdBy: member.id,
        title: `${PRIORITY[priority].label.split(' ')[0]} ${data.title}`,
        body: data.body ? data.body.slice(0, 160) : 'ዝርዝሩን ለማየት ይጫኑ።',
        link: '/announcements',
        kind: 'announcement',
        audience,
        push,
      }).catch(() => {});
      setTitle('');
      setBody('');
      setImage(null);
      setPinned(false);
      setPriority('normal');
      setMsg(push ? 'ማስታወቂያው ወጥቷል፤ ለአባላት ስልክ ማሳወቂያ ተልኳል!' : 'ማስታወቂያው ወጥቷል!');
      await load();
    } catch (e) {
      await removeFiles(MEDIA_BUCKET, [imagePath]);
      setErr(e?.message || 'ማስታወቂያውን ማውጣት አልተቻለም።');
    } finally {
      setSaving(false);
    }
  }

  async function togglePin(a) {
    const { error } = await supabase.from('announcements').update({ pinned: !a.pinned }).eq('id', a.id);
    if (!error) setList((l) => l.map((x) => (x.id === a.id ? { ...x, pinned: !x.pinned } : x)));
  }

  async function del(a) {
    if (!(await confirmAsync(`"${a.title}" ይጥፋ?`, 'አጥፋ'))) return;
    const { error } = await supabase.from('announcements').delete().eq('id', a.id);
    if (error) return setErr(error.message);
    await removeFiles(MEDIA_BUCKET, [a.image_path]);
    setList((l) => l.filter((x) => x.id !== a.id));
  }

  const expired = (a) => a.expires_at && new Date(a.expires_at) < new Date();

  return (
    <Screen>
      <Card gold>
        <Text style={{ fontSize: 15, fontWeight: '800', color: C.navy }}>📢 አዲስ ማስታወቂያ</Text>
        <Notice msg={msg} err={err} />
        <View>
          <Label>ርዕስ *</Label>
          <Input value={title} onChangeText={setTitle} placeholder="ለምሳሌ፡ የዚህ እሑድ ትምህርት 9 ሰዓት ይጀምራል" />
        </View>
        <View>
          <Label>ዝርዝር</Label>
          <Input multiline value={body} onChangeText={setBody} placeholder="ሙሉ መልዕክቱን እዚህ ይጻፉ..." style={{ minHeight: 120 }} />
        </View>
        <View>
          <Label>አስፈላጊነት</Label>
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
            {Object.entries(PRIORITY).map(([k, p]) => (
              <Chip key={k} label={p.label} active={priority === k} onPress={() => setPriority(k)} />
            ))}
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <AudienceSelect value={audience} onChange={setAudience} />
          </View>
          <View style={{ flex: 1 }}>
            <Label>የሚቆይበት ጊዜ</Label>
            <Select value={expiry} onChange={setExpiry} options={EXPIRY} />
          </View>
        </View>
        <FileBox
          title="🖼️ ምስል (አማራጭ)"
          hint="ፖስተር ወይም ፎቶ — በራሱ ይሳነሳል"
          types={['image/*']}
          file={image}
          onPick={setImage}
          onError={setErr}
          onClear={() => setImage(null)}
        />
        <Toggle value={pinned} onChange={setPinned} on="📌 ከላይ ተሰክቶ ይቆይ" off="📌 አልተሰካም" />
        <Toggle
          value={push}
          onChange={setPush}
          on="🔔 ወደ አባላት ስልክ push ይላክ"
          off="🔕 push አይላክ (በአፑ ውስጥ ብቻ)"
          desc="ስልካቸው ላይ አፑ ተዘግቶም ቢሆን ማሳወቂያ ይደርሳቸዋል"
        />
        <Button title={saving ? 'በማውጣት ላይ...' : '🚀 ማስታወቂያውን አውጣ'} onPress={publish} loading={saving} />
      </Card>

      <Text style={{ fontSize: 14, fontWeight: '800', color: C.navy }}>የወጡ ማስታወቂያዎች ({list.length})</Text>
      {list.map((a) => (
        <Card key={a.id} style={{ gap: 6, opacity: expired(a) ? 0.6 : 1 }}>
          <Text style={{ fontSize: 14, fontWeight: '700', color: C.navy }}>
            {a.pinned ? '📌 ' : ''}
            {(PRIORITY[a.priority] || PRIORITY.normal).label.split(' ')[0]} {a.title}
          </Text>
          <Text style={{ fontSize: 11, color: C.slate500 }}>
            {formatEthiopianDate(a.created_at, false)}
            {a.expires_at ? (expired(a) ? ' • ጊዜው አልፏል' : ` • እስከ ${formatEthiopianDate(a.expires_at, false)}`) : ''}
          </Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button small variant="outline" title={a.pinned ? 'ንቀል' : '📌 ሰካ'} onPress={() => togglePin(a)} />
            <Button small variant="danger" title="🗑️ አጥፋ" onPress={() => del(a)} />
          </View>
        </Card>
      ))}
    </Screen>
  );
}

export default function ManageAnnouncementsScreen() {
  return (
    <View style={{ flex: 1 }}>
      <PageHeader title="ማስታወቂያዎች" subtitle="ማስታወቂያ አውጣ፣ ሰካ ወይም አጥፋ" fallbackHref="/admin" />
      <StaffGuard>
        <AnnouncementsManager />
      </StaffGuard>
    </View>
  );
}
