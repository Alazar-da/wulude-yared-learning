'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '../lib/supabase/client';
import { loadCache, saveCache } from '../lib/offlineCache';
import {
  formatEthiopianDate,
  formatEthiopianTime,
  getNextSundayIso,
} from '../lib/ethiopianDate';
import PostFeed from '../components/PostFeed';
import BottomNav from '../components/BottomNav';

export default function HomePage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();

  const [member, setMember] = useState(() => loadCache('home_member', null));
  const [posts, setPosts] = useState(() => loadCache('home_posts', []));
  const [nextSchedule, setNextSchedule] = useState(() => loadCache('home_schedule', null));
  const [pendingCount, setPendingCount] = useState(() => loadCache('home_pending_count', 0));
  const [booting, setBooting] = useState(() => !loadCache('home_member', null));

  useEffect(() => {
    let active = true;

    (async () => {
      if (typeof window !== 'undefined' && !window.navigator.onLine) {
        if (active) setBooting(false);
        return;
      }

      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          if (active) router.replace('/login');
          return;
        }

        const { data: m } = await supabase
          .from('members')
          .select('*')
          .eq('id', user.id)
          .maybeSingle();

        if (!m) {
          if (active) router.replace('/register');
          return;
        }
        if (m.status === 'rejected') {
          await supabase.auth.signOut();
          if (active) router.replace('/login');
          return;
        }

        if (active) {
          setMember(m);
          saveCache('home_member', m);
          setBooting(false);
        }

        const todayIso = new Date().toISOString().slice(0, 10);

        const [postsRes, schedRes] = await Promise.all([
          supabase
            .from('posts')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(40),
          supabase
            .from('schedule_changes')
            .select('*')
            .gte('lesson_date', todayIso)
            .order('lesson_date', { ascending: true })
            .limit(1)
            .maybeSingle(),
        ]);

        if (active && postsRes.data) {
          setPosts(postsRes.data);
          saveCache('home_posts', postsRes.data);
        }

        if (active && schedRes.data) {
          setNextSchedule(schedRes.data);
          saveCache('home_schedule', schedRes.data);
        }

        const staff = ['admin', 'main_admin', 'staff', 'teacher'].includes(m.role);
        if (staff) {
          const { count } = await supabase
            .from('members')
            .select('id', { count: 'exact', head: true })
            .eq('status', 'pending');
          if (active && typeof count === 'number') {
            setPendingCount(count);
            saveCache('home_pending_count', count);
          }
        }
      } catch {
        if (active) setBooting(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [supabase, router]);

  if (booting) {
    return (
      <div className="min-h-screen bg-[#0F2042] flex flex-col items-center justify-center p-6 text-center">
        <img
          src="/logo.jpeg"
          alt="ውሉደ ያሬድ ዘ-ጃቴ"
          className="w-20 h-20 rounded-full border-2 border-[#D4AF37] shadow-lg animate-pulse"
        />
        <p className="mt-3 text-sm font-bold text-[#D4AF37]">ውሉደ ያሬድ ዘ-ጃቴ</p>
      </div>
    );
  }

  const isStaff = ['admin', 'main_admin', 'staff', 'teacher'].includes(member?.role);
  const sundayIso = nextSchedule?.lesson_date || getNextSundayIso();
  const ethSundayDate = formatEthiopianDate(sundayIso, true);
  const ethSundayTime = formatEthiopianTime(nextSchedule?.start_time || '07:30:00');

  return (
    <div
      className="min-h-screen pb-24"
      style={{
        backgroundColor: '#f6f4ee',
        backgroundImage:
          'radial-gradient(rgba(15, 32, 66, 0.05) 1px, transparent 1px), radial-gradient(rgba(212, 175, 55, 0.08) 1px, transparent 1px)',
        backgroundSize: '28px 28px',
        backgroundPosition: '0 0, 14px 14px',
      }}
    >
      {/* Top Brand Header */}
      <header className="bg-[#0F2042] text-white border-b-2 border-[#D4AF37] shadow">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/logo.jpeg"
              alt="ውሉደ ያሬድ ዘ-ጃቴ"
              className="w-11 h-11 rounded-full object-cover border-2 border-[#D4AF37] shrink-0 bg-white"
            />
            <div className="min-w-0">
              <h1 className="text-base font-bold text-[#D4AF37] truncate">
                ውሉደ ያሬድ ዘ-ጃቴ
              </h1>
              <p className="text-[11px] text-slate-300 truncate">
                ሰላም {member?.full_name || 'አባል'}
              </p>
            </div>
          </div>

          <Link
            href="/schedule"
            className="px-3 py-1.5 rounded-xl bg-white/10 border border-[#D4AF37]/50 text-[#D4AF37] text-xs font-bold shrink-0"
          >
            📅 መርሐ ግብር
          </Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto p-4 space-y-4">
        {/* ለአስተዳዳሪ፡ አዲስ ማጽደቂያ ማሳወቂያ */}
        {isStaff && pendingCount > 0 && (
          <Link
            href="/admin/members"
            className="block rounded-2xl bg-amber-50 border-2 border-amber-400 p-3.5 shadow-sm hover:bg-amber-100 transition"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="text-xl">🔔</span>
                <div>
                  <p className="text-sm font-bold text-amber-900">
                    {pendingCount} አዲስ አባል(ት) ማጽደቅ ይጠብቃሉ
                  </p>
                  <p className="text-xs text-amber-800">
                    ሙሉ ስማቸውንና ፕሮፋይላቸውን አይተው ለማጽደቅ ይጫኑ →
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-amber-600 text-white text-xs font-bold">
                {pendingCount}
              </span>
            </div>
          </Link>
        )}

        {/* ገና ላልጸደቀ አባል ማሳወቂያ */}
        {member?.status === 'pending' && (
          <div className="rounded-2xl bg-[#0F2042]/5 border border-[#D4AF37] p-3 text-xs text-[#0F2042]">
            ⏳ <b>አካውንትዎ በአስተዳዳሪ እየታየ ነው፦</b> አሁን ዋና ገጽ፣ መርሐ ግብር እና መወያያ መጠቀም ይችላሉ፤ ሲጸድቅልዎ ሙሉ ፈተናዎች ይከፈታሉ።
          </div>
        )}

        {/* የቀጣይ እሁድ መርሐ ግብር (በኢትዮጵያ አቆጣጠር) */}
        <Link
          href="/schedule"
          className="block rounded-2xl bg-white border-2 border-[#0F2042]/15 p-3.5 shadow-sm hover:border-[#D4AF37] transition"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold text-[#D4AF37] uppercase">
                🗓️ የቀጣይ እሑድ መርሐ ግብር
              </p>
              <p className="text-sm font-bold text-[#0F2042] mt-0.5">
                {ethSundayDate} • {ethSundayTime}
              </p>
              {nextSchedule?.note && (
                <p className="text-xs text-slate-600 mt-0.5 line-clamp-1">
                  {nextSchedule.note}
                </p>
              )}
            </div>
            <span className="text-xs font-bold text-[#0F2042] bg-slate-100 px-2.5 py-1 rounded-lg shrink-0">
              ዝርዝር →
            </span>
          </div>
        </Link>

        {/* ራሱ የሚዞር ፖስተር እና የልጥፎች ዝርዝር */}
        <PostFeed
          posts={posts}
          isStaff={isStaff}
          onDeleted={(id) => {
            const next = posts.filter((p) => p.id !== id);
            setPosts(next);
            saveCache('home_posts', next);
          }}
        />
      </main>

      <BottomNav isStaff={isStaff} />
    </div>
  );
}
