'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '../../lib/supabase/client';
import { uploadMedia } from '../../lib/media';
import MediaView from '../../components/MediaView';

export default function QuestionsPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [userId, setUserId] = useState(null);
  const [role, setRole] = useState('member');
  const [ready, setReady] = useState(false);

  const [questions, setQuestions] = useState([]);
  const [names, setNames] = useState({});

  const [body, setBody] = useState('');
  const [file, setFile] = useState(null);
  const [anonymous, setAnonymous] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  // ለመምህራን መልስ መስጫ state
  const [replyText, setReplyText] = useState({});
  const [replyFile, setReplyFile] = useState({});
  const [savingId, setSavingId] = useState(null);

  async function loadQuestions() {
    const { data, error: qErr } = await supabase
      .from('questions')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);
    if (qErr || !data) return;
    setQuestions(data);

    const ids = [...new Set(data.flatMap((q) => [q.asker_id, q.answered_by]).filter(Boolean))];
    if (ids.length) {
      const { data: m } = await supabase.from('members_public').select('id, full_name').in('id', ids);
      if (m) setNames(Object.fromEntries(m.map((x) => [x.id, x.full_name])));
    }
  }

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return router.replace('/login');

      const { data: me } = await supabase.from('members').select('status, role').eq('id', user.id).maybeSingle();
      if (!me) return router.replace('/register');
      if (me.status !== 'approved') return router.replace('/pending');

      setUserId(user.id);
      setRole(me.role);
      setReady(true);
      loadQuestions();
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function submitQuestion(e) {
    e.preventDefault();
    setErr('');
    setMsg('');
    if (!body.trim() && !file) return setErr('ጥያቄዎን በጽሑፍ ወይም በፋይል ያስገቡ።');

    setBusy(true);
    try {
      let file_path = null;
      if (file) file_path = await uploadMedia(supabase, file, 'questions');

      const { error: insErr } = await supabase.from('questions').insert({
        asker_id: anonymous ? null : userId,
        body: body.trim() || null,
        file_path,
        approved: false,
      });
      if (insErr) throw insErr;

      setBody('');
      setFile(null);
      setAnonymous(false);
      e.target.reset();
      setMsg('ጥያቄዎ ተልኳል፤ መምህር ሲመልስና ሲያጸድቀው ለሁሉም ይታያል።');
      loadQuestions();
    } catch (ex) {
      setErr(ex.message || 'ጥያቄውን መላክ አልተቻለም።');
    } finally {
      setBusy(false);
    }
  }

  async function saveAnswer(q, approveNow) {
    setSavingId(q.id);
    setErr('');
    try {
      let answer_file_path = q.answer_file_path || null;
      if (replyFile[q.id]) {
        answer_file_path = await uploadMedia(supabase, replyFile[q.id], 'answers');
      }
      const nextAnswer = replyText[q.id] !== undefined ? replyText[q.id].trim() || null : q.answer;

      const { error: upErr } = await supabase
        .from('questions')
        .update({
          answer: nextAnswer,
          answer_file_path,
          answered_by: userId,
          approved: approveNow,
        })
        .eq('id', q.id);

      if (upErr) throw upErr;
      loadQuestions();
    } catch (ex) {
      setErr(ex.message || 'መልሱን ማስቀመጥ አልተቻለም።');
    } finally {
      setSavingId(null);
    }
  }

  async function deleteQuestion(id) {
    if (!confirm('ይህን ጥያቄ ማጥፋት ይፈልጋሉ?')) return;
    await supabase.from('questions').delete().eq('id', id);
    setQuestions((list) => list.filter((x) => x.id !== id));
  }

  if (!ready) return <main className="p-6">በመጫን ላይ...</main>;

  const isStaff = ['teacher', 'admin', 'main_admin'].includes(role);
  const isAdmin = ['admin', 'main_admin'].includes(role);

  return (
    <main className="min-h-screen bg-amber-50 p-4">
      <div className="max-w-2xl mx-auto space-y-5">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-amber-900">ጥያቄና መልስ</h1>
          <Link href="/" className="text-sm text-amber-800 underline">← ወደ ዋናው ገጽ</Link>
        </div>

        <form onSubmit={submitQuestion} className="bg-white rounded-xl shadow p-5 space-y-3">
          <h2 className="font-semibold text-amber-900">አዲስ ጥያቄ ይጠይቁ</h2>
          <textarea rows={3} placeholder="ጥያቄዎን እዚህ ይጻፉ..." value={body}
            onChange={(e) => setBody(e.target.value)} className="w-full border rounded-lg p-3" />

          <div>
            <label className="block text-sm text-gray-600 mb-1">ድምፅ ወይም ፎቶ ማያያዝ (አማራጭ)</label>
            <input type="file" accept="audio/*,image/*"
              onChange={(e) => setFile(e.target.files?.[0] || null)} className="w-full text-sm" />
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} />
            ስም አልባ (ማንነቴ ለማንም አይታይ)
          </label>

          {err && <p className="text-red-600 text-sm">{err}</p>}
          {msg && <p className="text-green-700 text-sm">{msg}</p>}

          <button disabled={busy}
            className="w-full bg-amber-800 text-white rounded-lg p-3 font-semibold disabled:opacity-50">
            {busy ? 'በመላክ ላይ...' : 'ጥያቄ ላክ'}
          </button>
        </form>

        <section className="space-y-3">
          {questions.length === 0 && <p className="text-gray-600">ገና ጥያቄ የለም።</p>}
          {questions.map((q) => (
            <article key={q.id} className="bg-white rounded-xl shadow p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs text-gray-500">
                  ጠያቂ፦ {q.asker_id ? (names[q.asker_id] || 'አባል') : 'ስም አልባ'} · {new Date(q.created_at).toLocaleDateString()}
                </p>
                {!q.approved && (
                  <span className="text-xs bg-amber-100 text-amber-900 rounded px-2 py-0.5">ገና አልጸደቀም</span>
                )}
              </div>

              {q.body && <p className="text-gray-800 whitespace-pre-wrap">{q.body}</p>}
              {q.file_path && <MediaView path={q.file_path} />}

              {(q.answer || q.answer_file_path) && (
                <div className="bg-amber-50 border-l-4 border-amber-800 rounded p-3 space-y-2">
                  <p className="text-xs font-semibold text-amber-900">
                    መልስ {q.answered_by && names[q.answered_by] ? `(${names[q.answered_by]})` : ''}
                  </p>
                  {q.answer && <p className="text-sm text-gray-800 whitespace-pre-wrap">{q.answer}</p>}
                  {q.answer_file_path && <MediaView path={q.answer_file_path} />}
                </div>
              )}

              {isStaff && (
                <div className="border-t pt-3 space-y-2">
                  <textarea rows={2} placeholder="የመምህር መልስ..."
                    value={replyText[q.id] ?? (q.answer || '')}
                    onChange={(e) => setReplyText({ ...replyText, [q.id]: e.target.value })}
                    className="w-full border rounded-lg p-2 text-sm" />
                  <input type="file" accept="audio/*,image/*,.pdf"
                    onChange={(e) => setReplyFile({ ...replyFile, [q.id]: e.target.files?.[0] || null })}
                    className="w-full text-xs" />
                  <div className="flex flex-wrap gap-2">
                    <button disabled={savingId === q.id} onClick={() => saveAnswer(q, true)}
                      className="bg-green-700 text-white rounded-lg px-3 py-1.5 text-xs disabled:opacity-50">
                      መልስ እና አጽድቅ
                    </button>
                    {q.approved && (
                      <button disabled={savingId === q.id} onClick={() => saveAnswer(q, false)}
                        className="border rounded-lg px-3 py-1.5 text-xs">
                        ደብቅ
                      </button>
                    )}
                    {isAdmin && (
                      <button onClick={() => deleteQuestion(q.id)}
                        className="text-red-700 border border-red-200 rounded-lg px-3 py-1.5 text-xs">
                        አጥፋ
                      </button>
                    )}
                  </div>
                </div>
              )}
            </article>
          ))}
        </section>
      </div>
    </main>
  );
}
