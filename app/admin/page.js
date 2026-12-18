'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '../../lib/api/client';
import PageHeader from '../../components/PageHeader';
import BottomNav from '../../components/BottomNav';

export default function AdminHubPage() {
  const api = useMemo(() => createClient(), []);
  const router = useRouter();

  const [stats, setStats] = useState({ pending: 0, total: 0, posts: 0, quizzes: 0 });
  const [role, setRole] = useState('');

  useEffect(() => {
    (async () => {
      const { data: { user } } = await api.auth.getUser();
      if (!user) {
        router.replace('/login');
        return;
      }
      const { data: me } = await api
        .from('members')
        .select('role')
        .eq('id', user.id)
        .maybeSingle();

      if (!me || !['admin', 'main_admin', 'staff', 'teacher'].includes(me.role)) {
        router.replace('/');
        return;
      }
      setRole(me.role);

      const [pendRes, totRes, postRes, quizRes] = await Promise.all([
        api.from('members').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
        api.from('members').select('id', { count: 'exact', head: true }),
        api.from('posts').select('id', { count: 'exact', head: true }),
        api.from('quizzes').select('id', { count: 'exact', head: true }),
      ]);

      setStats({
        pending: pendRes.count || 0,
        total: totRes.count || 0,
        posts: postRes.count || 0,
        quizzes: quizRes.count || 0,
      });
    })();
  }, [api, router]);

  const cards = [
    {
      href: '/admin/members',
      icon: '👥',
      title: 'የአባላት ማጽደቂያ',
      desc: 'አዲስ ተመዝጋቢዎችን ይመልከቱና ያጽድቁ',
      badge: stats.pending > 0 ? `${stats.pending} አዲስ` : null,
    },
    {
      href: '/admin/gatherings',
      icon: '📅',
      title: 'ስብሰባዎች እና መገኘት',
      desc: 'ስብሰባ ይፍጠሩ (ቀን፣ ምስል፣ መግለጫ) እና መገኘትን ይመዝግቡ',
      badge: null,
    },
    {
      href: '/admin/posts',
      icon: '📢',
      title: 'አዲስ ልጥፍ / ፖስተር / ድምፅ',
      desc: 'ፖስተር፣ ፎቶ ወይም የድምፅ ትምህርት ይልቀቁ',
      badge: `${stats.posts}`,
    },
    {
      href: '/admin/quizzes',
      icon: '📝',
      title: 'ፈተና መፍጠሪያ',
      desc: 'ምርጫ፣ እውነት/ሐሰት እና አጭር መልስ ያዘጋጁ',
      badge: `${stats.quizzes}`,
    },
    {
      href: '/admin/analytics',
      icon: '📊',
      title: 'የማኅበሩ ትንታኔ (Analytics)',
      desc: 'የአባላት ስብጥር፣ ተሰጥኦ እና እንቅስቃሴ',
      badge: `${stats.total} አባላት`,
    },
    {
      href: '/schedule',
      icon: '🗓️',
      title: 'የመርሐ ግብር ማስተካከያ',
      desc: 'የእሑድ ሰዓታት እና ልዩ መርሐ ግብሮችን ይጨምሩ',
      badge: null,
    },
    {
      href: '/questions',
      icon: '❓',
      title: 'ጥያቄዎችን መመለሻ',
      desc: 'ከአባላት የቀረቡ ጥያቄዎችን ይመልሱ',
      badge: null,
    },
  ];

  return (
    <div className="min-h-screen bg-[#f6f4ee] pb-24">
      <PageHeader
        title="የአስተዳዳሪ ማዕከል (Admin Hub)"
        subtitle={role ? `ሚና፡ ${role}` : 'የማኅበሩ አስተዳደር'}
      />

      <main className="max-w-3xl mx-auto p-4 space-y-3">
        {cards.map((c) => (
          <Link
            key={c.href}
            href={c.href}
            className="flex items-center justify-between gap-3 bg-white rounded-2xl border-2 border-[#D4AF37]/40 p-4 shadow-sm hover:border-[#0F2042] transition"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-[#0F2042] text-[#D4AF37] flex items-center justify-center text-xl shrink-0">
                {c.icon}
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-[#0F2042]">{c.title}</h2>
                <p className="text-xs text-slate-600 truncate">{c.desc}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {c.badge && (
                <span className="px-2.5 py-1 rounded-full bg-[#D4AF37]/25 text-[#0F2042] text-xs font-bold">
                  {c.badge}
                </span>
              )}
              <span className="text-slate-400 font-bold">→</span>
            </div>
          </Link>
        ))}
      </main>

      <BottomNav isStaff={true} />
    </div>
  );
}
