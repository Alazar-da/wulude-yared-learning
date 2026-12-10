'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '../lib/supabase/client';
import { dateKey, ethTime, nextSunday } from '../lib/time';
import PostFeed from '../components/PostFeed';

export default function HomePage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [member, setMember] = useState(null);
  const [sched, setSched] = useState(null);
  const [sunKey, setSunKey] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.replace('/login'); return; }

      const { data: m } = await supabase
        .from('members')
        .select('id, full_name, christian_name, role, status')
        .eq('id', user.id)
        .maybeSingle();

      if (!m) { router.replace('/register'); return; }
      if (m.status !== 'approved') { router.replace('/pending'); return; }
      setMember(m);

      const sk = dateKey(nextSunday());
      setSunKey(sk);
      const { data: sc } = await supabase
        .from('schedule_changes')
        .select('*')
        .eq('lesson_date', sk)
        .maybeSingle();
      setSched(sc || null);
      setLoading(false);
    })();
  }, [router, supabase]);

  async function logout() {
    await supabase.auth.signOut();
    router.replace('/login');
  }

  if (loading || !member) return <main className="p-6 text-center text-gray-500">በመጫን ላይ...</main>;

  const isStaff = ['teacher', 'admin', 'main_admin'].includes(member.role);
  const lessonTime = ethTime(sched?.start_time || '14:00');

  return (
    <main className="min-h-screen bg-amber-50 p-4">
      <div className="max-w-2xl mx-auto space-y-4">
        <header className="bg-white rounded-2xl shadow-sm p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-amber-900">ውሉደ ያሬድ</h1>
            <p className="text-xs text-gray-500">ሰላም፣ {member.christian_name || member.full_name}</p>
          </div>
          <nav className="flex flex-wrap items-center gap-2 text-xs">
            <Link href="/quizzes" className="bg-amber-100 text-amber-900 font-semibold px-3 py-2 rounded-lg">
              ፈተና (Quiz)
            </Link>
            <Link href="/questions" className="bg-amber-50 border border-amber-200 text-amber-900 px-3 py-2 rounded-lg">
              ጥያቄና መልስ
            </Link>
            {isStaff && (
              <>
                <Link href="/admin/posts" className="bg-amber-800 text-white px-3 py-2 rounded-lg font-medium">
                  + ፖስት
                </Link>
                <Link href="/admin/analytics" className="border border-gray-300 px-3 py-2 rounded-lg">
                  Analytics
                </Link>
              </>
            )}
            {member.role === 'main_admin' && (
              <Link href="/admin/members" className="border border-gray-300 px-3 py-2 rounded-lg">
                አባላት
              </Link>
            )}
            <button onClick={logout} className="border border-gray-300 px-3 py-2 rounded-lg text-gray-600">
              ውጣ
            </button>
          </nav>
        </header>

        <div className="bg-white border border-gray-800 rounded-xl p-3 text-sm font-semibold text-amber-950">
          ቀጣይ እሁድ ({sunKey}) ትምህርት፦ {lessonTime}
          {sched?.note && <p className="text-xs font-normal text-amber-800 mt-1">{sched.note}</p>}
        </div>

        <PostFeed userId={member.id} />
      </div>
    </main>
  );
}
