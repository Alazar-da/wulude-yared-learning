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

  if (loading || !member) return <main className="p-6 text-center text-slate-500">በመጫን ላይ...</main>;

  const isStaff = ['teacher', 'admin', 'main_admin'].includes(member.role);
  const lessonTime = ethTime(sched?.start_time || '14:00');

  return (
    <div className="min-h-screen bg-[#F4F6FA] pb-24">
      <header className="bg-[#0F2042] text-white border-b-4 border-[#D4AF37] sticky top-0 z-30 shadow-md">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/logo.png"
              alt="ውሉደ ያሬድ"
              onError={(e) => { e.currentTarget.style.display = 'none'; }}
              className="w-10 h-10 rounded-full object-cover border-2 border-[#D4AF37] bg-[#0B1730]"
            />
            <div>
              <h1 className="text-lg font-bold text-[#D4AF37] leading-tight">ውሉደ ያሬድ</h1>
              <p className="text-xs text-slate-200">ሰላም፣ {member.full_name}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            {member.role === 'main_admin' && (
              <Link href="/admin/members" className="bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 rounded-lg">
                አባላት
              </Link>
            )}
            <button onClick={logout} className="border border-[#D4AF37]/50 text-[#D4AF37] px-3 py-1.5 rounded-lg">
              ውጣ
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto p-4 space-y-4">
        <div className="bg-white border-l-4 border-[#D4AF37] rounded-xl p-3.5 shadow-sm">
          <p className="text-sm font-bold text-[#0F2042]">
            ቀጣይ እሁድ ({sunKey}) ትምህርት፦ <span className="text-[#B6891B]">{lessonTime}</span>
          </p>
          {sched?.note && <p className="text-xs text-slate-600 mt-1">{sched.note}</p>}
        </div>

        <PostFeed userId={member.id} />
      </main>

      <nav className="fixed bottom-0 inset-x-0 z-40 bg-[#0F2042] border-t-2 border-[#D4AF37] text-white">
        <div className="max-w-2xl mx-auto flex justify-around items-center py-2 text-[11px]">
          <Link href="/" className="flex flex-col items-center text-[#D4AF37] font-semibold">
            <span className="text-base">🏠</span>
            <span>ዋና ገጽ</span>
          </Link>
          <Link href="/quizzes" className="flex flex-col items-center text-slate-200 hover:text-[#D4AF37]">
            <span className="text-base">📝</span>
            <span>ፈተና</span>
          </Link>
          <Link href="/questions" className="flex flex-col items-center text-slate-200 hover:text-[#D4AF37]">
            <span className="text-base">❓</span>
            <span>ጥያቄ</span>
          </Link>
          {isStaff && (
            <>
              <Link href="/admin/posts" className="flex flex-col items-center text-slate-200 hover:text-[#D4AF37]">
                <span className="text-base">➕</span>
                <span>ፖስት</span>
              </Link>
              <Link href="/admin/analytics" className="flex flex-col items-center text-slate-200 hover:text-[#D4AF37]">
                <span className="text-base">📊</span>
                <span>ትንታኔ</span>
              </Link>
            </>
          )}
        </div>
      </nav>
    </div>
  );
}
