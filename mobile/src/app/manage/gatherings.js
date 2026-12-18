import { useCallback, useEffect, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { api, MEDIA_BUCKET } from '../../lib/api';
import { uploadPicked } from '../../lib/files';
import { useAuth } from '../../lib/auth';
import { GATHERING_KINDS, kindOf, whenText, isUpcoming } from '../../lib/gatherings';
import { C } from '../../lib/theme';
import { Badge, Button, Card, Chip, Input, Label, Notice, PageHeader, Screen, confirmAsync } from '../../components/ui';
import { AudienceSelect, FileBox, Toggle, removeFiles, sendNotification } from '../../components/AdminForm';
import StorageImage from '../../components/StorageImage';
import EthDateTime, { ethPartsFromDate, partsToIso } from '../../components/EthDateTime';
import StaffGuard from '../../components/StaffGuard';

function defaultStart() {
  const d = new Date();
  d.setHours(d.getHours() + 1, 0, 0, 0);
  return d;
}

const randomCode = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');

function GatheringsManager() {
  const { member } = useAuth();
  const router = useRouter();
  const [list, setList] = useState([]);
  const [counts, setCounts] = useState({});
  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState('sunday_class');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [audience, setAudience] = useState('all');
  const [start, setStart] = useState(() => ethPartsFromDate(defaultStart()));
  const [hasEnd, setHasEnd] = useState(true);
  const [end, setEnd] = useState(() => ethPartsFromDate(new Date(defaultStart().getTime() + 2 * 3600000)));
  const [selfCheckin, setSelfCheckin] = useState(false);
  const [image, setImage] = useState(null); // አዲስ የተመረጠ ምስል
  const [existingImage, setExistingImage] = useState(null); // ቀድሞ የተጫነ
  const [code, setCode] = useState(randomCode);
  const [notify, setNotify] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [tab, setTab] = useState('upcoming');

  const load = useCallback(async () => {
    const [g, a] = await Promise.all([
      api.from('gatherings').select('*').order('starts_at', { ascending: false }).limit(300),
      api.from('attendance').select('gathering_id, status'),
    ]);
    if (g.error) setErr(g.error.message);
    if (g.data) setList(g.data);
    if (a.data) {
      const c = {};
      a.data.forEach((r) => {
        c[r.gathering_id] = c[r.gathering_id] || { present: 0, total: 0 };
        c[r.gathering_id].total += 1;
        if (r.status === 'present' || r.status === 'late') c[r.gathering_id].present += 1;
      });
      setCounts(c);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function reset() {
    setEditingId(null);
    setTitle('');
    setLocation('');
    setDescription('');
    setStart(ethPartsFromDate(defaultStart()));
    setEnd(ethPartsFromDate(new Date(defaultStart().getTime() + 2 * 3600000)));
    setHasEnd(true);
    setSelfCheckin(false);
    setImage(null);
    setExistingImage(null);
    setCode(randomCode());
    setNotify(true);
  }

  async function startEdit(g) {
    setEditingId(g.id);
    setTitle(g.title);
    setKind(g.kind);
    setLocation(g.location || '');
    setDescription(g.description || '');
    setAudience(g.audience);
    setStart(ethPartsFromDate(g.starts_at));
    setHasEnd(!!g.ends_at);
    if (g.ends_at) setEnd(ethPartsFromDate(g.ends_at));
    setSelfCheckin(g.self_checkin);
    setImage(null);
    setExistingImage(g.image_path || null);
    setNotify(false);
    const { data } = await api.from('gathering_codes').select('code').eq('gathering_id', g.id).maybeSingle();
    setCode(data?.code || '');
    setMsg('');
    setErr('');
  }

  async function save() {
    setErr('');
    setMsg('');
    if (!title.trim()) return setErr('እባክዎ ርዕስ ያስገቡ።');
    const startsAt = partsToIso(start);
    const endsAt = hasEnd ? partsToIso(end) : null;
    if (!startsAt) return setErr('የመጀመሪያው ቀን ትክክል አይደለም።');
    if (endsAt && new Date(endsAt) < new Date(startsAt)) return setErr('የመጨረሻው ሰዓት ከመጀመሪያው በፊት ሊሆን አይችልም።');
    setSaving(true);
    let uploaded = null;
    try {
      const old = editingId ? list.find((x) => x.id === editingId)?.image_path || null : null;
      let imagePath = existingImage;
      if (image) {
        uploaded = (await uploadPicked(image, MEDIA_BUCKET, 'gatherings')).path;
        imagePath = uploaded;
      }
      const row = {
        image_path: imagePath || null,
        title: title.trim(),
        kind,
        location: location.trim() || null,
        description: description.trim() || null,
        audience,
        starts_at: startsAt,
        ends_at: endsAt,
        self_checkin: selfCheckin,
      };
      let saved;
      if (editingId) {
        const { data, error } = await api.from('gatherings').update(row).eq('id', editingId).select('*').single();
        if (error) throw error;
        saved = data;
      } else {
        const { data, error } = await api.from('gatherings').insert({ ...row, created_by: member.id }).select('*').single();
        if (error) throw error;
        saved = data;
      }
      uploaded = null;
      if (old && old !== saved.image_path) await removeFiles(MEDIA_BUCKET, [old]);
      if (selfCheckin && code.trim()) {
        const { error } = await api.from('gathering_codes').upsert({ gathering_id: saved.id, code: code.trim().toUpperCase() });
        if (error) throw error;
      } else {
        await api.from('gathering_codes').delete().eq('gathering_id', saved.id);
      }
      if (notify) {
        await sendNotification({
          createdBy: member.id,
          title: `${kindOf(kind).icon} ${saved.title}`,
          body: `🕒 ${whenText(saved)}${saved.location ? ` • 📍 ${saved.location}` : ''}${saved.description ? `\n${saved.description.slice(0, 120)}` : ''}`,
          link: '/gatherings',
          kind: 'gathering',
          audience,
        }).catch(() => {});
      }
      setMsg(editingId ? 'ስብሰባው ተስተካክሏል!' : 'አዲስ ስብሰባ ተፈጥሯል!');
      reset();
      await load();
    } catch (e) {
      if (uploaded) await removeFiles(MEDIA_BUCKET, [uploaded]).catch(() => {});
      setErr(e?.message || 'ማስቀመጥ አልተቻለም።');
    } finally {
      setSaving(false);
    }
  }

  async function del(g) {
    if (!(await confirmAsync(`"${g.title}" ይጥፋ? የመገኘት መዝገቡም አብሮ ይጠፋል።`, 'አጥፋ'))) return;
    const { error } = await api.from('gatherings').delete().eq('id', g.id);
    if (error) return setErr(error.message);
    if (g.image_path) await removeFiles(MEDIA_BUCKET, [g.image_path]).catch(() => {});
    if (editingId === g.id) reset();
    setList((l) => l.filter((x) => x.id !== g.id));
  }

  const shown = useMemo(() => {
    if (tab === 'upcoming') return list.filter(isUpcoming).sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
    return list.filter((g) => !isUpcoming(g));
  }, [list, tab]);

  return (
    <Screen>
      <Button variant="outline" title="📊 የአባላት የመገኘት ሪፖርት" onPress={() => router.push('/manage/attendance-report')} />
      <Card gold>
        <Text style={{ fontSize: 15, fontWeight: '800', color: C.navy }}>{editingId ? '✏️ ስብሰባ ማስተካከያ' : '➕ አዲስ ስብሰባ / መርሐ ግብር'}</Text>
        <Notice msg={msg} err={err} />
        <View>
          <Label>ርዕስ *</Label>
          <Input value={title} onChangeText={setTitle} placeholder="ለምሳሌ፡ የወርሃዊ አባላት ስብሰባ" />
        </View>
        <EthDateTime label="የሚጀምርበት ቀን እና ሰዓት *" value={start} onChange={setStart} />
        <FileBox
          title="🖼️ ምስል / ፖስተር (አማራጭ)"
          hint="በራሱ ይሳነሳል፤ ለአባላት ከስብሰባው ጋር ይታያል"
          types={['image/*']}
          file={image}
          existing={existingImage}
          onPick={setImage}
          onError={setErr}
          onClear={() => {
            setImage(null);
            setExistingImage(null);
          }}
        />
        {!image && !!existingImage && <StorageImage path={existingImage} />}
        <View>
          <Label>ዝርዝር / አጀንዳ</Label>
          <Input multiline value={description} onChangeText={setDescription} placeholder="የስብሰባው አጀንዳ ወይም ማስታወሻ..." />
        </View>
        <View>
          <Label>ቦታ</Label>
          <Input value={location} onChangeText={setLocation} placeholder="ለምሳሌ፡ የሰንበት ት/ቤት አዳራሽ" />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {GATHERING_KINDS.map((k) => (
            <Chip key={k.value} label={`${k.icon} ${k.label}`} active={kind === k.value} onPress={() => setKind(k.value)} />
          ))}
        </View>
        <Toggle value={hasEnd} onChange={setHasEnd} on="⏱️ የሚያልቅበት ሰዓት አለው" off="⏱️ የሚያልቅበት ሰዓት የለም" />
        {hasEnd && <EthDateTime label="የሚያልቅበት ቀን እና ሰዓት" value={end} onChange={setEnd} />}
        <AudienceSelect value={audience} onChange={setAudience} />
        <Toggle
          value={selfCheckin}
          onChange={setSelfCheckin}
          on="📲 አባላት በራሳቸው መመዝገብ ይችላሉ"
          off="📋 መገኘትን የሚመዘግበው አስተዳዳሪ ብቻ"
          desc="አባላት በስልካቸው 'ተገኝቻለሁ' ይላሉ (ከ15 ደቂቃ በኋላ 'ዘግይቷል' ይባላል)"
        />
        {selfCheckin && (
          <View>
            <Label>የመገኘት ኮድ (በቦታው ላይ ለአባላት ይነገራል፤ ባዶ ከሆነ ኮድ አይጠየቅም)</Label>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Input style={{ flex: 1, fontSize: 18, fontWeight: '800', letterSpacing: 3 }} value={code} onChangeText={setCode} autoCapitalize="characters" />
              <Button small variant="light" title="🔄 አዲስ" onPress={() => setCode(randomCode())} />
            </View>
          </View>
        )}
        <Toggle value={notify} onChange={setNotify} on="🔔 ለአባላት ማሳወቂያ ይላክ" off="🔕 ማሳወቂያ አይላክ" />
        <Button title={editingId ? '💾 ለውጡን አስቀምጥ' : '🚀 ስብሰባውን ፍጠር'} onPress={save} loading={saving} />
        {editingId && <Button variant="light" title="ተው (አዲስ ጀምር)" onPress={reset} />}
      </Card>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip label="🔜 የሚመጡ/እየተካሄዱ" active={tab === 'upcoming'} onPress={() => setTab('upcoming')} />
        <Chip label="🕘 ያለፉ" active={tab === 'past'} onPress={() => setTab('past')} />
      </View>
      {shown.map((g) => {
        const k = kindOf(g.kind);
        const c = counts[g.id];
        return (
          <Card key={g.id} style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
              <Badge>{k.icon} {k.label}</Badge>
              {g.self_checkin && <Badge bg={C.slate100}>📲 ራስ-ምዝገባ</Badge>}
              {c && <Badge bg={C.greenBg} fg={C.greenText}>✅ {c.present}/{c.total}</Badge>}
            </View>
            {!!g.image_path && <StorageImage path={g.image_path} />}
            <Text style={{ fontSize: 14, fontWeight: '800', color: C.navy }}>{g.title}</Text>
            <Text style={{ fontSize: 12, color: C.slate600 }}>🕒 {whenText(g)}</Text>
            {!!g.location && <Text style={{ fontSize: 12, color: C.slate600 }}>📍 {g.location}</Text>}
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              <Button small title="📋 መገኘት ያዝ" onPress={() => router.push(`/manage/attendance/${g.id}`)} />
              <Button small variant="outline" title="✏️ አስተካክል" onPress={() => startEdit(g)} />
              <Button small variant="danger" title="🗑️" onPress={() => del(g)} />
            </View>
          </Card>
        );
      })}
    </Screen>
  );
}

export default function ManageGatheringsScreen() {
  return (
    <View style={{ flex: 1 }}>
      <PageHeader title="ስብሰባዎች እና መገኘት" subtitle="መፍጠር፣ ማስተካከል፣ መገኘት መያዝ" fallbackHref="/admin" />
      <StaffGuard>
        <GatheringsManager />
      </StaffGuard>
    </View>
  );
}
