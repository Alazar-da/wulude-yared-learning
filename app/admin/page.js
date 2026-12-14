'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '../../lib/supabase/client';
import BottomNav from '../../components/BottomNav';

const STAFF_ROLES = ['teacher', 'admin', 'main_admin'];

export default function AdminHubPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [member, setMember] = useState(null);
  const [stats, setStats] = useState({ total: 0, approved: 0, posts: 0 });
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
        .select('id, full_name, role')
        .eq('id', user.id)
        .maybeSingle();

      if (!alive) return;
      if (!m || !STAFF_ROLES.includes(m.role)) {
        router.replace('/');
        return;
      }
      setMember(m);

      const [{ count: total }, { count: approved }, { count: posts }] = await Promise.all([
        supabase.from('members').select('*', { count: 'exact', head: true }),
        supabase.from('members').select('*', { count: 'exact', head: true }).eq('status', 'approved'),
        supabase.from('posts').select('*', { count: 'exact', head: true }),
      ]);

      if (alive) {
        setStats({ total: total || 0, approved: approved || 0, posts: posts || 0 });
        setLoading(false);
      }
    }
    load();
    return () => { alive = false; };
  }, [supabase, router]);

  if (loading || !member) {
    return (
      <div className="min-h-screen bg-[#0F2042] flex items-center justify-center text-[#D4AF37] font-bold">
        በመጫን ላይ...
      </div>
    );
  }

  const cards = [
    {
      href: '/admin/analytics',
      icon: '📊',
      title: 'አናሌቲክስ እና ሪፖርት',
      desc: 'የተመዘገቡ አባላት ብዛት፣ ትምህርት ደረጃ እና ተሳትፎ',
    },
    {
      href: '/admin/members',
      icon: '👥',
      title: 'የአባላት አስተዳደር',
      desc: 'አባላትን ማጽደቅ፣ ዲቁና ማረጋገጥ እና ሥልጣን መስጠት',
    },
    {
      href: '/admin/posts',
      icon: '📤',
      title: 'ትምህርት እና ፖስተር ጫን',
      desc: 'የድምፅ ትምህርት፣ ቪዲዮ፣ PDF እና ፖስተር መልቀቅ',
    },
    {
      href: '/admin/quizzes',
      icon: '📝',
      title: 'ፈተና አስተዳድር',
      desc: 'ሳምንታዊ ፈተናዎችን መፍጠር እና ማስተካከል',
    },
    {
      href: '/admin/schedule',
      icon: '📅',
      title: 'የእሁድ መርሐ ግብር',
      desc: 'የእሁድ ትምህርት ሰዓትና ርዕስ ማስተካከል',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      <header className="bg-[#0F2042] text-white border-b-2 border-[#D4AF37] sticky top-0 z-30">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => router.back()}
              className="px-2.5 py-1 rounded-lg bg-white/10 text-[#D4AF37] font-bold text-sm"
            >
              ←
            </button>
            <div>
              <h1 className="text-base font-bold text-[#D4AF37]">የአስተዳዳሪ ማዕከል</h1>
              <p className="text-[11px] text-slate-300">{member.full_name} ({member.role})</p>
            </div>
          </div>
          <img
            src="/logo.jpeg"
            alt="ውሉደ ያሬድ ዘ-ጃቴ"
            className="w-9 h-9 rounded-full object-cover border border-[#D4AF37] bg-white"
          />
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-5 space-y-5">
        <div className="grid grid-cols-3 gap-2.5">
          <div className="bg-[#0F2042] text-white rounded-2xl p-3 text-center border border-[#D4AF37]/50">
            <p className="text-xl font-bold text-[#D4AF37]">{stats.total}</p>
            <p className="text-[11px] text-slate-200 mt-0.5">ጠቅላላ ተመዝጋቢ</p>
          </div>
          <div className="bg-[#0F2042] text-white rounded-2xl p-3 text-center border border-[#D4AF37]/50">
            <p className="text-xl font-bold text-[#D4AF37]">{stats.approved}</p>
            <p className="text-[11px] text-slate-200 mt-0.5">የጸደቁ አባላት</p>
          </div>
          <div className="bg-[#0F2042] text-white rounded-2xl p-3 text-center border border-[#D4AF37]/50">
            <p className="text-xl font-bold text-[#D4AF37]">{stats.posts}</p>
            <p className="text-[11px] text-slate-200 mt-0.5">የተጫኑ ትምህርቶች</p>
          </div>
        </div>

        <div className="space-y-3">
          {cards.map((c) => (
            <Link
              key={c.href}
              href={c.href}
              className="flex items-center gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm hover:border-[#D4AF37] transition"
            >
              <div className="w-12 h-12 rounded-xl bg-[#0F2042] text-2xl flex items-center justify-center shrink-0">
                {c.icon}
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-sm font-bold text-[#0F2042]">{c.title}</h2>
                <p className="text-xs text-slate-500 mt-0.5">{c.desc}</p>
              </div>
              <span className="text-slate-400 font-bold">→</span>
            </Link>
          ))}
        </div>
      </main>

      <BottomNav isStaff={true} />
    </div>
  );
}
