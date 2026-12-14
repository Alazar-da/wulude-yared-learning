'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../../lib/supabase/client';
import { formatEthiopianDate } from '../../../lib/ethiopianDate';
import PageHeader from '../../../components/PageHeader';
import BottomNav from '../../../components/BottomNav';

function countBy(items, getKey) {
  const map = {};
  items.forEach((item) => {
    const raw = getKey(item);
    const key = raw && String(raw).trim() ? String(raw).trim() : 'አልተገለጸም';
    map[key] = (map[key] || 0) + 1;
  });
  return Object.entries(map).sort((a, b) => b[1] - a[1]);
}

export default function AdminAnalyticsPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [members, setMembers] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [quizzesMap, setQuizzesMap] = useState({});
  const [counts, setCounts] = useState({
    posts: 0,
    quizzes: 0,
    attempts: 0,
    questions: 0,
    chats: 0,
    views: 0,
  });

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.replace('/login');
        return;
      }
      const { data: me } = await supabase
        .from('members')
        .select('role')
        .eq('id', user.id)
        .maybeSingle();

      if (!me || !['admin', 'main_admin', 'staff', 'teacher'].includes(me.role)) {
        router.replace('/');
        return;
      }

      const [mRes, pRes, qRes, aRes, qaRes, cRes, vRes] = await Promise.all([
        supabase.from('members').select('*').order('created_at', { ascending: false }),
        supabase.from('posts').select('id', { count: 'exact', head: true }),
        supabase.from('quizzes').select('id, title'),
        supabase.from('quiz_attempts').select('*').order('created_at', { ascending: false }).limit(30),
        supabase.from('questions').select('id', { count: 'exact', head: true }),
        supabase.from('chat_messages').select('id', { count: 'exact', head: true }),
        supabase.from('post_views').select('post_id', { count: 'exact', head: true }),
      ]);

      if (mRes.data) setMembers(mRes.data);
      if (aRes.data) setAttempts(aRes.data);
      const qMap = {};
      (qRes.data || []).forEach((qz) => {
        qMap[qz.id] = qz.title;
      });
      setQuizzesMap(qMap);

      setCounts({
        posts: pRes.count || 0,
        quizzes: (qRes.data || []).length,
        attempts: (aRes.data || []).length,
        questions: qaRes.count || 0,
        chats: cRes.count || 0,
        views: vRes.count || 0,
      });
      setLoading(false);
    })();
  }, [supabase, router]);

  const memberById = useMemo(() => {
    const map = {};
    members.forEach((m) => {
      map[m.id] = m;
    });
    return map;
  }, [members]);

  const approved = members.filter((m) => m.status === 'approved').length;
  const pending = members.filter((m) => m.status === 'pending').length;
  const ordained = members.filter((m) => m.is_ordained).length;
  const students = members.filter((m) => m.status_type === 'student' || !m.employed).length;
  const workers = members.filter((m) => m.status_type === 'worker' || m.employed).length;
  const adults = members.filter((m) => (m.age ?? 0) >= 18).length;
  const sundaySchool = members.filter((m) => m.is_sunday_school).length;

  const workBreakdown = useMemo(
    () =>
      countBy(
        members.filter((m) => m.status_type === 'worker' || m.employed),
        (m) => m.work_field
      ),
    [members]
  );

  const talentBreakdown = useMemo(
    () => countBy(members, (m) => m.talent || m.interests),
    [members]
  );

  const abinetBreakdown = useMemo(
    () => countBy(members, (m) => m.abinet_school),
    [members]
  );

  return (
    <div className="min-h-screen bg-[#f6f4ee] pb-24">
      <PageHeader
        title="የማኅበሩ ትንታኔ (Analytics)"
        subtitle="የአባላት ስብጥር፣ የፈተና ተሳትፎ እና እንቅስቃሴ"
        fallbackHref="/admin"
      />

      <main className="max-w-3xl mx-auto p-4 space-y-4">
        {loading ? (
          <div className="bg-white rounded-2xl p-6 text-center text-sm text-slate-500">
            መረጃ በመሰብሰብ ላይ...
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[
                { label: 'ጠቅላላ አባላት', value: members.length, color: 'bg-[#0F2042] text-[#D4AF37]' },
                { label: 'የጸደቁ', value: approved, color: 'bg-emerald-50 text-emerald-800 border border-emerald-200' },
                { label: 'ማጽደቂያ የሚጠብቁ', value: pending, color: 'bg-amber-50 text-amber-800 border border-amber-200' },
                { label: 'ዲቁና / ክህነት', value: ordained, color: 'bg-white text-[#0F2042] border border-[#D4AF37]' },
              ].map((card) => (
                <div key={card.label} className={`rounded-2xl p-3.5 shadow-sm ${card.color}`}>
                  <div className="text-2xl font-extrabold">{card.value}</div>
                  <div className="text-[11px] font-semibold mt-0.5">{card.label}</div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="bg-white rounded-2xl p-3 border border-slate-200">
                <div className="text-lg font-bold text-[#0F2042]">{students}</div>
                <div className="text-[11px] text-slate-600">🎓 ተማሪዎች</div>
              </div>
              <div className="bg-white rounded-2xl p-3 border border-slate-200">
                <div className="text-lg font-bold text-[#0F2042]">{workers}</div>
                <div className="text-[11px] text-slate-600">💼 ሠራተኞች</div>
              </div>
              <div className="bg-white rounded-2xl p-3 border border-slate-200">
                <div className="text-lg font-bold text-[#0F2042]">{adults}</div>
                <div className="text-[11px] text-slate-600">🪪 18+ ዓመት</div>
              </div>
              <div className="bg-white rounded-2xl p-3 border border-slate-200">
                <div className="text-lg font-bold text-[#0F2042]">{sundaySchool}</div>
                <div className="text-[11px] text-slate-600">⛪ ሰንበት ተማሪ</div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <h2 className="text-sm font-bold text-[#0F2042] mb-2">
                📊 የመተግበሪያ እንቅስቃሴ
              </h2>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center text-xs">
                <div className="p-2 rounded-xl bg-slate-50">
                  <b className="text-base block text-[#0F2042]">{counts.posts}</b>ልጥፎች
                </div>
                <div className="p-2 rounded-xl bg-slate-50">
                  <b className="text-base block text-[#0F2042]">{counts.views}</b>እይታዎች
                </div>
                <div className="p-2 rounded-xl bg-slate-50">
                  <b className="text-base block text-[#0F2042]">{counts.quizzes}</b>ፈተናዎች
                </div>
                <div className="p-2 rounded-xl bg-slate-50">
                  <b className="text-base block text-[#0F2042]">{counts.attempts}</b>የተፈተኑ
                </div>
                <div className="p-2 rounded-xl bg-slate-50">
                  <b className="text-base block text-[#0F2042]">{counts.questions}</b>ጥያቄዎች
                </div>
                <div className="p-2 rounded-xl bg-slate-50">
                  <b className="text-base block text-[#0F2042]">{counts.chats}</b>መወያያዎች
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                <h3 className="text-xs font-bold text-[#0F2042] mb-2">💼 የሥራ ዘርፎች</h3>
                <ul className="space-y-1.5 text-xs">
                  {workBreakdown.slice(0, 6).map(([k, v]) => (
                    <li key={k} className="flex justify-between">
                      <span className="text-slate-700 truncate pr-2">{k}</span>
                      <b className="text-[#0F2042]">{v}</b>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                <h3 className="text-xs font-bold text-[#0F2042] mb-2">✨ ልዩ ተሰጥኦዎች</h3>
                <ul className="space-y-1.5 text-xs">
                  {talentBreakdown.slice(0, 6).map(([k, v]) => (
                    <li key={k} className="flex justify-between">
                      <span className="text-slate-700 truncate pr-2">{k}</span>
                      <b className="text-[#0F2042]">{v}</b>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                <h3 className="text-xs font-bold text-[#0F2042] mb-2">📖 4ቱ የአብነት ቤቶች</h3>
                <ul className="space-y-1.5 text-xs">
                  {abinetBreakdown.slice(0, 6).map(([k, v]) => (
                    <li key={k} className="flex justify-between">
                      <span className="text-slate-700 truncate pr-2">{k}</span>
                      <b className="text-[#0F2042]">{v}</b>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* የፈተና ተሳትፎ እና ውጤቶች */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm overflow-x-auto">
              <h3 className="text-sm font-bold text-[#0F2042] mb-2">
                📝 ፈተና የሰሩ አባላት ({attempts.length})
              </h3>
              {attempts.length === 0 ? (
                <p className="text-xs text-slate-500">ገና ፈተና የሰራ አባል የለም።</p>
              ) : (
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b text-slate-500">
                      <th className="py-2 pr-2">አባል</th>
                      <th className="py-2 pr-2">ፈተና</th>
                      <th className="py-2 pr-2">ውጤት</th>
                      <th className="py-2">ቀን</th>
                    </tr>
                  </thead>
                  <tbody>
                    {attempts.map((a) => (
                      <tr key={a.id} className="border-b last:border-0">
                        <td className="py-2 pr-2 font-semibold text-[#0F2042]">
                          {memberById[a.member_id]?.full_name || 'አባል'}
                        </td>
                        <td className="py-2 pr-2 text-slate-700">
                          {quizzesMap[a.quiz_id] || `ፈተና #${a.quiz_id}`}
                        </td>
                        <td className="py-2 pr-2 font-bold text-emerald-700">
                          {a.score} / {a.total}
                        </td>
                        <td className="py-2 text-slate-500">
                          {formatEthiopianDate(a.created_at, false)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm overflow-x-auto">
              <h3 className="text-sm font-bold text-[#0F2042] mb-2">
                👥 የአባላት ዝርዝር (ማን ምን አስገብቷል)
              </h3>
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b text-slate-500">
                    <th className="py-2 pr-2">ሙሉ ስም</th>
                    <th className="py-2 pr-2">ሁኔታ</th>
                    <th className="py-2 pr-2">ዘርፍ / ክፍል</th>
                    <th className="py-2">ተሰጥኦ</th>
                  </tr>
                </thead>
                <tbody>
                  {members.slice(0, 25).map((m) => (
                    <tr key={m.id} className="border-b last:border-0">
                      <td className="py-2 pr-2 font-semibold text-[#0F2042]">{m.full_name}</td>
                      <td className="py-2 pr-2">
                        {m.status === 'approved' ? '✅' : m.status === 'pending' ? '⏳' : '🚫'}
                      </td>
                      <td className="py-2 pr-2 text-slate-700">
                        {m.status_type === 'worker' || m.employed
                          ? m.work_field || 'ሠራተኛ'
                          : m.school_level || 'ተማሪ'}
                      </td>
                      <td className="py-2 text-slate-600">{m.talent || m.interests || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </main>

      <BottomNav isStaff={true} />
    </div>
  );
}
