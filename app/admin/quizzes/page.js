'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../../lib/supabase/client';
import { formatEthiopianDate } from '../../../lib/ethiopianDate';
import PageHeader from '../../../components/PageHeader';
import BottomNav from '../../../components/BottomNav';

const EMPTY_Q = () => ({
  question_type: 'mcq',
  question: '',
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
  const [questions, setQuestions] = useState([EMPTY_Q()]);
  const [quizzes, setQuizzes] = useState([]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function loadQuizzes() {
    const { data } = await supabase
      .from('quizzes')
      .select('id, title, created_at')
      .order('created_at', { ascending: false });
    if (data) setQuizzes(data);
  }

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.replace('/login');
        return;
      }
      const { data: m } = await supabase
        .from('members')
        .select('id, role')
        .eq('id', user.id)
        .maybeSingle();
      if (!m || !['admin', 'main_admin', 'staff', 'teacher'].includes(m.role)) {
        router.replace('/');
        return;
      }
      setUserId(user.id);
      await loadQuizzes();
    })();
  }, [supabase, router]);

  function updateQ(idx, patch) {
    setQuestions((prev) => prev.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  }

  function updateOption(qIdx, optIdx, val) {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIdx) return q;
        const opts = [...q.options];
        opts[optIdx] = val;
        return { ...q, options: opts };
      })
    );
  }

  async function handleSave(e) {
    e.preventDefault();
    setErr('');
    setMsg('');

    if (!userId) return;
    if (!title.trim()) {
      setErr('እባክዎ የፈተናውን ርዕስ ያስገቡ።');
      return;
    }

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.question.trim()) {
        setErr(`ጥያቄ ${i + 1} ባዶ ነው።`);
        return;
      }
      if (q.question_type === 'mcq' && q.options.some((o) => !o.trim())) {
        setErr(`ጥያቄ ${i + 1} ላይ ሁሉንም 4 አማራጮች ይሙሉ።`);
        return;
      }
      if (q.question_type === 'short' && !q.correct_text.trim()) {
        setErr(`ጥያቄ ${i + 1} ላይ ትክክለኛውን አጭር መልስ ያስገቡ።`);
        return;
      }
    }

    setSaving(true);
    try {
      const { data: quiz, error: qErr } = await supabase
        .from('quizzes')
        .insert({
          title: title.trim(),
          created_by: userId,
        })
        .select('id, title, created_at')
        .single();

      if (qErr || !quiz) throw qErr || new Error('ፈተናውን መፍጠር አልተቻለም።');

      const rows = questions.map((q) => {
        if (q.question_type === 'tf') {
          return {
            quiz_id: quiz.id,
            question_type: 'tf',
            question: q.question.trim(),
            options: ['እውነት', 'ሐሰት'],
            correct_index: Number(q.correct_index) === 1 ? 1 : 0,
            correct_text: null,
            explanation: q.explanation.trim() || null,
          };
        }
        if (q.question_type === 'short') {
          return {
            quiz_id: quiz.id,
            question_type: 'short',
            question: q.question.trim(),
            options: null,
            correct_index: null,
            correct_text: q.correct_text.trim(),
            explanation: q.explanation.trim() || null,
          };
        }
        if (q.question_type === 'essay') {
          return {
            quiz_id: quiz.id,
            question_type: 'essay',
            question: q.question.trim(),
            options: null,
            correct_index: null,
            correct_text: q.correct_text.trim() || null,
            explanation: q.explanation.trim() || null,
          };
        }
        return {
          quiz_id: quiz.id,
          question_type: 'mcq',
          question: q.question.trim(),
          options: q.options.map((o) => o.trim()),
          correct_index: Number(q.correct_index) || 0,
          correct_text: null,
          explanation: q.explanation.trim() || null,
        };
      });

      const { error: qqErr } = await supabase.from('quiz_questions').insert(rows);
      if (qqErr) throw qqErr;

      setTitle('');
      setQuestions([EMPTY_Q()]);
      setMsg('ፈተናው እና ጥያቄዎቹ በትክክል ተቀምጠዋል!');
      await loadQuizzes();
    } catch (error) {
      setErr(error?.message || 'ፈተናውን ማስቀመጥ አልተቻለም።');
    } finally {
      setSaving(false);
    }
  }

  async function deleteQuiz(id) {
    if (!confirm('ይህን ፈተና ማጥፋት ይፈልጋሉ?')) return;
    await supabase.from('quiz_questions').delete().eq('quiz_id', id);
    await supabase.from('quizzes').delete().eq('id', id);
    setQuizzes((prev) => prev.filter((q) => q.id !== id));
  }

  return (
    <div className="min-h-screen bg-[#f6f4ee] pb-24">
      <PageHeader
        title="የፈተና አስተዳደር (Quizzes)"
        subtitle="ምርጫ፣ እውነት/ሐሰት፣ አጭር መልስ እና ማብራሪያ"
        fallbackHref="/admin"
      />

      <main className="max-w-3xl mx-auto p-4 space-y-5">
        <form
          onSubmit={handleSave}
          className="bg-white rounded-2xl border-2 border-[#D4AF37]/50 p-5 shadow-sm space-y-4"
        >
          <h2 className="text-base font-bold text-[#0F2042]">➕ አዲስ ፈተና ፍጠር</h2>

          {msg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold">
              ✅ {msg}
            </div>
          )}
          {err && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
              ⚠️ {err}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              የፈተናው ርዕስ *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="ምሳሌ፡ የትምህርተ ሃይማኖት ፈተና 1"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div className="space-y-4">
            {questions.map((q, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl border-2 border-slate-200 bg-slate-50/60 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0F2042]">
                    ጥያቄ #{idx + 1}
                  </span>
                  {questions.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setQuestions((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="text-xs text-red-600 font-semibold"
                    >
                      ✕ አጥፋ
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {[
                    { key: 'mcq', label: '4 ምርጫ' },
                    { key: 'tf', label: 'እውነት/ሐሰት' },
                    { key: 'short', label: 'አጭር መልስ' },
                    { key: 'essay', label: 'ማብራሪያ' },
                  ].map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() =>
                        updateQ(idx, {
                          question_type: t.key,
                          correct_index: 0,
                        })
                      }
                      className={`py-1.5 px-2 rounded-lg text-xs font-bold border ${
                        q.question_type === t.key
                          ? 'bg-[#0F2042] text-[#D4AF37] border-[#0F2042]'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <input
                  type="text"
                  required
                  value={q.question}
                  onChange={(e) => updateQ(idx, { question: e.target.value })}
                  placeholder="ጥያቄውን እዚህ ይጻፉ..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                />

                {q.question_type === 'mcq' && (
                  <div className="space-y-2">
                    {q.options.map((opt, optIdx) => (
                      <div key={optIdx} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name={`correct_${idx}`}
                          checked={q.correct_index === optIdx}
                          onChange={() => updateQ(idx, { correct_index: optIdx })}
                          className="accent-[#0F2042]"
                        />
                        <input
                          type="text"
                          required
                          value={opt}
                          onChange={(e) => updateOption(idx, optIdx, e.target.value)}
                          placeholder={`አማራጭ ${optIdx + 1}`}
                          className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-sm"
                        />
                      </div>
                    ))}
                    <p className="text-[11px] text-slate-500">
                      ትክክለኛውን መልስ በክብ ምልክቱ ይምረጡ
                    </p>
                  </div>
                )}

                {q.question_type === 'tf' && (
                  <div className="flex gap-3">
                    {['እውነት', 'ሐሰት'].map((lbl, optIdx) => (
                      <label
                        key={lbl}
                        className={`flex-1 flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer text-sm font-semibold ${
                          q.correct_index === optIdx
                            ? 'bg-emerald-50 border-emerald-500 text-emerald-900'
                            : 'bg-white border-slate-300'
                        }`}
                      >
                        <input
                          type="radio"
                          name={`tf_${idx}`}
                          checked={q.correct_index === optIdx}
                          onChange={() => updateQ(idx, { correct_index: optIdx })}
                        />
                        {lbl}
                      </label>
                    ))}
                  </div>
                )}

                {(q.question_type === 'short' || q.question_type === 'essay') && (
                  <input
                    type="text"
                    required={q.question_type === 'short'}
                    value={q.correct_text}
                    onChange={(e) => updateQ(idx, { correct_text: e.target.value })}
                    placeholder={
                      q.question_type === 'short'
                        ? 'ትክክለኛ አጭር መልስ...'
                        : 'የማብራሪያ መመሪያ መልስ (አማራጭ)...'
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                  />
                )}

                <input
                  type="text"
                  value={q.explanation}
                  onChange={(e) => updateQ(idx, { explanation: e.target.value })}
                  placeholder="መልሱ ከታየ በኋላ የሚነበብ ማብራሪያ (አማራጭ)"
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs"
                />
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setQuestions((prev) => [...prev, EMPTY_Q()])}
              className="px-4 py-2.5 rounded-xl border-2 border-[#0F2042] text-[#0F2042] text-xs font-bold"
            >
              + ሌላ ጥያቄ ጨምር
            </button>

            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-2.5 rounded-xl bg-[#0F2042] text-[#D4AF37] text-sm font-bold shadow disabled:opacity-60"
            >
              {saving ? 'በማስቀመጥ ላይ...' : '💾 ፈተናውን አስቀምጥ'}
            </button>
          </div>
        </form>

        {/* የተለቀቁ ፈተናዎች */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2.5">
          <h3 className="text-sm font-bold text-[#0F2042]">የተለቀቁ ፈተናዎች ({quizzes.length})</h3>
          {quizzes.length === 0 ? (
            <p className="text-xs text-slate-500">ገና ፈተና የለም።</p>
          ) : (
            quizzes.map((qz) => (
              <div
                key={qz.id}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200"
              >
                <div>
                  <p className="text-sm font-bold text-[#0F2042]">{qz.title}</p>
                  <p className="text-[11px] text-slate-500">
                    {formatEthiopianDate(qz.created_at, false)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteQuiz(qz.id)}
                  className="text-xs text-red-600 font-bold px-2 py-1"
                >
                  🗑️ አጥፋ
                </button>
              </div>
            ))
          )}
        </div>
      </main>

      <BottomNav isStaff={true} />
    </div>
  );
}
