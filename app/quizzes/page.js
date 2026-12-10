'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '../../lib/supabase/client';

function calcStreak(attempts) {
  if (!attempts?.length) return 0;
  const days = [...new Set(attempts.map((a) => new Date(a.created_at).toISOString().slice(0, 10)))].sort().reverse();
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  if (days[0] !== today && days[0] !== yesterday) return 0;
  let streak = 1;
  for (let i = 1; i < days.length; i++) {
    const prev = new Date(days[i - 1]);
    const curr = new Date(days[i]);
    if (Math.round((prev - curr) / 86400000) === 1) streak++;
    else break;
  }
  return streak;
}

export default function QuizzesPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [userId, setUserId] = useState(null);
  const [isStaff, setIsStaff] = useState(false);
  const [quizzes, setQuizzes] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [activeQuiz, setActiveQuiz] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  async function loadData() {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.replace('/login'); return; }
    setUserId(user.id);

    const { data: member } = await supabase.from('members').select('status, role').eq('id', user.id).single();
    if (!member) { router.replace('/register'); return; }
    if (member.status !== 'approved') { router.replace('/pending'); return; }
    setIsStaff(['teacher', 'admin', 'main_admin'].includes(member.role));

    const [{ data: qz }, { data: att }] = await Promise.all([
      supabase.from('quizzes').select('id, title, description, created_at').eq('published', true).order('created_at', { ascending: false }),
      supabase.from('quiz_attempts').select('id, quiz_id, score, total, created_at').eq('member_id', user.id).order('created_at', { ascending: false }),
    ]);

    setQuizzes(qz || []);
    setAttempts(att || []);
    setLoading(false);
  }

  useEffect(() => { loadData(); }, []);

  async function startQuiz(quiz) {
    setActiveQuiz(quiz);
    setAnswers({});
    setResult(null);
    const { data } = await supabase
      .from('quiz_questions')
      .select('id, question, options, correct_index, explanation, sort_order')
      .eq('quiz_id', quiz.id)
      .order('sort_order', { ascending: true });
    setQuestions(data || []);
  }

  async function submitQuiz(e) {
    e.preventDefault();
    if (!questions.length || !userId) return;
    setSubmitting(true);
    let score = 0;
    questions.forEach((q) => {
      if (answers[q.id] === q.correct_index) score++;
    });
    const total = questions.length;
    await supabase.from('quiz_attempts').insert({
      quiz_id: activeQuiz.id,
      member_id: userId,
      score,
      total,
      answers,
    });
    setResult({ score, total });
    setSubmitting(false);
    loadData();
  }

  const streak = calcStreak(attempts);
  const avgPct = attempts.length
    ? Math.round((attempts.reduce((s, a) => s + (a.total ? a.score / a.total : 0), 0) / attempts.length) * 100)
    : 0;

  if (loading) return <main className="p-6 text-center text-gray-500">በመጫን ላይ...</main>;

  if (activeQuiz) {
    return (
      <main className="max-w-xl mx-auto p-4 space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold text-amber-900">{activeQuiz.title}</h1>
          <button onClick={() => setActiveQuiz(null)} className="text-sm text-amber-800 underline">
            ← ተመለስ
          </button>
        </div>

        {result && (
          <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 text-center space-y-1">
            <p className="text-lg font-bold text-amber-900">
              ውጤትዎ፦ {result.score} / {result.total} ({Math.round((result.score / result.total) * 100)}%)
            </p>
            <p className="text-xs text-gray-600">ትክክለኛ መልሶችን ከታች ይመልከቱ።</p>
          </div>
        )}

        {!questions.length ? (
          <p className="text-gray-500 text-sm">ለዚህ ፈተና ገና ጥያቄ አልተጨመረም።</p>
        ) : (
          <form onSubmit={submitQuiz} className="space-y-4">
            {questions.map((q, idx) => {
              const opts = Array.isArray(q.options) ? q.options : [];
              const chosen = answers[q.id];
              return (
                <div key={q.id} className="bg-white rounded-xl p-4 shadow-sm border border-gray-100 space-y-2">
                  <p className="font-semibold text-gray-800">{idx + 1}. {q.question}</p>
                  <div className="space-y-2">
                    {opts.map((opt, oi) => {
                      const isSelected = chosen === oi;
                      const isCorrect = q.correct_index === oi;
                      let cls = 'border-gray-200 bg-white';
                      if (result) {
                        if (isCorrect) cls = 'border-green-500 bg-green-50 text-green-900 font-medium';
                        else if (isSelected && !isCorrect) cls = 'border-red-400 bg-red-50 text-red-800';
                      } else if (isSelected) {
                        cls = 'border-amber-700 bg-amber-50 text-amber-900 font-medium';
                      }
                      return (
                        <button
                          key={oi}
                          type="button"
                          disabled={!!result}
                          onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: oi }))}
                          className={`w-full text-left px-3 py-2 rounded-lg border text-sm transition ${cls}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {result && q.explanation && (
                    <p className="text-xs text-gray-600 bg-gray-50 p-2 rounded-lg mt-2">
                      💡 {q.explanation}
                    </p>
                  )}
                </div>
              );
            })}

            {!result && (
              <button
                type="submit"
                disabled={submitting || Object.keys(answers).length < questions.length}
                className="w-full bg-amber-800 text-white rounded-xl py-3 font-semibold disabled:opacity-50"
              >
                {submitting ? 'በማስገባት ላይ...' : 'ፈተናውን ጨርስና ውጤት እይ'}
              </button>
            )}
          </form>
        )}
      </main>
    );
  }

  return (
    <main className="max-w-xl mx-auto p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-amber-900">የትምህርት ፈተናዎች (Quiz)</h1>
        <div className="flex items-center gap-3">
          {isStaff && (
            <Link href="/admin/quizzes" className="bg-amber-800 text-white px-3 py-1.5 rounded-lg text-xs font-medium">
              + ፈተና ጨምር
            </Link>
          )}
          <Link href="/" className="text-sm text-amber-800 underline">← ዋና ገጽ</Link>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="bg-white rounded-xl p-3 text-center shadow-sm border border-gray-100">
          <p className="text-lg font-bold text-amber-800">🔥 {streak}</p>
          <p className="text-xs text-gray-500">ተከታታይ ቀናት</p>
        </div>
        <div className="bg-white rounded-xl p-3 text-center shadow-sm border border-gray-100">
          <p className="text-lg font-bold text-amber-800">{attempts.length}</p>
          <p className="text-xs text-gray-500">የተፈተኑት</p>
        </div>
        <div className="bg-white rounded-xl p-3 text-center shadow-sm border border-gray-100">
          <p className="text-lg font-bold text-amber-800">{avgPct}%</p>
          <p className="text-xs text-gray-500">አማካይ ውጤት</p>
        </div>
      </div>

      {!quizzes.length ? (
        <p className="text-gray-500 text-sm text-center py-6">ገና የተለቀቀ ፈተና የለም።</p>
      ) : (
        <div className="space-y-3">
          {quizzes.map((qz) => {
            const myBest = attempts
              .filter((a) => a.quiz_id === qz.id)
              .sort((a, b) => b.score - a.score)[0];
            return (
              <div key={qz.id} className="bg-white rounded-xl p-4 shadow-sm border border-gray-100 flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-gray-800">{qz.title}</h2>
                  {qz.description && <p className="text-xs text-gray-500 mt-0.5">{qz.description}</p>}
                  {myBest && (
                    <p className="text-xs text-green-700 mt-1">
                      ከፍተኛ ውጤትዎ፦ {myBest.score}/{myBest.total}
                    </p>
                  )}
                </div>
                <button
                  onClick={() => startQuiz(qz)}
                  className="bg-amber-800 text-white rounded-lg px-4 py-2 text-sm shrink-0"
                >
                  ጀምር
                </button>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
