'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '../lib/supabase/client';
import { dateKey, nextSunday, ethTime } from '../lib/time';
import PostFeed from '../components/PostFeed';

export default function HomePage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [me, setMe] = useState(null);
  const [userId, setUserId] = useState(null);
  const [schedule, setSchedule] = useState(null);
  const [sunDate, setSunDate] = useState('');

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return router.replace('/login');

      const { data: member } = await supabase
        .from('members')
        .select('full_name, christian_name, status, role')
        .eq('id', user.id)
        .maybeSingle();

      if (!member) return router.replace('/register');
      if (member.status !== 'approved') return router.replace('/pending');

      setUserId(user.id);
      setMe(member);

      const key = dateKey(nextSunday());
      setSunDate(key);
      const { data: ch } = await supabase
        .from('schedule_changes')
        .select('start_time, note')
        .eq('lesson_date', key)
        .maybeSingle();
      if (ch) setSchedule(ch);
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function logout() {
    await supabase.auth.signOut();
    router.replace('/login');
  }

  if (!me) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-amber-50 p-6">
        <p className="text-amber-900">በመጫን ላይ...</p>
      </main>
    );
  }

  const isStaff = ['teacher', 'admin', 'main_admin'].includes(me.role);
  const isAdmin = ['admin', 'main_admin'].includes(me.role);

  return (
    <main className="min-h-screen bg-amber-50 p-4">
      <div className="max-w-2xl mx-auto space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-xl shadow p-4">
          <div>
            <h1 className="text-xl font-bold text-amber-900">ውሉደ ያሬድ</h1>
            <p className="text-xs text-gray-600">ሰላም፣ {me.christian_name || me.full_name}</p>
          </div>
          <nav className="flex flex-wrap gap-2 text-sm">
            <Link href="/questions" className="px-3 py-1.5 rounded-lg bg-amber-100 text-amber-900">ጥያቄና መልስ</Link>
            {isStaff && (
              <Link href="/admin/posts" className="px-3 py-1.5 rounded-lg bg-amber-800 text-white">+ ፖስት</Link>
            )}
            {isAdmin && (
              <Link href="/admin/analytics" className="px-3 py-1.5 rounded-lg border bg-white">Analytics</Link>
            )}
            {me.role === 'main_admin' && (
              <Link href="/admin/members" className="px-3 py-1.5 rounded-lg border bg-white">አባላት</Link>
            )}
            <button onClick={logout} className="px-3 py-1.5 rounded-lg border text-gray-600">ውጣ</button>
          </nav>
        </header>

        <div className={`rounded-xl p-4 shadow-sm border ${schedule ? 'bg-amber-200 border-amber-400' : 'bg-white'}`}>
          <p className="font-semibold text-amber-950">
            ቀጣይ እሁድ ({sunDate}) ትምህርት፦ {ethTime(schedule ? schedule.start_time : '14:00')}
          </p>
          {schedule?.note && <p className="text-sm text-amber-900 mt-1">{schedule.note}</p>}
        </div>

        <PostFeed userId={userId} />
      </div>
    </main>
  );
}
