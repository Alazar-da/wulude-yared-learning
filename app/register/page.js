'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '../../lib/supabase/client';

const input = 'w-full border border-slate-300 rounded-xl p-3 text-sm bg-white focus:outline-none focus:border-[#0F2042]';

const ETH_MONTHS = [
  'መስከረም', 'ጥቅምት', 'ኅዳር', 'ታኅሣሥ', 'ጥር', 'የካቲት',
  'መጋቢት', 'ሚያዝያ', 'ግንቦት', 'ሰኔ', 'ሐምሌ', 'ነሐሴ', 'ጳጉሜን',
];
const GREG_MONTHS = [
  'January (1)', 'February (2)', 'March (3)', 'April (4)', 'May (5)', 'June (6)',
  'July (7)', 'August (8)', 'September (9)', 'October (10)', 'November (11)', 'December (12)',
];
const COUNTRY_CODES = [
  ['+251', '🇪🇹 +251 (ኢትዮጵያ)'],
  ['+1', '🇺🇸 +1 (አሜሪካ / ካናዳ)'],
  ['+44', '🇬🇧 +44 (እንግሊዝ)'],
  ['+971', '🇦🇪 +971 (UAE / ዱባይ)'],
  ['+966', '🇸🇦 +966 (ሳዑዲ ዓረቢያ)'],
  ['+49', '🇩🇪 +49 (ጀርመን)'],
  ['+46', '🇸🇪 +46 (ስዊድን)'],
  ['+47', '🇳🇴 +47 (ኖርዌይ)'],
  ['+33', '🇫🇷 +33 (ፈረንሳይ)'],
  ['+39', '🇮🇹 +39 (ጣሊያን)'],
  ['+254', '🇰🇪 +254 (ኬንያ)'],
  ['+249', '🇸🇩 +249 (ሱዳን)'],
  ['+27', '🇿🇦 +27 (ደቡብ አፍሪካ)'],
  ['+61', '🇦🇺 +61 (አውስትራሊያ)'],
  ['+972', '🇮🇱 +972 (እስራኤል)'],
  ['other', '🌍 ሌላ ሀገር (+...)'],
];

const CHURCH_EDU_OPTS = ['ንባብ', 'ዜማ', 'ቅኔ', 'ድጓ', 'አቋቋም', 'ቅዳሴ', 'መጽሐፍ', 'ገና አልጀመርኩም', 'ሌላ'];
const SCHOOL_OPTS = ['የመጀመሪያ ደረጃ (1-8)', 'ሁለተኛ ደረጃ (9-12)', 'ቴክኒክና ሙያ (TVET)', 'ዲፕሎማ', 'ዲግሪ (Bachelor)', 'ማስተርስ / PhD', 'ሌላ'];
const INTEREST_CHIPS = ['መዝሙር', 'ቅኔ', 'ዲዛይን/ግራፊክስ', 'ቪዲዮ/ሚዲያ', 'ማስተማር', 'በጎ አድራጎት'];

export default function RegisterPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [oauthUser, setOauthUser] = useState(null);
  const [calType, setCalType] = useState('eth'); // 'eth' | 'greg'
  const [countryCode, setCountryCode] = useState('+251');
  const [customCode, setCustomCode] = useState('+');

  const [f, setF] = useState({
    email: '', password: '',
    full_name: '', christian_name: '', parish: '', phone: '',
    birth_year: '', birth_month: '1', birth_day: '1',
    church_edu_sel: '', church_education: '', is_ordained: false,
    school_sel: '', school_level: '', employed: '', work_field: '',
    interests: '', instagram: '', tiktok: '', telegram: '',
    data_consent: false, guardian_consent: false,
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data: member } = await supabase.from('members').select('status').eq('id', user.id).maybeSingle();
      if (member) {
        router.replace(member.status === 'approved' ? '/' : '/pending');
        return;
      }
      setOauthUser(user);
      if (user.user_metadata?.full_name) {
        setF((prev) => ({ ...prev, full_name: prev.full_name || user.user_metadata.full_name }));
      }
    })();
  }, [router, supabase]);

  const set = (k) => (e) =>
    setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const gregNow = new Date().getFullYear();
  const maxYear = calType === 'eth' ? gregNow - 7 : gregNow;
  const minYear = 1930;
  const years = Array.from({ length: maxYear - minYear + 1 }, (_, i) => maxYear - i);
  const months = calType === 'eth' ? ETH_MONTHS : GREG_MONTHS;
  const maxDays = calType === 'eth' ? (Number(f.birth_month) === 13 ? 6 : 30) : 31;
  const days = Array.from({ length: maxDays }, (_, i) => i + 1);

  const selectedYear = parseInt(f.birth_year, 10);
  const gregBy = selectedYear ? (calType === 'eth' ? selectedYear + 7 : selectedYear) : 0;
  const isMinor = !!gregBy && gregBy >= gregNow - 18;

  async function signUpWithGoogle() {
    setError('');
    const { error: gErr } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (gErr) setError('በ Google መመዝገብ አልተቻለም።');
  }

  async function onSubmit(e) {
    e.preventDefault();
    setError('');

    if (!gregBy) return setError('እባክዎ የትውልድ ዓመትዎን ከዝርዝሩ ይምረጡ።');
    if (!oauthUser && f.password.length < 8) return setError('የይለፍ ቃል ቢያንስ 8 ፊደል መሆን አለበት።');
    if (!f.data_consent) return setError('የመረጃ አጠቃቀም ፈቃድ መስጠት ግዴታ ነው።');
    if (isMinor && !f.guardian_consent) return setError('ከ18 ዓመት በታች ስለሆኑ የወላጅ/አሳዳጊ ፈቃድ ያስፈልጋል።');

    setLoading(true);
    let userId = oauthUser?.id;

    if (!oauthUser) {
      let { data, error: signErr } = await supabase.auth.signUp({ email: f.email, password: f.password });
      if (signErr && /already/i.test(signErr.message)) {
        const r = await supabase.auth.signInWithPassword({ email: f.email, password: f.password });
        data = r.data;
        signErr = r.error;
      }
      if (signErr) { setError(signErr.message); setLoading(false); return; }
      if (!data.session) { setError('ኢሜይልዎን ያረጋግጡ እና ከዚያ ይግቡ።'); setLoading(false); return; }
      userId = data.user.id;
    }

    const code = countryCode === 'other' ? customCode.trim() : countryCode;
    const fullPhone = `${code}${f.phone.trim().replace(/^0+/, '')}`;
    const churchEdu = f.church_edu_sel === 'ሌላ' ? f.church_education.trim() : (f.church_edu_sel || f.church_education.trim());
    const schoolLvl = f.school_sel === 'ሌላ' ? f.school_level.trim() : (f.school_sel || f.school_level.trim());
    const now = new Date().toISOString();

    const { error: insErr } = await supabase.from('members').insert({
      id: userId,
      full_name: f.full_name.trim(),
      christian_name: f.christian_name.trim() || null,
      parish: f.parish.trim(),
      phone: fullPhone,
      birth_year: gregBy,
      church_education: churchEdu || null,
      is_ordained: f.is_ordained,
      school_level: schoolLvl || null,
      employed: f.employed === '' ? null : f.employed === 'yes',
      work_field: f.employed === 'yes' ? f.work_field.trim() || null : null,
      interests: f.interests.trim() || null,
      instagram: f.instagram.trim() || null,
      tiktok: f.tiktok.trim() || null,
      telegram: f.telegram.trim() || null,
      data_consent_at: now,
      guardian_consent_at: isMinor ? now : null,
    });

    if (insErr) {
      setError('ምዝገባ አልተሳካም: ' + insErr.message);
      setLoading(false);
      return;
    }
    router.replace('/pending');
  }

  return (
    <main className="min-h-screen bg-[#F4F6FA] p-4">
      <div className="max-w-lg mx-auto bg-white rounded-2xl shadow-lg overflow-hidden border border-[#D4AF37]/30">
        <div className="bg-[#0F2042] text-center py-6 px-4 border-b-4 border-[#D4AF37]">
          <img
            src="/logo.png"
            alt="ውሉደ ያሬድ"
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
            className="w-16 h-16 mx-auto mb-2 rounded-full object-cover border-2 border-[#D4AF37]"
          />
          <h1 className="text-xl font-bold text-[#D4AF37]">ውሉደ ያሬድ — የአባልነት ምዝገባ</h1>
        </div>

        <form onSubmit={onSubmit} className="p-6 space-y-3">
          {!oauthUser ? (
            <>
              <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-xl text-sm font-semibold mb-2">
                <Link href="/login" className="text-slate-600 hover:text-[#0F2042] text-center py-2 rounded-lg">
                  ግባ (Sign In)
                </Link>
                <span className="bg-[#0F2042] text-[#D4AF37] text-center py-2 rounded-lg">
                  ተመዝገብ (Sign Up)
                </span>
              </div>

              <button
                type="button"
                onClick={signUpWithGoogle}
                className="w-full flex items-center justify-center gap-2 border border-slate-300 hover:bg-slate-50 rounded-xl py-2.5 text-sm font-semibold text-slate-800"
              >
                <span>G</span>
                <span>በ Google ጀምር (Continue with Google)</span>
              </button>

              <h2 className="font-semibold pt-2 text-[#0F2042]">የመግቢያ መረጃ</h2>
              <input className={input} type="email" required placeholder="ኢሜይል (ምሳሌ፦ abebe@gmail.com)" value={f.email} onChange={set('email')} />
              <input className={input} type="password" required placeholder="የይለፍ ቃል (ቢያንስ 8 ፊደል)" value={f.password} onChange={set('password')} />
            </>
          ) : (
            <div className="bg-[#0F2042]/5 border border-[#0F2042]/20 rounded-xl p-3 text-xs text-[#0F2042]">
              ✅ በ Google ገብተዋል ({oauthUser.email}) — እባክዎ የአባልነት መረጃዎን ያሟሉ።
            </div>
          )}

          <h2 className="font-semibold pt-2 text-[#0F2042]">የግል መረጃ</h2>
          <input className={input} required placeholder="ሙሉ ስም (ምሳሌ፦ ሄኖክ ሀብታሙ ፍቃዱ)" value={f.full_name} onChange={set('full_name')} />
          <input className={input} placeholder="የክርስትና ስም (ምሳሌ፦ ኃይለማርያም)" value={f.christian_name} onChange={set('christian_name')} />
          <input className={input} required placeholder="ደብር (ምሳሌ፦ ኤጃቲ ቅድስት ኪዳነ ምሕረት)" value={f.parish} onChange={set('parish')} />

          <div className="space-y-1">
            <label className="text-xs text-slate-500">ስልክ ቁጥር (የሀገር መለያ ይምረጡ)</label>
            <div className="flex gap-2">
              <select
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                className="border border-slate-300 rounded-xl p-3 text-xs bg-white w-44"
              >
                {COUNTRY_CODES.map(([code, label]) => (
                  <option key={code} value={code}>{label}</option>
                ))}
              </select>
              {countryCode === 'other' && (
                <input
                  value={customCode}
                  onChange={(e) => setCustomCode(e.target.value)}
                  placeholder="+..."
                  className="border border-slate-300 rounded-xl p-3 text-sm w-20"
                />
              )}
              <input
                className={input}
                required
                type="tel"
                placeholder="912345678"
                value={f.phone}
                onChange={set('phone')}
              />
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <label className="text-xs text-slate-500 block">የትውልድ ቀን (የቀን መቁጠሪያ ይምረጡ)</label>
            <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-xl text-xs font-semibold">
              <button
                type="button"
                onClick={() => setCalType('eth')}
                className={`py-1.5 rounded-lg ${calType === 'eth' ? 'bg-[#0F2042] text-[#D4AF37]' : 'text-slate-600'}`}
              >
                በኢትዮጵያ (ዓ.ም.)
              </button>
              <button
                type="button"
                onClick={() => setCalType('greg')}
                className={`py-1.5 rounded-lg ${calType === 'greg' ? 'bg-[#0F2042] text-[#D4AF37]' : 'text-slate-600'}`}
              >
                በፈረንጆች (Gregorian)
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <select className={input} required value={f.birth_year} onChange={set('birth_year')}>
                <option value="">ዓመት</option>
                {years.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
              <select className={input} value={f.birth_month} onChange={set('birth_month')}>
                {months.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
              </select>
              <select className={input} value={f.birth_day} onChange={set('birth_day')}>
                {days.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
          </div>

          <h2 className="font-semibold pt-2 text-[#0F2042]">ትምህርት</h2>
          <select className={input} value={f.church_edu_sel} onChange={set('church_edu_sel')}>
            <option value="">የአብነት ትምህርት ይምረጡ (አማራጭ)</option>
            {CHURCH_EDU_OPTS.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
          {f.church_edu_sel === 'ሌላ' && (
            <input className={input} placeholder="ምሳሌ፦ ንባብ፣ ዜማ፣ ቅኔ" value={f.church_education} onChange={set('church_education')} />
          )}

          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={f.is_ordained} onChange={set('is_ordained')} />
            ምሥጢረ ክህነት/ዲቁና ተቀብያለሁ (በአስተዳዳሪ ይረጋገጣል)
          </label>

          <select className={input} value={f.school_sel} onChange={set('school_sel')}>
            <option value="">ዓለማዊ ትምህርት ይምረጡ (አማራጭ)</option>
            {SCHOOL_OPTS.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
          {f.school_sel === 'ሌላ' && (
            <input className={input} placeholder="ምሳሌ፦ 12ኛ ክፍል፣ ዲግሪ" value={f.school_level} onChange={set('school_level')} />
          )}

          <h2 className="font-semibold pt-2 text-[#0F2042]">ስራ እና ፍላጎት</h2>
          <select className={input} value={f.employed} onChange={set('employed')}>
            <option value="">ስራ አለዎት?</option>
            <option value="yes">አዎ</option>
            <option value="no">አይ</option>
          </select>
          {f.employed === 'yes' && (
            <input className={input} placeholder="የስራ መስክ (ምሳሌ፦ መምህር፣ ኢንጂነር፣ ነጋዴ)" value={f.work_field} onChange={set('work_field')} />
          )}

          <div className="space-y-1.5">
            <textarea
              className={input}
              rows={2}
              placeholder="ፍላጎት/ተሰጥኦ (ምሳሌ፦ መዝሙር፣ ዲዛይን፣ ሚዲያ)"
              value={f.interests}
              onChange={set('interests')}
            />
            <div className="flex flex-wrap gap-1.5">
              {INTEREST_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setF((p) => ({ ...p, interests: p.interests ? `${p.interests}, ${chip}` : chip }))}
                  className="text-xs bg-slate-100 hover:bg-[#0F2042]/10 text-[#0F2042] px-2.5 py-1 rounded-full"
                >
                  + {chip}
                </button>
              ))}
            </div>
          </div>

          <input className={input} placeholder="Telegram (ምሳሌ፦ @username ወይም ስልክ)" value={f.telegram} onChange={set('telegram')} />
          <input className={input} placeholder="Instagram (አማራጭ)" value={f.instagram} onChange={set('instagram')} />
          <input className={input} placeholder="TikTok (አማራጭ)" value={f.tiktok} onChange={set('tiktok')} />

          <h2 className="font-semibold pt-2 text-[#0F2042]">ፈቃድ</h2>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={f.data_consent} onChange={set('data_consent')} />
            መረጃዬ ለማህበሩ አገልግሎት እንዲቀመጥና እንዲያገለግል እፈቅዳለሁ።
          </label>
          {isMinor && (
            <label className="flex items-start gap-2 text-sm bg-amber-50 border border-[#D4AF37] rounded-lg p-2">
              <input type="checkbox" className="mt-1" checked={f.guardian_consent} onChange={set('guardian_consent')} />
              ከ18 ዓመት በታች ስለሆንኩ ወላጄ/አሳዳጊዬ እንዲመዘገብ ፈቅደዋል።
            </label>
          )}

          {error && <p className="text-red-600 text-sm">{error}</p>}

          <button
            disabled={loading}
            className="w-full bg-[#0F2042] hover:bg-[#162D5C] text-[#D4AF37] rounded-xl p-3 font-bold disabled:opacity-50"
          >
            {loading ? 'በመመዝገብ ላይ...' : 'ምዝገባውን አጠናቅቅ'}
          </button>
        </form>
      </div>
    </main>
  );
}
