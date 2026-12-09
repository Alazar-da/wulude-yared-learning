'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../../lib/supabase/client';

const TABS = [
  ['pending', 'በመጠባበቅ ላይ'],
  ['approved', 'የጸደቁ'],
  ['rejected', 'የተሰረዙ'],
];
const ROLES = [
  ['member', 'አባል'],
  ['teacher', 'መምህር'],
  ['admin', 'አስተዳዳሪ'],
];

export default function AdminMembersPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [members, setMembers] = useState([]);
  const [tab, setTab] = useState('pending');
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return router.replace('/login');

      const { data: me } = await supabase.from('members').select('role, status').eq('id', user.id).maybeSingle();
      if (!me || me.role !== 'main_admin' || me.status !== 'approved') return router.replace('/');

      const { data, error: err } = await supabase
        .from('members').select('*').order('created_at', { ascending: false });
      if (err) setError(err.message);
      else setMembers(data);
      setReady(true);
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function update(id, patch) {
    setError('');
    const { error: err } = await supabase.from('members').update(patch).eq('id', id);
    if (err) {
      setError(
        err.message.includes('members_check')
          ? 'ከ18 ዓመት በታች ሆኖ የወላጅ ፈቃድ ስለሌለው ማጽደቅ አይቻልም።'
          : err.message
      );
      return;
    }
    setMembers((list) => list.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  }

  if (!ready) return <main className="p-6">በመጫን ላይ...</main>;

  const shown = members.filter((m) => m.status === tab);

  return (
    <main className="min-h-screen bg-amber-50 p-4">
      <div className="max-w-3xl mx-auto space-y-4">
        <h1 className="text-2xl font-bold text-amber-900">አባላት አስተዳደር</h1>

        <div className="flex gap-2">
          {TABS.map(([key, label]) => (
            <button key={key} onClick={() => setTab(key)}
              className={`px-4 py-2 rounded-lg border ${tab === key ? 'bg-amber-800 text-white' : 'bg-white'}`}>
              {label} ({members.filter((m) => m.status === key).length})
            </button>
          ))}
        </div>

        {error && <p className="text-red-600 text-sm">{error}</p>}
        {shown.length === 0 && <p className="text-gray-600">ምንም የለም።</p>}

        {shown.map((m) => (
          <div key={m.id} className="bg-white rounded-xl shadow p-4 space-y-2">
            <div className="flex justify-between items-start gap-2">
              <div>
                <p className="font-bold">{m.full_name} {m.christian_name && `(${m.christian_name})`}</p>
                <p className="text-sm text-gray-600">ደብር: {m.parish} · ስልክ: {m.phone} · የትውልድ ዓመት (ግሪጎሪያን): {m.birth_year}</p>
              </div>
              {m.role === 'main_admin' && (
                <span className="text-xs bg-amber-200 rounded px-2 py-1">ዋና አስተዳዳሪ</span>
              )}
            </div>

            <div className="text-sm text-gray-700 space-y-1">
              {m.church_education && <p>የአብነት ትምህርት: {m.church_education}</p>}
              {m.school_level && <p>ዓለማዊ ትምህርት: {m.school_level}</p>}
              {m.employed && <p>ስራ: {m.work_field || 'አለው'}</p>}
              {m.interests && <p>ፍላጎት: {m.interests}</p>}
              {m.instagram && <p>Instagram: {m.instagram}</p>}
              {m.tiktok && <p>TikTok: {m.tiktok}</p>}
              {m.telegram && <p>Telegram: {m.telegram}</p>}
              <p>
                የወላጅ ፈቃድ: {m.guardian_consent_at ? 'አለ' : 'የለም'}
              </p>
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={m.is_ordained}
                onChange={(e) => update(m.id, { is_ordained: e.target.checked })} />
              ምሥጢረ ክህነት/ዲቁና ተረጋግጧል
            </label>

            {m.role !== 'main_admin' && (
              <div className="flex flex-wrap gap-2 items-center">
                <select value={m.role} onChange={(e) => update(m.id, { role: e.target.value })}
                  className="border rounded-lg p-2 text-sm">
                  {ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>

                {m.status !== 'approved' && (
                  <button onClick={() => update(m.id, { status: 'approved' })}
                    className="bg-green-700 text-white rounded-lg px-4 py-2 text-sm">አጽድቅ</button>
                )}
                {m.status !== 'rejected' && (
                  <button onClick={() => update(m.id, { status: 'rejected' })}
                    className="bg-red-700 text-white rounded-lg px-4 py-2 text-sm">ሰርዝ</button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </main>
  );
}
