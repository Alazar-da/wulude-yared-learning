'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '../lib/supabase/client';
import { dateKey, ethTime, nextSunday } from '../lib/time';
import { disableSundayAlarms, enableSundayAlarms, isAlarmEnabled } from '../lib/alarms';
import PostFeed from '../components/PostFeed';

const STAFF_ROLES = ['teacher', 'admin', 'main_admin'];

export default function HomePage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [member, setMember] = useState(null);
  const [schedule, setSchedule] = useState(null);
  const [alarmOn, setAlarmOn] = useState(false);
  const [alarmMsg, setAlarmMsg] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setAlarmOn(isAlarmEnabled());
  }, []);

  useEffect(() => {
    let alive = true;
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.replace('/login');
        return;
      }

      const { data: m } = await supabase
        .from('members')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();

      if (!alive) return;

      if (!m) {
        router.replace('/register');
        return;
      }
      if (m.status === 'pending') {
        router.replace('/pending');
        return;
      }
      if (m.status === 'rejected') {
        await supabase.auth.signOut();
        router.replace('/login');
        return;
      }

      setMember(m);

      const sunKey = dateKey(nextSunday());
      const { data: ov } = await supabase
        .from('schedule_overrides')
        .select('*')
        .eq('event_date', sunKey)
        .maybeSingle();

      if (alive) {
        setSchedule({
          date: sunKey,
          time: ov?.start_time ? ethTime(ov.start_time) : '8:00 (14:00)',
          topic: ov?.topic || 'የእሁድ መደበኛ ትምህርትና መዝሙር',
          cancelled: Boolean(ov?.is_cancelled),
          note: ov?.note || '',
        });
        setLoading(false);
      }
    }
    load();
    return () => { alive = false; };
  }, [supabase, router]);

  async function toggleAlarm() {
    setAlarmMsg('');
    if (alarmOn) {
      await disableSundayAlarms();
      setAlarmOn(false);
      setAlarmMsg('የእሁድ ማስታወሻ ደወል ጠፍቷል።');
    } else {
      const res = await enableSundayAlarms();
      if (res.ok) setAlarmOn(true);
      setAlarmMsg(res.message);
    }
  }

  async function signOut() {
    await supabase.auth.signOut();
    router.push('/login');
  }

  if (loading || !member) {
    return (
      <div className="min-h-screen bg-[#0F2042] flex items-center justify-center text-[#D4AF37] font-bold">
        ውሉደ ያሬድ ዘ-ጃቴ በመጫን ላይ...
      </div>
    );
  }

  const isStaff = STAFF_ROLES.includes(member.role);

  return (
    <div className="min-h-screen bg-slate-50 pb-20 sm:pb-8">
      <header className="bg-[#0F2042] text-white border-b-2 border-[#D4AF37] sticky top-0 z-30 shadow-md">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/logo.jpeg"
              alt="ውሉደ ያሬድ ዘ-ጃቴ"
              className="w-11 h-11 rounded-full object-cover border-2 border-[#D4AF37] bg-white shrink-0"
            />
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-[#D4AF37] truncate">
                ውሉደ ያሬድ ዘ-ጃቴ
              </h1>
              <p className="text-xs text-slate-200 truncate">
                ሰላም፣ {member.full_name}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <nav className="hidden sm:flex items-center gap-2 text-xs font-semibold">
              <Link href="/questions" className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20">
                ጥያቄና መልስ
              </Link>
              <Link href="/quizzes" className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20">
                ፈተናዎች
              </Link>
              {isStaff && (
                <Link href="/admin/members" className="px-3 py-1.5 rounded-lg bg-[#D4AF37] text-[#0F2042]">
                  አስተዳዳሪ
                </Link>
              )}
            </nav>
            <button
              onClick={signOut}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#D4AF37]/60 text-[#D4AF37] hover:bg-[#D4AF37]/10"
            >
              ውጣ
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-5 space-y-5">
        {schedule && (
          <div className="rounded-2xl bg-[#0F2042] text-white p-4 border border-[#D4AF37]/50 shadow-sm space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[#D4AF37]">
                  ቀጣይ የእሁድ መርሐ ግብር ({schedule.date})
                </p>
                <p className="text-sm font-bold mt-0.5">
                  {schedule.cancelled ? '⚠️ መርሐ ግብሩ ተሰርዟል' : `${schedule.topic} — ${schedule.time}`}
                </p>
                {schedule.note && <p className="text-xs text-slate-300 mt-0.5">{schedule.note}</p>}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={toggleAlarm}
                  className={`px-3 py-2 rounded-xl text-xs font-bold border transition ${
                    alarmOn
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                      : 'bg-white/10 border-[#D4AF37]/50 text-[#D4AF37]'
                  }`}
                >
                  {alarmOn ? '🔔 የእሁድ ደወል በርቷል' : '🔕 የእሁድ ደወል አብራ'}
                </button>
                <Link
                  href="/quizzes"
                  className="inline-flex items-center justify-center px-3.5 py-2 rounded-xl bg-[#D4AF37] text-[#0F2042] text-xs font-bold shrink-0"
                >
                  የሳምንቱን ፈተና ውሰድ →
                </Link>
              </div>
            </div>
            {alarmMsg && <p className="text-xs text-[#D4AF37]">{alarmMsg}</p>}
          </div>
        )}

        {isStaff && (
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/posts" className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-[#0F2042] shadow-sm">
              + ትምህርት ጫን
            </Link>
            <Link href="/admin/quizzes" className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-[#0F2042] shadow-sm">
              + ፈተና አስተዳድር
            </Link>
            <Link href="/admin/members" className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-[#0F2042] shadow-sm">
              አባላት ({member.role})
            </Link>
            <Link href="/admin/schedule" className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-[#0F2042] shadow-sm">
              መርሐ ግብር
            </Link>
            <Link href="/admin/analytics" className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-[#0F2042] shadow-sm">
              ሪፖርት
            </Link>
          </div>
        )}

        <PostFeed userId={member.id} />
      </main>

      <nav className="sm:hidden fixed bottom-0 inset-x-0 bg-[#0F2042] border-t border-[#D4AF37]/60 text-white grid grid-cols-3 text-center py-2 z-40">
        <Link href="/" className="text-xs font-semibold text-[#D4AF37]">
          ዋና ገጽ
        </Link>
        <Link href="/questions" className="text-xs font-semibold text-slate-200">
          ጥያቄና መልስ
        </Link>
        <Link href="/quizzes" className="text-xs font-semibold text-slate-200">
          ፈተናዎች
        </Link>
      </nav>
    </div>
  );
}
