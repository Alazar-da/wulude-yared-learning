'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../../lib/supabase/client';
import BottomNav from '../../../components/BottomNav';

const STAFF_ROLES = ['teacher', 'admin', 'main_admin'];

const emptyMcq = () => ({
  question_type: 'mcq',
  question_text: '',
  options: ['', '', '', ''],
  correct_index: 0,
  correct_text: '',
  explanation: '',
});

export default function AdminQuizzesPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();

  const [userId, setUserId] = useState(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [questions, setQuestions] = useState([emptyMcq()]);
  const [jsonInput, setJsonInput] = useState('');
  const [quizzes, setQuizzes] = useState([]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function loadQuizzes() {
    const { data } = await supabase
      .from('quizzes')
      .select('id, title, is_published, created_at')
      .order('created_at', { ascending: false })
      .limit(20);
    if (data) setQuizzes(data);
  }

  useEffect(() => {
    async function init() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.replace('/login');
        return;
      }
      const { data: m } = await supabase
        .from('members')
        .select('role')
        .eq('id', user.id)
        .maybeSingle();

      if (!m || !STAFF_ROLES.includes(m.role)) {
        router.replace('/');
        return;
      }
      setUserId(user.id);
      loadQuizzes();
    }
    init();
  }, [supabase, router]);

  function updateQ(idx, patch) {
    setQuestions((prev) =>
      prev.map((q, i) => (i === idx ? { ...q, ...patch } : q))
    );
  }

  function changeType(idx, type) {
    if (type === 'tf') {
      updateQ(idx, {
        question_type: 'tf',
        options: ['እውነት', 'ሐሰት'],
        correct_index: 0,
      });
    } else if (type === 'short') {
      updateQ(idx, {
        question_type: 'short',
        options: [],
        correct_index: 0,
      });
    } else {
      updateQ(idx, {
        question_type: 'mcq',
        options: ['', '', '', ''],
        correct_index: 0,
      });
    }
  }

  function importJson() {
    setErr('');
    try {
      const parsed = JSON.parse(jsonInput);
      const list = Array.isArray(parsed) ? parsed : parsed.questions || [];
      if (!list.length) throw new Error('ጥያቄ አልተገኘም።');
      const mapped = list.map((q) => ({
        question_type: q.question_type || 'mcq',
        question_text: q.question_text || q.question || '',
        options:
          q.question_type === 'tf'
            ? ['እውነት', 'ሐሰት']
            : q.question_type === 'short'
            ? []
            : q.options || ['', '', '', ''],
        correct_index: Number(q.correct_index ?? 0),
        correct_text: q.correct_text || '',
        explanation: q.explanation || '',
      }));
      setQuestions(mapped);
      setMsg(`${mapped.length} ጥያቄዎች ከJSON ገብተዋል!`);
    } catch {
      setErr('JSON ትክክል አይደለም። እባክዎ ቅርጹን ያረጋግጡ።');
    }
  }

  async function onSubmit(e) {
    e.preventDefault();
    setErr('');
    setMsg('');
    if (!title.trim()) {
      setErr('እባክዎ የፈተናውን ርዕስ ያስገቡ።');
      return;
    }

    setSaving(true);
    try {
      const { data: quiz, error: qErr } = await supabase
        .from('quizzes')
        .insert({
          title: title.trim(),
          description: description.trim() || null,
          created_by: userId,
          is_published: true,
        })
        .select('id')
        .single();

      if (qErr) throw qErr;

      const rows = questions
        .filter((q) => q.question_text.trim())
        .map((q, idx) => ({
          quiz_id: quiz.id,
          order_index: idx + 1,
          question_type: q.question_type,
          question_text: q.question_text.trim(),
          options:
            q.question_type === 'tf'
              ? ['እውነት', 'ሐሰት']
              : q.question_type === 'short'
              ? []
              : q.options.map((o) => o.trim()),
          correct_index: q.question_type === 'short' ? 0 : Number(q.correct_index || 0),
          correct_text: q.question_type === 'short' ? q.correct_text.trim() || null : null,
          explanation: q.explanation.trim() || null,
        }));

      if (rows.length) {
        const { error: insErr } = await supabase.from('quiz_questions').insert(rows);
        if (insErr) throw insErr;
      }

      setTitle('');
      setDescription('');
      setQuestions([emptyMcq()]);
      setJsonInput('');
      setMsg('ፈተናው በትክክል ተለቋል!');
      await loadQuizzes();
    } catch (error) {
      setErr(error.message || 'ፈተናውን ማስቀመጥ አልተቻለም።');
    } finally {
      setSaving(false);
    }
  }

  async function deleteQuiz(id) {
    await supabase.from('quizzes').delete().eq('id', id);
    await loadQuizzes();
  }

  const inputCls =
    'w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#D4AF37]';

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      <header className="bg-[#0F2042] text-white border-b-2 border-[#D4AF37] sticky top-0 z-30">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.back()}
            className="px-2.5 py-1 rounded-lg bg-white/10 text-[#D4AF37] font-bold text-sm"
          >
            ←
          </button>
          <h1 className="text-base font-bold text-[#D4AF37]">ፈተና አዘጋጅ (MCQ · እውነት/ሐሰት · አጭር መልስ)</h1>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-5 space-y-6">
        <form onSubmit={onSubmit} className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 space-y-4">
          <input
            className={inputCls}
            required
            placeholder="የፈተናው ርዕስ (ለምሳሌ፦ የሳምንቱ የቅኔ ፈተና)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <input
            className={inputCls}
            placeholder="አጭር መግለጫ (አማራጭ)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <p className="text-xs font-bold text-[#0F2042]">በJSON በፍጥነት አስገባ (አማራጭ)</p>
            <textarea
              className={inputCls}
              rows={2}
              placeholder='[{"question_type":"mcq","question_text":"...","options":["ሀ","ለ","ሐ","መ"],"correct_index":0,"explanation":"..."}]'
              value={jsonInput}
              onChange={(e) => setJsonInput(e.target.value)}
            />
            <button
              type="button"
              onClick={importJson}
              className="px-3 py-1.5 rounded-lg bg-[#0F2042] text-[#D4AF37] text-xs font-bold"
            >
              ከJSON አምጣ
            </button>
          </div>

          <div className="space-y-4">
            {questions.map((q, idx) => (
              <div key={idx} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0F2042]">ጥያቄ {idx + 1}</span>
                  <div className="flex items-center gap-2">
                    <select
                      className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-[#0F2042]"
                      value={q.question_type}
                      onChange={(e) => changeType(idx, e.target.value)}
                    >
                      <option value="mcq">ምርጫ (4 አማራጭ)</option>
                      <option value="tf">እውነት / ሐሰት</option>
                      <option value="short">አጭር መልስ / ማብራሪያ</option>
                    </select>
                    {questions.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setQuestions((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-xs text-red-600 font-semibold"
                      >
                        አጥፋ
                      </button>
                    )}
                  </div>
                </div>

                <textarea
                  className={inputCls}
                  rows={2}
                  required
                  placeholder="ጥያቄውን እዚህ ይጻፉ..."
                  value={q.question_text}
                  onChange={(e) => updateQ(idx, { question_text: e.target.value })}
                />

                {q.question_type === 'mcq' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((opt, oi) => (
                      <div key={oi} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name={`correct-${idx}`}
                          checked={q.correct_index === oi}
                          onChange={() => updateQ(idx, { correct_index: oi })}
                          className="accent-[#0F2042]"
                        />
                        <input
                          className={inputCls}
                          required
                          placeholder={`ምርጫ ${oi + 1}`}
                          value={opt}
                          onChange={(e) => {
                            const nextOpts = [...q.options];
                            nextOpts[oi] = e.target.value;
                            updateQ(idx, { options: nextOpts });
                          }}
                        />
                      </div>
                    ))}
                  </div>
                )}

                {q.question_type === 'tf' && (
                  <div className="flex gap-4 text-sm font-semibold text-[#0F2042]">
                    {['እውነት', 'ሐሰት'].map((label, oi) => (
                      <label key={label} className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name={`tf-${idx}`}
                          checked={q.correct_index === oi}
                          onChange={() => updateQ(idx, { correct_index: oi })}
                          className="accent-[#0F2042]"
                        />
                        {label} (ትክክለኛ መልስ)
                      </label>
                    ))}
                  </div>
                )}

                {q.question_type === 'short' && (
                  <input
                    className={inputCls}
                    placeholder="ትክክለኛው አጭር መልስ (አማራጭ — ባዶ ከተተወ ለማብራሪያ ጥያቄ ይሆናል)"
                    value={q.correct_text}
                    onChange={(e) => updateQ(idx, { correct_text: e.target.value })}
                  />
                )}

                <input
                  className={inputCls}
                  placeholder="የመልሱ ማብራሪያ (ተማሪው ከመለሰ በኋላ የሚታየው)"
                  value={q.explanation}
                  onChange={(e) => updateQ(idx, { explanation: e.target.value })}
                />
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setQuestions((prev) => [...prev, emptyMcq()])}
            className="w-full py-2 rounded-xl border-2 border-dashed border-[#0F2042]/30 text-[#0F2042] text-xs font-bold"
          >
            + ሌላ ጥያቄ ጨምር
          </button>

          {err && <p className="text-red-600 text-xs font-semibold">{err}</p>}
          {msg && <p className="text-emerald-700 text-xs font-semibold">{msg}</p>}

          <button
            type="submit"
            disabled={saving}
            className="w-full py-3 rounded-xl bg-[#0F2042] text-[#D4AF37] font-bold text-sm shadow disabled:opacity-60"
          >
            {saving ? 'በማስቀመጥ ላይ...' : 'ፈተናውን ልቀቅ'}
          </button>
        </form>

        <section className="space-y-2">
          <h2 className="text-sm font-bold text-[#0F2042]">የተለቀቁ ፈተናዎች ({quizzes.length})</h2>
          {quizzes.map((qz) => (
            <div
              key={qz.id}
              className="bg-white rounded-xl border border-slate-200 p-3 flex items-center justify-between"
            >
              <div>
                <p className="text-sm font-bold text-[#0F2042]">{qz.title}</p>
                <p className="text-[11px] text-slate-500">
                  {new Date(qz.created_at).toLocaleDateString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => deleteQuiz(qz.id)}
                className="px-2.5 py-1 rounded-lg bg-red-50 text-red-600 text-xs font-semibold"
              >
                አጥፋ
              </button>
            </div>
          ))}
        </section>
      </main>

      <BottomNav isStaff={true} />
    </div>
  );
}
