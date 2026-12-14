'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../lib/supabase/client';
import BottomNav from '../../components/BottomNav';

const STAFF_ROLES = ['teacher', 'admin', 'main_admin'];

export default function QuizzesPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();

  const [member, setMember] = useState(null);
  const [quizzes, setQuizzes] = useState([]);
  const [activeQuiz, setActiveQuiz] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState({ correct: 0, total: 0 });
  const [streak, setStreak] = useState(0);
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
        .select('id, role, status')
        .eq('id', user.id)
        .maybeSingle();

      if (!alive) return;
      if (!m || m.status !== 'approved') {
        router.replace('/');
        return;
      }
      setMember(m);

      const [{ data: qList }, { data: attempts }] = await Promise.all([
        supabase
          .from('quizzes')
          .select('id, title, description, created_at')
          .eq('is_published', true)
          .order('created_at', { ascending: false }),
        supabase
          .from('quiz_attempts')
          .select('created_at')
          .eq('member_id', m.id)
          .order('created_at', { ascending: false }),
      ]);

      if (alive) {
        setQuizzes(qList || []);
        const days = new Set(
          (attempts || []).map((a) => new Date(a.created_at).toISOString().slice(0, 10))
        );
        setStreak(days.size);
        setLoading(false);
      }
    }
    load();
    return () => { alive = false; };
  }, [supabase, router]);

  async function openQuiz(qz) {
    setActiveQuiz(qz);
    setSubmitted(false);
    setAnswers({});
    const { data } = await supabase
      .from('quiz_questions')
      .select('*')
      .eq('quiz_id', qz.id)
      .order('order_index', { ascending: true });
    setQuestions(data || []);
  }

  function isCorrect(q, ans) {
    const type = q.question_type || 'mcq';
    if (type === 'short') {
      if (!q.correct_text) return Boolean(ans && String(ans).trim().length > 0);
      return (
        String(ans || '').trim().toLowerCase() ===
        String(q.correct_text).trim().toLowerCase()
      );
    }
    return Number(ans) === Number(q.correct_index);
  }

  async function submitQuiz(e) {
    e.preventDefault();
    let correct = 0;
    questions.forEach((q) => {
      if (isCorrect(q, answers[q.id])) correct += 1;
    });
    const total = questions.length;
    setScore({ correct, total });
    setSubmitted(true);

    await supabase.from('quiz_attempts').insert({
      quiz_id: activeQuiz.id,
      member_id: member.id,
      score: correct,
      total,
    });
  }

  if (loading || !member) {
    return (
      <div className="min-h-screen bg-[#0F2042] flex items-center justify-center text-[#D4AF37] font-bold">
        በመጫን ላይ...
      </div>
    );
  }

  const isStaff = STAFF_ROLES.includes(member.role);

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      <header className="bg-[#0F2042] text-white border-b-2 border-[#D4AF37] sticky top-0 z-30">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => (activeQuiz ? setActiveQuiz(null) : router.back())}
              className="px-2.5 py-1 rounded-lg bg-white/10 text-[#D4AF37] font-bold text-sm"
            >
              ←
            </button>
            <h1 className="text-base font-bold text-[#D4AF37]">
              {activeQuiz ? activeQuiz.title : 'ሳምንታዊ ፈተናዎች'}
            </h1>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-[#D4AF37]/20 text-[#D4AF37] text-xs font-bold">
            🔥 {streak} ቀን
          </span>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-5 space-y-4">
        {!activeQuiz && (
          <>
            {quizzes.length === 0 && (
              <p className="text-center text-sm text-slate-500 py-8">ገና የተለቀቀ ፈተና የለም።</p>
            )}
            {quizzes.map((qz) => (
              <button
                key={qz.id}
                type="button"
                onClick={() => openQuiz(qz)}
                className="w-full text-left bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:border-[#D4AF37] flex items-center justify-between gap-3 transition"
              >
                <div>
                  <h2 className="font-bold text-[#0F2042] text-sm">{qz.title}</h2>
                  {qz.description && (
                    <p className="text-xs text-slate-500 mt-0.5">{qz.description}</p>
                  )}
                </div>
                <span className="px-3 py-1.5 rounded-xl bg-[#0F2042] text-[#D4AF37] text-xs font-bold shrink-0">
                  ጀምር →
                </span>
              </button>
            ))}
          </>
        )}

        {activeQuiz && (
          <form onSubmit={submitQuiz} className="space-y-4">
            {submitted && (
              <div className="p-4 rounded-2xl bg-[#0F2042] text-white border-2 border-[#D4AF37] text-center">
                <p className="text-lg font-bold text-[#D4AF37]">
                  ውጤትዎ፦ {score.correct} / {score.total}
                </p>
                <p className="text-xs text-slate-200 mt-1">
                  መልሶቹን እና ማብራሪያዎቹን ከታች ይመልከቱ
                </p>
              </div>
            )}

            {questions.map((q, idx) => {
              const type = q.question_type || 'mcq';
              const userAns = answers[q.id];
              const ok = submitted ? isCorrect(q, userAns) : false;

              return (
                <div
                  key={q.id}
                  className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3"
                >
                  <p className="text-sm font-bold text-[#0F2042]">
                    {idx + 1}. {q.question_text}
                  </p>

                  {type === 'short' ? (
                    <textarea
                      rows={2}
                      disabled={submitted}
                      required
                      placeholder="መልስዎን ወይም ማብራሪያዎን እዚህ ይጻፉ..."
                      value={userAns || ''}
                      onChange={(e) =>
                        setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
                    />
                  ) : (
                    <div className="space-y-2">
                      {(q.options || []).map((opt, oi) => {
                        const selected = Number(userAns) === oi;
                        const isRightOpt = Number(q.correct_index) === oi;
                        let cls = 'border-slate-200 bg-slate-50 text-slate-800';
                        if (submitted) {
                          if (isRightOpt) cls = 'border-emerald-500 bg-emerald-50 text-emerald-900 font-bold';
                          else if (selected) cls = 'border-red-400 bg-red-50 text-red-800';
                        } else if (selected) {
                          cls = 'border-[#0F2042] bg-[#0F2042] text-[#D4AF37] font-bold';
                        }

                        return (
                          <button
                            key={oi}
                            type="button"
                            disabled={submitted}
                            onClick={() =>
                              setAnswers((prev) => ({ ...prev, [q.id]: oi }))
                            }
                            className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-sm transition ${cls}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {submitted && (
                    <div
                      className={`p-3 rounded-xl text-xs ${
                        ok
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-amber-50 text-amber-900 border border-amber-200'
                      }`}
                    >
                      <p className="font-bold">
                        {ok ? '✓ ትክክል!' : 'ℹ️ ማስተካከያ'}
                        {type === 'short' && q.correct_text ? ` — ትክክለኛ መልስ፦ ${q.correct_text}` : ''}
                      </p>
                      {q.explanation && <p className="mt-1">{q.explanation}</p>}
                    </div>
                  )}
                </div>
              );
            })}

            {!submitted && questions.length > 0 && (
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#0F2042] text-[#D4AF37] font-bold text-sm shadow"
              >
                ፈተናውን አስረክብ
              </button>
            )}
          </form>
        )}
      </main>

      <BottomNav isStaff={isStaff} />
    </div>
  );
}
