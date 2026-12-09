'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '../../lib/supabase/client';

const input = 'w-full border rounded-lg p-3';

export default function RegisterPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [f, setF] = useState({
    email: '', password: '',
    full_name: '', christian_name: '', parish: '', phone: '', birth_year: '',
    church_education: '', is_ordained: false,
    school_level: '', employed: '', work_field: '',
    interests: '', instagram: '', tiktok: '', telegram: '',
    data_consent: false, guardian_consent: false,
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const set = (k) => (e) =>
    setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const year = new Date().getFullYear();
  const ethYearNow = year - 8;
  const byEth = parseInt(f.birth_year, 10);
  const gregYear = byEth ? byEth + 8 : 0;
  // schema check: ጎልማሳ = birth_year < ዓመት - 18
  const isMinor = !!gregYear && gregYear >= year - 18;

  async function onSubmit(e) {
    e.preventDefault();
    setError('');

    if (!byEth || byEth < 1910 || byEth > ethYearNow) {
      return setError(`የትውልድ ዓመት በኢትዮጵያ ዓ.ም. (ለምሳሌ 1992) በትክክል ያስገቡ።`);
    }
    if (f.password.length < 8) return setError('የይለፍ ቃል ቢያንስ 8 ፊደል መሆን አለበት።');
    if (!f.data_consent) return setError('የመረጃ አጠቃቀም ፈቃድ መስጠት ግዴታ ነው።');
    if (isMinor && !f.guardian_consent) return setError('ከ18 ዓመት በታች ስለሆኑ የወላጅ/አሳዳጊ ፈቃድ ያስፈልጋል።');

    setLoading(true);

    let { data, error: signErr } = await supabase.auth.signUp({ email: f.email, password: f.password });
    if (signErr && /already/i.test(signErr.message)) {
      const r = await supabase.auth.signInWithPassword({ email: f.email, password: f.password });
      data = r.data;
      signErr = r.error;
    }
    if (signErr) {
      setError(signErr.message);
      setLoading(false);
      return;
    }
    if (!data.session) {
      setError('ኢሜይልዎን ያረጋግጡ እና ከዚያ ይግቡ።');
      setLoading(false);
      return;
    }

    const now = new Date().toISOString();
    const { error: insErr } = await supabase.from('members').insert({
      id: data.user.id,
      full_name: f.full_name.trim(),
      christian_name: f.christian_name.trim() || null,
      parish: f.parish.trim(),
      phone: f.phone.trim(),
      birth_year: gregYear,
      church_education: f.church_education.trim() || null,
      is_ordained: f.is_ordained,
      school_level: f.school_level.trim() || null,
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
    <main className="min-h-screen bg-amber-50 p-4">
      <form onSubmit={onSubmit} className="max-w-lg mx-auto bg-white rounded-xl shadow p-6 space-y-3">
        <h1 className="text-2xl font-bold text-center text-amber-900">ውሉደ ያሬድ - ምዝገባ</h1>

        <h2 className="font-semibold pt-2">የመግቢያ መረጃ</h2>
        <input className={input} type="email" required placeholder="ኢሜይል" value={f.email} onChange={set('email')} />
        <input className={input} type="password" required placeholder="የይለፍ ቃል (ቢያንስ 8 ፊደል)" value={f.password} onChange={set('password')} />

        <h2 className="font-semibold pt-2">የግል መረጃ</h2>
        <input className={input} required placeholder="ሙሉ ስም" value={f.full_name} onChange={set('full_name')} />
        <input className={input} placeholder="የክርስትና ስም" value={f.christian_name} onChange={set('christian_name')} />
        <input className={input} required placeholder="ደብር" value={f.parish} onChange={set('parish')} />
        <input className={input} required type="tel" placeholder="ስልክ (09...)" value={f.phone} onChange={set('phone')} />
        <input className={input} required type="number" placeholder="የትውልድ ዓመት በዓ.ም. (ለምሳሌ 1992)" value={f.birth_year} onChange={set('birth_year')} />

        <h2 className="font-semibold pt-2">ትምህርት</h2>
        <input className={input} placeholder="የአብነት ትምህርት (ለምሳሌ ንባብ፣ ዜማ፣ ቅኔ)" value={f.church_education} onChange={set('church_education')} />
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={f.is_ordained} onChange={set('is_ordained')} />
          ምሥጢረ ክህነት/ዲቁና ተቀብያለሁ (በአስተዳዳሪ ይረጋገጣል)
        </label>
        <input className={input} placeholder="ዓለማዊ ትምህርት (ለምሳሌ 12ኛ ክፍል፣ ዲግሪ)" value={f.school_level} onChange={set('school_level')} />

        <h2 className="font-semibold pt-2">ስራ እና ፍላጎት</h2>
        <select className={input} value={f.employed} onChange={set('employed')}>
          <option value="">ስራ አለዎት?</option>
          <option value="yes">አዎ</option>
          <option value="no">አይ</option>
        </select>
        {f.employed === 'yes' && (
          <input className={input} placeholder="የስራ መስክ" value={f.work_field} onChange={set('work_field')} />
        )}
        <textarea className={input} rows={3} placeholder="ፍላጎት/ተሰጥኦ" value={f.interests} onChange={set('interests')} />
        <input className={input} placeholder="Telegram username (አማራጭ፣ ለምሳሌ @username)" value={f.telegram} onChange={set('telegram')} />
        <input className={input} placeholder="Instagram (አማራጭ)" value={f.instagram} onChange={set('instagram')} />
        <input className={input} placeholder="TikTok (አማራጭ)" value={f.tiktok} onChange={set('tiktok')} />

        <h2 className="font-semibold pt-2">ፈቃድ</h2>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" checked={f.data_consent} onChange={set('data_consent')} />
          መረጃዬ ለማህበሩ አገልግሎት እንዲቀመጥና እንዲያገለግል እፈቅዳለሁ።
        </label>
        {isMinor && (
          <label className="flex items-start gap-2 text-sm bg-amber-100 rounded-lg p-2">
            <input type="checkbox" className="mt-1" checked={f.guardian_consent} onChange={set('guardian_consent')} />
            ከ18 ዓመት በታች ስለሆንኩ ወላጄ/አሳዳጊዬ እንዲመዘገብ ፈቅደዋል።
          </label>
        )}

        {error && <p className="text-red-600 text-sm">{error}</p>}

        <button disabled={loading}
          className="w-full bg-amber-800 text-white rounded-lg p-3 font-semibold disabled:opacity-50">
          {loading ? 'በመመዝገብ ላይ...' : 'ተመዝገብ'}
        </button>
        <p className="text-center text-sm">
          አካውንት አለዎት? <Link href="/login" className="text-amber-800 underline">ይግቡ</Link>
        </p>
      </form>
    </main>
  );
}
