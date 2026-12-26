'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../lib/api/client';
import {
  ETHIOPIAN_MONTHS,
  ethiopianToGregorian,
  calculateAgeFromGregorian,
  toEthiopianDate,
} from '../../lib/ethiopianDate';

const WORK_FIELDS = [
  'ጤና / ሕክምና',
  'ምህንድስና / ቴክኖሎጂ (IT)',
  'ንግድ / ቢዝነስ / አካውንቲንግ',
  'ትምህርት / መምህርነት',
  'ኪነ-ጥበብ / ሚዲያ / ዲዛይን',
  'ሕግ / አስተዳደር',
  'ግብርና / እደ-ጥበብ',
  'ሌላ (በጽሑፍ ይግለጹ)',
];

const TALENTS = [
  'ዝማሬ / መዝሙር',
  'ቅኔ / ድርሰት / ሥነ-ጽሑፍ',
  'ስብከት / ትምህርተ ሃይማኖት',
  'አስተዳደር / ማስተባበር',
  'ሚዲያ / ቪዲዮ / ፎቶ',
  'ሙዚቃ / የዜማ መሣሪያ',
  'ሌላ (በጽሑፍ ይግለጹ)',
];

export default function RegisterPage() {
  const api = useMemo(() => createClient(), []);
  const router = useRouter();

  const [userId, setUserId] = useState(null);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [christianName, setChristianName] = useState('');
  const [phone, setPhone] = useState('');

  // የትውልድ ቀን (በኢትዮጵያ አቆጣጠር)
  const [ethDay, setEthDay] = useState('');
  const [ethMonth, setEthMonth] = useState('');
  const [ethYear, setEthYear] = useState('');

  const [telegram, setTelegram] = useState('');
  const [parish, setParish] = useState('የጃቴ ቅድስት ኪዳነ ምሕረት ካቴድራል');
  const [isOrdained, setIsOrdained] = useState(false);
  const [sefer, setSefer] = useState('');
  const [abinet, setAbinet] = useState('');
  const [deaconYear, setDeaconYear] = useState('');
  const [serviceRole, setServiceRole] = useState('');
  const [spiritualFather, setSpiritualFather] = useState('');
  const [sundaySchool, setSundaySchool] = useState(false);

  // ተማሪ vs ሠራተኛ
  const [statusType, setStatusType] = useState('student');
  const [schoolLevel, setSchoolLevel] = useState('');
  const [workFieldSelect, setWorkFieldSelect] = useState('');
  const [workFieldCustom, setWorkFieldCustom] = useState('');

  // ልዩ ተሰጥኦ (ከሙያ ተለይቶ)
  const [talentSelect, setTalentSelect] = useState('');
  const [talentCustom, setTalentCustom] = useState('');

  const [consent, setConsent] = useState(false);
  const [guardianConsent, setGuardianConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      const { data: { user } } = await api.auth.getUser();
      if (!user) {
        router.replace('/login');
        return;
      }
      setUserId(user.id);
      setEmail(user.email || '');

      const { data: existing } = await api
        .from('members')
        .select('id')
        .eq('id', user.id)
        .maybeSingle();
      if (existing) {
        router.replace('/');
      }
    })();
  }, [api, router]);

  const gregBirth = useMemo(() => {
    if (!ethDay || !ethMonth || !ethYear) return null;
    return ethiopianToGregorian(ethYear, ethMonth, ethDay);
  }, [ethDay, ethMonth, ethYear]);

  const calculatedAge = useMemo(() => {
    if (!gregBirth?.iso) return null;
    return calculateAgeFromGregorian(gregBirth.iso);
  }, [gregBirth]);

  const isAdult = calculatedAge !== null && calculatedAge >= 18;

  async function onSubmit(e) {
    e.preventDefault();
    setError('');

    if (!userId) {
      setError('እባክዎ መጀመሪያ ይግቡ።');
      return;
    }
    if (!fullName.trim()) {
      setError('እባክዎ ሙሉ ስምዎን (ዓለማዊ ስም) ያስገቡ።');
      return;
    }
    if (!gregBirth || calculatedAge === null) {
      setError('እባክዎ የትውልድ ቀን፣ ወር እና ዓ.ም. በትክክል ይምረጡ።');
      return;
    }
    if (isAdult && !telegram.trim()) {
      setError('ዕድሜዎ 18 እና ከዚያ በላይ ስለሆነ የቴሌግራም @username ማስገባት ግዴታ ነው።');
      return;
    }
    if (!consent) {
      setError('እባክዎ የመረጃ አጠቃቀም ስምምነቱን ያረጋግጡ።');
      return;
    }
    if (calculatedAge < 18 && !guardianConsent) {
      setError('ከ18 ዓመት በታች ስለሆኑ የወላጅ/አሳዳጊ ፈቃድ መኖሩን ያረጋግጡ።');
      return;
    }

    const finalWorkField =
      statusType === 'worker'
        ? workFieldSelect === 'ሌላ (በጽሑፍ ይግለጹ)'
          ? workFieldCustom.trim()
          : workFieldSelect || workFieldCustom.trim()
        : null;

    const finalTalent =
      talentSelect === 'ሌላ (በጽሑፍ ይግለጹ)'
        ? talentCustom.trim()
        : talentSelect || talentCustom.trim();

    setLoading(true);
    const cleanTg = telegram.trim()
      ? telegram.trim().startsWith('@')
        ? telegram.trim()
        : '@' + telegram.trim()
      : null;

    const { error: insertErr } = await api.from('members').insert({
      id: userId,
      email: email.trim() || null,
      full_name: fullName.trim(),
      christian_name: christianName.trim() || null,
      phone: phone.trim(),
      birth_date: gregBirth.iso,
      birth_year: gregBirth.year,
      age: calculatedAge,
      telegram: cleanTg,
      parish: parish.trim() || 'የጃቴ ቅድስት ኪዳነ ምሕረት ካቴድራል',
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
      data_consent_at: new Date().toISOString(),
      guardian_consent_at: calculatedAge < 18 ? new Date().toISOString() : null,
    });

    if (insertErr) {
      setError(insertErr.message || 'መመዝገብ አልተቻለም። እባክዎ ደግመው ይሞክሩ።');
      setLoading(false);
      return;
    }

    router.replace('/pending');
  }

  return (
    <div className="min-h-screen bg-[#0F2042] py-6 px-4">
      <div className="max-w-lg mx-auto bg-white rounded-2xl shadow-2xl border-2 border-[#D4AF37]/70 overflow-hidden">
        <div className="bg-[#0F2042] px-5 py-5 text-center border-b-2 border-[#D4AF37]">
          <img
            src="/logo.jpeg"
            alt="ውሉደ ያሬድ ዘ-ጃቴ"
            className="w-16 h-16 mx-auto rounded-full object-cover border-2 border-[#D4AF37]"
          />
          <h1 className="mt-2 text-xl font-bold text-[#D4AF37]">የአባልነት ምዝገባ</h1>
          <p className="text-xs text-slate-300 mt-1">
            መረጃዎን ይሙሉ፤ አስተዳዳሪው ሲያጸድቅ መጠቀም ይጀምራሉ
          </p>
        </div>

        <form onSubmit={onSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1">
              ሙሉ ስም (ዓለማዊ ስም ከነአያት) *
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="ምሳሌ፡ ሄኖክ ሀብታሙ ፍቃዱ"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-[#D4AF37] outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                የክርስትና ስም (አማራጭ)
              </label>
              <input
                type="text"
                value={christianName}
                onChange={(e) => setChristianName(e.target.value)}
                placeholder="ምሳሌ፡ ገብረ ማርያም"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-[#D4AF37] outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                ኢሜይል *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-[#D4AF37] outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1">
              የትውልድ ቀን (በኢትዮጵያ አቆጣጠር) *
            </label>
            <div className="grid grid-cols-3 gap-2">
              <select
                required
                value={ethDay}
                onChange={(e) => setEthDay(e.target.value)}
                className="px-2.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm"
              >
                <option value="">ቀን</option>
                {Array.from({ length: Number(ethMonth) === 13 ? 6 : 30 }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>

              <select
                required
                value={ethMonth}
                onChange={(e) => setEthMonth(e.target.value)}
                className="px-2.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm"
              >
                <option value="">ወር</option>
                {ETHIOPIAN_MONTHS.map((mName, idx) => (
                  <option key={mName} value={idx + 1}>{mName}</option>
                ))}
              </select>

              <select
                required
                value={ethYear}
                onChange={(e) => setEthYear(e.target.value)}
                className="px-2.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm"
              >
                <option value="">ዓ.ም.</option>
                {Array.from({ length: 70 }, (_, i) => toEthiopianDate().year - 3 - i).map((yr) => (
                  <option key={yr} value={yr}>{yr} ዓ.ም.</option>
                ))}
              </select>
            </div>
            {calculatedAge !== null && (
              <p className="mt-1.5 text-xs font-semibold text-[#0F2042] bg-[#D4AF37]/20 inline-block px-2.5 py-1 rounded-lg">
                ዕድሜዎ፡ {calculatedAge} ዓመት
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">
                ስልክ ቁጥር *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="09..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-[#D4AF37] outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">
                ቴሌግራም Username {isAdult ? '*' : '(አማራጭ)'}
              </label>
              <input
                type="text"
                required={isAdult}
                value={telegram}
                onChange={(e) => setTelegram(e.target.value)}
                placeholder="@username"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-[#D4AF37] outline-none"
              />
              {isAdult && (
                <p className="text-[11px] text-amber-700 mt-0.5">
                  ከ18 ዓመት በላይ ለሆኑ ቴሌግራም ግዴታ ነው
                </p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">ደብር</label>
            <input
              type="text"
              value={parish}
              onChange={(e) => setParish(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-[#D4AF37] outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">ሰፈር / አድራሻ</label>
            <input type="text" value={sefer} onChange={(e) => setSefer(e.target.value)} placeholder="ምሳሌ፡ ጃቴ 08" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-[#D4AF37] outline-none" />
          </div>

          <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={isOrdained}
              onChange={(e) => setIsOrdained(e.target.checked)}
              className="w-4 h-4 accent-[#0F2042]"
            />
            <span className="text-sm font-medium text-slate-800">
              ዲቁና / ክህነት ተቀብያለሁ
            </span>
          </label>

          {isOrdained && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">ዲቁና የተቀበሉበት ዓመት (ዓ.ም.)</label>
              <input inputMode="numeric" value={deaconYear} onChange={(e) => setDeaconYear(e.target.value.replace(/[^0-9]/g, '').slice(0, 4))} placeholder="ምሳሌ፡ 2012" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-[#D4AF37] outline-none" />
            </div>
          )}

          {/* ተማሪ vs ሠራተኛ */}
          <div className="space-y-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50/70">
            <label className="block text-sm font-semibold text-slate-800">
              የትምህርት / የሥራ ሁኔታ *
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setStatusType('student')}
                className={`py-2 px-3 rounded-xl text-sm font-semibold border-2 transition ${
                  statusType === 'student'
                    ? 'bg-[#0F2042] text-[#D4AF37] border-[#D4AF37]'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                🎓 ተማሪ ነኝ
              </button>
              <button
                type="button"
                onClick={() => setStatusType('worker')}
                className={`py-2 px-3 rounded-xl text-sm font-semibold border-2 transition ${
                  statusType === 'worker'
                    ? 'bg-[#0F2042] text-[#D4AF37] border-[#D4AF37]'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                💼 ሠራተኛ / የግል ሥራ
              </button>
            </div>

            {statusType === 'student' ? (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  ክፍል ወይም የትምህርት ዘርፍ
                </label>
                <input
                  type="text"
                  value={schoolLevel}
                  onChange={(e) => setSchoolLevel(e.target.value)}
                  placeholder="ምሳሌ፡ 10ኛ ክፍል / 2ኛ ዓመት ኢንጂነሪንግ"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                />
              </div>
            ) : (
              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-700">
                  የሥራ / የሙያ ዘርፍ
                </label>
                <select
                  value={workFieldSelect}
                  onChange={(e) => setWorkFieldSelect(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                >
                  <option value="">ዘርፍ ይምረጡ...</option>
                  {WORK_FIELDS.map((wf) => (
                    <option key={wf} value={wf}>{wf}</option>
                  ))}
                </select>
                {(workFieldSelect === 'ሌላ (በጽሑፍ ይግለጹ)' || !workFieldSelect) && (
                  <input
                    type="text"
                    value={workFieldCustom}
                    onChange={(e) => setWorkFieldCustom(e.target.value)}
                    placeholder="የሙያ ዘርፍዎን በጽሑፍ ይግለጹ (አማራጭ)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                  />
                )}
              </div>
            )}
          </div>

          {/* ልዩ ተሰጥኦ */}
          <div className="space-y-2">
            <label className="block text-sm font-semibold text-slate-800">
              ልዩ ተሰጥኦ / መክሊት (ከሙያ የተለየ)
            </label>
            <select
              value={talentSelect}
              onChange={(e) => setTalentSelect(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-sm"
            >
              <option value="">ተሰጥኦዎን ይምረጡ (አማራጭ)...</option>
              {TALENTS.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            {talentSelect === 'ሌላ (በጽሑፍ ይግለጹ)' && (
              <input
                type="text"
                value={talentCustom}
                onChange={(e) => setTalentCustom(e.target.value)}
                placeholder="ተሰጥኦዎን በጽሑፍ ይግለጹ"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">የአብነት ትምህርት (4ቱ ቤቶች)</label>
            <select value={abinet} onChange={(e) => setAbinet(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-[#D4AF37] outline-none bg-white">
              <option value="">ይምረጡ (አማራጭ)...</option>
              {['ገና አልጀመርኩም', 'ንባብ ቤት', 'ዜማ ቤት', 'ቅኔ ቤት', 'ትርጓሜ (መጻሕፍት) ቤት'].map((o) => (
                <option key={o} value={o}>{o}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">የአገልግሎት ክፍል</label>
            <input type="text" value={serviceRole} onChange={(e) => setServiceRole(e.target.value)} placeholder="ምሳሌ፡ መዝሙር ክፍል / ትምህርት (አማራጭ)" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-[#D4AF37] outline-none" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">የንስሐ አባት</label>
            <input type="text" value={spiritualFather} onChange={(e) => setSpiritualFather(e.target.value)} placeholder="(አማራጭ)" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-[#D4AF37] outline-none" />
          </div>
          <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
            <input type="checkbox" checked={sundaySchool} onChange={(e) => setSundaySchool(e.target.checked)} className="w-4 h-4 accent-[#0F2042]" />
            <span className="text-sm font-medium text-slate-800">የሰንበት ትምህርት ቤት ተማሪ ነኝ</span>
          </label>

          <div className="space-y-2 pt-1">
            <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 accent-[#0F2042]"
              />
              <span>የግል መረጃዬ ለማኅበሩ አገልግሎት ብቻ እንዲውል ተስማምቻለሁ።</span>
            </label>

            {calculatedAge !== null && calculatedAge < 18 && (
              <label className="flex items-start gap-2 text-xs text-amber-800 bg-amber-50 p-2.5 rounded-xl border border-amber-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={guardianConsent}
                  onChange={(e) => setGuardianConsent(e.target.checked)}
                  className="mt-0.5 accent-[#0F2042]"
                />
                <span>ከ18 ዓመት በታች ስለሆንኩ የወላጅ ወይም የአሳዳጊ ፈቃድ አለኝ።</span>
              </label>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-[#0F2042] hover:bg-[#162d5c] text-[#D4AF37] font-bold shadow transition disabled:opacity-60"
          >
            {loading ? 'በመመዝገብ ላይ...' : 'ምዝገባውን ላክ'}
          </button>
        </form>
      </div>
    </div>
  );
}
