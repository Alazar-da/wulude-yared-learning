import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { api, signedUrl } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { compressImage, uploadUri } from '../../lib/files';
import { isAlarmEnabled, enableSundayAlarms, disableSundayAlarms } from '../../lib/alarms';
import { ABINET_OPTIONS } from '../../lib/options';
import { C } from '../../lib/theme';
import { Badge, Button, Card, CheckRow, H, Input, Label, Notice, PageHeader, Screen, Select } from '../../components/ui';
import { displayName } from '../../lib/options';

function formFrom(m) {
  return {
    full_name: m?.full_name || '',
    christian_name: m?.christian_name || '',
    phone: m?.phone || '',
    telegram: m?.telegram || '',
    parish: m?.parish || '',
    is_ordained: !!m?.is_ordained,
    status_type: m?.status_type || (m?.employed ? 'worker' : 'student'),
    school_level: m?.school_level || '',
    work_field: m?.work_field || '',
    talent: m?.talent || m?.interests || '',
    sefer: m?.sefer || '',
    deacon_year: m?.deacon_year ? String(m.deacon_year) : '',
    abinet_school: m?.abinet_school || 'ገና አልጀመርኩም',
    is_sunday_school: !!m?.is_sunday_school,
    service_role: m?.service_role || '',
    spiritual_father: m?.spiritual_father || '',
    bio: m?.bio || '',
  };
}

function Info({ label, value }) {
  return (
    <View style={{ width: '50%', paddingVertical: 6, paddingRight: 8 }}>
      <Text style={{ fontSize: 11, color: C.slate500 }}>{label}</Text>
      <Text style={{ fontSize: 14, fontWeight: '700', color: C.text }}>{value || '—'}</Text>
    </View>
  );
}

export default function ProfileScreen() {
  const router = useRouter();
  const { member, setMember, signOut } = useAuth();
  const [avatarUrl, setAvatarUrl] = useState('');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [form, setForm] = useState(() => formFrom(member));
  const [alarm, setAlarm] = useState(() => isAlarmEnabled());

  useEffect(() => {
    if (member?.avatar_path) signedUrl(member.avatar_path).then(setAvatarUrl);
  }, [member?.avatar_path]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  async function handlePhoto() {
    if (!member) return;
    setErr('');
    setMsg('');
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 });
    if (res.canceled) return;
    setUploading(true);
    try {
      const uri = await compressImage(res.assets[0].uri, 512, 0.8);
      const path = `avatars/${member.id}/avatar_${Date.now()}.jpg`;
      await uploadUri(uri, path, 'image/jpeg');
      const { error } = await api.from('members').update({ avatar_path: path }).eq('id', member.id);
      if (error) throw error;
      setMember({ ...member, avatar_path: path });
      setMsg('የፕሮፋይል ፎቶዎ ተቀይሯል!');
    } catch (e) {
      setErr(e?.message || 'ፎቶ መስቀል አልተቻለም። ኢንተርኔትዎን ያረጋግጡ።');
    } finally {
      setUploading(false);
    }
  }

  async function handleSave() {
    if (!member) return;
    setErr('');
    setMsg('');
    if (!form.full_name.trim() || !form.phone.trim()) return setErr('ሙሉ ስም እና ስልክ ግዴታ ናቸው።');
    setSaving(true);
    const payload = {
      full_name: form.full_name.trim(),
      christian_name: form.christian_name.trim() || null,
      phone: form.phone.trim(),
      telegram: form.telegram.trim() || null,
      parish: form.parish.trim() || 'የጃቴ ቅድስት ኪዳነ ምሕረት ካቴድራል', // parish ባዶ መሆን አይችልም (not null)
      is_ordained: form.is_ordained,
      status_type: form.status_type,
      employed: form.status_type === 'worker',
      school_level: form.status_type === 'student' ? form.school_level.trim() || null : null,
      work_field: form.status_type === 'worker' ? form.work_field.trim() || null : null,
      talent: form.talent.trim() || null,
      interests: form.talent.trim() || null,
      sefer: form.sefer.trim() || null,
      deacon_year: form.deacon_year ? Number(form.deacon_year) : null,
      abinet_school: form.abinet_school || null,
      is_sunday_school: form.is_sunday_school,
      service_role: form.service_role.trim() || null,
      spiritual_father: form.spiritual_father.trim() || null,
      bio: form.bio.trim() || null,
    };
    const { data: updated, error } = await api.from('members').update(payload).eq('id', member.id).select('*').single();
    setSaving(false);
    if (error) return setErr(error.message || 'ማስተካከል አልተቻለም።');
    setMember(updated);
    setEditing(false);
    setMsg('መረጃዎ በትክክል ተዘምኗል!');
  }

  async function toggleAlarm() {
    setErr('');
    setMsg('');
    if (alarm) {
      await disableSundayAlarms();
      setAlarm(false);
      setMsg('የእሁድ ማስታወሻ ጠፍቷል።');
    } else {
      const r = await enableSundayAlarms();
      if (r.ok) {
        setAlarm(true);
        setMsg(r.message);
      } else setErr(r.message);
    }
  }

  const tg = (active) => ({
    flex: 1,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    backgroundColor: active ? C.navy : C.white,
    borderColor: active ? C.gold : C.slate300,
  });

  return (
    <View style={{ flex: 1 }}>
      <PageHeader
        title="የግል መገለጫ (Profile)"
        subtitle={member?.full_name || 'መረጃዎን ይመልከቱና ያስተካክሉ'}
        back={false}
        right={
          <Pressable
            onPress={() => {
              if (!editing) setForm(formFrom(member));
              setEditing((v) => !v);
              setMsg('');
              setErr('');
            }}
            style={{ backgroundColor: C.gold, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 }}
          >
            <Text style={{ color: C.navy, fontSize: 12, fontWeight: '700' }}>{editing ? '✕ ተው' : '✏️ አስተካክል'}</Text>
          </Pressable>
        }
      />
      <Screen>
        <Notice msg={msg} err={err} />

        <Card gold style={{ alignItems: 'center', gap: 12 }}>
          <Pressable onPress={handlePhoto} disabled={uploading}>
            {avatarUrl ? (
              <Image source={{ uri: avatarUrl }} style={{ width: 96, height: 96, borderRadius: 48, borderWidth: 4, borderColor: C.gold }} />
            ) : (
              <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: C.navy, borderWidth: 4, borderColor: C.gold, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: C.gold, fontSize: 32, fontWeight: '700' }}>{(member?.full_name || 'አ').charAt(0)}</Text>
              </View>
            )}
            <View style={{ position: 'absolute', right: -2, bottom: -2, width: 32, height: 32, borderRadius: 16, backgroundColor: C.navy, borderWidth: 2, borderColor: C.white, alignItems: 'center', justifyContent: 'center' }}>
              {uploading ? <ActivityIndicator size="small" color={C.gold} /> : <Text>📷</Text>}
            </View>
          </Pressable>
          <View style={{ alignItems: 'center', gap: 2 }}>
            <Text style={{ fontSize: 18, fontWeight: '700', color: C.navy }}>{displayName(member) || '—'}</Text>
            {!!member?.christian_name && <Text style={{ fontSize: 12, color: C.slate600 }}>የክርስትና ስም፡ {member.christian_name}</Text>}
            <Text style={{ fontSize: 12, color: C.slate500 }}>{member?.email || ''}</Text>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>
            <Badge bg={member?.status === 'approved' ? '#d1fae5' : '#fef3c7'} fg={member?.status === 'approved' ? C.greenText : C.amberText}>
              {member?.status === 'approved' ? '✅ የጸደቀ አባል' : '⏳ ማጽደቂያ በመጠባበቅ ላይ'}
            </Badge>
            {member?.is_ordained && <Badge bg={C.navy} fg={C.gold}>ዲቁና / ክህነት</Badge>}
            {member?.age != null && <Badge bg={C.slate100} fg={C.slate700}>ዕድሜ፡ {member.age}</Badge>}
          </View>
        </Card>

        {!editing ? (
          <Card>
            <H>ዝርዝር መረጃ</H>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              <Info label="ስልክ" value={member?.phone} />
              <Info label="ቴሌግራም" value={member?.telegram} />
              <Info label="ደብር" value={member?.parish} />
              <Info label="ሰፈር / አድራሻ" value={member?.sefer} />
              <Info
                label="የትምህርት / የሥራ ሁኔታ"
                value={
                  member?.status_type === 'worker' || member?.employed
                    ? `ሠራተኛ (${member?.work_field || 'አልተገለጸም'})`
                    : `ተማሪ (${member?.school_level || 'አልተገለጸም'})`
                }
              />
              <Info label="ልዩ ተሰጥኦ" value={member?.talent || member?.interests} />
              <Info label="የአብነት ትምህርት (4ቱ ቤቶች)" value={member?.abinet_school} />
              <Info label="ዲቁና የተቀበሉበት ዓመት" value={member?.deacon_year ? String(member.deacon_year) : ''} />
              <Info label="የአገልግሎት ክፍል" value={member?.service_role} />
              <Info label="የንስሐ አባት" value={member?.spiritual_father} />
              <Info label="ሰንበት ተማሪ?" value={member?.is_sunday_school ? 'አዎ' : 'አይደለሁም'} />
            </View>
            {!!member?.bio && (
              <View style={{ borderTopWidth: 1, borderTopColor: C.slate200, paddingTop: 8 }}>
                <Text style={{ fontSize: 11, color: C.slate500 }}>አጭር መግለጫ</Text>
                <Text style={{ color: '#1e293b' }}>{member.bio}</Text>
              </View>
            )}
          </Card>
        ) : (
          <Card gold>
            <H>መረጃ ማስተካከያ</H>
            <View><Label>ሙሉ ስም (ዓለማዊ) *</Label><Input value={form.full_name} onChangeText={(v) => set({ full_name: v })} /></View>
            <View><Label>የክርስትና ስም</Label><Input value={form.christian_name} onChangeText={(v) => set({ christian_name: v })} /></View>
            <View><Label>ስልክ *</Label><Input value={form.phone} onChangeText={(v) => set({ phone: v })} keyboardType="phone-pad" /></View>
            <View><Label>ቴሌግራም (@username)</Label><Input value={form.telegram} onChangeText={(v) => set({ telegram: v })} autoCapitalize="none" /></View>
            <View><Label>ደብር</Label><Input value={form.parish} onChangeText={(v) => set({ parish: v })} /></View>
            <View><Label>ሰፈር / አድራሻ</Label><Input value={form.sefer} onChangeText={(v) => set({ sefer: v })} placeholder="ምሳሌ፡ ቦሌ / ጃቴ" /></View>

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable onPress={() => set({ status_type: 'student' })} style={tg(form.status_type === 'student')}>
                <Text style={{ fontWeight: '700', fontSize: 12, color: form.status_type === 'student' ? C.gold : C.slate700 }}>🎓 ተማሪ</Text>
              </Pressable>
              <Pressable onPress={() => set({ status_type: 'worker' })} style={tg(form.status_type === 'worker')}>
                <Text style={{ fontWeight: '700', fontSize: 12, color: form.status_type === 'worker' ? C.gold : C.slate700 }}>💼 ሠራተኛ</Text>
              </Pressable>
            </View>
            {form.status_type === 'student' ? (
              <View><Label>ክፍል / የትምህርት ዘርፍ</Label><Input value={form.school_level} onChangeText={(v) => set({ school_level: v })} /></View>
            ) : (
              <View><Label>የሥራ / የሙያ ዘርፍ</Label><Input value={form.work_field} onChangeText={(v) => set({ work_field: v })} /></View>
            )}

            <View><Label>ልዩ ተሰጥኦ</Label><Input value={form.talent} onChangeText={(v) => set({ talent: v })} placeholder="ምሳሌ፡ ዝማሬ፣ ቅኔ፣ ዲዛይን" /></View>
            <View><Label>4ቱ የአብነት ቤቶች</Label><Select value={form.abinet_school} onChange={(v) => set({ abinet_school: v })} options={ABINET_OPTIONS} /></View>
            <View><Label>ዲቁና የተቀበሉበት ዓመት (ዓ.ም.)</Label><Input value={form.deacon_year} onChangeText={(v) => set({ deacon_year: v.replace(/[^0-9]/g, '') })} keyboardType="number-pad" placeholder="ምሳሌ፡ 2015" /></View>
            <View><Label>የአገልግሎት ክፍል</Label><Input value={form.service_role} onChangeText={(v) => set({ service_role: v })} placeholder="ምሳሌ፡ መዝሙር ክፍል / ትምህርት" /></View>
            <View><Label>የንስሐ አባት</Label><Input value={form.spiritual_father} onChangeText={(v) => set({ spiritual_father: v })} /></View>

            <CheckRow checked={form.is_ordained} onChange={(v) => set({ is_ordained: v })} label="ዲቁና / ክህነት አለኝ" />
            <CheckRow checked={form.is_sunday_school} onChange={(v) => set({ is_sunday_school: v })} label="የሰንበት ትምህርት ቤት ተማሪ ነኝ" />

            <View><Label>አጭር መግለጫ</Label><Input multiline value={form.bio} onChangeText={(v) => set({ bio: v })} /></View>
            <Button title="ለውጦችን አስቀምጥ" onPress={handleSave} loading={saving} />
          </Card>
        )}

        <Card>
          <H>🔔 ማስታወሻ</H>
          <CheckRow checked={alarm} onChange={toggleAlarm} label="የእሑድ 7:30 እና 8:00 ሰዓት ማስታወሻ ደወል (በየሳምንቱ)" />
        </Card>

        <Button
          title="🚪 ውጣ (Sign Out)"
          variant="danger"
          onPress={async () => {
            await signOut();
            router.replace('/login');
          }}
        />
      </Screen>
    </View>
  );
}
