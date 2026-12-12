'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '../../lib/supabase/client';

const COUNTRY_CODES = [
  { code: '+251', label: '🇪🇹 +251 (ኢትዮጵያ)' },
  { code: '+1', label: '🇺🇸 +1 (USA/Canada)' },
  { code: '+44', label: '🇬🇧 +44 (UK)' },
  { code: '+971', label: '🇦🇪 +971 (UAE)' },
  { code: '+966', label: '🇸🇦 +966 (Saudi Arabia)' },
  { code: '+49', label: '🇩🇪 +49 (Germany)' },
  { code: '+254', label: '🇰🇪 +254 (Kenya)' },
  { code: '+27', label: '🇿🇦 +27 (South Africa)' },
];

const ETH_MONTHS = [
  'መስከረም', 'ጥቅምት', 'ኅዳር', 'ታኅሣሥ', 'ጥር', 'የካቲት',
  'መጋቢት', 'ሚያዝያ', 'ግንቦት', 'ሰኔ', 'ሐምሌ', 'ነሐሴ', 'ጳጉሜን',
];

const GREG_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const ABINET_LEVELS = [
  'ንባብ ቤት',
  'ቁጥር ቤት',
  'ዜማ ቤት',
  'ቅኔ ቤት',
  'መጻሕፍት ቤት',
  'አልጀመርኩም',
];

const SCHOOL_LEVELS = [
  '1ኛ–8ኛ ክፍል',
  '9ኛ–12ኛ ክፍል',
  'ቴክኒክና ሙያ (TVET)',
  'ዩኒቨርሲቲ/ኮሌጅ ተማሪ',
  'ዲፕሎማ/ዲግሪ ተመራቂ',
  'ማስተርስ/ከዚያ በላይ',
];

const INTEREST_CHIPS = [
  'መዝሙር እና ዜማ',
  'ትምህርት እና ስብከት',
  'ዲዛይን እና ሚዲያ',
  'ሶሻል ሚዲያ እና ቴክኖሎጂ',
  'አደረጃጀት እና አስተዳደር',
  'በጎ አድራጎት',
];

export default function RegisterPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();

  const [existingUser, setExistingUser] = useState(null);
  const [checkingUser, setCheckingUser] = useState(true);

  const [calType, setCalType] = useState('eth'); // 'eth' | 'greg'
  const [birthYear, setBirthYear] = useState('1998');
  const [birthMonth, setBirthMonth] = useState('1');
  const [birthDay, setBirthDay] = useState('1');
  const [countryCode, setCountryCode] = useState('+251');
  const [selectedChips, setSelectedChips] = useState([]);

  const [f, setF] = useState({
    email: '',
    password: '',
    full_name: '',
    christian_name: '',
    parish: 'የጃቴ ቅድስት ኪዳነ ምሕረት ካቴድራል',
    phone: '',
    church_education: '',
    is_ordained: false,
    school_level: '',
    employed: '',
    work_field: '',
    interests: '',
    telegram: '',
    instagram: '',
    tiktok: '',
    data_consent: false,
    guardian_consent: false,
  });

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    async function checkAuth() {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: member } = await supabase
          .from('members')
          .select('status')
          .eq('id', user.id)
          .maybeSingle();

        if (member) {
          router.replace(member.status === 'pending' ? '/pending' : '/');
          return;
        }
        setExistingUser(user);
        const metaName = user.user_metadata?.full_name || user.user_metadata?.name || '';
        if (metaName) {
          setF((prev) => ({ ...prev, full_name: prev.full_name || metaName }));
        }
      }
      setCheckingUser(false);
    }
    checkAuth();
  }, [supabase, router]);

  const set = (k) => (e) => {
    const val = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setF((prev) => ({ ...prev, [k]: val }));
  };

  function toggleChip(chip) {
    setSelectedChips((prev) =>
      prev.includes(chip) ? prev.filter((c) => c !== chip) : [...prev, chip]
    );
  }

  // Convert to approximate Gregorian year for DB age check
  const gregBirthYear = useMemo(() => {
    const y = parseInt(birthYear, 10);
    if (!y) return 2000;
    return calType === 'eth' ? y + 7 : y;
  }, [birthYear, calType]);

  const currentGregYear = new Date().getFullYear();
  const isMinor = currentGregYear - gregBirthYear < 18;

  const yearOptions = useMemo(() => {
    const maxY = calType === 'eth' ? currentGregYear - 12 : currentGregYear - 5;
    const minY = calType === 'eth' ? 1940 : 1948;
    const arr = [];
    for (let y = maxY; y >= minY; y--) arr.push(y);
    return arr;
  }, [calType, currentGregYear]);

  function switchCal(nextType) {
    if (nextType === calType) return;
    const y = parseInt(birthYear, 10) || 2000;
    setBirthYear(String(nextType === 'greg' ? y + 7 : y - 7));
    setCalType(nextType);
  }

  async function onSubmit(e) {
    e.preventDefault();
    setError('');

    if (!f.data_consent) {
      setError('እባክዎ የመረጃ አጠቃቀም ፈቃድ ሳጥኑን ይምረጡ።');
      return;
    }
    if (isMinor && !f.guardian_consent) {
      setError('ከ18 ዓመት በታች ስለሆኑ የወላጅ/አሳዳጊ ፈቃድ ያስፈልጋል።');
      return;
    }

    setLoading(true);

    let userId = existingUser?.id;
    if (!userId) {
      const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
        email: f.email.trim(),
        password: f.password,
      });
      if (signUpError) {
        setError(signUpError.message || 'አካውንት መፍጠር አልተቻለም።');
        setLoading(false);
        return;
      }
      userId = signUpData.user?.id;
      if (!userId) {
        setError('የተጠቃሚ መለያ ማግኘት አልተቻለም።');
        setLoading(false);
        return;
      }
    }

    const cleanPhone = f.phone.trim().replace(/^0+/, '');
    const fullPhone = f.phone.trim().startsWith('+')
      ? f.phone.trim()
      : `${countryCode}${cleanPhone}`;

    const combinedInterests = [
      ...selectedChips,
      f.interests.trim(),
    ]
      .filter(Boolean)
      .join('፣ ');

    const nowIso = new Date().toISOString();
    const { error: insertError } = await supabase.from('members').insert({
      id: userId,
      full_name: f.full_name.trim(),
      christian_name: f.christian_name.trim() || null,
      parish: f.parish.trim(),
      phone: fullPhone,
      birth_year: gregBirthYear,
      church_education: f.church_education || null,
      is_ordained: f.is_ordained,
      school_level: f.school_level || null,
      employed: f.employed === 'yes' ? true : f.employed === 'no' ? false : null,
      work_field: f.employed === 'yes' ? f.work_field.trim() || null : null,
      interests: combinedInterests || null,
      telegram: f.telegram.trim() || null,
      instagram: f.instagram.trim() || null,
      tiktok: f.tiktok.trim() || null,
      data_consent_at: nowIso,
      guardian_consent_at: isMinor ? nowIso : null,
    });

    if (insertError) {
      setError(insertError.message || 'መረጃውን ማስቀመጥ አልተቻለም።');
      setLoading(false);
      return;
    }

    router.push('/pending');
  }

  const inputCls =
    'w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#D4AF37] text-sm';

  if (checkingUser) {
    return (
      <div className="min-h-screen bg-[#0F2042] flex items-center justify-center text-[#D4AF37] font-semibold">
        በመጫን ላይ...
      </div>
    );
  }

  const months = calType === 'eth' ? ETH_MONTHS : GREG_MONTHS;

  return (
    <main className="min-h-screen bg-[#0F2042] py-6 px-4">
      <div className="max-w-xl mx-auto bg-white rounded-2xl shadow-2xl border-2 border-[#D4AF37]/60 overflow-hidden">
        <div className="bg-[#0F2042] px-6 py-5 text-center border-b-2 border-[#D4AF37]">
          <img
            src="/logo.jpeg"
            alt="ውሉደ ያሬድ ዘ-ጃቴ"
            className="w-16 h-16 mx-auto rounded-full object-cover border-2 border-[#D4AF37] bg-white"
          />
          <h1 className="mt-2 text-xl font-bold text-[#D4AF37]">ውሉደ ያሬድ ዘ-ጃቴ — የአባልነት ምዝገባ</h1>
          <p className="text-xs text-slate-200 mt-0.5">
            {existingUser
              ? `በ ${existingUser.email} ገብተዋል — እባክዎ ዝርዝር መረጃዎን ይሙሉ`
              : 'የጃቴ ቅድስት ኪዳነ ምሕረት ካቴድራል ዲያቆናት ማኅበር'}
          </p>
        </div>

        <form onSubmit={onSubmit} className="p-6 space-y-4">
          {!existingUser && (
            <div className="space-y-3 pb-3 border-b border-slate-200">
              <h2 className="text-sm font-bold text-[#0F2042]">የመግቢያ መረጃ</h2>
              <input
                className={inputCls}
                type="email"
                required
                placeholder="ኢሜይል"
                value={f.email}
                onChange={set('email')}
              />
              <input
                className={inputCls}
                type="password"
                required
                minLength={8}
                placeholder="የይለፍ ቃል (ቢያንስ 8 ፊደል/ቁጥር)"
                value={f.password}
                onChange={set('password')}
              />
            </div>
          )}

          <div className="space-y-3">
            <h2 className="text-sm font-bold text-[#0F2042]">የግል መረጃ</h2>
            <input
              className={inputCls}
              required
              placeholder="ሙሉ ስም (ከነአያት)"
              value={f.full_name}
              onChange={set('full_name')}
            />
            <input
              className={inputCls}
              placeholder="የክርስትና ስም (አማራጭ)"
              value={f.christian_name}
              onChange={set('christian_name')}
            />
            <input
              className={inputCls}
              required
              placeholder="ደብር / ሰፈር"
              value={f.parish}
              onChange={set('parish')}
            />

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">ስልክ ቁጥር</label>
              <div className="flex gap-2">
                <select
                  className="w-44 px-2 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                >
                  {COUNTRY_CODES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <input
                  className={inputCls}
                  required
                  type="tel"
                  placeholder="912345678"
                  value={f.phone}
                  onChange={set('phone')}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-slate-600">የትውልድ ቀን</label>
                <div className="flex bg-slate-100 rounded-lg p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => switchCal('eth')}
                    className={`px-2 py-0.5 rounded-md font-medium ${
                      calType === 'eth' ? 'bg-[#0F2042] text-[#D4AF37]' : 'text-slate-600'
                    }`}
                  >
                    ዓ.ም (ኢትዮጵያ)
                  </button>
                  <button
                    type="button"
                    onClick={() => switchCal('greg')}
                    className={`px-2 py-0.5 rounded-md font-medium ${
                      calType === 'greg' ? 'bg-[#0F2042] text-[#D4AF37]' : 'text-slate-600'
                    }`}
                  >
                    Gregorian
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <select className={inputCls} value={birthYear} onChange={(e) => setBirthYear(e.target.value)}>
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>
                      {y} {calType === 'eth' ? 'ዓ.ም' : ''}
                    </option>
                  ))}
                </select>
                <select className={inputCls} value={birthMonth} onChange={(e) => setBirthMonth(e.target.value)}>
                  {months.map((m, i) => (
                    <option key={m} value={i + 1}>
                      {m}
                    </option>
                  ))}
                </select>
                <select className={inputCls} value={birthDay} onChange={(e) => setBirthDay(e.target.value)}>
                  {Array.from({ length: 30 }, (_, i) => i + 1).map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-slate-200">
            <h2 className="text-sm font-bold text-[#0F2042]">መንፈሳዊና ዓለማዊ ትምህርት</h2>
            <select className={inputCls} value={f.church_education} onChange={set('church_education')}>
              <option value="">የአብነት ትምህርት ደረጃ ይምረጡ</option>
              {ABINET_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>

            <label className="flex items-center gap-2 text-sm text-slate-800 bg-slate-50 p-3 rounded-xl border border-slate-200">
              <input
                type="checkbox"
                checked={f.is_ordained}
                onChange={set('is_ordained')}
                className="w-4 h-4 accent-[#0F2042]"
              />
              ምሥጢረ ክህነት / ዲቁና ተቀብያለሁ (በአስተዳዳሪ ይረጋገጣል)
            </label>

            <select className={inputCls} value={f.school_level} onChange={set('school_level')}>
              <option value="">ዓለማዊ ትምህርት ደረጃ ይምረጡ</option>
              {SCHOOL_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-3 pt-2 border-t border-slate-200">
            <h2 className="text-sm font-bold text-[#0F2042]">ሥራ፣ ልዩ ተሰጥኦ እና ማኅበራዊ ሚዲያ</h2>
            <select className={inputCls} value={f.employed} onChange={set('employed')}>
              <option value="">ሥራ አለዎት?</option>
              <option value="yes">አዎ</option>
              <option value="no">አይ (ተማሪ ነኝ)</option>
            </select>
            {f.employed === 'yes' && (
              <input
                className={inputCls}
                placeholder="የሥራ መስክ (ለምሳሌ፦ ኢንጂነር፣ ነጋዴ፣ መምህር)"
                value={f.work_field}
                onChange={set('work_field')}
              />
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                ልዩ ተሰጥኦ እና ፍላጎት (ይምረጡ ወይም ይጻፉ)
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {INTEREST_CHIPS.map((chip) => {
                  const active = selectedChips.includes(chip);
                  return (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => toggleChip(chip)}
                      className={`px-2.5 py-1 rounded-full text-xs font-medium border transition ${
                        active
                          ? 'bg-[#0F2042] text-[#D4AF37] border-[#0F2042]'
                          : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                      }`}
                    >
                      {active ? '✓ ' : '+ '}
                      {chip}
                    </button>
                  );
                })}
              </div>
              <textarea
                className={inputCls}
                rows={2}
                placeholder="ተጨማሪ ተሰጥኦ (ለምሳሌ፦ ግራፊክስ ዲዛይን፣ ቪዲዮ ኤዲቲንግ፣ በገና...)"
                value={f.interests}
                onChange={set('interests')}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input className={inputCls} placeholder="Telegram (@username)" value={f.telegram} onChange={set('telegram')} />
              <input className={inputCls} placeholder="Instagram (አማራጭ)" value={f.instagram} onChange={set('instagram')} />
              <input className={inputCls} placeholder="TikTok (አማራጭ)" value={f.tiktok} onChange={set('tiktok')} />
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-200">
            <label className="flex items-start gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                className="mt-0.5 w-4 h-4 accent-[#0F2042]"
                checked={f.data_consent}
                onChange={set('data_consent')}
              />
              መረጃዬ ለውሉደ ያሬድ ዘ-ጃቴ ማኅበር አገልግሎት እንዲቀመጥና እንዲያገለግል እፈቅዳለሁ።
            </label>
            {isMinor && (
              <label className="flex items-start gap-2 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                <input
                  type="checkbox"
                  className="mt-0.5 w-4 h-4 accent-[#0F2042]"
                  checked={f.guardian_consent}
                  onChange={set('guardian_consent')}
                />
                ከ18 ዓመት በታች ስለሆንኩ ወላጄ/አሳዳጊዬ እንድመዘገብ ፈቅደዋል።
              </label>
            )}
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
              {error}
            </div>
          )}

          <button
            disabled={loading}
            className="w-full py-3 rounded-xl bg-[#0F2042] hover:bg-[#162d5c] text-[#D4AF37] font-bold shadow-md transition disabled:opacity-60"
          >
            {loading ? 'በመመዝገብ ላይ...' : 'ምዝገባውን አጠናቅቅ'}
          </button>

          {!existingUser && (
            <p className="text-center text-xs text-slate-500">
              አካውንት አለዎት?{' '}
              <Link href="/login" className="text-[#0F2042] font-semibold underline">
                ይግቡ
              </Link>
            </p>
          )}
        </form>
      </div>
    </main>
  );
}
