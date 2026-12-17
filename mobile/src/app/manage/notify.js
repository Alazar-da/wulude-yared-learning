import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { formatEthiopianDate } from '../../lib/ethiopianDate';
import { C } from '../../lib/theme';
import { Button, Card, Input, Label, Notice, PageHeader, Screen, Select, confirmAsync } from '../../components/ui';
import { AudienceSelect, Toggle, sendNotification } from '../../components/AdminForm';
import StaffGuard from '../../components/StaffGuard';

// ማሳወቂያው ሲነካ የሚከፈተው ገጽ
const LINKS = [
  { value: '', label: '— ምንም (መልዕክት ብቻ) —' },
  { value: '/', label: '🏠 ዋና ገጽ' },
  { value: '/announcements', label: '📢 ማስታወቂያዎች' },
  { value: '/schedule', label: '🗓️ መርሐ ግብር' },
  { value: '/library', label: '📚 የዜማ ቤት / ቤተ መጻሕፍት' },
  { value: '/quizzes', label: '📝 ፈተናዎች' },
  { value: '/questions', label: '❓ ጥያቄዎች' },
  { value: '/chat', label: '💬 መወያያ' },
];

function NotifyForm() {
  const { member } = useAuth();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [link, setLink] = useState('');
  const [audience, setAudience] = useState('all');
  const [push, setPush] = useState(true);
  const [sending, setSending] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [sent, setSent] = useState([]);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('notifications')
      .select('*')
      .is('member_id', null)
      .order('created_at', { ascending: false })
      .limit(30);
    if (data) setSent(data);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function send() {
    setErr('');
    setMsg('');
    if (!title.trim()) return setErr('እባክዎ ርዕስ ያስገቡ።');
    if (!(await confirmAsync(`ይህ ማሳወቂያ ${audience === 'all' ? 'ለሁሉም አባላት' : 'ለተመረጡት አባላት'} ይላካል። ይላክ?`, 'ላክ'))) return;
    setSending(true);
    try {
      await sendNotification({ createdBy: member.id, title: title.trim(), body: body.trim(), link, audience, push });
      setTitle('');
      setBody('');
      setMsg('ማሳወቂያው ተልኳል!');
      await load();
    } catch (e) {
      setErr(e?.message || 'መላክ አልተቻለም።');
    } finally {
      setSending(false);
    }
  }

  async function del(n) {
    if (!(await confirmAsync('ይህ ማሳወቂያ ከአባላት ማሳወቂያ ሳጥን ይጥፋ?', 'አጥፋ'))) return;
    const { error } = await supabase.from('notifications').delete().eq('id', n.id);
    if (!error) setSent((l) => l.filter((x) => x.id !== n.id));
  }

  return (
    <Screen>
      <Card gold>
        <Text style={{ fontSize: 15, fontWeight: '800', color: C.navy }}>🔔 ማሳወቂያ ላክ</Text>
        <Text style={{ fontSize: 12, color: C.slate600 }}>
          አጭር መልዕክት ወደ አባላት ስልክ ይልካል። ረዘም ያለ መልዕክት ከሆነ "ማስታወቂያዎች" ይጠቀሙ።
        </Text>
        <Notice msg={msg} err={err} />
        <View>
          <Label>ርዕስ *</Label>
          <Input value={title} onChangeText={setTitle} placeholder="ለምሳሌ፡ ዛሬ የወረብ ልምምድ አለ" maxLength={80} />
        </View>
        <View>
          <Label>መልዕክት</Label>
          <Input multiline value={body} onChangeText={setBody} placeholder="አጭር ዝርዝር..." maxLength={180} />
        </View>
        <View>
          <Label>ሲነካ የሚከፈተው ገጽ</Label>
          <Select value={link} onChange={setLink} options={LINKS} />
        </View>
        <AudienceSelect value={audience} onChange={setAudience} />
        <Toggle value={push} onChange={setPush} on="📲 ወደ ስልክ push ይላክ" off="📥 በአፑ ማሳወቂያ ሳጥን ውስጥ ብቻ" />
        <Button title={sending ? 'በመላክ ላይ...' : '📨 ላክ'} onPress={send} loading={sending} />
      </Card>

      <Text style={{ fontSize: 14, fontWeight: '800', color: C.navy }}>የተላኩ (ለሁሉም)</Text>
      {sent.map((n) => (
        <Card key={n.id} style={{ gap: 4 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: C.navy }}>{n.title}</Text>
          {!!n.body && <Text style={{ fontSize: 12, color: C.slate600 }} numberOfLines={2}>{n.body}</Text>}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 11, color: C.slate400 }}>
              {formatEthiopianDate(n.created_at, false)} {n.push ? '• 📲' : ''}
            </Text>
            <Button small variant="danger" title="🗑️" onPress={() => del(n)} />
          </View>
        </Card>
      ))}
    </Screen>
  );
}

export default function ManageNotifyScreen() {
  return (
    <View style={{ flex: 1 }}>
      <PageHeader title="ማሳወቂያ መላኪያ" subtitle="ወደ አባላት ስልክ አጭር መልዕክት" fallbackHref="/admin" />
      <StaffGuard>
        <NotifyForm />
      </StaffGuard>
    </View>
  );
}
