'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '../lib/supabase/client';
import { dateKey, ethTime, nextSunday } from '../lib/time';
import PostFeed from '../components/PostFeed';
import BottomNav from '../components/BottomNav';

const STAFF_ROLES = ['teacher', 'admin', 'main_admin'];

export default function HomePage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [member, setMember] = useState(null);
  const [schedule, setSchedule] = useState(null);
  const [loading, setLoading] = useState(true);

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

  if (loading || !member) {
    return (
      <div className="min-h-screen bg-[#0F2042] flex flex-col items-center justify-center gap-3">
        <img
          src="/logo.jpeg"
          alt="ውሉደ ያሬድ ዘ-ጃቴ"
          className="w-20 h-20 rounded-full object-cover border-2 border-[#D4AF37] animate-pulse bg-white"
        />
        <p className="text-[#D4AF37] font-bold text-sm">ውሉደ ያሬድ ዘ-ጃቴ...</p>
      </div>
    );
  }

  const isStaff = STAFF_ROLES.includes(member.role);

  return (
    <div
      className="min-h-screen bg-[#f6f4ee] pb-24"
      style={{
        backgroundImage:
          'radial-gradient(rgba(15, 32, 66, 0.06) 1px, transparent 1px), radial-gradient(rgba(212, 175, 55, 0.08) 1px, transparent 1px)',
        backgroundSize: '26px 26px',
        backgroundPosition: '0 0, 13px 13px',
      }}
    >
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
            {isStaff && (
              <Link
                href="/admin"
                className="px-3 py-1.5 rounded-xl bg-[#D4AF37] text-[#0F2042] text-xs font-bold shadow"
              >
                🛡️ አስተዳዳሪ
              </Link>
            )}
            <Link
              href="/profile"
              className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-white"
            >
              👤
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-5 space-y-5">
        {schedule && (
          <div className="rounded-2xl bg-[#0F2042] text-white p-4 border border-[#D4AF37]/60 shadow-md flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#D4AF37]">
                📅 ቀጣይ የእሁድ መርሐ ግብር ({schedule.date})
              </p>
              <p className="text-sm font-bold mt-0.5">
                {schedule.cancelled ? '⚠️ መርሐ ግብሩ ተሰርዟል' : `${schedule.topic} — ${schedule.time}`}
              </p>
              {schedule.note && <p className="text-xs text-slate-300 mt-0.5">{schedule.note}</p>}
            </div>
            <Link
              href="/quizzes"
              className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-[#D4AF37] text-[#0F2042] text-xs font-bold shrink-0 shadow"
            >
              የሳምንቱን ፈተና ውሰድ →
            </Link>
          </div>
        )}

        <PostFeed userId={member.id} />
      </main>

      <BottomNav isStaff={isStaff} />
    </div>
  );
}
