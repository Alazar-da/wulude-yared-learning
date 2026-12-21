'use client';
import { useEffect, useMemo, useState } from 'react';
import { createClient } from '../../lib/api/client';
import { loadCache, saveCache } from '../../lib/offlineCache';
import { formatEthiopianDate } from '../../lib/ethiopianDate';
import PageHeader from '../../components/PageHeader';
import MediaView from '../../components/MediaView';
import BottomNav from '../../components/BottomNav';

export default function QuestionsPage() {
  const api = useMemo(() => createClient(), []);

  const [me, setMe] = useState(() => loadCache('home_member', null));
  const [questions, setQuestions] = useState(() => loadCache('qa_questions', []));
  const [body, setBody] = useState('');
  const [file, setFile] = useState(null);
  const [sending, setSending] = useState(false);

  const [answeringId, setAnsweringId] = useState(null);
  const [answerText, setAnswerText] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function loadQuestions() {
    if (typeof window !== 'undefined' && !window.navigator.onLine) return;
    const { data, error } = await api
      .from('questions')
      .select('*')
      .order('created_at', { ascending: false });
    if (!error && data) {
      setQuestions(data);
      saveCache('qa_questions', data);
    }
  }

  useEffect(() => {
    (async () => {
      if (typeof window !== 'undefined' && !window.navigator.onLine) return;
      const { data: { user } } = await api.auth.getUser();
      if (user) {
        const { data: m } = await api
          .from('members')
          .select('*')
          .eq('id', user.id)
          .maybeSingle();
        if (m) {
          setMe(m);
          saveCache('home_member', m);
        }
      }
      await loadQuestions();
    })();
  }, [api]);

  async function handleAsk(e) {
    e.preventDefault();
    setErr('');
    setMsg('');
    if (!body.trim() || !me?.id) return;

    setSending(true);
    try {
      let filePath = null;
      if (file) {
        const ext = file.name.split('.').pop() || 'bin';
        filePath = `questions/${me.id}/${Date.now()}.${ext}`;
        const { error: upErr } = await api.storage
          .from('media')
          .upload(filePath, file);
        if (upErr) throw upErr;
      }

      const { error: insErr } = await api.from('questions').insert({
        asker_id: me.id,
        body: body.trim(),
        file_path: filePath,
        approved: false,
      });
      if (insErr) throw insErr;

      setBody('');
      setFile(null);
      setMsg('ጥያቄዎ ተልኳል! መምህሩ ሲመልሱት እዚህ ይታያል።');
      await loadQuestions();
    } catch (error) {
      setErr(error?.message || 'ጥያቄውን መላክ አልተቻለም።');
    } finally {
      setSending(false);
    }
  }

  async function handleAnswer(qId) {
    if (!answerText.trim() || !me?.id) return;
    const { error } = await api
      .from('questions')
      .update({
        answer: answerText.trim(),
        answered_by: me.id,
        approved: true,
      })
      .eq('id', qId);

    if (!error) {
      setAnsweringId(null);
      setAnswerText('');
      await loadQuestions();
    }
  }

  const isStaff = ['admin', 'main_admin', 'teacher'].includes(me?.role);
  const isAdmin = ['admin', 'main_admin'].includes(me?.role);

  // admins can delete any question, with its answer and files
  async function handleDelete(q) {
    if (!window.confirm('ይህ ጥያቄ ከመልሱ ጋር ይጥፋ? ሊመለስ አይችልም።')) return;
    const { error } = await api.from('questions').delete().eq('id', q.id);
    if (error) return setErr(error.message || 'ማጥፋት አልተቻለም።');
    const files = [q.file_path, q.answer_file_path].filter(Boolean);
    if (files.length) await api.storage.from('media').remove(files).catch(() => {});
    await loadQuestions();
  }

  return (
    <div className="min-h-screen bg-[#f6f4ee] pb-24">
      <PageHeader
        title="ጥያቄና መልስ"
        subtitle="መንፈሳዊ ጥያቄዎችዎን ይጠይቁ"
      />

      <main className="max-w-3xl mx-auto p-4 space-y-4">
        <form
          onSubmit={handleAsk}
          className="bg-white rounded-2xl border border-[#D4AF37]/50 p-4 shadow-sm space-y-3"
        >
          <h2 className="text-sm font-bold text-[#0F2042]">❓ አዲስ ጥያቄ ይጠይቁ</h2>
          {msg && (
            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
              ✅ {msg}
            </div>
          )}
          {err && (
            <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
              ⚠️ {err}
            </div>
          )}

          <textarea
            rows={3}
            required
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="ጥያቄዎን እዚህ ይጻፉ..."
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold text-[#0F2042] cursor-pointer bg-slate-100 px-3 py-2 rounded-xl border border-slate-300">
              📎 ፎቶ / ድምፅ አያይዝ (አማራጭ)
              <input
                type="file"
                accept="image/*,audio/*"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
            {file && <span className="text-xs text-emerald-700">{file.name}</span>}

            <button
              type="submit"
              disabled={sending}
              className="px-5 py-2 rounded-xl bg-[#0F2042] text-[#D4AF37] text-xs font-bold shadow disabled:opacity-60"
            >
              {sending ? 'በመላክ ላይ...' : 'ጥያቄ ላክ'}
            </button>
          </div>
        </form>

        <div className="space-y-3">
          {questions.length === 0 ? (
            <div className="bg-white rounded-2xl p-6 text-center text-sm text-slate-500">
              ገና ጥያቄ የለም።
            </div>
          ) : (
            questions.map((q) => (
              <div
                key={q.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      q.approved
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {q.approved ? '✅ የተመለሰ' : '⏳ መልስ በመጠባበቅ ላይ'}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {formatEthiopianDate(q.created_at, false)}
                  </span>
                </div>

                <p className="text-sm font-semibold text-[#0F2042] whitespace-pre-line">
                  {q.body}
                </p>

                {q.file_path && (
                  <MediaView path={q.file_path} allowDownload={false} />
                )}

                {q.answer && (
                  <div className="p-3 rounded-xl bg-[#0F2042]/5 border-l-4 border-[#D4AF37] text-sm text-slate-800 whitespace-pre-line">
                    <span className="text-xs font-bold text-[#0F2042] block mb-1">
                      📖 መልስ፡
                    </span>
                    {q.answer}
                  </div>
                )}

                {isStaff && (
                  <div className="pt-1">
                    {answeringId === q.id ? (
                      <div className="space-y-2">
                        <textarea
                          rows={2}
                          value={answerText}
                          onChange={(e) => setAnswerText(e.target.value)}
                          placeholder="መልስዎን ይጻፉ..."
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleAnswer(q.id)}
                            className="px-3.5 py-1.5 rounded-lg bg-[#0F2042] text-[#D4AF37] text-xs font-bold"
                          >
                            መልስ አስቀምጥና አጽድቅ
                          </button>
                          <button
                            type="button"
                            onClick={() => setAnsweringId(null)}
                            className="px-3 py-1.5 rounded-lg bg-slate-100 text-xs"
                          >
                            ተው
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setAnsweringId(q.id);
                          setAnswerText(q.answer || '');
                        }}
                        className="text-xs font-bold text-[#0F2042] underline"
                      >
                        ✍️ {q.answer ? 'መልሱን አስተካክል' : 'መልስ ስጥ'}
                      </button>
                    )}
                  </div>
                )}
                {isAdmin && (
                  <div className="flex justify-end">
                    <button type="button" onClick={() => handleDelete(q)} className="text-xs font-bold text-red-600 hover:underline">
                      🗑️ አጥፋ
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </main>

      <BottomNav isStaff={isStaff} />
    </div>
  );
}
