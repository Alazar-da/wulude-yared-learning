import { useEffect, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { ETHIOPIAN_MONTHS, ethiopianToGregorian, calculateAgeFromGregorian, toEthiopianDate } from '../../lib/ethiopianDate';
import { WORK_FIELDS, TALENTS, ABINET_OPTIONS, TITLES, ORDAINED_TITLES } from '../../lib/options';
import { C } from '../../lib/theme';
import { Button, Card, CheckRow, Chip, Input, Label, Loading, Notice, PageHeader, Screen, Select } from '../../components/ui';
import StaffGuard from '../../components/StaffGuard';

const DEFAULT_PARISH = 'የጃቴ ቅድስት ኪዳነ ምሕረት ካቴድራል';

const EMPTY = {
  title: '',
  full_name: '',
  christian_name: '',
  phone: '',
  email: '',
  telegram: '',
  parish: DEFAULT_PARISH,
  sefer: '',
  is_ordained: false,
  status_type: 'student',
  school_level: '',
  work_field: '',
  talent: '',
  abinet_school: '',
  service_role: '',
  spiritual_father: '',
  status: 'approved',
  admin_note: '',
};

const TEXT_FIELDS = ['christian_name', 'email', 'telegram', 'sefer', 'school_level', 'work_field', 'talent', 'abinet_school', 'service_role', 'spiritual_father', 'admin_note'];

function MemberForm() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { member: me } = useAuth();
  const [form, setForm] = useState(EMPTY);
  const [eth, setEth] = useState({ d: '', m: '', y: '' });
  const [guardian, setGuardian] = useState(false);
  const [loading, setLoading] = useState(!!id);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [original, setOriginal] = useState(null);
  const [otherTitle, setOtherTitle] = useState('');
  const [more, setMore] = useState(!!id);

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    if (!id) return;
    api
      .from('members')
      .select('*')
      .eq('id', id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) setErr(error.message);
        if (data) {
          setOriginal(data);
          const next = { ...EMPTY };
          Object.keys(EMPTY).forEach((k) => {
            if (data[k] !== null && data[k] !== undefined) next[k] = typeof EMPTY[k] === 'string' ? String(data[k]) : data[k];
          });
          if (!data.status_type) next.status_type = data.employed ? 'worker' : 'student';
          setForm(next);
          if (data.birth_date) {
            const e = toEthiopianDate(data.birth_date);
            setEth({ d: e.day, m: e.month, y: e.year });
          } else if (data.birth_year) {
            setEth({ d: '', m: '', y: data.birth_year - 8 });
          }
          setGuardian(!!data.guardian_consent_at);
          if (data.title && !TITLES.some((t) => t.value === data.title)) {
            next.title = 'other';
            setOtherTitle(data.title);
          }
        }
        setLoading(false);
      });
  }, [id]);

  const currentEthYear = useMemo(() => toEthiopianDate().year, []);
  const years = useMemo(() => Array.from({ length: 80 }, (_, i) => ({ value: currentEthYear - 2 - i, label: `${currentEthYear - 2 - i} ዓ.ም.` })), [currentEthYear]);

  // ቀን/ወር ካልታወቀ መስከረም 1 ይወሰዳል (ዓመቱ ብቻ ግዴታ ነው)
  const greg = useMemo(() => (eth.y ? ethiopianToGregorian(eth.y, eth.m || 1, eth.d || 1) : null), [eth]);
  const age = greg ? calculateAgeFromGregorian(greg.iso) : null;
  const minor = age !== null && age < 18;

  async function save() {
    setErr('');
    setMsg('');
    if (!form.full_name.trim()) return setErr('ሙሉ ስም ግዴታ ነው።');
    if (!form.phone.trim()) return setErr('ስልክ ቁጥር ግዴታ ነው።');
    if (form.title === 'other' && !otherTitle.trim()) return setErr('ማዕረጉን ይጻፉ ወይም ሌላ ይምረጡ።');
    if (minor && form.status === 'approved' && !guardian) return setErr('ከ18 ዓመት በታች ስለሆነ የወላጅ/አሳዳጊ ፈቃድ መኖሩን ያረጋግጡ።');

    const title = form.title === 'other' ? otherTitle.trim().slice(0, 30) : form.title || null;
    const payload = {
      title,
      full_name: form.full_name.trim(),
      phone: form.phone.trim(),
      parish: form.parish.trim() || DEFAULT_PARISH,
      is_ordained: form.is_ordained || ORDAINED_TITLES.includes(title),
      status_type: form.status_type,
      employed: form.status_type === 'worker',
      birth_year: greg ? greg.year : null,
      birth_date: greg && eth.m && eth.d ? greg.iso : null,
      age,
      status: form.status,
    };
    TEXT_FIELDS.forEach((k) => (payload[k] = form[k].trim() || null));
    if (payload.telegram && !payload.telegram.startsWith('@')) payload.telegram = '@' + payload.telegram;
    if (form.status_type !== 'student') payload.school_level = null;
    if (form.status_type !== 'worker') payload.work_field = null;
    payload.interests = payload.talent;
    payload.guardian_consent_at = minor && guardian ? original?.guardian_consent_at || new Date().toISOString() : original?.guardian_consent_at || null;

    setSaving(true);
    let error;
    if (id) {
      ({ error } = await api.from('members').update(payload).eq('id', id));
    } else {
      ({ error } = await api.from('members').insert({
        ...payload,
        role: 'member',
        added_by: me.id,
        data_consent_at: new Date().toISOString(),
      }));
    }
    setSaving(false);
    if (error) {
      const m = error.message || '';
      return setErr(m.includes('check') ? 'መረጃው ትክክል አይደለም (ዕድሜ ከ18 በታች ከሆነ የወላጅ ፈቃድ ያስፈልጋል)።' : m);
    }
    if (id) {
      setMsg('የአባሉ መረጃ ተስተካክሏል!');
    } else {
      setMsg('አዲሱ አባል ተመዝግቧል!');
      setForm(EMPTY);
      setOtherTitle('');
      setEth({ d: '', m: '', y: '' });
      setGuardian(false);
    }
  }

  if (loading) return <Loading />;

  return (
    <Screen>
      {!id && (
        <Card style={{ backgroundColor: C.goldSoft }}>
          <Text style={{ fontSize: 12, color: C.navy }}>
            ℹ️ እዚህ የሚመዘገብ አባል የአፕ አካውንት የለውም (ለምሳሌ ስልክ የሌላቸው ወይም ሕፃናት)። በመገኘት መዝገብና በሪፖርቶች ውስጥ ይካተታል። አፑን መጠቀም ከፈለገ ራሱ መመዝገብ አለበት።
          </Text>
        </Card>
      )}
      <Card gold>
        <Notice msg={msg} err={err} />
        <View>
          <Label>ማዕረግ</Label>
          <Select value={form.title} onChange={set('title')} options={TITLES} />
          {form.title === 'other' && (
            <Input value={otherTitle} onChangeText={setOtherTitle} placeholder="ለምሳሌ፡ ሊቀ ዲያቆናት" style={{ marginTop: 6 }} />
          )}
        </View>
        <View>
          <Label>ሙሉ ስም *</Label>
          <Input value={form.full_name} onChangeText={set('full_name')} />
        </View>
        <View>
          <Label>ስልክ ቁጥር *</Label>
          <Input value={form.phone} onChangeText={set('phone')} keyboardType="phone-pad" placeholder="09..." />
        </View>
        <Button
          variant="light"
          title={more ? '▲ ተጨማሪ መረጃ ደብቅ' : '▼ ተጨማሪ መረጃ (አማራጭ)'}
          onPress={() => setMore((v) => !v)}
        />
        {more && (
          <>
        <View>
          <Label>የክርስትና ስም</Label>
          <Input value={form.christian_name} onChangeText={set('christian_name')} />
        </View>
        <View>
          <Label>ቴሌግራም</Label>
          <Input value={form.telegram} onChangeText={set('telegram')} autoCapitalize="none" placeholder="@username" />
        </View>
        <View>
          <Label>ኢሜይል</Label>
          <Input value={form.email} onChangeText={set('email')} autoCapitalize="none" keyboardType="email-address" />
        </View>
        <View>
          <Label>የትውልድ ቀን (ዓ.ም.)</Label>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Select style={{ flex: 1 }} value={eth.d} onChange={(v) => setEth({ ...eth, d: v })} placeholder="ቀን" options={[{ value: '', label: '—' }, ...Array.from({ length: 30 }, (_, i) => i + 1)]} />
            <Select style={{ flex: 1.4 }} value={eth.m} onChange={(v) => setEth({ ...eth, m: v })} placeholder="ወር" options={[{ value: '', label: '—' }, ...ETHIOPIAN_MONTHS.map((m, i) => ({ value: i + 1, label: m }))]} />
            <Select style={{ flex: 1.3 }} value={eth.y} onChange={(v) => setEth({ ...eth, y: v })} placeholder="ዓመት" options={years} />
          </View>
          {age !== null && <Text style={{ fontSize: 12, color: C.slate600, marginTop: 4 }}>🎂 ዕድሜ፡ {age}</Text>}
        </View>
        {minor && <CheckRow checked={guardian} onChange={setGuardian} label="የወላጅ/አሳዳጊ ፈቃድ ተገኝቷል" />}
        <View>
          <Label>ደብር</Label>
          <Input value={form.parish} onChangeText={set('parish')} />
        </View>
        <View>
          <Label>ሰፈር</Label>
          <Input value={form.sefer} onChangeText={set('sefer')} />
        </View>
        <CheckRow checked={form.is_ordained} onChange={set('is_ordained')} label="ዲቁና/ክህነት አለው" />
        <View>
          <Label>ሁኔታ</Label>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Chip label="🎓 ተማሪ" active={form.status_type === 'student'} onPress={() => set('status_type')('student')} />
            <Chip label="💼 ሠራተኛ" active={form.status_type === 'worker'} onPress={() => set('status_type')('worker')} />
          </View>
        </View>
        {form.status_type === 'student' ? (
          <View>
            <Label>የትምህርት ደረጃ</Label>
            <Input value={form.school_level} onChangeText={set('school_level')} placeholder="ለምሳሌ፡ 10ኛ ክፍል" />
          </View>
        ) : (
          <View>
            <Label>የሥራ መስክ</Label>
            <Select value={form.work_field} onChange={set('work_field')} options={WORK_FIELDS} />
          </View>
        )}
        <View>
          <Label>ልዩ ተሰጥኦ</Label>
          <Select value={form.talent} onChange={set('talent')} options={[{ value: '', label: '—' }, ...TALENTS]} />
        </View>
        <View>
          <Label>የአብነት ቤት</Label>
          <Select value={form.abinet_school} onChange={set('abinet_school')} options={[{ value: '', label: '—' }, ...ABINET_OPTIONS]} />
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Label>የአገልግሎት ድርሻ</Label>
            <Input value={form.service_role} onChangeText={set('service_role')} />
          </View>
          <View style={{ flex: 1 }}>
            <Label>የንስሐ አባት</Label>
            <Input value={form.spiritual_father} onChangeText={set('spiritual_father')} />
          </View>
        </View>
        <View>
          <Label>የአባልነት ሁኔታ</Label>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Chip label="✅ የጸደቀ" active={form.status === 'approved'} onPress={() => set('status')('approved')} />
            <Chip label="⏳ የሚጠብቅ" active={form.status === 'pending'} onPress={() => set('status')('pending')} />
            {!!id && <Chip label="🚫 የታገደ" active={form.status === 'rejected'} onPress={() => set('status')('rejected')} />}
          </View>
        </View>
        <View>
          <Label>የአስተዳዳሪ ማስታወሻ</Label>
          <Input multiline value={form.admin_note} onChangeText={set('admin_note')} placeholder="ለአስተዳዳሪዎች የሚሆን ማስታወሻ (አባሉም ሊያየው ይችላል)" />
        </View>
          </>
        )}
        <Button title={id ? '💾 ለውጡን አስቀምጥ' : '➕ አባሉን መዝግብ'} onPress={save} loading={saving} />
        <Button variant="light" title="← ወደ አባላት ዝርዝር" onPress={() => (router.canGoBack() ? router.back() : router.replace('/manage/members'))} />
      </Card>
    </Screen>
  );
}

export default function MemberFormScreen() {
  const { id } = useLocalSearchParams();
  return (
    <View style={{ flex: 1 }}>
      <PageHeader title={id ? 'የአባል መረጃ ማስተካከያ' : 'አዲስ አባል መመዝገቢያ'} fallbackHref="/manage/members" />
      <StaffGuard roles={['admin', 'main_admin', 'staff']}>
        <MemberForm />
      </StaffGuard>
    </View>
  );
}
