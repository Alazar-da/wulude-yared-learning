import { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { ETHIOPIAN_MONTHS, ethiopianToGregorian, calculateAgeFromGregorian, toEthiopianDate } from '../lib/ethiopianDate';
import { C } from '../lib/theme';
import { Button, CheckRow, Input, Label, Notice, Select } from '../components/ui';
import { Logo } from '../components/Splash';
import { WORK_FIELDS, TALENTS, OTHER, ABINET_OPTIONS } from '../lib/options';

const DEFAULT_PARISH = 'የጃቴ ቅድስት ኪዳነ ምሕረት ካቴድራል';

export default function RegisterScreen() {
  const router = useRouter();
  const { refreshMember } = useAuth();

  const [userId, setUserId] = useState(null);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [christianName, setChristianName] = useState('');
  const [phone, setPhone] = useState('');
  const [ethDay, setEthDay] = useState('');
  const [ethMonth, setEthMonth] = useState('');
  const [ethYear, setEthYear] = useState('');
  const [telegram, setTelegram] = useState('');
  const [parish, setParish] = useState(DEFAULT_PARISH);
  const [isOrdained, setIsOrdained] = useState(false);
  const [sefer, setSefer] = useState('');
  const [abinet, setAbinet] = useState('');
  const [deaconYear, setDeaconYear] = useState('');
  const [serviceRole, setServiceRole] = useState('');
  const [spiritualFather, setSpiritualFather] = useState('');
  const [sundaySchool, setSundaySchool] = useState(false);
  const [statusType, setStatusType] = useState('student');
  const [schoolLevel, setSchoolLevel] = useState('');
  const [workFieldSelect, setWorkFieldSelect] = useState('');
  const [workFieldCustom, setWorkFieldCustom] = useState('');
  const [talentSelect, setTalentSelect] = useState('');
  const [talentCustom, setTalentCustom] = useState('');
  const [consent, setConsent] = useState(false);
  const [guardianConsent, setGuardianConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      const { data: { user } } = await api.auth.getUser();
      if (!user) return router.replace('/login');
      setUserId(user.id);
      setEmail(user.email || '');
      const { data: existing } = await api.from('members').select('id').eq('id', user.id).maybeSingle();
      if (existing) router.replace('/');
    })();
  }, [router]);

  // የዘመኑ ዓመት (ዓ.ም.) — ድሮ 2015 ላይ ተቆልፎ ነበር
  const currentEthYear = useMemo(() => toEthiopianDate().year, []);
  const years = useMemo(
    () => Array.from({ length: 70 }, (_, i) => ({ value: currentEthYear - 3 - i, label: `${currentEthYear - 3 - i} ዓ.ም.` })),
    [currentEthYear]
  );

  const gregBirth = useMemo(() => {
    if (!ethDay || !ethMonth || !ethYear) return null;
    return ethiopianToGregorian(ethYear, ethMonth, ethDay);
  }, [ethDay, ethMonth, ethYear]);
  const calculatedAge = useMemo(() => (gregBirth?.iso ? calculateAgeFromGregorian(gregBirth.iso) : null), [gregBirth]);
  const isAdult = calculatedAge !== null && calculatedAge >= 18;

  async function onSubmit() {
    setError('');
    if (!userId) return setError('እባክዎ መጀመሪያ ይግቡ።');
    if (!fullName.trim()) return setError('እባክዎ ሙሉ ስምዎን (ዓለማዊ ስም) ያስገቡ።');
    if (!email.trim()) return setError('እባክዎ ኢሜይልዎን ያስገቡ።');
    if (!gregBirth || calculatedAge === null) return setError('እባክዎ የትውልድ ቀን፣ ወር እና ዓ.ም. በትክክል ይምረጡ።');
    if (!phone.trim()) return setError('እባክዎ ስልክ ቁጥርዎን ያስገቡ።');
    if (isAdult && !telegram.trim()) return setError('ዕድሜዎ 18 እና ከዚያ በላይ ስለሆነ የቴሌግራም @username ማስገባት ግዴታ ነው።');
    if (!consent) return setError('እባክዎ የመረጃ አጠቃቀም ስምምነቱን ያረጋግጡ።');
    if (calculatedAge < 18 && !guardianConsent) return setError('ከ18 ዓመት በታች ስለሆኑ የወላጅ/አሳዳጊ ፈቃድ መኖሩን ያረጋግጡ።');

    const finalWorkField =
      statusType === 'worker'
        ? workFieldSelect === OTHER
          ? workFieldCustom.trim()
          : workFieldSelect || workFieldCustom.trim()
        : null;
    const finalTalent = talentSelect === OTHER ? talentCustom.trim() : talentSelect || talentCustom.trim();
    const t = telegram.trim();
    const cleanTg = t ? (t.startsWith('@') ? t : '@' + t) : null;

    setLoading(true);
    const now = new Date().toISOString();
    const { error: insErr } = await api.from('members').insert({
      id: userId,
      email: email.trim() || null,
      full_name: fullName.trim(),
      christian_name: christianName.trim() || null,
      phone: phone.trim(),
      birth_date: gregBirth.iso,
      birth_year: gregBirth.year,
      age: calculatedAge,
      telegram: cleanTg,
      parish: parish.trim() || DEFAULT_PARISH,
      is_ordained: isOrdained,
      sefer: sefer.trim() || null,
      abinet_school: abinet || null,
      deacon_year: isOrdained && deaconYear ? Number(deaconYear) : null,
      service_role: serviceRole.trim() || null,
      spiritual_father: spiritualFather.trim() || null,
      is_sunday_school: sundaySchool,
      status_type: statusType,
      employed: statusType === 'worker',
      school_level: statusType === 'student' ? schoolLevel.trim() || null : null,
      work_field: finalWorkField || null,
      talent: finalTalent || null,
      interests: finalTalent || null,
      role: 'member',
      status: 'pending',
      data_consent_at: now,
      guardian_consent_at: calculatedAge < 18 ? now : null,
    });
    if (insErr) {
      setError(insErr.message || 'መመዝገብ አልተቻለም። እባክዎ ደግመው ይሞክሩ።');
      setLoading(false);
      return;
    }
    await refreshMember();
    router.replace('/pending');
  }

  const toggle = (active) => ({
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    backgroundColor: active ? C.navy : C.white,
    borderColor: active ? C.gold : C.slate300,
  });

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.navy }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingVertical: 32 }} keyboardShouldPersistTaps="handled">
        <View style={{ backgroundColor: C.white, borderRadius: 18, borderWidth: 2, borderColor: 'rgba(212,175,55,0.7)', overflow: 'hidden', maxWidth: 520, width: '100%', alignSelf: 'center' }}>
          <View style={{ backgroundColor: C.navy, paddingVertical: 20, alignItems: 'center', borderBottomWidth: 2, borderBottomColor: C.gold, gap: 6 }}>
            <Logo size={64} />
            <Text style={{ color: C.gold, fontSize: 20, fontWeight: '700' }}>የአባልነት ምዝገባ</Text>
            <Text style={{ color: C.slate300, fontSize: 12 }}>መረጃዎን ይሙሉ፤ አስተዳዳሪው ሲያጸድቅ መጠቀም ይጀምራሉ</Text>
          </View>

          <View style={{ padding: 18, gap: 14 }}>
            <Notice err={error} />

            <View>
              <Label>ሙሉ ስም (ዓለማዊ ስም ከነአያት) *</Label>
              <Input value={fullName} onChangeText={setFullName} placeholder="ምሳሌ፡ ሄኖክ ሀብታሙ ፍቃዱ" />
            </View>
            <View>
              <Label>የክርስትና ስም (አማራጭ)</Label>
              <Input value={christianName} onChangeText={setChristianName} placeholder="ምሳሌ፡ ገብረ ማርያም" />
            </View>
            <View>
              <Label>ኢሜይል *</Label>
              <Input value={email} onChangeText={setEmail} placeholder="name@example.com" keyboardType="email-address" autoCapitalize="none" />
            </View>

            <View>
              <Label>የትውልድ ቀን (በኢትዮጵያ አቆጣጠር) *</Label>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Select
                  style={{ flex: 1 }}
                  value={ethDay}
                  onChange={setEthDay}
                  placeholder="ቀን"
                  options={Array.from({ length: Number(ethMonth) === 13 ? 6 : 30 }, (_, i) => i + 1)}
                />
                <Select
                  style={{ flex: 1.3 }}
                  value={ethMonth}
                  onChange={setEthMonth}
                  placeholder="ወር"
                  options={ETHIOPIAN_MONTHS.map((m, i) => ({ value: i + 1, label: m }))}
                />
                <Select style={{ flex: 1.3 }} value={ethYear} onChange={setEthYear} placeholder="ዓ.ም." options={years} />
              </View>
              {calculatedAge !== null && (
                <Text style={{ marginTop: 6, alignSelf: 'flex-start', fontSize: 12, fontWeight: '600', color: C.navy, backgroundColor: C.goldSoft, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 }}>
                  ዕድሜዎ፡ {calculatedAge} ዓመት
                </Text>
              )}
            </View>

            <View>
              <Label>ስልክ ቁጥር *</Label>
              <Input value={phone} onChangeText={setPhone} placeholder="09..." keyboardType="phone-pad" />
            </View>
            <View>
              <Label>ቴሌግራም Username {isAdult ? '*' : '(አማራጭ)'}</Label>
              <Input value={telegram} onChangeText={setTelegram} placeholder="@username" autoCapitalize="none" />
              {isAdult && <Text style={{ fontSize: 11, color: '#b45309', marginTop: 2 }}>ከ18 ዓመት በላይ ለሆኑ ቴሌግራም ግዴታ ነው</Text>}
            </View>
            <View>
              <Label>ደብር</Label>
              <Input value={parish} onChangeText={setParish} />
            </View>
            <View>
              <Label>ሰፈር / አድራሻ</Label>
              <Input value={sefer} onChangeText={setSefer} placeholder="ምሳሌ፡ ጃቴ 08" />
            </View>

            <CheckRow
              checked={isOrdained}
              onChange={setIsOrdained}
              label="ዲቁና / ክህነት ተቀብያለሁ"
              style={{ padding: 12, borderRadius: 12, backgroundColor: C.slate50, borderWidth: 1, borderColor: C.slate200 }}
            />
            {isOrdained && (
              <View>
                <Label>ዲቁና የተቀበሉበት ዓመት (ዓ.ም.)</Label>
                <Input value={deaconYear} onChangeText={(v) => setDeaconYear(v.replace(/[^0-9]/g, '').slice(0, 4))} keyboardType="number-pad" placeholder="ምሳሌ፡ 2012" />
              </View>
            )}

            <View style={{ gap: 10, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: C.slate200, backgroundColor: C.slate50 }}>
              <Label>የትምህርት / የሥራ ሁኔታ *</Label>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Pressable onPress={() => setStatusType('student')} style={toggle(statusType === 'student')}>
                  <Text style={{ fontWeight: '600', fontSize: 13, color: statusType === 'student' ? C.gold : C.slate700 }}>🎓 ተማሪ ነኝ</Text>
                </Pressable>
                <Pressable onPress={() => setStatusType('worker')} style={toggle(statusType === 'worker')}>
                  <Text style={{ fontWeight: '600', fontSize: 13, color: statusType === 'worker' ? C.gold : C.slate700 }}>💼 ሠራተኛ / የግል ሥራ</Text>
                </Pressable>
              </View>
              {statusType === 'student' ? (
                <View>
                  <Label style={{ fontSize: 12 }}>ክፍል ወይም የትምህርት ዘርፍ</Label>
                  <Input value={schoolLevel} onChangeText={setSchoolLevel} placeholder="ምሳሌ፡ 10ኛ ክፍል / 2ኛ ዓመት ኢንጂነሪንግ" />
                </View>
              ) : (
                <View style={{ gap: 8 }}>
                  <Label style={{ fontSize: 12 }}>የሥራ / የሙያ ዘርፍ</Label>
                  <Select value={workFieldSelect} onChange={setWorkFieldSelect} placeholder="ዘርፍ ይምረጡ..." options={WORK_FIELDS} />
                  {(workFieldSelect === OTHER || !workFieldSelect) && (
                    <Input value={workFieldCustom} onChangeText={setWorkFieldCustom} placeholder="የሙያ ዘርፍዎን በጽሑፍ ይግለጹ (አማራጭ)" />
                  )}
                </View>
              )}
            </View>

            <View style={{ gap: 8 }}>
              <Label>ልዩ ተሰጥኦ / መክሊት (ከሙያ የተለየ)</Label>
              <Select value={talentSelect} onChange={setTalentSelect} placeholder="ተሰጥኦዎን ይምረጡ (አማራጭ)..." options={TALENTS} />
              {talentSelect === OTHER && <Input value={talentCustom} onChangeText={setTalentCustom} placeholder="ተሰጥኦዎን በጽሑፍ ይግለጹ" />}
            </View>

            <View>
              <Label>የአብነት ትምህርት (4ቱ ቤቶች)</Label>
              <Select value={abinet} onChange={setAbinet} placeholder="ይምረጡ (አማራጭ)..." options={ABINET_OPTIONS} />
            </View>
            <View>
              <Label>የአገልግሎት ክፍል</Label>
              <Input value={serviceRole} onChangeText={setServiceRole} placeholder="ምሳሌ፡ መዝሙር ክፍል / ትምህርት (አማራጭ)" />
            </View>
            <View>
              <Label>የንስሐ አባት</Label>
              <Input value={spiritualFather} onChangeText={setSpiritualFather} placeholder="(አማራጭ)" />
            </View>
            <CheckRow checked={sundaySchool} onChange={setSundaySchool} label="የሰንበት ትምህርት ቤት ተማሪ ነኝ" />

            <CheckRow checked={consent} onChange={setConsent} label="የግል መረጃዬ ለማኅበሩ አገልግሎት ብቻ እንዲውል ተስማምቻለሁ።" textStyle={{ fontSize: 12 }} />
            {calculatedAge !== null && calculatedAge < 18 && (
              <CheckRow
                checked={guardianConsent}
                onChange={setGuardianConsent}
                label="ከ18 ዓመት በታች ስለሆንኩ የወላጅ ወይም የአሳዳጊ ፈቃድ አለኝ።"
                style={{ backgroundColor: C.amberBg, padding: 10, borderRadius: 12, borderWidth: 1, borderColor: '#fde68a' }}
                textStyle={{ fontSize: 12, color: C.amberText }}
              />
            )}

            <Button title="ምዝገባውን ላክ" onPress={onSubmit} loading={loading} />
            <Pressable
              onPress={async () => {
                await api.auth.signOut();
                router.replace('/login');
              }}
            >
              <Text style={{ textAlign: 'center', fontSize: 12, color: C.slate500, textDecorationLine: 'underline' }}>በሌላ አካውንት ግባ</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
