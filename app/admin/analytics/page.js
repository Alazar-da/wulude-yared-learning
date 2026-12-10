'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '../../../lib/supabase/client';
import { dateKey, nextSunday, ethTime, trimTime } from '../../../lib/time';
import { KIND_LABEL } from '../../../lib/media';

export default function AdminAnalyticsPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [ready, setReady] = useState(false);

  const [members, setMembers] = useState([]);
  const [posts, setPosts] = useState([]);
  const [views, setViews] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [openPostId, setOpenPostId] = useState(null);

  const [lessonDate, setLessonDate] = useState(() => dateKey(nextSunday()));
  const [startTime, setStartTime] = useState('14:00');
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function loadAll() {
    const [mRes, pRes, vRes, sRes] = await Promise.all([
      supabase.from('members_public').select('id, full_name, parish, is_ordained'),
      supabase.from('posts').select('id, title, kind, created_at').order('created_at', { ascending: false }).limit(25),
      supabase.from('post_views').select('post_id, member_id'),
      supabase.from('schedule_changes').select('*').order('lesson_date', { ascending: true }).limit(10),
    ]);
    if (mRes.data) setMembers(mRes.data);
    if (pRes.data) setPosts(pRes.data);
    if (vRes.data) setViews(vRes.data);
    if (sRes.data) setSchedules(sRes.data);
  }

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return router.replace('/login');

      const { data: me } = await supabase.from('members').select('role, status').eq('id', user.id).maybeSingle();
      if (!me || me.status !== 'approved' || !['admin', 'main_admin'].includes(me.role)) {
        return router.replace('/');
      }
      setReady(true);
      loadAll();
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function saveSchedule(e) {
    e.preventDefault();
    setErr('');
    setMsg('');
    const { error: upErr } = await supabase
      .from('schedule_changes')
      .upsert({ lesson_date: lessonDate, start_time: startTime, note: note.trim() || null }, { onConflict: 'lesson_date' });
    if (upErr) return setErr(upErr.message);
    setNote('');
    setMsg('የሰዓት ለውጡ ተቀምጧል!');
    loadAll();
  }

  async function deleteSchedule(d) {
    await supabase.from('schedule_changes').delete().eq('lesson_date', d);
    setSchedules((list) => list.filter((s) => s.lesson_date !== d));
  }

  if (!ready) return <main className="p-6">በመጫን ላይ...</main>;

  // በደብር ብዛት
  const parishCounts = Object.entries(
    members.reduce((acc, m) => {
      acc[m.parish] = (acc[m.parish] || 0) + 1;
      return acc;
    }, {})
  ).sort((a, b) => b[1] - a[1]);

  return (
    <main className="min-h-screen bg-amber-50 p-4">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-amber-900">Analytics እና የሰዓት ለውጥ</h1>
          <Link href="/" className="text-sm text-amber-800 underline">← ወደ ዋናው ገጽ</Link>
        </div>

        {/* 1. የአንድ ቀን የሰዓት ለውጥ */}
        <section className="bg-white rounded-xl shadow p-5 space-y-3">
          <h2 className="font-bold text-amber-900">የአንድ ቀን የሰዓት ለውጥ (መደበኛው እሁድ 8:00 / 14:00)</h2>
          <form onSubmit={saveSchedule} className="grid sm:grid-cols-3 gap-2">
            <input type="date" required value={lessonDate} onChange={(e) => setLessonDate(e.target.value)}
              className="border rounded-lg p-2.5 text-sm" />
            <input type="time" required value={startTime} onChange={(e) => setStartTime(e.target.value)}
              className="border rounded-lg p-2.5 text-sm" />
            <input placeholder="ማስታወሻ (አማራጭ)" value={note} onChange={(e) => setNote(e.target.value)}
              className="border rounded-lg p-2.5 text-sm" />
            <button className="sm:col-span-3 bg-amber-800 text-white rounded-lg p-2.5 text-sm font-semibold">
              የሰዓት ለውጡን አስቀምጥ
            </button>
          </form>
          {err && <p className="text-red-600 text-sm">{err}</p>}
          {msg && <p className="text-green-700 text-sm">{msg}</p>}

          {schedules.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t">
              {schedules.map((s) => (
                <div key={s.lesson_date} className="flex items-center justify-between text-sm bg-amber-50 rounded p-2">
                  <span>
                    <b>{s.lesson_date}</b> — {ethTime(trimTime(s.start_time))}
                    {s.note ? ` (${s.note})` : ''}
                  </span>
                  <button onClick={() => deleteSchedule(s.lesson_date)} className="text-xs text-red-700 underline">
                    ሰርዝ
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 2. በደብር የአባላት ብዛት */}
        <section className="bg-white rounded-xl shadow p-5 space-y-2">
          <h2 className="font-bold text-amber-900">የጸደቁ አባላት በደብር (ጠቅላላ፦ {members.length})</h2>
          {parishCounts.length === 0 ? (
            <p className="text-sm text-gray-500">ገና አባላት የሉም።</p>
          ) : (
            <ul className="grid sm:grid-cols-2 gap-2 text-sm">
              {parishCounts.map(([parish, count]) => (
                <li key={parish} className="flex justify-between bg-amber-50 rounded-lg px-3 py-2">
                  <span>{parish}</span>
                  <b>{count}</b>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 3. የፖስቶች እይታ */}
        <section className="bg-white rounded-xl shadow p-5 space-y-3">
          <h2 className="font-bold text-amber-900">የፖስቶች እይታ (ማን አየ / ማን ቀረ?)</h2>
          {posts.length === 0 && <p className="text-sm text-gray-500">ገና ፖስት የለም።</p>}
          {posts.map((p) => {
            const seenIds = new Set(views.filter((v) => v.post_id === p.id).map((v) => v.member_id));
            const seenList = members.filter((m) => seenIds.has(m.id));
            const unseenList = members.filter((m) => !seenIds.has(m.id));
            const open = openPostId === p.id;
            return (
              <div key={p.id} className="border rounded-lg p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-sm">{p.title}</p>
                    <p className="text-xs text-gray-500">{KIND_LABEL[p.kind]} · ያዩት፦ {seenList.length} / {members.length}</p>
                  </div>
                  <button onClick={() => setOpenPostId(open ? null : p.id)} className="text-xs text-amber-800 underline">
                    {open ? 'ዝጋ' : 'ዝርዝር እይ'}
                  </button>
                </div>
                {open && (
                  <div className="grid sm:grid-cols-2 gap-3 text-xs pt-2 border-t">
                    <div>
                      <p className="font-semibold text-green-800 mb-1">✓ ያዩት ({seenList.length})</p>
                      <ul className="space-y-0.5 text-gray-700">
                        {seenList.map((m) => <li key={m.id}>{m.full_name} ({m.parish})</li>)}
                      </ul>
                    </div>
                    <div>
                      <p className="font-semibold text-amber-900 mb-1">⏳ ገና ያላዩ ({unseenList.length})</p>
                      <ul className="space-y-0.5 text-gray-600">
                        {unseenList.map((m) => <li key={m.id}>{m.full_name} ({m.parish})</li>)}
                      </ul>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </section>
      </div>
    </main>
  );
}
