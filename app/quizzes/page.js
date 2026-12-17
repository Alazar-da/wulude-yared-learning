'use client';
import { useEffect, useMemo, useState } from 'react';
import { createClient } from '../../lib/supabase/client';
import { loadCache, saveCache } from '../../lib/offlineCache';
import { formatEthiopianDate } from '../../lib/ethiopianDate';
import PageHeader from '../../components/PageHeader';
import BottomNav from '../../components/BottomNav';

export default function QuizzesPage() {
  const supabase = useMemo(() => createClient(), []);

  const [me, setMe] = useState(() => loadCache('home_member', null));
  const [quizzes, setQuizzes] = useState(() => loadCache('quizzes_list', []));
  const [selectedQuiz, setSelectedQuiz] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [attempts, setAttempts] = useState(() => loadCache('quiz_attempts_self', []));
  const [loadingQs, setLoadingQs] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitErr, setSubmitErr] = useState('');

  useEffect(() => {
    (async () => {
      if (typeof window !== 'undefined' && !window.navigator.onLine) return;
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: m } = await supabase
        .from('members')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();
      if (m) {
        setMe(m);
        saveCache('home_member', m);
      }

      if (m?.status === 'approved' || ['admin', 'main_admin', 'staff', 'teacher'].includes(m?.role)) {
        const [qRes, aRes] = await Promise.all([
          supabase.from('quizzes').select('*').order('created_at', { ascending: false }),
          supabase
            .from('quiz_attempts')
            .select('*')
            .eq('member_id', user.id)
            .order('created_at', { ascending: false }),
        ]);

        if (qRes.data) {
          setQuizzes(qRes.data);
          saveCache('quizzes_list', qRes.data);
        }
        if (aRes.data) {
          setAttempts(aRes.data);
          saveCache('quiz_attempts_self', aRes.data);
        }
      }
    })();
  }, [supabase]);

  async function openQuiz(qz) {
    setSelectedQuiz(qz);
    setAnswers({});
    setResult(null);
    setSubmitErr('');
    const cacheKey = `quiz_qs_${qz.id}`;
    const cached = loadCache(cacheKey, []);
    if (cached.length > 0) setQuestions(cached);

    if (typeof window !== 'undefined' && !window.navigator.onLine) return;
    setLoadingQs(true);
    // ጥያቄዎች ያለ መልስ ከሰርቨሩ ይመጣሉ
    const { data, error } = await supabase.rpc('get_quiz_questions', { p_quiz_id: String(qz.id) });
    if (!error && Array.isArray(data)) {
      setQuestions(data);
      saveCache(cacheKey, data);
    }
    setLoadingQs(false);
  }

  async function submitQuiz(e) {
    e.preventDefault();
    if (!selectedQuiz || questions.length === 0 || submitting) return;
    setSubmitErr('');
    if (typeof window !== 'undefined' && !window.navigator.onLine) {
      setSubmitErr('መልሶችን ለማስረከብ ኢንተርኔት ያስፈልጋል።');
      return;
    }
    setSubmitting(true);
    // ውጤቱ በሰርቨር ይሰላል
    const { data, error } = await supabase.rpc('submit_quiz', {
      p_quiz_id: String(selectedQuiz.id),
      p_answers: answers,
    });
    setSubmitting(false);
    if (error) {
      setSubmitErr(
        (error.message || '').includes('ATTEMPT_LIMIT')
          ? 'ይህን ፈተና የመሞከር ዕድልዎን ጨርሰዋል።'
          : error.message || 'መልሶችን ማስረከብ አልተቻለም።'
      );
      return;
    }
    const byId = Object.fromEntries((data.review || []).map((r) => [String(r.id), r]));
    setQuestions((prev) => prev.map((q) => ({ ...q, ...(byId[String(q.id)] || {}) })));
    setResult({ score: data.score, total: data.total });
    if (data.attempt) {
      const next = [data.attempt, ...attempts];
      setAttempts(next);
      saveCache('quiz_attempts_self', next);
    }
  }

  const isStaff = ['admin', 'main_admin', 'staff', 'teacher'].includes(me?.role);
  const canTakeQuiz = me?.status === 'approved' || isStaff;

  return (
    <div className="min-h-screen bg-[#f6f4ee] pb-24">
      <PageHeader
        title={selectedQuiz ? selectedQuiz.title : 'ፈተናዎች (Quizzes)'}
        subtitle={selectedQuiz ? 'መልስዎን ይምረጡ ወይም ይጻፉ' : 'መንፈሳዊ ዕውቀትዎን ይፈትሹ'}
      />

      <main className="max-w-3xl mx-auto p-4 space-y-4">
        {!canTakeQuiz ? (
          <div className="bg-white rounded-2xl border-2 border-amber-300 p-6 text-center space-y-2">
            <p className="text-2xl">⏳</p>
            <h2 className="text-base font-bold text-[#0F2042]">
              አካውንትዎ ማጽደቅ ይጠብቃል
            </h2>
            <p className="text-xs text-slate-600">
              አስተዳዳሪው አባልነትዎን እንዳጸደቀው ፈተናዎች ወዲያውኑ ይከፈቱልዎታል።
            </p>
          </div>
        ) : selectedQuiz ? (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => setSelectedQuiz(null)}
              className="text-xs font-bold text-[#0F2042] underline"
            >
              ← ወደ ፈተናዎች ዝርዝር ተመለስ
            </button>

            {loadingQs && questions.length === 0 ? (
              <div className="bg-white rounded-2xl p-6 text-center text-sm text-slate-500">
                ጥያቄዎች በመጫን ላይ...
              </div>
            ) : (
              <form onSubmit={submitQuiz} className="space-y-3">
                {questions.map((q, idx) => {
                  const qType = q.question_type || 'mcq';
                  const opts = Array.isArray(q.options)
                    ? q.options
                    : qType === 'tf'
                    ? ['እውነት', 'ሐሰት']
                    : [];

                  return (
                    <div
                      key={q.id}
                      className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2.5"
                    >
                      <p className="text-sm font-bold text-[#0F2042]">
                        {idx + 1}. {q.question}
                      </p>

                      {(qType === 'mcq' || qType === 'tf') && (
                        <div className="space-y-1.5">
                          {opts.map((opt, optIdx) => {
                            const picked = Number(answers[q.id]) === optIdx;
                            const isCorrect = Number(q.correct_index) === optIdx;
                            let cls = 'border-slate-200 bg-slate-50';
                            if (result) {
                              if (isCorrect) cls = 'border-emerald-500 bg-emerald-50 font-bold';
                              else if (picked) cls = 'border-red-400 bg-red-50';
                            } else if (picked) {
                              cls = 'border-[#0F2042] bg-[#0F2042]/5 font-semibold';
                            }
                            return (
                              <label
                                key={optIdx}
                                className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-sm cursor-pointer ${cls}`}
                              >
                                <input
                                  type="radio"
                                  name={`q_${q.id}`}
                                  disabled={!!result}
                                  checked={picked}
                                  onChange={() => setAnswers({ ...answers, [q.id]: optIdx })}
                                />
                                <span>{opt}</span>
                              </label>
                            );
                          })}
                        </div>
                      )}

                      {qType === 'short' && (
                        <div className="space-y-1">
                          <input
                            type="text"
                            disabled={!!result}
                            value={answers[q.id] || ''}
                            onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                            placeholder="አጭር መልስዎን ይጻፉ..."
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                          />
                          {result && q.correct_text && (
                            <p className="text-xs font-bold text-emerald-700">
                              ትክክለኛ መልስ፡ {q.correct_text}
                            </p>
                          )}
                        </div>
                      )}

                      {qType === 'essay' && (
                        <div className="space-y-1">
                          <textarea
                            rows={3}
                            disabled={!!result}
                            value={answers[q.id] || ''}
                            onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                            placeholder="ማብራሪያዎን እዚህ ይጻፉ..."
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                          />
                          {result && q.correct_text && (
                            <p className="text-xs font-semibold text-emerald-700">
                              መመሪያ መልስ፡ {q.correct_text}
                            </p>
                          )}
                        </div>
                      )}

                      {result && q.explanation && (
                        <p className="text-xs bg-[#D4AF37]/15 text-[#0F2042] p-2.5 rounded-xl">
                          💡 {q.explanation}
                        </p>
                      )}
                    </div>
                  );
                })}

                {submitErr && (
                  <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">{submitErr}</p>
                )}
                {!result ? (
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 rounded-xl bg-[#0F2042] text-[#D4AF37] font-bold shadow disabled:opacity-60"
                  >
                    {submitting ? 'በማስረከብ ላይ...' : 'መልሶችን አስረክብ'}
                  </button>
                ) : (
                  <div className="p-4 rounded-2xl bg-[#0F2042] text-[#D4AF37] text-center shadow">
                    <p className="text-lg font-extrabold">
                      ውጤትዎ፡ {result.score} / {result.total}
                    </p>
                  </div>
                )}
              </form>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {quizzes.length === 0 ? (
              <div className="bg-white rounded-2xl p-6 text-center text-sm text-slate-500">
                ገና የተለቀቀ ፈተና የለም።
              </div>
            ) : (
              quizzes.map((qz) => {
                const prev = attempts.find((a) => a.quiz_id === qz.id);
                return (
                  <button
                    key={qz.id}
                    type="button"
                    onClick={() => openQuiz(qz)}
                    className="w-full text-left bg-white rounded-2xl border border-[#D4AF37]/40 p-4 shadow-sm hover:border-[#0F2042] transition flex items-center justify-between gap-3"
                  >
                    <div>
                      <h3 className="text-sm font-bold text-[#0F2042]">{qz.title}</h3>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {formatEthiopianDate(qz.created_at, false)}
                      </p>
                    </div>
                    {prev ? (
                      <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold shrink-0">
                        {prev.score}/{prev.total}
                      </span>
                    ) : (
                      <span className="px-3 py-1 rounded-xl bg-[#0F2042] text-[#D4AF37] text-xs font-bold shrink-0">
                        ጀምር →
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        )}
      </main>

      <BottomNav isStaff={isStaff} />
    </div>
  );
}
